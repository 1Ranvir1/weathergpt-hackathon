import http.client
import json
import tempfile
from threading import Thread
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from unittest.mock import MagicMock, patch

import app
import membership

class MembershipTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        env = patch.dict('os.environ', {'WEATHER_MEMBERSHIP':'1','WEATHER_MEMBERSHIP_DB':folder.name+'/access.db',
            'WEATHERGPT_DATABASE_URL':'', 'WEATHERGPT_REQUIRE_PERSISTENT':'0', 'PUBLIC_MODE':'0'})
        env.start()
        self.addCleanup(env.stop)
        self.session = membership.new_session()
        with membership.database():
            pass

    def test_two_free_across_concurrent_requests(self):
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(membership.reserve,[self.session]*8))
        self.assertEqual(sum(result is not None for result in results),2)
        self.assertEqual(membership.status(self.session)['remaining'],0)
        self.assertEqual(membership.status(membership.new_session())['remaining'],2)

    def test_failed_question_refunds_reservation_and_resets_next_day(self):
        reservation = membership.reserve(self.session)
        membership.refund(self.session,reservation)
        self.assertEqual(membership.status(self.session)['remaining'],2)
        membership.reserve(self.session)
        with patch('membership.day',return_value='9999-01-01'):
            self.assertEqual(membership.status(self.session)['remaining'],2)

    def test_entitlement_state_and_expiry(self):
        now = datetime(2026,1,1,tzinfo=timezone.utc).timestamp()
        future = '2026-01-02T00:00:00Z'
        payload = {'subscriptionState':'SUBSCRIPTION_STATE_CANCELED',
                   'lineItems':[{'productId':membership.SKU,'expiryTime':future}]}
        self.assertGreater(membership.entitled_until(payload,now),now)
        payload['subscriptionState']='SUBSCRIPTION_STATE_ON_HOLD'
        self.assertFalse(membership.entitled_until(payload,now))
        payload['subscriptionState']='SUBSCRIPTION_STATE_ACTIVE'
        payload['lineItems'][0]['productId']='unrelated'
        self.assertFalse(membership.entitled_until(payload,now))

    def test_http_chat_limits_and_forecast_access(self):
        server = app.ThreadingHTTPServer(('127.0.0.1',0),app.Handler)
        self.addCleanup(server.server_close)
        thread = Thread(target=server.serve_forever,daemon=True)
        thread.start()
        self.addCleanup(server.shutdown)
        conn = http.client.HTTPConnection('127.0.0.1',server.server_port,timeout=5)
        self.addCleanup(conn.close)
        conn.request('GET','/')
        response = conn.getresponse()
        cookie = response.getheader('Set-Cookie').split(';')[0]
        self.assertIn('HttpOnly',response.getheader('Set-Cookie'))
        response.read()
        def request(method,path,body=None):
            conn.request(method,path,body=body,headers={'Cookie':cookie,'Content-Type':'application/json'})
            response=conn.getresponse()
            return response.status,json.loads(response.read())
        payload = json.dumps({'question':'Will it rain?'})
        weather = {'current':{'weather_code':1},'daily':[1],'hourly':[2],'risks':[3]}
        with patch('app.chat',return_value={'answer':'Forecast answer'}), patch('app.weather',return_value=weather):
            self.assertEqual(request('GET','/api/weather')[1]['daily'],[])
            self.assertEqual(request('POST','/api/chat',payload)[1]['membership']['remaining'],1)
            self.assertEqual(request('POST','/api/chat',payload)[1]['membership']['remaining'],0)
            self.assertEqual(request('POST','/api/chat',payload)[0],429)
            self.assertEqual(request('GET','/api/models')[0],403)
            self.assertEqual(request('GET','/api/map?latitude=19&longitude=73&step=4')[0],403)
            with membership.database() as db:
                db.execute('INSERT INTO membership VALUES (?,?)',(cookie.split('=',1)[1],9999999999))
            self.assertEqual(request('GET','/api/weather')[1]['daily'],[1])
            with patch('app.met_data.grid',return_value={'points':[]}) as grid:
                self.assertEqual(request('GET','/api/map?latitude=19&longitude=73&step=4')[0],200)
                grid.assert_called_once_with(19,73,4)
            self.assertEqual(request('POST','/api/chat',payload)[0],200)

    def test_play_verifies_and_acknowledges_before_granting_access(self):
        with patch('membership.publisher_session') as create, patch.dict('os.environ', {'WEATHER_PLAY_VERIFY':'1'}):
            token = 'mock-valid-purchase'
            publisher = create.return_value.__enter__.return_value
            reply = publisher.get.return_value
            reply.status_code = 200
            reply.json.return_value = {
                'subscriptionState': 'SUBSCRIPTION_STATE_ACTIVE',
                'acknowledgementState': 'ACKNOWLEDGEMENT_STATE_PENDING',
                'lineItems': [{'productId': membership.SKU, 'expiryTime': '2090-01-02T00:00:00Z'}],
            }
            acknowledgement = publisher.post.return_value
            acknowledgement.raise_for_status.side_effect = OSError('publisher unavailable')
            with self.assertRaises(membership.VerificationUnavailable):
                membership.verify(self.session, token)
            self.assertFalse(membership.status(self.session)['premium'])
            acknowledgement.raise_for_status.side_effect = None
            self.assertTrue(membership.verify(self.session, token)['premium'])
            self.assertIn('/applications/dev.gtos.launcher/purchases/subscriptionsv2/tokens/',
                          publisher.get.call_args.args[0])
            self.assertIn('/subscriptions/dawn_shelf_weather/tokens/',publisher.post.call_args.args[0])
            self.assertTrue(publisher.post.call_args.args[0].endswith(':acknowledge'))
            reply.json.return_value['subscriptionState'] = 'SUBSCRIPTION_STATE_EXPIRED'
            publisher.reset_mock()
            self.assertFalse(membership.verify(self.session, token)['premium'])
            publisher.post.assert_not_called()

    def test_invalid_token_never_contacts_google_play(self):
        with patch('membership.publisher_session',new_callable=MagicMock) as create, patch.dict(
                'os.environ', {'WEATHER_PLAY_VERIFY':'1'}):
            with self.assertRaises(ValueError):
                membership.verify(self.session, '')
            create.assert_not_called()
