# Verification — 18 September 2026

## Public demo follow-up

- 30 backend tests passed, including the public request limiter and durable daily AI allowance.
- Public HTTPS page, seven-day forecast and AI chat passed a browser check with no JavaScript page errors.
- HTTPS same-origin chat accepted; unrelated Origin rejected with 403. `.env` returned 404; traversal attempt rejected.
- Cloudflare client was downloaded from the official release and its Windows Authenticode signature was valid for Cloudflare, Inc.
- Docker files are supplied for portability but the image has not been built or deployed here. The live deployment is a temporary tunnel.

## Live integration checks passed

- Current and seven-day Open-Meteo forecasts, city search and historical archive.
- Explicit GFS and ICON requests returned seven days; browser selection changed the displayed model and comparison table rendered both.
- Official NDMA location query returned active warnings for Jodhpur. CAP XML supplied issuer, severity, area, timestamps and instructions; the alert center rendered these real warnings.
- Climate: 35 annual records (1991–2025), all 30 baseline years, trend/anomaly computations and table/chart rendered for Mumbai/Jodhpur.
- OpenAI chat previously verified in English; new Punjabi weather question returned Punjabi text with the selected forecast model.
- Windy map, layer shortcuts, search/location sync and native forecast playback.

## Automated checks

- 27 Python tests passed: original forecast/chat tests plus model selection, languages, CAP validity/expiry/cancellation/ETag revalidation, unavailable/partial feeds, climate missingness and known linear trends.
- Browser flow passed: model selection/comparison, Punjabi labels/chat, official alert center, subscription creation/duplicate prevention/removal, climate chart/table, mobile overflow and no JavaScript page errors.
- Mocked browser capability tests passed: speech transcript and locale, transcript not auto-sent, read-aloud, missing-language voice message, notification dispatch/deduplication, saved subscription persistence/removal. These tests used synthetic alerts and fake browser adapters, not real OS notifications or microphone capture.
- Desktop climate/alert views and mobile layout screenshots inspected. Earlier forecast, CSV, historical view and provider-outage browser checks passed.

## Limits of verification

Physical microphone input, speech service/accent accuracy, actual system audio and desktop notification delivery were not tested. Browser/language support varies. Language quality requires native-speaker review. Feed availability and alert coverage cannot be guaranteed by these tests. No public hosting, load testing, SMS/closed-browser push or operational disaster-response certification is included.

The local API key is not included in the ZIP. Preview images are dated snapshots of live data, not current forecasts.
