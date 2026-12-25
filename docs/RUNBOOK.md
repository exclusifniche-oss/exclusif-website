# Exclusif storefront — Operations Runbook

The live shop is **https://exclusifniche.co.tz** (and `www.exclusifniche.co.tz`),
on the Netpoa cPanel host `r7.netpoaservers.com`, served by Phusion Passenger
through `app.js`. The account refuses SSH, so — exactly like the Zurie shop —
GitHub builds the site and the server pulls the build and installs it itself.

| Thing                | Where                                                     |
| -------------------- | --------------------------------------------------------- |
| Server checkout      | `~/exclusifniche.co.tz_frontend`                          |
| Puller (cron runs)   | `~/bin/exclusif-pull-deploy.sh`                           |
| Puller state + lock  | `~/.exclusif-deploy/` (`last-ok`, `last-failed`, locks)   |
| Puller log           | `~/logs/exclusif-pull-deploy.log`                         |
| Build branch         | `deploy-build` (orphan, replaced on every publish)        |
| Health check         | `GET https://exclusifniche.co.tz/api/health` → 200        |
| Backend              | HawiliERP (`https://api.hawili.co.tz`), business "Exclusif Niche" |

## How a deploy happens

1. A push to `main` runs **CI** (`.github/workflows/ci.yml`): typecheck,
   lint, unit tests and the swap tests (`scripts/test-swap.sh`).
2. On a green CI run, **Deploy (storefront)** (`.github/workflows/deploy.yml`)
   builds that exact commit with the shop's `NEXT_PUBLIC_*` settings (the
   repo variable `STOREFRONT_PUBLIC_ENV`) and force-pushes three files to
   `deploy-build`: `exclusif-build.tgz`, `public-env.sha256`, `manifest.json`.
3. Every five minutes cron runs `~/bin/exclusif-pull-deploy.sh`. When
   `deploy-build` has a commit it has not installed or refused, it checks:
   - the manifest's commit is on `origin/main`;
   - the server's `.env.production` + `.env.local` `NEXT_PUBLIC_` lines
     fingerprint to the same `public-env.sha256`;
   - the tarball was built from that commit.

   Then it runs `./deploy.sh` with the build, which checks out the commit,
   unpacks, swaps `.next` in (`scripts/swap-build.sh`), restarts Passenger,
   health-checks, and rolls back if the new build does not serve.

A refused commit is not retried until a newer one is published or you pass
`--force`. `./deploy.sh` run by hand refuses to build on the server (the 2 GB
memory quota SIGKILLs builds); `DEPLOY_ALLOW_SERVER_BUILD=1 ./deploy.sh` does
it on purpose.

## One-time setup

### 1. GitHub (repo `exclusifniche-oss/exclusif-website`)

- **Settings → Actions → General**: Actions allowed; Workflow permissions
  "Read and write" (the deploy job pushes `deploy-build` with `GITHUB_TOKEN`).
- **Settings → Secrets and variables → Actions → Variables** → new variable
  `STOREFRONT_PUBLIC_ENV` (a variable, not a secret — these values are in the
  browser bundle anyway):

  ```
  NEXT_PUBLIC_API_ORIGIN=https://api.hawili.co.tz
  NEXT_PUBLIC_SITE_URL=https://exclusifniche.co.tz
  ```

  plus any other `NEXT_PUBLIC_` line the server's env files hold
  (`NEXT_PUBLIC_GA4_ID=G-…`, `NEXT_PUBLIC_META_PIXEL_ID=…` — each loads only
  after a visitor accepts it in the cookie banner). It must match the server
  **exactly** (step 3).

### 2. cPanel: the app and the checkout

cPanel → **Terminal** (the repo is public, so plain https — no deploy key):

```bash
git clone https://github.com/exclusifniche-oss/exclusif-website.git ~/exclusifniche.co.tz_frontend
```

cPanel → **Setup Node.js App** → Create:

- Node.js version: the one in `.nvmrc` (22.x)
- Application mode: Production
- Application root: `exclusifniche.co.tz_frontend`
- Application URL: `exclusifniche.co.tz` (add `www.exclusifniche.co.tz` too,
  as an alias/redirect in cPanel → Domains)
- Application startup file: `app.js`

