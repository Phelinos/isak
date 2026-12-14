# Isak — Personal Portfolio

Your complete writing portfolio, designed for GitHub + Vercel hosting with a Cloudflare D1 database. It uses HTML, CSS and JavaScript with a small Node.js server function. No framework, external account provider or Supabase is needed.

## What is included

- Homepage, Poems, Fiction, About Me, and light/dark themes
- One administrator account: the first successful account creation on a new database wins; registration is then closed
- An admin dashboard for poems, stories, drafts, deletions and biography
- Persistent content in D1, so adding/editing writing does not require redeploying
- One deletable sample poem and one deletable sample story
- Self-hosted typefaces and the homepage's monochrome photograph

This export uses a **new, empty database in your own Cloudflare account**. It does not copy your existing hosted account, drafts or writing. Copy any writing you wish to retain before moving, and create a new login on the new deployment.

## 1. Upload the website to GitHub

1. Extract the ZIP.
2. Create a new GitHub repository.
3. Upload the extracted contents (the files `package.json`, `vercel.json`, `README.md`, and the `api/`, `src/`, `public/`, `cloudflare/` and `scripts/` folders must be at the root of the repository).

Do not upload passwords, real secrets or your personal `.env` files. The included `.env.example` contains placeholders only.

## 2. Create the Cloudflare database and connector

Install Node.js 22 or later and npm on your computer. On Arch Linux, you can use `sudo pacman -S nodejs npm` if you don't already have them. Sign into your own Cloudflare account.

From the extracted project directory, run:

```sh
cd cloudflare
npx wrangler login
npx wrangler d1 create isak-portfolio
```

Copy the returned database ID into `cloudflare/wrangler.toml`, replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`. Do not change the `DB` binding name.

Create the database tables and deploy the small private connector:

```sh
npx wrangler d1 migrations apply isak-portfolio --remote
npx wrangler deploy
```

Copy the HTTPS workers.dev URL printed by Wrangler. Generate a random secret:

```sh
openssl rand -hex 32
```

Save that secret somewhere private. Set it on the Cloudflare Worker:

```sh
npx wrangler secret put D1_PROXY_TOKEN
```

Paste the generated secret when prompted. The connector rejects requests without this secret. It is never sent to the visitor's browser.

Cloudflare reference: https://developers.cloudflare.com/d1/cli-commands/

## 3. Deploy the website on Vercel

1. Open https://vercel.com/new and import the GitHub repository.
2. Use the repository root. Framework preset: Other. Output directory: `public`. No custom build command is necessary (the repository includes `vercel.json`).
3. In Environment Variables, add the following server-side values before deploying:

| Name | Value |
| --- | --- |
| `D1_PROXY_URL` | The HTTPS workers.dev URL from Step 2, without `/query` |
| `D1_PROXY_TOKEN` | The exact same secret you set on the Cloudflare Worker |
| `ADMIN_SETUP_CODE` (optional, strongly recommended) | A different long random secret, only you know |

Then deploy. If you add or change variables afterward, redeploy once for Vercel to load them. Do not prefix them with `NEXT_PUBLIC_` or put them in source files.

## 4. Create your administrator account

**Do not share the URL before setup.** Open the new Vercel site and go to `/login`. Enter your username and a unique password of at least 12 characters. If you configured `ADMIN_SETUP_CODE`, enter it too.

The first successful registration creates the only administrator account, and all future visitors will see a sign-in form rather than a registration form. The database enforces this with a single fixed administrator ID.

If you leave `ADMIN_SETUP_CODE` unset, anyone who discovers the URL before you can claim the administrator account. Using the optional setup code avoids this risk. After you create your account, it is no longer needed.

Your password is hashed server-side with salted PBKDF2-SHA256 (600,000 iterations). The site uses HTTPS on Vercel, secure HttpOnly session cookies, sign-out, and server-side permission checks. Rate limiting is included.

## 5. Manage content

Go to `/admin`, sign in, and choose Poems, Fiction or About Me. Publish, save drafts or delete content. Changes are stored in D1 and are immediately available on the next page request/refresh; no code commits or redeploys are needed.

You can delete both sample pieces from the dashboard. The database remembers that the samples were created, so they do not return.

## Testing and troubleshooting

Run `npm test` from the repository root with Node.js 22+ to test the database and registration logic against a local, in-memory SQLite database. Node 22 may print an experimental SQLite warning. The tests do not require access to Cloudflare or Vercel.

- If a dynamic page returns an error, check the D1 migrations, the Worker deployment, and the two matching proxy secrets.
- If the home page appears but the dynamic pages do not, confirm Vercel uses the included rewrites and the `public` output directory.
- Use the GitHub repository to back up the source code. Your actual writing is stored in D1, not GitHub. Back up D1 separately.
- This export was functionally tested locally; the actual Vercel/Cloudflare deployment must be configured in your own accounts.
