# WeatherGPT — complete local hackathon project

Render website: https://weathergpt-7jyp.onrender.com. Deployment details: `DEPLOYMENT.md`. VS Code presentation and Docker instructions: `PRESENTATION.md`. Render runs independently of your laptop. Free instances sleep after 15 minutes without traffic and wake on the next visit, usually in about a minute.

Weather intelligence for India, Problem Statement 26068. Python 3.10+ backend with a responsive HTML/CSS/JavaScript frontend. No third-party Python packages required.

## Open in VS Code

1. Extract the ZIP and open its **WeatherGPT** folder in VS Code.
2. Install Python 3.10+ and the recommended Python/Debugger extensions.
3. Copy `.env.example` to `.env` and add your OpenAI API key for AI chat. Never commit or share `.env`.
4. Run `python app.py` (or `py app.py` on Windows), or select **Run WeatherGPT** in Run and Debug.
5. Open http://127.0.0.1:8000. Stop with Ctrl+C.

`start.ps1` can also locate Python on Windows. Weather, models, official alerts, climate and deterministic summaries work without an OpenAI key. All live data needs internet access. Free Open-Meteo endpoints are subject to noncommercial terms and request limits.

## Feature coverage

| Area | Implemented |
|---|---|
| Current weather | Current model estimates, timestamp/timezone, hourly chart, seven-day outlook, CSV; 10-minute cache and visible-tab refresh |
| Natural language | OpenAI Responses chat grounded in server-fetched facts, six-message context, selected location/model and advisory profile |
| NWP | Explicit NOAA GFS Global and DWD ICON Global selection and side-by-side daily comparison, plus automatic best-match; provider-served model output, not locally run simulations |
| Official alerts | NDMA location-based issued CAP warnings, issuer/severity/certainty/area/expiry, update/cancellation handling, original XML link, unavailable/partial states |
| Dissemination | Up to five saved locations per browser, 2-minute polling, opt-in desktop notifications, expiry checks and version deduplication |
| Location/advice | City/state selection, optional browser geolocation, general/farming/travel/outdoor-work AI advice profiles |
| Languages | English plus Hindi, Punjabi, Bengali, Marathi, Gujarati, Tamil, Telugu, Kannada, Malayalam; AI answers, localized fallback summaries and primary UI labels |
| Climate | ERA5 historical daily analysis, annual temperature/precipitation trends, 1991–2020 baseline, anomalies, coverage, chart/table |
| Voice | User-initiated browser speech recognition into editable text, read-aloud in an installed matching voice, stop and clear unsupported/denied states |
| Maps | Official Windy embed, six layer shortcuts, fullscreen, pan/zoom, forecast playback and location synchronization |

WRF is not integrated or run locally. The NWP requirement is implemented through GFS and ICON. Model comparisons show disagreement, not accuracy rankings or calibrated forecast confidence.

## Demo walkthrough

1. Select a city; switch from automatic to **NOAA GFS Global** and open **Compare GFS / ICON**.
2. Ask about tomorrow in chat. Select Punjabi/Hindi or another supported language and repeat.
3. Click **Speak**, review the transcript, then send. Click **Read answer** for speech output.
4. Open **Official alerts**. Show source, expiry and issuer instructions; absence of alerts is not an all-clear.
5. Click **Watch this location**, then **Enable browser notifications**. Notification permission is controlled by the browser.
6. Open **Climate trends**, select 1991 through last complete year, and run the analysis.
7. Open the dashboard map preview to explore layers and forecast time.

## Important operating limits

- **Notifications require this app to stay open and the device awake.** Browsers may throttle background tabs. There is no closed-browser Web Push, SMS, WhatsApp or email service. Those require an always-on deployment and delivery credentials. This prototype is not a guaranteed emergency-delivery channel.
- Voice recognition availability and language support depend on the browser/service; use Chrome/Edge where supported. Recognition may send audio to the browser vendor. Microphone capture starts only after pressing Speak and granting permission. No audio is stored by this app. Transcripts are not auto-sent. A matching installed/system voice is required for read-aloud. Physical microphone/speaker performance and accent accuracy need device/user testing.
- Primary controls are localized. Provider maps, original CAP wording, technical explanations and some secondary labels remain in their source/English language. Language output has not undergone native-speaker review for all languages.
- Current weather is model output, not a live station observation. GFS/ICON and the Windy map can use different valid times or models.
- Forecast-derived risk indicators are explicitly separate from issued CAP alerts. The app thresholds are demonstrator heuristics, not IMD definitions. Agricultural advice is general planning assistance, not a crop-treatment prescription.
- NDMA's public location endpoint selects alerts within a 20 km radius. API availability/coverage is external. CAP is fetched over HTTPS with ETag revalidation. XML signatures are not independently verified. Missing/failed CAP details produce partial status. Expired, non-Actual and non-Public alerts are not shown; cancellations and referenced superseded messages are suppressed in each retrieved batch. This is not a complete historical alert archive.
- The local server is for development. Public deployment needs HTTPS, a production server, rate limits, spending controls, monitoring and operational review. It currently binds only to 127.0.0.1.

