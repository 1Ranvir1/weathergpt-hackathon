import sys
import unittest
from pathlib import Path
from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch
from urllib.error import HTTPError
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import app
import intelligence as intel

def cap(status='Actual',expires='2030-01-01T00:00:00Z',kind='Alert',refs=''):
    return f'''<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><identifier>test-1</identifier><sender>IMD Test</sender><sent>2026-01-01T00:00:00Z</sent><status>{status}</status><scope>Public</scope><msgType>{kind}</msgType><references>{refs}</references><info><language>en-IN</language><event>Rain</event><severity>Severe</severity><expires>{expires}</expires><headline>Issued warning</headline><area><areaDesc>Test district</areaDesc></area></info></alert>'''.encode()

class IntelligenceTests(unittest.TestCase):
    def setUp(self): intel.ALERT_CACHE.clear()
    def test_cap_actual_and_expiry(self):
        now=datetime(2026,1,2,tzinfo=timezone.utc)
        self.assertEqual(intel.parse_cap(cap(),'https://sachet.ndma.gov.in/',now)['severity'],'Severe')
        self.assertIsNone(intel.parse_cap(cap(status='Test'),'url',now))
        self.assertIsNone(intel.parse_cap(cap(expires='2020-01-01T00:00:00Z'),'url',now))
        self.assertIsNone(intel.parse_cap(cap(expires=''),'url',now))
        self.assertIsNone(intel.parse_cap(cap(expires='2030-01-01'),'url',now))
    def test_cancel_without_info(self):
        raw=b'<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><identifier>c1</identifier><status>Actual</status><scope>Public</scope><msgType>Cancel</msgType><references>sender,old-id,2026-01-01T00:00:00Z</references></alert>'
        self.assertEqual(intel.parse_cap(raw,'url')['message_type'],'Cancel')
    def test_cap_etag_revalidation_304(self):
        intel.CAP_CACHE['123']=(-10000,'"test-etag"',cap())
        with patch.object(intel,'urlopen',side_effect=HTTPError('url',304,'Not Modified',{},None)) as request:
            xml,url=intel.cap_xml('123')
        self.assertEqual(xml,cap())
        self.assertEqual(request.call_args.args[0].get_header('If-none-match'),'"test-etag"')
    def test_unavailable_is_not_all_clear(self):
        with patch.object(app,'fetch',side_effect=app.ServiceError('offline')):
            d=intel.official_alerts({'latitude':20,'longitude':70})
        self.assertEqual(d['status'],'unavailable');self.assertIn('unknown',d['note'])
    def test_alert_details_partial(self):
        with patch.object(app,'fetch',return_value={'responseMessage':'Success','alerts':[{'identifier':123}]}),patch.object(intel,'cap_xml',side_effect=app.ServiceError('offline')):
            d=intel.official_alerts({'latitude':20,'longitude':70})
        self.assertEqual(d['status'],'partial')
    def test_cap_cancellation_removes_original(self):
        candidates={'responseMessage':'Success','alerts':[{'identifier':1},{'identifier':2}]}
        with patch.object(app,'fetch',return_value=candidates),patch.object(intel,'cap_xml',side_effect=[(cap(),'url'),(cap(kind='Cancel',refs='sender,test-1,2026-01-01T00:00:00Z'),'url')]):
            d=intel.official_alerts({'latitude':20,'longitude':70})
        self.assertEqual(d['alerts'],[])
    def test_unsupported_models(self):
        with self.assertRaises(ValueError): app.weather({'latitude':20,'longitude':70,'model':'invented'})
    def test_model_passed_to_provider(self):
        with patch.object(app,'cached',side_effect=app.ServiceError('stop')) as mock:
            with self.assertRaises(app.ServiceError): app.weather({'latitude':20,'longitude':70,'model':'gfs_global'})
        self.assertEqual(mock.call_args.args[1]['models'],'gfs_global')
    def test_localized_templates(self):
        d={'timezone':'Asia/Kolkata','daily':[{'time':'2026-01-01'},{'time':'2026-01-02','temperature_2m_max':31}], 'model_name':'GFS'}
        for lang,words in intel.LANGUAGES.items():
            answer=intel.localized_summary(words[7],d,lang,'City')
            self.assertIn(words[3],answer);self.assertIn('2026-01-02',answer);self.assertNotIn('2026-01-01',answer)
    def test_trend_known_slope(self):
        points=[(2000+i,20+i*.1) for i in range(30)]
        self.assertEqual(intel.linear_trend(points)['per_decade'],1)
        self.assertEqual(intel.linear_trend(points)['r_squared'],1)
        self.assertIsNone(intel.linear_trend(points[:9]))
    def test_climate_missing_data_excluded(self):
        days=[];day=date(1991,1,1)
        while day<=date(2020,12,31):
            days.append({'time':day.isoformat(),'temperature_2m_mean':20,'precipitation_sum':1});day+=timedelta(days=1)
        d=intel.aggregate_climate(days,1991,2020)
        self.assertEqual(d['baseline']['temperature'],20)
        self.assertEqual(d['temperature_trend']['per_decade'],0)
        days[0]['temperature_2m_mean']=None
        d=intel.aggregate_climate(days,1991,2020)
        self.assertIsNone(d['baseline']['temperature']);self.assertIsNone(d['annual'][0]['mean_temperature'])
        self.assertIsNone(d['annual'][1]['temperature_anomaly'])
        self.assertEqual(d['baseline']['rain_years'],30)
    def test_climate_validation(self):
        for start,end in [(2020,2025),(1900,2000),(1991,date.today().year),(2000,1991)]:
            with self.assertRaises(ValueError):intel.climate({'latitude':0,'longitude':0,'start_year':start,'end_year':end})

if __name__=='__main__':unittest.main()
