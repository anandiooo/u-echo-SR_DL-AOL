# Running echo behind nginx

nginx serves the built React app from `web/dist` and forwards `/api/*` to the FastAPI
process on `127.0.0.1:8000`. One origin, so no CORS and no API URL leaking into the UI.

```
browser :8080
  ├── /            web/dist (SPA fallback to index.html)
  ├── /api/*       127.0.0.1:8000/*   (prefix stripped)
  └── /tmp/*       403
```

## Prerequisites

- nginx for Windows: <https://nginx.org/en/download.html> (stable zip). Extract it to
  `C:\nginx` so `C:\nginx\nginx.exe` exists. Another location works: pass `-NginxHome`.
- Node 22.12+ and the usual `web/` dependencies.
- The `echo-env` conda env, ready to run the API.

## First run

```powershell
# 1. Build the frontend. .env.production sets VITE_API_URL=/api.
cd web
npm run build

# 2. Start the API (leave this terminal open).
conda activate echo-env
cd ..\api
python -m uvicorn main:app --host 127.0.0.1 --port 8000

# 3. Set the login nginx will ask for (once, and whenever you want to change it).
cd ..
.\deploy\set-password.ps1

# 4. Start nginx (another terminal, from the repo root).
.\deploy\start-nginx.ps1

# 5. Open the app and sign in as "echo".
Start-Process http://localhost:8080
```

`start-nginx.ps1` validates the config first, refuses to start if port 8080 is taken,
and reloads instead of starting a second copy. `set-password.ps1` writes
`deploy/.htpasswd` (gitignored) and reloads nginx. Without that file, nginx answers 500.

## Everyday commands

| Command | Effect |
|---|---|
| `.\deploy\start-nginx.ps1` | Start, or reload if already running |
| `.\deploy\start-nginx.ps1 reload` | Reload after editing `nginx.conf` |
| `.\deploy\start-nginx.ps1 status` | Show processes and whether 8080 is listening |
| `.\deploy\start-nginx.ps1 stop` | Graceful stop (`-s quit`) |
| `.\deploy\start-nginx.ps1 test` | `nginx -t` only |
| `.\deploy\start-nginx.ps1 restart` | Stop then start |
| `.\deploy\set-password.ps1` | Change the login (reloads nginx) |

Note: `web/` changes need `npm run build` again. nginx serves files, it does not watch.

## Smoke test

```powershell
# Replace <password> with the one set by set-password.ps1.
curl.exe -u echo:<password> http://localhost:8080/api/health    # API JSON, through the proxy
curl.exe -u echo:<password> -I http://localhost:8080/about      # 200 text/html (SPA fallback)
curl.exe -u echo:<password> -I http://localhost:8080/assets/... # 200, Cache-Control immutable
curl.exe -u echo:<password> -I http://localhost:8080/tmp/       # 403
curl.exe -I http://localhost:8080/about                         # 401 without credentials
```

Then run one enroll → generate → play → rate in the browser. Rating rows must still
land in `api/data/jobs.csv`.

## Login

nginx protects everything with HTTP basic auth, including `localhost:8080` and the
public URL. The username is `echo`; the password is whatever you set:

```powershell
.\deploy\set-password.ps1              # prompts, writes deploy/.htpasswd, reloads nginx
.\deploy\set-password.ps1 -User anand  # different username
```

Hashes are apr1 via OpenSSL (bundled with Git for Windows and `echo-env`); the script
falls back to `{SHA}` if OpenSSL is missing. `deploy/.htpasswd` is gitignored, so each
machine sets its own. Dev mode on :5173 is not protected.

## Security

The laptop is the only thing in front of the internet, so `nginx.conf` does the
guarding. No extra package or service is needed.

| Guard | Setting | Where |
|---|---|---|
| Login | one shared basic-auth user (`echo`) on the app and the API | `auth_basic` |
| Pages and assets | 20 r/s, burst 40, per client IP | `zone=page` |
| API (polling, audio, ratings) | 5 r/s, burst 10, per client IP | `zone=api` |
| Enroll and generate | 20 per minute, burst 3, per client IP | `zone=heavy` |
| Open connections | 20 per client IP | `limit_conn` |
| Upload size | 22 MB per request | `client_max_body_size` |
| Slow clients | 15 s for headers and body, 30 s to send | `*_timeout` |
| Verbs | GET, HEAD, POST, DELETE, OPTIONS only, others get 405 | server-level `if` |
| Cross-site POSTs | 403; browsers label them, page scripts cannot | `api-proxy.conf` |
| Headers | CSP, frame deny, no-referrer, mic-only permissions, HSTS on HTTPS | `security-headers.conf` |
| Version banner | `server_tokens off`, upstream `Server` header hidden | `nginx.conf` |

A limited request gets `429` with the same `{error:{code,message,action}}` shape as
the API (`code: rate_limited`), so the UI shows its own error card. Limits are
checked before the login, so an unauthenticated flood is stopped too.

Keep uvicorn on `--host 127.0.0.1` (as in "First run"). Anything that reaches
`:8000` directly skips every guard above.

Two extra files sit next to `nginx.conf`:

- `security-headers.conf` — headers every response carries. Included at the server
  level and again in `/assets/` and `/index.html`, because nginx drops inherited
  `add_header` lines once a location adds its own.
- `api-proxy.conf` — proxy settings shared by the three `/api/` locations.

### Behind the tunnel

`cloudflared` connects from loopback, so nginx trusts `CF-Connecting-IP` only from
`127.0.0.1` and `::1` (`set_real_ip_from`). With the tunnel, each visitor keeps
their own limit bucket; on the LAN, clients keep their own address. A forged header
from anywhere but the tunnel is ignored.

