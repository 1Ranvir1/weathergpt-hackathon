"""Small single-process demo limits. Public demos share a durable AI allowance."""
import os
import threading
import time
from collections import deque
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import state

LOCK=threading.Lock()
REQUESTS={}

def enabled():
    return os.environ.get('PUBLIC_MODE')=='1'

def allow_request(path):
    if not enabled() or not path.startswith('/api/') or path=='/api/health':return True
    key='heavy' if path in ('/api/climate','/api/models') else 'api'
    period,limit=(3600,20) if key=='heavy' else (60,60)
    now=time.monotonic()
    with LOCK:
        q=REQUESTS.setdefault(key,deque())
        while q and now-q[0]>=period:q.popleft()
        if len(q)>=limit:return False
        q.append(now)
    return True

@contextmanager
def usage_database():
    with state.database('usage') as db:
        db.execute('CREATE TABLE IF NOT EXISTS usage(day TEXT PRIMARY KEY, calls INTEGER NOT NULL)')
        db.execute('DELETE FROM usage WHERE day < ?', ((datetime.now(timezone.utc).date()-timedelta(days=30)).isoformat(),))
        yield db

def claim_ai_request():
    if not enabled():return True
    limit=int(os.environ.get('PUBLIC_AI_DAILY_LIMIT','100'))
    today=datetime.now(timezone.utc).date().isoformat()
    with usage_database() as db:
        db.execute('INSERT INTO usage VALUES (?,0) ON CONFLICT(day) DO NOTHING',(today,))
        used=db.execute('SELECT calls FROM usage WHERE day=?',(today,)).fetchone()[0]
        if used>=limit:return False
        db.execute('UPDATE usage SET calls=calls+1 WHERE day=?',(today,))
        return True

def allow_map():
    # Separate global cap: one view fetches at most nine forecast coordinates.
    now = time.monotonic()
    with LOCK:
        q = REQUESTS.setdefault('regional_map',deque())
        while q and now-q[0]>=60:
            q.popleft()
        if len(q)>=10:
            return False
        q.append(now)
        return True
