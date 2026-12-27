# Velxio Multi-User - Deployment Guide

This fork turns Velxio into a multi-user platform: accounts, classrooms,
exercises, grading and server-side project storage. It ships as a single
Docker image containing everything: the React frontend (served by nginx),
the FastAPI backend (uvicorn), arduino-cli, and the ESP-IDF toolchain.

The image is built by GitHub Actions on every push to `master` and published
as `ghcr.io/samcel12/velxio_multi_user:master` (linux/amd64 and linux/arm64).

## Architecture

One container, two processes supervised by `/app/entrypoint.sh`:

```
browser -> nginx :80 ->| static React SPA
                      | /api/* -> uvicorn 127.0.0.1:8001 (FastAPI)
                      | /api/simulation/ws/ (WebSocket, ESP32 QEMU bridge)
```

- Database: SQLite file at `/app/data/velxio.db`. Tables are created
  automatically on startup. There are no migrations to run.
- JWT signing key: if `SECRET_KEY` is not set, the entrypoint generates one
  on first boot and persists it in `/app/data/.secret_key`, so logins
  survive container restarts.
- Accounts: the first account registered on a fresh database becomes ADMIN,
  everyone after is a STUDENT.

## Quick start (Docker)

```bash
docker run -d --name velxio \
  -p 3080:80 \
  -v velxio_data:/app/data \
  -v velxio_arduino:/root/.arduino15 \
  -v velxio_libs:/root/Arduino \
  ghcr.io/samcel12/velxio_multi_user:master
```

Open `http://localhost:3080`, register, and the first account is the admin.

## Volumes

| Volume | Purpose |
|--------|---------|
| `/app/data` | SQLite database and generated SECRET_KEY. Back this up. |
| `/root/.arduino15` | arduino-cli config, board cores and package indexes |
| `/root/Arduino` | installed Arduino libraries |
| `/var/cache/ccache` | ESP-IDF compile cache (optional, speeds up rebuilds) |
| `/var/lib/velxio-build` | ESP-IDF build directories (optional) |

Losing `/app/data` loses every account, classroom and project. Everything
else is recreated by the entrypoint on boot (it reinstalls missing cores).

## Environment variables

All optional; the defaults work for a LAN deployment.

| Variable | Default | Purpose |
|----------|---------|---------|
| `SECRET_KEY` | auto-generated, persisted in `/app/data/.secret_key` | JWT signing. Set it explicitly only if you want tokens to survive a volume wipe. |
| `DATABASE_URL` | `sqlite+aiosqlite:////app/data/velxio.db` | SQLAlchemy URL. Any async URL works, but SQLite needs zero setup. |
| `FRONTEND_URL` | `http://localhost:5173` | The URL users type in the browser. Used for CORS, and to decide cookie flags: when it starts with `https`, auth cookies are marked `Secure`. On a plain-HTTP LAN deployment leave the default or set the real `http://...` URL, otherwise the browser silently drops the cookies and login appears to do nothing. |
| `ENABLE_PRO` / `VELXIO_INSTALL_STM32` | unset | Install the STM32 core at boot (compile only; the image cannot emulate STM32). |
| `VELXIO_LICENSE_KEY` | unset | Build-time only: unlocks the prebuilt QEMU ESP32 binaries when the image is built. |
| `VITE_COLLAB_SIGNALING_URL` | unset | Build-time only: WebRTC signaling server for live collaboration. Without it the collaboration feature stays inactive; it never connects to public signaling servers. |

## Deploying on TrueNAS SCALE

Create a custom app (Apps -> Discover -> Install via YAML):

- Image: `ghcr.io/samcel12/velxio_multi_user:master`
- Port: container port 80, host port e.g. 3080
- Storage: a host path for `/app/data` (for example
  `/mnt/tank/apps/velxio/data`). Add host paths for `/root/.arduino15` and
  `/root/Arduino` too if you want board cores and libraries to survive
  updates.

Updating: the TrueNAS custom app does not re-pull images. After a build
finishes on GitHub, delete the app and recreate it with the same
configuration.

Backing up: stop the app and copy the `/app/data` host path. The whole
platform state is that one directory.

## Health and logs

```bash
curl http://<host>:<port>/health    # nginx proxies this to the backend
docker logs -f velxio
```

## Troubleshooting

### Login does nothing / instantly logs out
`FRONTEND_URL` starts with `https` while the app is served over plain HTTP.
Auth cookies are then marked `Secure` and the browser drops them. Set
`FRONTEND_URL` to the real `http://...` URL (or leave the default).

### 404 on /api/auth/login after a redeploy
The image predates the multi-user wiring. Make sure you run the latest
`master` tag (delete and recreate the app on TrueNAS so it pulls fresh).

### First compile is slow or fails
The entrypoint installs Arduino cores on boot; the first compile can take a
few minutes while toolchains download. Check `docker logs` for arduino-cli
progress.

### Behind a reverse proxy with HTTPS
Terminate TLS on your proxy as usual and set `FRONTEND_URL` to the public
`https://...` URL so cookies become `Secure`. The nginx config already emits
relative redirects, so nothing else needs changing.

## Support

- Issues: https://github.com/Samcel12/velxio_multi_user/issues
- Admin tasks: see ADMIN_GUIDE.md
