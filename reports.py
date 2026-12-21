"""User-initiated WeatherGPT response reports."""
import secrets
import time
from contextlib import contextmanager
import state


@contextmanager
def database():
    with state.database('reports') as db:
        db.execute('CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, created DOUBLE PRECISION, answer TEXT, note TEXT)')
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


def remove(reference):
    if not isinstance(reference, str) or len(reference) != 16:
        raise ValueError('Invalid report reference.')
    with database() as db:
        return db.execute('DELETE FROM reports WHERE id=?', (reference,)).rowcount == 1