## Climate calculation

Requests a consistent **ERA5** dataset through the Open-Meteo archive endpoint, including the selected years and the entire 1991–2020 baseline. Only complete calendar years contribute annual temperature means or precipitation totals. All 30 complete baseline years are required for each variable's normal/anomaly. Missing coverage is displayed; precipitation is never filled with zero.

Trend = ordinary-least-squares slope over complete annual values, multiplied by ten (°C/decade or mm/decade). At least 10 complete years are needed to display it; use at least 30 for climate interpretation. R² is goodness of linear fit, not a probability or attribution claim. No significance test or causal claim is made. This is historical local reanalysis, not future climate projections.

## AI configuration and privacy

`.env` beside `app.py` may contain:

```text
OPENAI_API_KEY=your-key
OPENAI_MODEL=gpt-4.1-mini
```

Local `.env` settings override inherited variables; restart after edits. The downloadable ZIP excludes the real `.env`.

AI requests send the selected place, model weather, question, recent chat messages, advisory profile and official warnings when requested to OpenAI (`store=false`). Keys stay on the server. Chat lives in browser memory. Saved language, watched locations and notification deduplication records use browser localStorage. Clear browser site data to erase those preferences.

Without an AI key, supported English/Hindi intents have template answers; other supported languages receive a localized weather summary. This fallback is not a general-purpose multilingual reasoning model. AI failures are labelled and fall back to data summaries. Never treat LLM advice as authoritative warnings.

## Files

- `app.py`: local HTTP server, provider calls/cache, forecast/history and AI chat.
- `intelligence.py`: model comparison, CAP alerts/ETags, climate statistics and language summaries.
- `static/index.html`, `style.css`, `app.js`: dashboard and chat.
- `static/maps.js`, `maps.css`: expanded map integration.
- `static/features.js`, `features.css`: languages, voice, notifications, model comparison and climate UI.
- `tests/`: backend tests using deterministic fixtures/mocks.
- `.vscode/`: VS Code debug launch and extension recommendations.
- `VERIFICATION.md`: checks performed and their limitations.

## API routes

- `GET /api/health`
- `GET /api/locations?q=Jodhpur`
- `GET /api/weather?latitude=26.24&longitude=73.02&model=gfs_global`
- `GET /api/models?latitude=26.24&longitude=73.02`
- `GET /api/alerts?latitude=26.24&longitude=73.02`
- `GET /api/history?latitude=26.24&longitude=73.02&start=2024-01-01&end=2024-01-31`
- `GET /api/climate?latitude=26.24&longitude=73.02&start_year=1991&end_year=2025`
- `GET /api/languages`
- `POST /api/chat`: JSON question, location, language, model, profile, optional messages.

## Tests

```powershell
python -m unittest discover -s tests -v
```

## Sources

### Forecast availability

Automatic best match uses Open-Meteo first. If it is unreachable or rate-limited,
the server uses the independent MET Norway Locationforecast API, cached for 30
minutes. HTTP 429 responses trigger a provider cooldown that respects Retry-After.
Explicit GFS/ICON selections are never silently replaced with another model.

Backup forecasts are clearly attributed to MET Norway (CC BY 4.0). Their dates
and times are UTC; daily temperature ranges come from available forecast samples,
and today's range may cover only the remaining day. Missing feels-like, rain
probability, gusts and incomplete daily rain totals stay unavailable rather than
being filled with zero. Chat and CSV use the same server-normalized forecast.

- Independent forecast: https://api.met.no/weatherapi/locationforecast/2.0/documentation
- MET Norway attribution and license: https://api.met.no/doc/License

- Forecast/model data: https://open-meteo.com/en/docs and https://open-meteo.com/en/docs/gfs-api
- Historical ERA5: https://open-meteo.com/en/docs/historical-weather-api
- NDMA official service: https://sachet.ndma.gov.in/
- CAP integration/ETags: https://sachet.ndma.gov.in/docs/Integration_Guide_For_Agencies.pdf
- IMD warnings: https://mausam.imd.gov.in/responsive/districtWiseWarningGIS.php?day=1
- Map embed: https://embed.windy.com/config/map
- Browser voice capabilities: https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API
- Optional OpenAI: https://developers.openai.com/api/reference/cli/resources/responses/methods/create

Weather data by Open-Meteo, CC BY 4.0. Original map and alert provider attribution is preserved. Review current provider terms before public/commercial use.

## Simple and advanced views

Simple overview is the default and retains weather, forecast, official alerts, voice and chat. Advanced info reveals models, maps, charts, climate and history. The choice is remembered per browser without clearing your city or chat.
