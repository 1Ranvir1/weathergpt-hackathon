"""Forecast models, multilingual summaries, official CAP alerts and climate analytics."""
import calendar
import math
import threading
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import urlencode

MODELS = {'best_match':'Automatic best match', 'gfs_global':'NOAA GFS Global', 'icon_global':'DWD ICON Global'}
LANGUAGES = {
 'en':('English','en-IN','Weather','Temperature','Rain probability','Precipitation','Source','Tomorrow'),
 'hi':('Hindi','hi-IN','मौसम','तापमान','बारिश की संभावना','वर्षण','स्रोत','कल'),
 'pa':('Punjabi','pa-IN','ਮੌਸਮ','ਤਾਪਮਾਨ','ਮੀਂਹ ਦੀ ਸੰਭਾਵਨਾ','ਵਰਖਾ','ਸਰੋਤ','ਕੱਲ੍ਹ'),
 'bn':('Bengali','bn-IN','আবহাওয়া','তাপমাত্রা','বৃষ্টির সম্ভাবনা','বৃষ্টিপাত','উৎস','আগামীকাল'),
 'mr':('Marathi','mr-IN','हवामान','तापमान','पावसाची शक्यता','पर्जन्य','स्रोत','उद्या'),
 'gu':('Gujarati','gu-IN','હવામાન','તાપમાન','વરસાદની સંભાવના','વરસાદ','સ્રોત','આવતીકાલે'),
 'ta':('Tamil','ta-IN','வானிலை','வெப்பநிலை','மழை வாய்ப்பு','மழைப்பொழிவு','ஆதாரம்','நாளை'),
 'te':('Telugu','te-IN','వాతావరణం','ఉష్ణోగ్రత','వర్షం అవకాశం','వర్షపాతం','మూలం','రేపు'),
 'kn':('Kannada','kn-IN','ಹವಾಮಾನ','ತಾಪಮಾನ','ಮಳೆಯ ಸಾಧ್ಯತೆ','ಮಳೆ ಪ್ರಮಾಣ','ಮೂಲ','ನಾಳೆ'),
 'ml':('Malayalam','ml-IN','കാലാവസ്ഥ','താപനില','മഴ സാധ്യത','മഴയുടെ അളവ്','ഉറവിടം','നാളെ')}

def localized_summary(question, data, language, name):
    words=LANGUAGES[language]
    tomorrow=any(x in question.lower() for x in ['tomorrow']+[v[7] for v in LANGUAGES.values()])
    days=data['daily'][1:2] if tomorrow else data['daily'][:3]
    lines=[f'{name} · {words[2]} · {data["timezone"]}']
    val=lambda v: '—' if v is None else str(v)
    for d in days:
        lines.append(f'{d["time"]}\n{words[3]}: {val(d.get("temperature_2m_min"))}–{val(d.get("temperature_2m_max"))} °C\n{words[4]}: {val(d.get("precipitation_probability_max"))}%\n{words[5]}: {val(d.get("precipitation_sum"))} mm')
    lines.append(f'{words[6]}: {data.get("source", "Open-Meteo · " + data.get("model_name", "forecast model"))}')
    if data.get('source_note'):
        lines.append(data['source_note'])
    return '\n\n'.join(lines)

def compare_models(loc):
    import app
    def one(model):
        try:
            d=app.weather({**loc,'model':model})
            return {'id':model,'name':MODELS[model],'daily':d['daily'],'retrieved_at':d['retrieved_at']}
        except app.ServiceError as e: return {'id':model,'name':MODELS[model],'error':str(e)}
    with ThreadPoolExecutor(2) as pool: results=list(pool.map(one,['gfs_global','icon_global']))
    return {'models':results,'note':'Model disagreement is not a calibrated probability or confidence interval. No model is guaranteed to be correct.'}

CAP_CACHE={}
ALERT_CACHE={}
ALERT_LOCK=threading.Lock()
NS={'c':'urn:oasis:names:tc:emergency:cap:1.2'}