Then **Run NPM Install** once in that screen: it creates the CloudLinux
`node_modules` symlink into `~/nodevenv/exclusifniche.co.tz_frontend/…`.
Never replace that symlink with a real folder (see "node_modules" below).

### 3. The server's env file

`~/exclusifniche.co.tz_frontend/.env.local` (never committed):

```
NEXT_PUBLIC_API_ORIGIN=https://api.hawili.co.tz
NEXT_PUBLIC_SITE_URL=https://exclusifniche.co.tz
BFF_STATEFUL_ORIGIN=https://exclusifniche.co.tz
BFF_LEGACY_COOKIE_DOMAIN=
```

Add `STOREFRONT_REVALIDATE_SECRET=` with the SAME value as the backend's
`.env` (Lightsail). Hawili then posts to `/api/revalidate` whenever a
product, price, stock level, category, delivery zone or setting changes,
and the shop shows it within seconds. Without it that route answers 401
and changes still show, only later: settings within 30 seconds, the
catalogue within a minute. Restart the app after adding it.

`BFF_SESSION_SECRET` is generated into it by the first `./deploy.sh` and
kept (`chmod 600`). The `NEXT_PUBLIC_` lines here and in
`STOREFRONT_PUBLIC_ENV` must be the same — otherwise every deploy stops with
"the build's public settings do not match this server's". Change both in the
same sitting.

### 4. The puller and its cron

```bash
cd ~/exclusifniche.co.tz_frontend && bash scripts/install-pull-deploy.sh
```

It installs `~/bin/exclusif-pull-deploy.sh`, creates `~/.exclusif-deploy`
and `~/logs`, and prints the cron line. Add it in cPanel → **Cron Jobs**:

```
*/5 * * * * /bin/bash -lc "$HOME/bin/exclusif-pull-deploy.sh" >/dev/null 2>&1
```

If this account also runs the Zurie shop, both pullers live side by side:
different scripts, state folders, locks and logs. Exclusif's `deploy.sh`
only ever uses its own `~/nodevenv/exclusifniche.co.tz_frontend` venv.

Re-run the installer after any change to `scripts/pull-deploy.sh` — cron
runs the copy in `~/bin`, and deploys never update it.

### 5. HawiliERP

The backend (`hawili_backend`) knows the shop by the business's own domain:
"Exclusif Niche" has `exclusifniche.co.tz` (set by a migration, or by hand in
HAWILI Platform → the business → Domain), and `www.exclusifniche.co.tz`
matches it too. Both hosts are Sanctum-stateful and CORS origins from
`config/storefront_hosts.php`, whatever the server's `.env` lists — nothing to
edit there. The business must have the online store (`storefront` module)
switched on, or every page answers "No storefront is configured".

### 6. First deploy

Run **Actions → Deploy (storefront) → Run workflow**, wait for
"Published … to deploy-build", then in the Terminal:

```bash
~/bin/exclusif-pull-deploy.sh --status    # what it knows
~/bin/exclusif-pull-deploy.sh --dry-run   # every check, no deploy
~/bin/exclusif-pull-deploy.sh --force     # the real thing
```

It ends with `Deploy complete. Now at <sha> …` in
`~/logs/exclusif-pull-deploy.log`.

## Everyday

| Want to…                       | Do                                                         |
| ------------------------------ | ---------------------------------------------------------- |
| Deploy                         | push to `main`; live within ~5 min of the build publishing |
| Retry a refused build          | `~/bin/exclusif-pull-deploy.sh --force`                    |
| See what happened              | `tail -100 ~/logs/exclusif-pull-deploy.log`                |
| Roll back                      | revert on `main` and push (a new build goes out)           |
| Change a `NEXT_PUBLIC_` value  | server `.env.local` AND `STOREFRONT_PUBLIC_ENV`, then re-run the Deploy workflow |

## node_modules (CloudLinux)

The app root's `node_modules` must stay a **symlink** into the selector's
venv; Passenger refuses to boot a real folder there. `deploy.sh` stops
before restarting if it ever finds one. To repair:
`bash scripts/repair-node-modules.sh` (moves the folder aside, restores the
symlink, reinstalls, verifies, and rolls back on failure).

## Health and logs

`/api/health` answers `{ status: "ok" }` once the process serves; it does
not call the backend. The app's own output is in cPanel → Setup Node.js App
(the app's log); deploys are in `~/logs/exclusif-pull-deploy.log`.
