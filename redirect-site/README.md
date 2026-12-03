# Redirect site for the retired host

`learn-hanverse.netlify.app` is a **separate Netlify site**. The main site's
`_redirects` never receives its requests, so the redirect has to be deployed
to that site itself. This folder is that deploy.

## What it does

Every path 301s to `https://hanverse.netlify.app` with the path and query
preserved:

| Request | Response |
|---|---|
| `/` | `301 → https://hanverse.netlify.app/` |
| `/learn` | `301 → https://hanverse.netlify.app/learn` |
| `/lesson/abc` | `301 → https://hanverse.netlify.app/lesson/abc` |
| `/dictionary?q=好` | `301 → https://hanverse.netlify.app/dictionary?q=好` |

`index.html` is a fallback for clients that ignore the redirect: a meta
refresh plus a `location.replace` that keeps the path.

## Deploy it

The site must be the one that owns the `learn-hanverse` subdomain.

**Option A — Netlify CLI**

```bash
npx netlify deploy --prod --dir=redirect-site --site=<learn-hanverse-site-id>
```

**Option B — Netlify UI**

1. Open the `learn-hanverse` site in Netlify.
2. Site configuration → Build & deploy → set **Publish directory** to
   `redirect-site` and **Build command** to empty.
3. Connect this repository, or drag `redirect-site/` onto the Deploys page.

## Verify

```bash
curl -sI https://learn-hanverse.netlify.app/learn | head -3
# HTTP/1.1 301 Moved Permanently
# Location: https://hanverse.netlify.app/learn
```

## If the site was deleted

A `netlify.app` subdomain belongs to exactly one site and cannot be aliased to
another. If the `learn-hanverse` site no longer exists, recreate it with that
exact name, then deploy this folder to it. Until then the subdomain returns
404 and no rule in this repository can change that.

## Test

```bash
node scripts/test-redirect-site.mjs
```
