
"""Exercise the real HTTP handler with the public site in demo mode and no Play creds."""
import http.client
import json
import os
import tempfile
import unittest
from threading import Thread
from unittest.mock import patch

import app


class EmberAccess(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict(os.environ, WEATHER_MEMBERSHIP='0', WEATHER_PLAY_VERIFY='0',
                         WEATHERGPT_DATABASE_URL='', WEATHERGPT_REQUIRE_PERSISTENT='0',
                         PUBLIC_MODE='0', WEATHER_MEMBERSHIP_DB=folder.name+'/test.db')
        env.start()
        self.addCleanup(env.stop)
        server = app.ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
        self.addCleanup(server.server_close)
        Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        self.client = http.client.HTTPConnection(*server.server_address, timeout=5)
        self.addCleanup(self.client.close)
        self.cookie = ''

    def call(self, agent, path, payload=None):
        headers = {'Content-Type': 'application/json', 'User-Agent': agent, 'Cookie': self.cookie}
        self.client.request('GET' if payload is None else 'POST', path,
                            body=json.dumps(payload) if payload is not None else None, headers=headers)
        res = self.client.getresponse()
        if res.getheader('Set-Cookie'):
            self.cookie = res.getheader('Set-Cookie').split(';')[0]
        return res.status, json.loads(res.read())

    @patch('app.weather', return_value={'current':{'weather_code':2},'daily':[1],'hourly':[2],'risks':[3]})
    @patch('app.chat', return_value={'answer':'Hello'})
    def test_free_tier_on_both_android_variants(self, chat, weather):
        self.assertFalse(self.call('Browser', '/api/membership')[1]['enabled'])
        for agent in ['Android EmberHome/1.0','Android EmberHome/1.3','EmberPreview/1.3']:
            self.cookie = ''
            access = self.call(agent, '/api/membership')[1]
            self.assertTrue(access['enabled'])
            self.assertFalse(access['premium'])
            self.assertFalse(access['canSubscribe'])
            self.assertEqual(access['remaining'],2)
            for remaining in [1,0]:
                self.assertEqual(self.call(agent,'/api/chat',{'question':'Rain?'})[1]['membership']['remaining'],remaining)
            self.assertEqual(self.call(agent,'/api/chat',{'question':'Rain?'})[0],429)
            self.assertEqual(self.call(agent,'/api/membership')[1]['remaining'],0)
            self.assertEqual(self.call(agent,'/api/map?latitude=0&longitude=0')[0],403)
            self.assertEqual(self.call(agent,'/api/weather')[1],{'current':{'weather_code':2},'daily':[],'hourly':[],'risks':[]})
        self.assertEqual(chat.call_count,6)

    @patch('app.chat', side_effect=OSError('offline'))
    def test_connection_failure_refunds_turn(self, chat):
        self.assertEqual(self.call('EmberHome/1.3','/api/chat',{'question':'Rain?'})[0],503)
        self.assertEqual(self.call('EmberHome/1.3','/api/membership')[1]['remaining'],2)
