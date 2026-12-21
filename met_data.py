"""Cached MET Norway Locationforecast access for forecast cards and regional maps."""
import gzip
import json
import math
import os
import sqlite3
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact'
ATTRIBUTION = 'Forecast data: MET Norway (CC BY 4.0). Regional map values are interpolated.'
RATE = threading.Lock()
CACHE_LOCK = threading.Lock()
REQUEST_LOCKS = [threading.Lock() for _ in range(64)]
LAST_START = 0.0
BACKOFF_UNTIL = 0.0
EXECUTOR = ThreadPoolExecutor(max_workers=3)
STEPS = (0.25, 0.5, 1, 2, 4, 8, 16)

class Unavailable(Exception):
    pass

def wrap(lon):
    return (lon + 180) % 360 - 180

def trunc4(value):
    return math.trunc(value * 10000) / 10000

def db_connection():
    folder = Path(os.getenv('WEATHERGPT_STATE_DIR', str(Path(__file__).parent / '.local')))
    folder.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(folder / 'met_cache.sqlite3', timeout=10)
    db.execute('CREATE TABLE IF NOT EXISTS met_cache (key TEXT PRIMARY KEY, body TEXT NOT NULL, expiry REAL NOT NULL, modified TEXT)')
    return db

def header_time(value, default):
    try:
        return parsedate_to_datetime(value).timestamp() if value else default
    except (ValueError, TypeError, OverflowError):
        return default

def request_from_met(params, modified):
    global LAST_START, BACKOFF_UNTIL
    headers = {
        'User-Agent': 'EmberHomeWeather/1.1 (+https://github.com/1Ranvir1/weathergpt-hackathon)',
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip',
    }
    if modified:
        headers['If-Modified-Since'] = modified
    with RATE:
        now = time.monotonic()
        if now < BACKOFF_UNTIL:
            raise Unavailable('The weather provider is rate-limited. Please try later.')
        time.sleep(max(0, LAST_START + .40 - now))
        LAST_START = time.monotonic()
    try:
        with urlopen(Request(URL + '?' + urlencode(params), headers=headers), timeout=12) as response:
            raw = response.read(3_000_000)
            if response.headers.get('Content-Encoding') == 'gzip':
                raw = gzip.decompress(raw)
            data = json.loads(raw)
            if not data.get('properties', {}).get('timeseries'):
                raise Unavailable('No forecast samples were returned.')
            data['retrieved_at'] = datetime.now(timezone.utc).isoformat(timespec='seconds')
            return data, response.headers
    except HTTPError as error:
        if error.code == 304:
            return None, error.headers
        if error.code == 429:
            try:
                delay = max(120, float(error.headers.get('Retry-After', '120')))
            except (TypeError, ValueError):
                delay = max(120, header_time(error.headers.get('Retry-After'),time.time()+120)-time.time())
            with RATE:
                BACKOFF_UNTIL = time.monotonic() + delay
        raise Unavailable('MET Norway temporarily unavailable (HTTP %s).' % error.code) from None
    except (URLError, TimeoutError, OSError, ValueError, TypeError):
        raise Unavailable('Unable to retrieve forecast data from MET Norway.') from None

def locationforecast(lat, lon):
    lat = trunc4(max(-90, min(90, lat)))
    lon = trunc4(wrap(lon))
    key = '%.4f,%.4f' % (lat, lon)
    with REQUEST_LOCKS[hash(key) % len(REQUEST_LOCKS)]:
        with CACHE_LOCK, closing(db_connection()) as db:
            row = db.execute('SELECT body,expiry,modified FROM met_cache WHERE key=?',(key,)).fetchone()
        if row and row[1] > time.time():
            return json.loads(row[0])
        data, headers = request_from_met({'lat':lat,'lon':lon},row[2] if row else None)
        if data is None:
            if not row:
                raise Unavailable('Provider returned an empty conditional response.')
            data = json.loads(row[0])
        now = time.time()
        expiry = max(now+600, header_time(headers.get('Expires'),now+1800))
        modified = headers.get('Last-Modified') or (row[2] if row else None)
        with CACHE_LOCK, closing(db_connection()) as db, db:
            db.execute('INSERT OR REPLACE INTO met_cache VALUES (?,?,?,?)',(key,json.dumps(data),expiry,modified))
            db.execute('DELETE FROM met_cache WHERE expiry<?',(now-172800,))
        return data

def finite(value):
    return value if isinstance(value,(int,float)) and not isinstance(value,bool) and math.isfinite(value) else None

def samples(raw, timeline):
    points = {}
    for entry in raw['properties']['timeseries']:
        instant = entry['data']['instant']['details']
        direction, speed = finite(instant.get('wind_from_direction')),finite(instant.get('wind_speed'))
        u = -speed*math.sin(math.radians(direction)) if direction is not None and speed is not None else None
        v = -speed*math.cos(math.radians(direction)) if direction is not None and speed is not None else None
        precip = entry['data'].get('next_1_hours',{}).get('details',{}).get('precipitation_amount')
        points[entry['time']] = [finite(instant.get('air_temperature')),finite(precip),
            speed*3.6 if speed is not None else None,finite(instant.get('cloud_area_fraction')),
            finite(instant.get('relative_humidity')),finite(instant.get('air_pressure_at_sea_level')),u,v]
    return [points.get(at) for at in timeline]

def grid(lat, lon, step, now=None):
    if step not in STEPS or not math.isfinite(lat) or not math.isfinite(lon) or not -84 <= lat <= 84 or not -180 <= lon <= 180:
        raise ValueError('Choose a valid map location and zoom.')
    now = now or datetime.now(timezone.utc)
    utc = now.astimezone(timezone.utc).replace(minute=0,second=0,microsecond=0)
    timeline = [(utc+timedelta(hours=i)).strftime('%Y-%m-%dT%H:%M:%SZ') for i in range(0,49,3)]
    center_lat = min(84-step,max(-84+step, round(lat/(step/2))*step/2))
    center_lon = round(lon/(step/2))*step/2
    lats = [center_lat-step,center_lat,center_lat+step]
    lons = [center_lon-step,center_lon,center_lon+step]
    coordinates = [(y,x) for y in lats for x in lons]
    def point(pair):
        y,x = pair
        try:
            raw = locationforecast(y,x)
            return samples(raw,timeline), raw.get('retrieved_at')
        except (Unavailable, ValueError, KeyError):
            return [None]*len(timeline), None
    results = list(EXECUTOR.map(point,coordinates))
    values = [series for series,_ in results]
    timestamps = [stamp for _,stamp in results if stamp]
    if not any(any(value is not None for value in series) for series in values):
        raise Unavailable('Weather map data is temporarily unavailable.')
    return {'lats':lats,'lons':lons,'times':timeline,'points':values,
            'fields':['temp','rain','wind','clouds','rh','pressure','u','v'],
            'source':ATTRIBUTION,'retrieved_at':min(timestamps) if timestamps else None}
