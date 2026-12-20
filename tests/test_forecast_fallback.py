import io
import json
import sys
import unittest
from datetime import datetime, timedelta, timezone
from email.message import Message
from pathlib import Path
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app
import forecast_fallback
import intelligence
import met_data


def provider_data(now, step=1):
    start = now.replace(minute=0, second=0, microsecond=0)
    entries = []
    for hour in range(0, 8 * 24, step):
        at = start + timedelta(hours=hour)
        entries.append({'time': at.isoformat(), 'data': {
            'instant': {'details': {'air_temperature': 25 + hour % 6, 'relative_humidity': 70, 'wind_speed': 5}},
            f'next_{step}_hours': {'details': {'precipitation_amount': step}, 'summary': {'symbol_code': 'lightrain_day'}},
            'next_12_hours': {'details': {'precipitation_amount': 12}, 'summary': {'symbol_code': 'rain_day'}}}})
    return {'properties': {'timeseries': entries}, 'retrieved_at': now.isoformat()}


class FallbackForecastTests(unittest.TestCase):
    def setUp(self):
        app.CACHE.clear()
        app.PROVIDER_COOLDOWNS.clear()
        self.now = datetime(2026, 9, 19, 12, 15, tzinfo=timezone.utc)
        self.loc = {'latitude': 19.076, 'longitude': 72.8777}

    def tearDown(self):
        app.CACHE.clear()
        app.PROVIDER_COOLDOWNS.clear()

    def test_units_missing_values_and_attribution(self):
        result = forecast_fallback.normalize(provider_data(self.now), self.now)
        self.assertEqual(result['current']['wind_speed_10m'], 18)
        self.assertEqual(result['current']['weather_code'], 61)
        self.assertIsNone(result['current']['apparent_temperature'])
        self.assertIsNone(result['daily'][0]['precipitation_probability_max'])
        self.assertIsNone(result['daily'][0]['wind_gusts_10m_max'])
        self.assertEqual(result['timezone'], 'UTC')
        self.assertEqual(result['provider'], 'MET Norway')
        self.assertEqual(len(result['daily']), 7)

    def test_rain_intervals_do_not_overlap_and_partial_days_are_not_zero(self):
        result = forecast_fallback.normalize(provider_data(self.now), self.now)
        self.assertIsNone(result['daily'][0]['precipitation_sum'])
        self.assertEqual(result['daily'][1]['precipitation_sum'], 24)
        self.assertEqual(result['current']['precipitation'], 1)

    def test_six_hour_rain_is_not_mislabeled_as_current_hour(self):
        result = forecast_fallback.normalize(provider_data(self.now, step=6), self.now)
        self.assertIsNone(result['current']['precipitation'])
        self.assertEqual(result['daily'][1]['precipitation_sum'], 24)

    def test_missing_rain_prevents_a_complete_daily_total(self):
        raw = provider_data(self.now)
        raw['properties']['timeseries'][15]['data']['next_1_hours']['details'] = {}
        result = forecast_fallback.normalize(raw, self.now)
        self.assertIsNone(result['daily'][1]['precipitation_sum'])

    def test_stale_or_short_forecast_is_rejected(self):
        with self.assertRaises(ValueError):
            forecast_fallback.normalize(provider_data(self.now), self.now + timedelta(days=10))
        raw = provider_data(self.now)
        raw['properties']['timeseries'] = raw['properties']['timeseries'][:24]
        with self.assertRaises(ValueError):
            forecast_fallback.normalize(raw, self.now)

    def test_primary_uses_only_met_norway(self):
        with patch.object(met_data, 'locationforecast',return_value=provider_data(datetime.now(timezone.utc))) as provider:
            result = app.weather(self.loc)
        self.assertFalse(result['is_fallback'])
        self.assertIn('risks', result)
        self.assertEqual(result['provider'],'MET Norway')
        provider.assert_called_once_with(19.076,72.8777)

    def test_other_models_are_explicitly_disabled(self):
        for model in ('gfs_global','icon_global'):
            with patch.object(met_data,'locationforecast') as provider:
                with self.assertRaisesRegex(ValueError, 'MET Norway'):
                    app.weather({**self.loc,'model':model})
                provider.assert_not_called()

    def test_failed_met_returns_honest_error(self):
        with patch.object(met_data,'locationforecast',side_effect=met_data.Unavailable('Offline')):
            with self.assertRaisesRegex(app.ServiceError,'MET Norway forecast'):
                app.weather(self.loc)

    def test_primary_recovers_after_cooldown(self):
        app.PROVIDER_COOLDOWNS['api.open-meteo.com'] = app.time.monotonic() - 1
        response = MagicMock()
        response.__enter__.return_value = io.StringIO('{"ok": true}')
        with patch.object(app, 'urlopen', return_value=response) as fetch:
            self.assertEqual(app.fetch('https://api.open-meteo.com/v1/forecast'), {'ok': True})
        self.assertEqual(fetch.call_count, 1)

    def test_chat_uses_actual_provider_in_each_language(self):
        result = forecast_fallback.normalize(provider_data(self.now), self.now)
        result['risks'] = []
        for language in ('en', 'hi', 'pa'):
            answer = app.fallback('weather tomorrow', result, language, 'Mumbai')
            self.assertIn('MET Norway', answer)
            self.assertIn('UTC', answer)


if __name__ == '__main__':
    unittest.main()
