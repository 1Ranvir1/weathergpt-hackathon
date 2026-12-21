"""User-initiated WeatherGPT response reports."""
import os
import secrets
import sqlite3
import time
from contextlib import closing, contextmanager
from pathlib import Path


@contextmanager
def database():
    folder = Path(os.getenv('WEATHERGPT_STATE_DIR', str(Path(__file__).parent / '.local')))
    folder.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(folder / 'reports.sqlite3', timeout=10)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, created REAL, answer TEXT, note TEXT)')
        db.execute('DELETE FROM reports WHERE created < ?', (time.time() - 90 * 86400,))
        yield db


def create(body):
    answer, note = body.get('answer'), body.get('note', '')
    if not isinstance(answer, str) or not 1 <= len(answer.strip()) <= 6000:
        raise ValueError('A response is required (up to 6000 characters).')
    if not isinstance(note, str) or len(note) > 500:
        raise ValueError('Notes must be at most 500 characters.')
    reference = secrets.token_urlsafe(12)
    with database() as db:
        if db.execute('SELECT COUNT(*) FROM reports WHERE created > ?', (time.time() - 60,)).fetchone()[0] >= 10:
            raise CapacityError()
        if db.execute('SELECT COUNT(*) FROM reports').fetchone()[0] >= 5000:
            raise CapacityError()
        db.execute('INSERT INTO reports VALUES (?, ?, ?, ?)', (reference, time.time(), answer.strip(), note.strip()))
    return {'reference': reference}


class CapacityError(Exception):
    pass


def recent():
    with database() as db:
        rows = db.execute('SELECT id, created, answer, note FROM reports ORDER BY created DESC LIMIT 100').fetchall()
    return [dict(zip(('reference', 'created', 'answer', 'note'), row)) for row in rows]
