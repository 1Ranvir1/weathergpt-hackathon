# App-style website — 25 September 2026

Implemented in static/experience.js and static/experience.css, loaded after the existing app integrations. The same Python API endpoints continue to handle all data.

- Chat-first layout with a persistent voice/text composer. Speech recognition submits a transcript when it finishes; unsupported browsers retain text input.
- Horizontally swipe Chat → seven-day forecast → Windy; keyboard users can focus the page region and use arrow keys. Sections are also reachable from the menu.
- Glass search, menu, settings and full-day panels. The header search icon hides when location search is open.
- Selected-location live clock; calculated sunrise/sunset and sun/moon paths; night-only moon-phase dial. Vendored SunCalc BSD license is included.
- Dawn, day, sunset and night colors; clouds, random rain, kites, wind, tiny planes and meteors. Reduced Motion freezes decorative movement.
- Existing alerts/subscriptions, climate/history, model comparison, languages, profiles, CSV export and read-aloud controls retained.

## Verification

Checked desktop and 390×844 mobile layouts in the browser. With isolated, explicitly labelled test fixtures, verified location disambiguation and selection, chat submission, seven forecast days with hourly detail, historical form navigation, language switching, selected-location night theme and moon dial. Confirmed the extra search icon hides. JavaScript syntax checks passed. Preview also used the production Content Security Policy; moon phases use stylesheet rules instead of blocked inline styles.

The fixture server is isolated in tests/preview_fixture.cjs and is never served by app.py. Run it only for UI verification: node tests/preview_fixture.cjs. Live API forwarding failed in this tool environment. Windows Application Control prevented launching the shell, and the available Python executable could not launch, so the Python test suite and live server could not be run here. The deployment test list now includes all new assets. Real microphone capture, actual geolocation permissions and live GPT/weather responses still need a final check in the deployed site. Windy successfully loaded its real map, layer data and timeline inside the browser.

## Deployment

Deploy app.py and the complete static directory together using the existing Render deployment process. The new files are explicitly included in app.py's static allowlist/readiness checks. No secrets or API keys were added. This task has not published a Render deployment. Original modified files are backed up under .local/website-before.

## Final regression checks

Simulated speech recognition sent exactly one question with the selected location and language. A forced forecast-card failure left chat usable; both Enter and the Send button submitted successfully. Error notices reserve layout space and are also visible inside open panels. Stopping recognition without a fresh transcript cannot send an old draft.

The connected GitHub account returned 404 for 1Ranvir1/weathergpt-hackathon, so publishing remains blocked on repository access. The updated files are staged in .render-deploy locally, with a deployment ZIP under dist. No remote commit or deployment was made.
