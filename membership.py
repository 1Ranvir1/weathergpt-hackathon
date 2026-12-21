"""WeatherGPT daily quota and short-lived, Play-verified access."""
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing, contextmanager
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

SKU = 'dawn_shelf_weather'
PACKAGE = 'dev.gtos.launcher'
COOKIE = 'weather_session'
FREE_LIMIT = 2
TOKEN_TIMEOUT = 240

class VerificationUnavailable(Exception):
    pass

def enabled():
    return os.getenv('WEATHER_MEMBERSHIP') == '1'

def billing_ready():
    return bool(os.getenv('WEATHER_PLAY_VERIFY') == '1')

def valid_session(value):
    return bool(re.fullmatch(r'[A-Za-z0-9_-]{43}', value))

def new_session():
    return secrets.token_urlsafe(32)

def day():
    return datetime.now(timezone.utc).date().isoformat()

@contextmanager
def database():
    with closing(sqlite3.connect(os.environ['WEATHER_MEMBERSHIP_DB'], timeout=10)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS membership (session TEXT PRIMARY KEY, expiry REAL NOT NULL)')
        db.execute('CREATE TABLE IF NOT EXISTS quota (session TEXT, day TEXT, used INTEGER NOT NULL, PRIMARY KEY(session,day))')
        db.execute('DELETE FROM quota WHERE day < ?', ((datetime.now(timezone.utc).date()-timedelta(days=30)).isoformat(),))
        db.execute('DELETE FROM membership WHERE expiry < ?', (time.time()-7*86400,))
        db.commit()
        yield db

def forget(session):
    with database() as db:
        db.execute('DELETE FROM quota WHERE session=?', (session,))
        db.execute('DELETE FROM membership WHERE session=?', (session,))

def active(db, session):
    return db.execute('SELECT 1 FROM membership WHERE session=? AND expiry>?', (session,time.time())).fetchone() is not None

def status(session):
    if not enabled():
        return {'enabled':False,'premium':True,'remaining':None,'canSubscribe':False}
    with database() as db:
        premium = active(db,session)
        row = db.execute('SELECT used FROM quota WHERE session=? AND day=?',(session,day())).fetchone()
    return {'enabled':True,'premium':premium,'remaining':None if premium else max(0, FREE_LIMIT-(row[0] if row else 0)),
            'canSubscribe':billing_ready(),'reset':'00:00 UTC'}

def reserve(session):
    """A paid account doesn't reserve a free turn. None means quota exhausted."""
    with database() as db:
        db.execute('BEGIN IMMEDIATE')
        if active(db,session):
            return ''
        today = day()
        db.execute('INSERT OR IGNORE INTO quota VALUES (?,?,0)',(session,today))
        updated = db.execute('UPDATE quota SET used=used+1 WHERE session=? AND day=? AND used<?',
                             (session,today,FREE_LIMIT))
        return today if updated.rowcount else None

def refund(session, reservation):
    if reservation:
        with database() as db:
            db.execute('UPDATE quota SET used=MAX(0,used-1) WHERE session=? AND day=?',(session,reservation))

def entitled_until(payload, now):
    if payload.get('subscriptionState') not in {
        'SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'
    }:
        return 0
    expiries = [
        datetime.fromisoformat(item['expiryTime'].replace('Z','+00:00')).timestamp()
        for item in payload.get('lineItems',[])
        if item.get('productId') == SKU and item.get('expiryTime')
    ]
    expiry = max(expiries, default=0)
    return min(expiry,now+TOKEN_TIMEOUT) if expiry > now else 0

def publisher_session():
    import google.auth
    from google.auth.transport.requests import AuthorizedSession

    credentials, _ = google.auth.default(scopes=['https://www.googleapis.com/auth/androidpublisher'])
    return AuthorizedSession(credentials)

def verify(session, token):
    if not billing_ready():
        raise VerificationUnavailable()
    if not isinstance(token,str) or not re.fullmatch(r'[A-Za-z0-9._~+=/-]{10,4096}', token):
        raise ValueError('Invalid purchase token.')
    try:
        base = f'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PACKAGE}/purchases'
        with publisher_session() as client:
            response = client.get(f'{base}/subscriptionsv2/tokens/{quote(token,safe="")}',timeout=12)
            if response.status_code in (400,404,410):
                expiry = 0
            else:
                response.raise_for_status()
                purchase = response.json()
                expiry = entitled_until(purchase,time.time())
                if expiry and purchase.get('acknowledgementState') == 'ACKNOWLEDGEMENT_STATE_PENDING':
                    result = client.post(f'{base}/subscriptions/{SKU}/tokens/{quote(token,safe="")}:acknowledge',
                                         json={},timeout=12)
                    result.raise_for_status()
    except Exception:
        # HTTP errors can contain the purchase token in the URL.
        raise VerificationUnavailable() from None
    with database() as db:
        db.execute('INSERT INTO membership VALUES (?,?) ON CONFLICT(session) DO UPDATE SET expiry=excluded.expiry',
                   (session,expiry))
    return status(session)