### Tuning

- Demo with several people enrolling at once? Raise `zone=heavy`
  (`rate=20r/m burst=3`). `r/m` is per minute; `20r/m` equals one every 3 s.
- Job polling is about one request per second. Keep `zone=api` above that.
- The CSP allows nothing from other sites: the fonts are in the build. A new external
  asset needs its origin added in `security-headers.conf`, or the browser blocks it.
- If you move the repo folder, update `root`. It is the only absolute project path. A
  wrong one does not fail: nginx quietly serves the old folder's build.
- Basic auth has no lockout. Use a long password, share it out of band, and close
  the tunnel when the demo is over.

## Public URL (laptop as host)

With the API and nginx running:

```powershell
.\deploy\start-tunnel.ps1
```

`cloudflared` opens an outbound tunnel and prints a `https://<random>.trycloudflare.com`
address. Nothing on the router changes and no inbound firewall rule is needed, so it
also works behind CGNAT. HTTPS is provided by Cloudflare, which the microphone requires.
`Ctrl+C` closes the public URL.

- The URL is random and changes on every run.
- The nginx login still applies, so only people you give the password to can use it.
  Share the password out of band, and close the tunnel when done.
- The laptop must stay awake. On AC power: `powercfg /change standby-timeout-ac 0`.
- Free quick tunnels have no uptime guarantee.
- `deploy/bin/cloudflared.exe` is gitignored. On another machine install it with
  `winget install --id Cloudflare.cloudflared`, or drop the exe in `deploy/bin/`.

### Stable URL (named tunnel)

Needs a domain added to a Cloudflare account. Without a domain, skip this: keep
`start-tunnel.ps1` running for the whole demo, since the quick-tunnel URL only changes
when the process restarts. Tailscale Funnel is a free alternative with a stable
`*.ts.net` name, but needs a Tailscale account.

With a domain, the first run opens a browser login and creates the tunnel and DNS
record; later runs reuse them:

```powershell
.\deploy\named-tunnel.ps1 -Hostname echo.example.com
```

It writes `deploy/tunnel.yml` (gitignored) and then runs in the foreground. The tunnel
is not a Windows service, so it stops on reboot like nginx; rerun the script. `-Name`
changes the tunnel name (default `echo`), `-Port` the local target (default 8080).


## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `502` + the "Can't reach echo" state | FastAPI is not running or crashed | Start uvicorn on `127.0.0.1:8000` |
| Browser shows nginx's own 502 page | Proxy target refused; `proxy_intercept_errors` only covers the API location | Check the API terminal |
| `413 Request Entity Too Large` | Recording over 22 MB | Raise `client_max_body_size`; the API caps at 20 MB anyway |
| Blank page, stale UI | `web/dist` is old | `cd web; npm run build` |
| `nginx: [emerg] bind() ... 8080` | Something else owns the port | `.\deploy\start-nginx.ps1 status`, then stop the other process or change `listen` |
| `nginx: [error] ... logs/echo.error.log` | Config or permission problem | Read the log; run `test` first |
| Deep link 404s | SPA fallback missing | Keep `try_files $uri $uri/ /index.html` |
| `... cannot be loaded because running scripts is disabled` | PowerShell execution policy | Run `powershell -ExecutionPolicy Bypass -File .\deploy\start-nginx.ps1` |
| Tunnel: `x509: certificate signed by unknown authority` | `SSL_CERT_FILE` points at a missing pem (conda on Windows) | The script clears it; otherwise `Remove-Item Env:SSL_CERT_FILE`, then retry |
| Public URL shows Cloudflare error 1033 | Tunnel process stopped | Keep the tunnel window open and rerun the script |
| Public URL shows 502 | API is down | Start uvicorn; check the API terminal |
| `401 Authorization Required` | No credentials, or the wrong password | Sign in as `echo`, or rerun `.\deploy\set-password.ps1` |
| `500` right after deleting `.htpasswd` | nginx has no user file | Run `.\deploy\set-password.ps1`, then reload |
| `500` with "crypt_r() failed" | Hash format not supported | Rerun the script on this machine so it writes an apr1 or {SHA} hash |
| `429` / "Too many requests" | Rate or connection limit hit | Wait a few seconds; raise `rate`/`burst` in `nginx.conf` for a busy demo |
| `405 Not Allowed` | A verb the app does not use | Use the app, or curl with GET/HEAD/POST/DELETE |
| `403` with "came from another site" | The API was POSTed to from another origin | Open echo in its own tab |
| Blank page, CSP errors in the console | A new external asset is not in the CSP | Add its origin to `security-headers.conf` |

## Notes and limits

- Windows nginx is a console process, not a service: it stops on reboot and on
  `stop`. Add a Scheduled Task if you want it to come back automatically.
- `listen 8080` binds all interfaces. Windows Firewall will prompt on first LAN access.
  For localhost only, change it to `listen 127.0.0.1:8080`.
- No TLS here. For HTTPS locally, generate a cert with `mkcert` and add `ssl_certificate`
  / `ssl_certificate_key` plus `listen 8080 ssl`. For a public URL, put a tunnel
  (Cloudflare Tunnel, ngrok) or a real server in front.
- Internet exposure is not configured. The laptop must stay on, awake, and online, and
  the API process must be running.
- Raw audio under `api/tmp/` is never served: the proxy only exposes `/api/*`, which maps
  to the API's own routes (`/audio/{id}` reads from storage with its own checks).
