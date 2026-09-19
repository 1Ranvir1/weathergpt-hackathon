"""Normalize MET Norway Locationforecast without inventing missing observations."""
import math
from datetime import datetime, timedelta, timezone

URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact'
SOURCE_URL = 'https://www.met.no/en'
NOTE = ('Open-Meteo is unavailable; using MET Norway. Times and days are UTC. '
        'Daily temperature ranges use available forecast samples (today is partial). '
        'Rain probability and feels-like are not supplied; incomplete daily rain totals are shown as —.')


def number(value):
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) else None


def condition(symbol):
    """Map provider symbols to the dashboard's WMO display categories."""
    name = symbol.split('_')[0]
    if 'thunder' in name:
        return 95
    if 'sleet' in name:
        return None  # WMO dashboard has no mixed rain/snow category.
    if 'snow' in name:
        return 75 if 'heavy' in name else 71 if 'light' in name else 73
    if 'rain' in name:
        return 65 if 'heavy' in name else 61 if 'light' in name else 63
    return {'clearsky': 0, 'fair': 1, 'partlycloudy': 2, 'cloudy': 3, 'fog': 45}.get(name)


def normalize(raw, now=None):
    now = now or datetime.now(timezone.utc)
    points = []
    for entry in raw['properties']['timeseries']:
        at = datetime.fromisoformat(entry['time'].replace('Z', '+00:00'))
        if at.tzinfo is None:
            raise ValueError('Missing forecast timezone')
        at = at.astimezone(timezone.utc)
        data = entry['data']
        instant = data['instant']['details']
        if number(instant.get('air_temperature')) is None:
            continue
        period_hours = next((hours for hours in (1, 6, 12) if f'next_{hours}_hours' in data), None)
        period = data.get(f'next_{period_hours}_hours', {})
        points.append({'at': at, 'instant': instant, 'hours': period_hours,
                       'rain': number(period.get('details', {}).get('precipitation_amount')),
                       'code': condition(period.get('summary', {}).get('symbol_code', ''))})
    points.sort(key=lambda point: point['at'])
    upcoming = [point for point in points if point['at'] >= now - timedelta(hours=1)]
    if not upcoming or upcoming[0]['at'] > now + timedelta(hours=1):
        raise ValueError('No current forecast samples')
    first = upcoming[0]
    start = first['at'].date()
    daily = []
    for offset in range(7):
        day = start + timedelta(days=offset)
        samples = [point for point in points if point['at'].date() == day]
        if not samples:
            raise ValueError('Incomplete seven-day forecast')
        temperatures = [point['instant']['air_temperature'] for point in samples]
        codes = [point['code'] for point in samples if point['code'] is not None]
        # Sum only contiguous, nonoverlapping intervals covering the entire UTC day.
        cursor = datetime.combine(day, datetime.min.time(), timezone.utc)
        end = cursor + timedelta(days=1)
        rain = 0.0
        for point in samples:
            if point['at'] != cursor or point['hours'] is None or point['rain'] is None:
                continue
            stop = point['at'] + timedelta(hours=point['hours'])
            if stop <= end:
                rain += point['rain']
                cursor = stop
        gusts = [number(point['instant'].get('wind_speed_of_gust')) for point in samples]
        gusts = [gust * 3.6 for gust in gusts if gust is not None]
        daily.append({'time': day.isoformat(), 'weather_code': max(codes) if codes else None,
                      'temperature_2m_max': max(temperatures), 'temperature_2m_min': min(temperatures),
                      'precipitation_sum': round(rain, 2) if cursor == end else None,
                      'precipitation_probability_max': None, 'wind_gusts_10m_max': round(max(gusts), 1) if gusts else None,
                      'uv_index_max': None})
    instant = first['instant']
    wind = number(instant.get('wind_speed'))
    return {
        'current': {'time': first['at'].strftime('%Y-%m-%dT%H:%M'),
                    'temperature_2m': instant['air_temperature'],
                    'relative_humidity_2m': number(instant.get('relative_humidity')),
                    'wind_speed_10m': round(wind * 3.6, 1) if wind is not None else None,
                    'weather_code': first['code'], 'apparent_temperature': None,
                    'precipitation': first['rain'] if first['hours'] == 1 else None},
        'hourly': [{'time': point['at'].strftime('%Y-%m-%dT%H:%M'),
                    'temperature_2m': point['instant']['air_temperature'],
                    'precipitation_probability': None} for point in upcoming],
        'daily': daily, 'timezone': 'UTC', 'retrieved_at': raw['retrieved_at'],
        'source': 'MET Norway · Locationforecast', 'source_url': SOURCE_URL, 'source_note': NOTE,
        'provider': 'MET Norway', 'model': 'met_norway', 'model_name': 'MET Norway Locationforecast (fallback)',
        'is_fallback': True,
        'official_alerts_status': 'See the official alert center for live NDMA CAP warnings.'
    }
