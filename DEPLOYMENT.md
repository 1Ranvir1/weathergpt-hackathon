# WeatherGPT on Render

Public URL: https://weathergpt-7jyp.onrender.com

Repository: https://github.com/1Ranvir1/weathergpt-hackathon

Render service: https://dashboard.render.com/web/srv-damm44sri2ms73drnrk0

The service uses Render's free Python instance in Singapore. Render runs the
backend and serves the frontend over HTTPS. Your laptop, local Python server,
and Cloudflare tunnel are not required.

## Updates

The deployment checkout is `.render-deploy` inside this local project. It is
connected to the existing private GitHub repository. Changes to files in the
parent project must be copied into that checkout before committing and pushing.
The public website does not require visitors to have access to the repository.

`render.yaml` defines the service. It runs the backend tests and verifies that
the HTML, CSS, and JavaScript assets are present and served before deployment.
Push changes to `main` to deploy automatically once the Blueprint is synced.
You can also use Render's **Manual Deploy > Deploy latest commit**.

Use **Deploy latest commit** to update or repair the site. **Rollback** restores
an older release; releases before `0bfb7d2` do not contain the frontend and must
not be used. Render also disables automatic deployments after a rollback.

Render probes `/` for readiness so a backend without its homepage cannot pass
the service health check. Both `/` and `/api/health` verify all seven frontend
assets. `/api/health` also identifies the deployed Git commit. Missing assets
return HTTP 503 instead of an unhandled exception and a proxy 502.

## Incident: 19 September 2026

The complete `0bfb7d2` release was live at 09:33 IST. Render recorded a manual
rollback at 09:39 to `6d210ba`, which went live at 09:41. That older release had
only a placeholder in `static`; its logs reported missing `static/index.html`.
Its old health endpoint nevertheless returned 200. Recovery deploys the latest
complete source, restores auto-deploy, and adds full frontend readiness checks
and regression tests for missing or empty assets. This outage was not caused
by the laptop being off or by free-tier idle sleep.

## Free hosting limits

- After 15 minutes without traffic, the service sleeps. The next visitor may
  wait about a minute while it wakes. This does not depend on your laptop.
- Render's free usage quotas apply; this is a hobby/demo service, with no uptime
  guarantee. See https://render.com/docs/free.
- Local server files and the SQLite AI-usage counter reset on redeploy, restart,
  or idle sleep. The counter is not a durable monthly spending limit on Render.
- The current backend has shared demo request limits: 60 ordinary API requests
  per minute and 20 climate/model-comparison requests per hour across visitors.

## Forecast provider recovery

Shared hosting can encounter Open-Meteo HTTP 429 responses even when the local
app works. Automatic best match now falls back server-side to MET Norway, with
provider attribution, caching and an Open-Meteo retry cooldown. No API key is
needed for the backup. The fallback applies to current/seven-day forecasts and
their chat summaries; explicit GFS/ICON, historical and climate requests still
require their original providers. `forecast_fallback.py` must be deployed with
the backend (and is included in the Docker copy list).

## AI chat

Weather and data-based chat work without an OpenAI key. For optional AI chat,
configure your own `OPENAI_API_KEY` as a secret environment variable in Render.
Never commit a key or `.env`. OpenAI usage is billed separately from hosting.
No local or agent runtime credentials should be copied into the deployment.

Browser notifications still require each visitor to keep the website open.


## Ember Home regional map and membership

WeatherGPT now retrieves current conditions, daily forecasts and the regional map from the MET Norway Locationforecast API. The built-in map uses public-domain Natural Earth 5.1.2 land, boundary-line and populated-place data. Search uses the local city catalogue; it does not call a third-party geocoder. The 48-hour display interpolates a bounded 3×3 grid of forecast samples rather than claiming street-level accuracy. No radar observations are shown.

- MET Norway forecasts: CC BY 4.0, https://docs.api.met.no/doc/TermsOfService.html
- Natural Earth geography: public domain, https://www.naturalearthdata.com/about/terms-of-use/
- Data assets are distilled from https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson
- Commercial-licence-dependent alternate model comparison, archive and climate endpoints are disabled pending a compatible replacement.
- The MET client caches provider responses (including Expires and Last-Modified), throttles requests, and makes conditional requests after expiry. The free Render instance cache is ephemeral between restarts.
- Keep WEATHER_MEMBERSHIP=0 and WEATHER_PLAY_VERIFY=0 during migration and local/internal-test preparation. Enable them only after the subscription and Google Publisher credentials are ready. A durable quota DB is required before public membership launch.
