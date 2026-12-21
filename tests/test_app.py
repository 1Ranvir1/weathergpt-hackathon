import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from datetime import date, timedelta
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app

def data():
    return {'timezone':'Asia/Kolkata','retrieved_at':'2026-01-01T00:00:00+00:00',
            'current':{'temperature_2m':28,'relative_humidity_2m':70,'wind_speed_10m':12},
            'daily':[{'time':'2026-01-01','temperature_2m_max':30,'temperature_2m_min':20,'precipitation_probability_max':10,'precipitation_sum':0},
                     {'time':'2026-01-02','temperature_2m_max':32,'temperature_2m_min':22,'precipitation_probability_max':80,'precipitation_sum':15}], 'risks':[]}

class WeatherTests(unittest.TestCase):
    def setUp(self):
        app.CACHE.clear()
        env = patch.dict(os.environ, {'PUBLIC_MODE':'0'})
        env.start()
        self.addCleanup(env.stop)
    def test_bad_coordinates(self):
        for loc in ({}, {'latitude':'nan','longitude':0},{'latitude':91,'longitude':0},{'latitude':0,'longitude':'inf'}):
            with self.assertRaises(ValueError): app.coordinates(loc)
    def test_valid_coordinates(self):
        self.assertEqual(app.coordinates({'latitude':'19.076','longitude':'72.8777'})['latitude'],19.076)
    def test_risk_thresholds_and_missing_values(self):
        days=[{'time':'2026-01-01','temperature_2m_max':40,'precipitation_sum':35,'wind_gusts_10m_max':50,'weather_code':95}, {'time':'2026-01-02','temperature_2m_max':None}]
        self.assertEqual(len(app.risks(days)),4)
        self.assertEqual(app.risks([{'time':'2026-01-01','temperature_2m_max':39.9}]),[])
    def test_malformed_provider_data(self):
        with self.assertRaises(app.ServiceError): app.rows({'time':['2026-01-01'],'temperature':[]})
        with self.assertRaises(app.ServiceError): app.rows({})
    def test_cache(self):
        with patch.object(app,'fetch',return_value={'ok':True}) as fetch:
            app.cached('test',{'a':1},'https://example.com')
            app.cached('test',{'a':1},'https://example.com')
            self.assertEqual(fetch.call_count,1)
    def test_tomorrow_uses_correct_day(self):
        answer=app.fallback('Will it rain tomorrow?',data(),'en','Mumbai')
        self.assertIn('80%',answer)
        self.assertNotIn('10%',answer)
    def test_hindi(self):
        self.assertIn('बारिश',app.fallback('क्या कल बारिश होगी?',data(),'hi','Mumbai'))
    def test_missing_values_not_zero(self):
        d=data(); d['daily'][0]['precipitation_probability_max']=None
        self.assertIn('—%',app.fallback('rain today',d,'en','Mumbai'))
    def test_official_warning_honesty(self):
        self.assertIn('alerts center',app.fallback('official warnings',data(),'en','Mumbai'))
    def test_history_limits(self):
        for start,end in [('2025-01-01','2024-01-01'),('2020-01-01','2023-01-01'),('1930-01-01','1930-01-02'),('bad','bad'),(date.today().isoformat(),date.today().isoformat())]:
            with self.assertRaises(ValueError): app.history({'latitude':0,'longitude':0},start,end)
    def test_history_missing_samples(self):
        raw={'daily':{'time':['2024-01-01','2024-01-02'],'temperature_2m_mean':[None,24],'precipitation_sum':[0,None]},'retrieved_at':'test'}
        with patch.object(app,'cached',return_value=raw):
            d=app.history({'latitude':0,'longitude':0},'2024-01-01','2024-01-02')
        self.assertEqual(d['mean_temperature'],24)
        self.assertEqual(d['total_precipitation'],0)
        self.assertEqual(d['rain_days'],1)
    def test_chat_fetches_server_facts(self):
        with patch.object(app,'weather',return_value=data()) as weather, patch.dict(os.environ,{'OPENAI_API_KEY':''}):
            d=app.chat({'question':'rain tomorrow','location':{'latitude':0,'longitude':0},'weather':{'fake':True}})
        weather.assert_called_once()
        self.assertIn('80%',d['answer'])
    def test_ai_failure_falls_back(self):
        with patch.object(app,'weather',return_value=data()),patch.object(app,'fetch',side_effect=app.ServiceError('unavailable')),patch.dict(os.environ,{'OPENAI_API_KEY':'test-only'}):
            d=app.chat({'question':'rain tomorrow','location':{}})
        self.assertIn('80%',d['answer'])
        self.assertIn('unavailable',d['notice'])
    def test_ai_output_parsing(self):
        response={'output':[{'type':'reasoning'}, {'content':[{'type':'output_text','text':'Grounded answer'}]}]}
        with patch.object(app,'weather',return_value=data()),patch.object(app,'fetch',return_value=response),patch.dict(os.environ,{'OPENAI_API_KEY':'test-only'}):
            d=app.chat({'question':'rain tomorrow','location':{}})
        self.assertEqual(d['answer'],'Grounded answer')
    def test_question_validation(self):
        for q in ('',None,'x'*1501):
            with self.assertRaises(ValueError): app.chat({'question':q})

if __name__=='__main__': unittest.main()
