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

## Free hosting limits

- After 15 minutes without traffic, the service sleeps. The next visitor may
  wait about a minute while it wakes. This does not depend on your laptop.
- Render's free usage quotas apply; this is a hobby/demo service, with no uptime
  guarantee. See https://render.com/docs/free.
- Local server files and the SQLite AI-usage counter reset on redeploy, restart,
  or idle sleep. The counter is not a durable monthly spending limit on Render.
- The current backend has shared demo request limits: 60 ordinary API requests
  per minute and 20 climate/model-comparison requests per hour across visitors.

## AI chat

Weather and data-based chat work without an OpenAI key. For optional AI chat,
configure your own `OPENAI_API_KEY` as a secret environment variable in Render.
Never commit a key or `.env`. OpenAI usage is billed separately from hosting.
No local or agent runtime credentials should be copied into the deployment.

Browser notifications still require each visitor to keep the website open.
