"""Exercise the packaged website so missing frontend files fail the build."""
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.request import urlopen

from app import Handler


class DeploymentTests(unittest.TestCase):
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
