"""Shared transactional storage for quotas, reports and the AI budget."""
import os
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

LOCK_IDS = {'membership': 8204101, 'reports': 8204102, 'usage': 8204103}


def persistent():
    return bool(os.getenv('WEATHERGPT_DATABASE_URL'))


class Unavailable(OSError):
    pass


class PostgresDatabase:
    def __init__(self, connection):
        self.connection = connection

    def execute(self, query, parameters=()):
        return self.connection.execute(query.replace('?', '%s'), parameters)


@contextmanager
def database(namespace):
    if persistent():
        import psycopg
        import certifi
        try:
            with psycopg.connect(os.environ['WEATHERGPT_DATABASE_URL'], connect_timeout=12,
                                 sslmode='verify-full', sslrootcert=certifi.where()) as connection:
                connection.execute('SELECT pg_advisory_xact_lock(%s)', (LOCK_IDS[namespace],))
                yield PostgresDatabase(connection)
        except psycopg.Error:
            # Connection errors may contain private host or role details.
            raise Unavailable('Persistent database temporarily unavailable.') from None
        return

    if os.getenv('WEATHERGPT_REQUIRE_PERSISTENT') == '1':
        raise Unavailable('Persistent database configuration required.')
    folder = Path(os.getenv('WEATHERGPT_STATE_DIR', str(Path(__file__).parent / '.local')))
    folder.mkdir(parents=True, exist_ok=True)
    filename = os.getenv('WEATHER_MEMBERSHIP_DB', str(folder / 'membership.sqlite3')) if namespace == 'membership' else folder / (namespace + '.sqlite3')
    with closing(sqlite3.connect(filename, timeout=10)) as connection, connection:
        connection.execute('BEGIN IMMEDIATE')
        yield connection
