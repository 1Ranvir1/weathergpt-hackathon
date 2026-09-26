"""Exercise the packaged website so missing frontend files fail the build."""
import threading
import unittest
import tempfile
import json
from pathlib import Path
from unittest.mock import patch
from http.server import ThreadingHTTPServer
from urllib.request import urlopen, Request
from urllib.error import HTTPError

from app import Handler, STATIC_FILES
import app


class DeploymentTests(unittest.TestCase):
    def setUp(self):
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.worker = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.worker.start()
        self.base = 'http://127.0.0.1:%s' % self.server.server_port

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.worker.join(timeout=5)

    def test_missing_or_empty_asset_fails_readiness(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'static').mkdir()
            for name in STATIC_FILES.values():
                (root / 'static' / name).write_text('test asset')
            with patch.object(app, 'ROOT', root):
                self.assertTrue(app.frontend_ready())
                for name in STATIC_FILES.values():
                    asset = root / 'static' / name
                    asset.unlink()
                    for path in ('/', '/api/health'):
                        with self.subTest(asset=name, path=path):
                            with self.assertRaises(HTTPError) as error:
                                urlopen(self.base + path, timeout=5)
                            with error.exception as response:
                                self.assertEqual(response.code, 503)
                                body = json.load(response)
                                if path == '/api/health':
                                    self.assertFalse(body['ok'])
                    asset.write_text('')
                    self.assertFalse(app.frontend_ready())
                    asset.write_text('test asset')
                self.assertTrue(app.frontend_ready())

    def test_head_matches_get_without_body(self):
        for path in ('/', '/api/health', '/app.js'):
            with self.subTest(path=path):
                with urlopen(self.base + path, timeout=5) as response:
                    length = len(response.read())
                with urlopen(Request(self.base + path, method='HEAD'), timeout=5) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(int(response.headers['Content-Length']), length)
                    self.assertEqual(response.read(), b'')

    def test_public_page_and_assets_are_served(self):
        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            base = 'http://127.0.0.1:%s' % server.server_port
            for path, mime in (
                ('/', 'text/html'),
                ('/style.css', 'text/css'),
                ('/app.js', 'javascript'),
                ('/maps.js', 'javascript'),
                ('/maps.css', 'text/css'),
                ('/features.js', 'javascript'),
                ('/features.css', 'text/css'),
                ('/experience.js', 'javascript'),
                ('/experience.css', 'text/css'),
                ('/suncalc.js', 'javascript'),
                ('/astronomy.js', 'javascript'),
                ('/api/health', 'application/json'),
            ):
                with self.subTest(path=path), urlopen(base + path, timeout=5) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn(mime, response.headers['Content-Type'])
                    self.assertTrue(response.read())
        finally:
            server.shutdown()
            server.server_close()
            worker.join(timeout=5)
