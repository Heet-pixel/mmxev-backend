# MMxEV Frontend (static)

Plain HTML/CSS/JS, no build step. Deploy the contents of this folder as-is to **Cloudflare Pages**.
It talks to the separate `mmxev-backend` API.

## 1. Set the API URL
Open `config.js` and set `PROD_API` to your backend's HTTPS URL (e.g. `https://api.mmxev.com`).
On `localhost` it automatically uses `http://localhost:3000`.

## 2. Deploy to Cloudflare Pages
- Dashboard -> Workers & Pages -> Create -> Pages -> Upload assets (drag this folder), or connect a Git repo.
- Build command: *(none)*  |  Output directory: `/` (the folder root)
- Add your custom domain (e.g. `mmxev.com`).
- Then on the backend set `FRONTEND_ORIGIN=https://mmxev.com` (your exact Pages/custom origin).

## 3. Update domain references
`index.html`, `market-terminal.html`, `robots.txt` and `sitemap.xml` use `https://mmxev.com`. Replace it if your domain differs.

## Run locally
```
npx serve .          # or: python3 -m http.server 8080
```
Start the backend on port 3000 (`ALLOW_LOCALHOST` defaults to allowed), open http://localhost:8080 .
Note: `/market-terminal` and `/login` clean URLs work on Cloudflare Pages; with a plain local server open `market-terminal.html` / `login.html`, or use `npx serve .` which also supports clean URLs.

## Files
- `index.html`, `site.css`, `site.js`, `providers.js` - marketing site
- `market-terminal.html` + `terminal/` - Market Terminal (ES modules)
- `login.html`, `app.html`, `admin.html`, `privacy.html`, `member.css` - member area
- `config.js` - API base URL + request shim (cookies included, sign-out)
- `_headers`, `_redirects`, `robots.txt`, `sitemap.xml`, `404.html`
- `images/`, `vendor/` (Lightweight Charts), `terminal/vendor/` (GSAP)

## Notes
- Login uses cookies set by the API. Best on the same site (frontend `mmxev.com`, API `api.mmxev.com`).
- Page access is enforced by the API (every data call needs a session); the static pages themselves are public.
- Market Terminal has a TradingView CHART tab (loads TradingView's embed from their CDN).
