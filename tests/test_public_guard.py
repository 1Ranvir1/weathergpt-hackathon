import os
import tempfile
import unittest
from unittest.mock import patch
import public_guard

class PublicGuardTests(unittest.TestCase):
    def test_durable_ai_budget(self):
        with tempfile.TemporaryDirectory() as folder,patch.dict(os.environ,{'PUBLIC_MODE':'1','PUBLIC_AI_DAILY_LIMIT':'2','WEATHERGPT_STATE_DIR':folder,'WEATHERGPT_DATABASE_URL':'','WEATHERGPT_REQUIRE_PERSISTENT':'0'}):
            self.assertTrue(public_guard.claim_ai_request())
            self.assertTrue(public_guard.claim_ai_request())
            self.assertFalse(public_guard.claim_ai_request())
    def test_global_limits(self):
        public_guard.REQUESTS.clear()
        with patch.dict(os.environ,{'PUBLIC_MODE':'1'}):
            for _ in range(20):self.assertTrue(public_guard.allow_request('/api/climate'))
            self.assertFalse(public_guard.allow_request('/api/models'))
            self.assertTrue(public_guard.allow_request('/api/health'))
            self.assertTrue(public_guard.allow_request('/style.css'))
    def test_local_mode(self):
        with patch.dict(os.environ,{'PUBLIC_MODE':'0'}):self.assertTrue(public_guard.claim_ai_request())

if __name__=='__main__':unittest.main()
