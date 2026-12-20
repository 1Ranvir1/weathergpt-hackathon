import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
import met_data
import app

def raw_forecast(now, lat=0, lon=0):
    rounded=now.replace(minute=0,second=0,microsecond=0)
    return {'retrieved_at':now.isoformat(),'properties':{'timeseries':[
        {'time':(rounded+timedelta(hours=h)).strftime('%Y-%m-%dT%H:%M:%SZ'),
         'data':{'instant':{'details':{'air_temperature':20+lat/10,'wind_speed':5,
            'wind_from_direction':90,'relative_humidity':50,'cloud_area_fraction':35,
            'air_pressure_at_sea_level':1010}},
            'next_1_hours':{'details':{'precipitation_amount':.4}}}} for h in range(49)]}}

class MetDataTests(unittest.TestCase):
    def setUp(self):
        self.now=datetime(2026,12,21,12,0,tzinfo=timezone.utc)
    def test_grid_has_real_samples_and_time_axis(self):
        with patch('met_data.locationforecast',side_effect=lambda lat,lon:raw_forecast(self.now,lat,lon)) as provider:
            data=met_data.grid(19,73,4,self.now)
        self.assertEqual(provider.call_count,9)
        self.assertEqual(len(data['times']),17)
        self.assertEqual(len(data['points']),9)
        values=data['points'][0][0]
        self.assertEqual(values[2],18)
        self.assertEqual(values[6],-5)
        self.assertAlmostEqual(values[7],0)
        self.assertEqual(values[1],.4)
    def test_missing_sample_remains_missing(self):
        raw=raw_forecast(self.now)
        del raw['properties']['timeseries'][0]['data']['instant']['details']['air_pressure_at_sea_level']
        self.assertIsNone(met_data.samples(raw,['2026-12-21T12:00:00Z'])[0][5])
    def test_map_rejects_invalid_bounds(self):
        with self.assertRaises(ValueError):met_data.grid(90,73,4,self.now)
        with self.assertRaises(ValueError):met_data.grid(12,73,0,self.now)
    def test_cache_and_conditional_requests(self):
        with tempfile.TemporaryDirectory() as folder, patch.dict('os.environ',{'WEATHERGPT_STATE_DIR':folder}):
            header={'Expires':'Thu, 01 Jan 2099 00:00:00 GMT','Last-Modified':'Sun, 20 Dec 2026 12:00:00 GMT'}
            with patch('met_data.request_from_met',return_value=(raw_forecast(self.now),header)) as request:
                a=met_data.locationforecast(19.076,72.8777)
                b=met_data.locationforecast(19.076,72.8777)
                self.assertEqual(a,b)
                request.assert_called_once()
    def test_offline_city_search(self):
        results=app.search_cities('Mumbai')
        self.assertTrue(results)
        self.assertEqual(results[0]['name'],'Mumbai')
        self.assertEqual(results[0]['timezone'],'Asia/Kolkata')
