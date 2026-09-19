# Present WeatherGPT from VS Code

## Local presentation

1. Extract the ZIP and open the **WeatherGPT** folder in VS Code.
2. Install Python 3.10+ and the recommended Python extensions.
3. Copy `.env.example` to `.env` and put your own API key there. The project works in data-answer mode without a key.
4. In the VS Code terminal run `python app.py` (or `py app.py`).
5. Open http://127.0.0.1:8000. Alternatively press F5 and select **Run WeatherGPT**.

## Public presentation link

The provided public URL is a temporary Cloudflare Quick Tunnel to this computer, not an always-on hosted service. Keep the backend, tunnel, internet connection and computer awake. Stopping/restarting the tunnel invalidates the old URL and normally creates a new one. Quick Tunnels have no uptime guarantee.

To make a fresh public demo link yourself:

1. Install Cloudflare's official `cloudflared` client: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/
2. In a VS Code PowerShell terminal run `./start-public.ps1`.
3. In a second terminal run `cloudflared tunnel --url http://127.0.0.1:8001`.
4. Share the HTTPS URL printed by cloudflared. Keep both terminals running. Stop both with Ctrl+C after presenting.

The public mode allows 100 AI attempts per UTC day shared by visitors; after that chat uses its data-based fallback. Requests are globally limited to 60 per minute; model-comparison/climate requests are limited to 20 per hour. These are demo limits, not a replacement for production access control. The AI allowance is stored in `.local/usage.sqlite3`; do not expose or commit this directory. Do not run multiple public app copies against different state directories to enforce one combined budget.

## Deploying independently of your computer

The Dockerfile packages the same complete Python application for a container host. Configure an HTTPS domain/reverse proxy and inject `OPENAI_API_KEY` through the host's secret settings. Do not copy `.env` into the image. Use one instance and persistent storage for `/app/.local` if you rely on the shared AI allowance. `PORT` may be overridden by the host. The included standard-library server is intended for a small hackathon demo; an operational disaster service needs a production server, ingress controls, monitoring and delivery guarantees.

```sh
docker build -t weathergpt .
docker run --rm -p 8000:8000 --env-file .env -v weathergpt-state:/app/.local weathergpt
```

A permanent deployment still needs a container-hosting account/project. No permanent host was provisioned by the temporary demo link.

## Suggested demo sequence

1. Search Jalandhar and show its current/seven-day outlook.
2. Open the map, switch temperature/wind/rain, and play the timeline.
3. Switch to GFS and compare it with ICON.
4. Ask a question, switch to Punjabi/Hindi, then demonstrate voice if the browser supports it.
5. Open Official alerts; explain the issuer, expiry and availability status.
6. Show a 1991–2025 climate analysis and its baseline/anomaly chart.

All source, tests, configuration templates and VS Code launch files are included. The private API key is intentionally not included.
