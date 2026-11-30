# Deploying to Netlify

The repository is `mehdee-waseem/spotscholars`. Netlify builds it automatically from GitHub.

## First-time setup (5 minutes)

1. Log in at [app.netlify.com](https://app.netlify.com).
2. **Add new site → Import an existing project → GitHub**.
3. Pick **mehdee-waseem/spotscholars** (if it isn't listed, click *Configure the Netlify app on GitHub* and give it access to this repo).
4. Netlify reads `netlify.toml`, so the settings are already filled in:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
5. Click **Deploy**. After about a minute you get a URL like `random-name.netlify.app`.
6. **Site configuration → Change site name** → `spotscholars` gives you `spotscholars.netlify.app` (if it's free).

## Every update after that

```
edit files → git commit → git push   (or edit directly on github.com)
        ↓
Netlify sees the push → builds → site is live in ~1 minute
```

Check progress under **Deploys** in Netlify. If a build fails, open it and read the log — it names the file and line.

## Automatic refresh

Two scheduled functions run by themselves (Netlify → **Logs → Functions** shows each run):

- `refresh`: every 6 hours, reads the Erasmus+ sources again.
- `rebuild`: every Monday at 4:00 UTC, rebuilds the site. It needs a build hook, once:
  1. **Project configuration → Build & deploy → Build hooks → Add build hook**. Name `weekly`, branch `main`. Copy the link.
  2. **Project configuration → Environment variables → Add a variable**: key `NETLIFY_BUILD_HOOK`, value = the link.
  3. Deploy once more so the function can read it.

The link is a secret: anyone who has it can start a build. Never put it in the code.

## Contact form emails

The contact form uses Netlify Forms, which turns on automatically.

1. After the first deploy, open **Forms** in Netlify — you should see a form called `contact`. (If not, go to **Forms → Enable form detection** and redeploy.)
2. **Forms → Form notifications → Add notification → Email notification** → `spotscholars@gmail.com`.

Messages then arrive in your Gmail and are also listed in Netlify. The free plan includes 100 submissions per month.

## Custom domain (optional)

Buy a domain (e.g. `spotscholars.com`), then **Domain management → Add a domain** in Netlify and follow its DNS instructions. HTTPS is set up automatically.

## Check the API

After deploying, open `https://<your-site>.netlify.app/api/health` — you should see `{"ok":true,...}`.
