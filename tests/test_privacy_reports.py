import http.client
import json
import tempfile
import unittest
from threading import Thread
from unittest.mock import patch

import app
import membership


class PrivacyTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict('os.environ', {'WEATHERGPT_STATE_DIR': folder.name,
            'WEATHER_MEMBERSHIP_DB': folder.name+'/membership.db', 'WEATHER_MEMBERSHIP': '1',
            'WEATHERGPT_DATABASE_URL':'', 'WEATHERGPT_REQUIRE_PERSISTENT':'0',
            'WEATHERGPT_REPORT_ADMIN_TOKEN': 'test-admin-secret', 'PUBLIC_MODE': '0'})
        env.start()
        self.addCleanup(env.stop)
        server = app.ThreadingHTTPServer(('127.0.0.1', 0), app.Handler)
        self.addCleanup(server.server_close)
        Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        self.connection = http.client.HTTPConnection('127.0.0.1', server.server_port, timeout=5)
        self.addCleanup(self.connection.close)

    def request(self, method, path, body=None, **headers):
        if body is not None:
            body = json.dumps(body)
            headers['Content-Type'] = 'application/json'
        self.connection.request(method, path, body, headers)
        response = self.connection.getresponse()
        return response.status, dict(response.getheaders()), response.read()

    def test_public_policies_and_current_session_reset(self):
        for path, title in [('/privacy', b'Privacy Policy'), ('/terms', b'Terms of Service')]:
            status, headers, content = self.request('GET', path)
            self.assertEqual(status, 200)
            self.assertIn(title, content)
            self.assertNotIn('Set-Cookie', headers)
        session, other = membership.new_session(), membership.new_session()
        membership.reserve(session)
        membership.reserve(other)
        status, headers, _ = self.request('POST', '/api/privacy/reset', {}, Cookie=f'{membership.COOKIE}={session}')
        self.assertEqual(status, 200)
        self.assertIn('Max-Age=0', headers['Set-Cookie'])
        self.assertEqual(membership.status(session)['remaining'], 2)
        self.assertEqual(membership.status(other)['remaining'], 1)

    def test_report_submission_and_private_review(self):
        status, _, content = self.request('POST', '/api/report', {'answer':'Forecast response', 'note':'Inaccurate'})
        self.assertEqual(status, 201)
        reference = json.loads(content)['reference']
        self.assertEqual(self.request('GET', '/api/admin/reports')[0], 403)
        status, _, content = self.request('GET', '/api/admin/reports', Authorization='Bearer test-admin-secret')
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(content)['reports'][0]['reference'], reference)
        self.assertEqual(self.request('POST', '/api/admin/reports/delete', {'reference':reference})[0], 403)
        status, _, content = self.request('POST', '/api/admin/reports/delete', {'reference':reference}, Authorization='Bearer test-admin-secret')
        self.assertEqual(status, 200)
        self.assertTrue(json.loads(content)['deleted'])
        status, _, content = self.request('GET', '/api/admin/reports', Authorization='Bearer test-admin-secret')
        self.assertEqual(json.loads(content)['reports'], [])
        self.assertEqual(self.request('POST', '/api/report', {'answer':''})[0], 400)
        self.assertEqual(self.request('POST', '/api/report', {'answer':'bad'}, Origin='https://elsewhere.example')[0], 403)