def cap_xml(identifier):
    """Official NDMA XML endpoint with ETag revalidation as required by its guide."""
    import app
    if not str(identifier).isdigit(): raise app.ServiceError('Invalid official alert identifier.')
    url='https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?'+urlencode({'identifier':identifier})
    with ALERT_LOCK: old=CAP_CACHE.get(str(identifier))
    if old and time.monotonic()-old[0]<120: return old[2],url
    headers={'User-Agent':'WeatherGPT/1.0','Accept':'application/xml'}
    if old and old[1]: headers['If-None-Match']=old[1]
    try:
        with urlopen(Request(url,headers=headers),timeout=15) as r:
            raw=r.read(2_000_001)
            if len(raw)>2_000_000: raise app.ServiceError('Alert document too large.')
            etag=r.headers.get('ETag')
    except HTTPError as e:
        if e.code==304 and old: raw,etag=old[2],old[1]
        else: raise app.ServiceError('Official alert detail unavailable.') from None
    except OSError: raise app.ServiceError('Official alert detail unreachable.') from None
    if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper(): raise app.ServiceError('Unsupported alert XML.')
    with ALERT_LOCK:
        if len(CAP_CACHE)>512: CAP_CACHE.clear()
        CAP_CACHE[str(identifier)]=(time.monotonic(),etag,raw)
    return raw,url

def parse_cap(raw, url, now=None):
    import app
    now=now or datetime.now(timezone.utc)
    try: root=ET.fromstring(raw)
    except ET.ParseError: raise app.ServiceError('Malformed official alert XML.') from None
    text=lambda node,key: node.findtext('c:'+key,default='',namespaces=NS).strip()
    if text(root,'status')!='Actual' or text(root,'scope')!='Public': return None
    msg=text(root,'msgType')
    if msg not in ('Alert','Update','Cancel'): return None
    if msg=='Cancel':
        return {'id':text(root,'identifier'),'message_type':'Cancel','references':text(root,'references')}
    infos=root.findall('c:info',NS)
    if not infos: return None
    info=next((i for i in infos if text(i,'language').startswith('en')),infos[0])
    expires=text(info,'expires')
    try:
        expiry=datetime.fromisoformat(expires.replace('Z','+00:00'))
        if expiry.tzinfo is None: return None
        if expiry<=now: return None
    except ValueError: return None  # Unknown validity must not trigger an active warning.
    return {'id':text(root,'identifier'),'sender':text(info,'senderName') or text(root,'sender'),
        'sent':text(root,'sent'),'effective':text(info,'effective'),'onset':text(info,'onset'),
        'expires':expires,'severity':text(info,'severity'),'certainty':text(info,'certainty'),
        'urgency':text(info,'urgency'),'event':text(info,'event'),'headline':text(info,'headline'),
        'description':text(info,'description'),'instruction':text(info,'instruction'),
        'areas':[text(a,'areaDesc') for a in info.findall('c:area',NS)],'source_url':url,
        'language':text(info,'language'),'message_type':msg,'references':text(root,'references')}

def official_alerts(loc):
    import app
    point=app.coordinates(loc)
    key=(round(point['latitude'],4),round(point['longitude'],4))
    with ALERT_LOCK: old=ALERT_CACHE.get(key)
    if old and time.monotonic()-old[0]<120:
        result=dict(old[1]);result['alerts']=[a for a in result['alerts'] if datetime.fromisoformat(a['expires'])>datetime.now(timezone.utc)]
        return result
    checked=datetime.now(timezone.utc).isoformat(timespec='seconds')
    try:
        raw=app.fetch('https://sachet.ndma.gov.in/cap_public_website/FetchLocationWiseAlerts',
            {'lat':point['latitude'],'long':point['longitude'],'radius':20},body={})
        if raw.get('responseMessage','').lower()!='success' or not isinstance(raw.get('alerts'),list):
            raise app.ServiceError('Unexpected official alert response.')
        candidates=raw['alerts']
        failures=[]
        def one(item):
            try:
                if not isinstance(item,dict): raise app.ServiceError('Invalid alert item.')
                xml,url=cap_xml(item.get('identifier',''))
                return parse_cap(xml,url)
            except (app.ServiceError,ValueError) as e:
                failures.append(str(e));return None
        with ThreadPoolExecutor(4) as pool: parsed=[a for a in pool.map(one,candidates[:60]) if a]
        revoked={r.split(',')[1] for a in parsed for r in a['references'].split() if len(r.split(','))>=2}
        unique={a['id']:a for a in parsed if a['message_type']!='Cancel' and a['id'] not in revoked}
        result={'status':'partial' if failures or len(candidates)>60 else 'available','alerts':list(unique.values()),
            'checked_at':checked,'source':'NDMA Sachet · issued CAP alerts','radius_km':20,
            'note':'Location matching is supplied by NDMA within 20 km. No returned alerts does not guarantee safety.',
            'unavailable_details':len(failures),'source_url':'https://sachet.ndma.gov.in/'}
        with ALERT_LOCK:
            if len(ALERT_CACHE)>256: ALERT_CACHE.clear()
            ALERT_CACHE[key]=(time.monotonic(),result)
        return result
    except app.ServiceError as e:
        return {'status':'unavailable','alerts':[],'checked_at':checked,'source':'NDMA Sachet',
            'note':str(e)+' Warning status is unknown. Check Sachet/IMD directly.','source_url':'https://sachet.ndma.gov.in/'}

