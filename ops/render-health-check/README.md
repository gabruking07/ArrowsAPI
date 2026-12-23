# Keep the free Arrows API warm

This Cloudflare Worker sends one request to the public Arrows liveness endpoint every 10 minutes. It uses one Cron Trigger on Workers Free and needs no secrets, public Worker URL, or Android update. [Cloudflare Worker limits](https://developers.cloudflare.com/workers/platform/limits/)

For Firestore setup, Play Games, purchase pause and Android release steps, see the [Arrows deployment guide](../../docs/render-free-deployment.md).

Render starts its idle timer after each request. A continuously running service uses 720 hours in a 30-day month or 744 in a 31-day month. Check **Render → Billing → Monthly Included Usage** before enabling this Worker because all free services in the workspace share 750 hours. If the workspace uses its allowance, Render suspends the free services until the next month. [Render free instance hours](https://render.com/docs/free#free-instance-hours)

From the Arrows repository root, sign in to the Cloudflare account that will own the Worker and deploy it with Wrangler.

```powershell
Set-Location ops/render-health-check
npx.cmd wrangler login
npx.cmd wrangler deploy
```

In Cloudflare, open **Workers & Pages → arrows-api-health-check → Settings → Trigger Events → View events**. Check for successful scheduled invocations. A new schedule can take up to 15 minutes to propagate, and events can take up to 30 minutes to appear. To turn off the schedule, set `triggers.crons` to an empty array in `wrangler.jsonc` and deploy again. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