def linear_trend(points):
    if len(points)<10:return None
    xs=[p[0] for p in points];ys=[p[1] for p in points]
    mx=sum(xs)/len(xs);my=sum(ys)/len(ys)
    sxx=sum((x-mx)**2 for x in xs)
    slope=sum((x-mx)*(y-my) for x,y in points)/sxx
    sst=sum((y-my)**2 for y in ys)
    sse=sum((y-(my+slope*(x-mx)))**2 for x,y in points)
    return {'per_decade':round(slope*10,3),'r_squared':round(1-sse/sst,3) if sst else None,'years':len(points)}

def aggregate_climate(days, start_year, end_year):
    by_year={}
    seen=set()
    for day in days:
        when=date.fromisoformat(day['time'])
        if when in seen: continue
        seen.add(when)
        bucket=by_year.setdefault(when.year,{'temperature':[],'rain':[]})
        for src,key in [('temperature_2m_mean','temperature'),('precipitation_sum','rain')]:
            value=day.get(src)
            if isinstance(value,(int,float)) and math.isfinite(value): bucket[key].append(value)
    annual=[]
    for year in range(min(1991,start_year),max(2020,end_year)+1):
        b=by_year.get(year,{'temperature':[],'rain':[]});expected=366 if calendar.isleap(year) else 365
        annual.append({'year':year,'mean_temperature':round(sum(b['temperature'])/expected,3) if len(b['temperature'])==expected else None,
            'precipitation':round(sum(b['rain']),2) if len(b['rain'])==expected else None,
            'temperature_days':len(b['temperature']),'rain_days':len(b['rain']),'expected_days':expected})
    base=[a for a in annual if 1991<=a['year']<=2020]
    bt=[a['mean_temperature'] for a in base if a['mean_temperature'] is not None]
    br=[a['precipitation'] for a in base if a['precipitation'] is not None]
    temp_base=sum(bt)/30 if len(bt)==30 else None
    rain_base=sum(br)/30 if len(br)==30 else None
    selected=[a for a in annual if start_year<=a['year']<=end_year]
    for a in selected:
        a['temperature_anomaly']=round(a['mean_temperature']-temp_base,3) if a['mean_temperature'] is not None and temp_base is not None else None
        a['precipitation_anomaly']=round(a['precipitation']-rain_base,2) if a['precipitation'] is not None and rain_base is not None else None
    return {'annual':selected,'baseline':{'period':'1991–2020','temperature':temp_base,'precipitation':rain_base,'temperature_years':len(bt),'rain_years':len(br)},
        'temperature_trend':linear_trend([(a['year'],a['mean_temperature']) for a in selected if a['mean_temperature'] is not None]),
        'precipitation_trend':linear_trend([(a['year'],a['precipitation']) for a in selected if a['precipitation'] is not None])}

def climate(loc):
    import app
    point=app.coordinates(loc)
    try: start=int(loc.get('start_year',1991));end=int(loc.get('end_year',date.today().year-1))
    except (ValueError,TypeError):raise ValueError('Enter valid years.') from None
    if not 1940<=start<=end<date.today().year or end-start<9 or end-start>79:
        raise ValueError('Select 10–80 complete years, from 1940 through last year.')
    raw=app.cached('climate',{**point,'start_date':f'{min(start,1991)}-01-01','end_date':f'{max(end,2020)}-12-31',
        'daily':'temperature_2m_mean,precipitation_sum','models':'era5','timezone':'auto'},'https://archive-api.open-meteo.com/v1/archive',86400)
    result=aggregate_climate(app.rows(raw.get('daily',{})),start,end)
    return {**result,'source':'ERA5 reanalysis via Open-Meteo','retrieved_at':raw['retrieved_at'],
        'method':'Annual means/totals require every daily sample. Anomalies use all 30 complete baseline years (1991–2020). Trend is ordinary least squares per decade, requiring at least 10 complete years. R² describes linear fit, not causation or forecast confidence. Shorter than 30 years is exploratory; this is a local reanalysis trend, not attribution of climate change.'}
