# Dockerized Extension

Build the extension from `extension/`, embed it into the LinuxServer Helium image, and run Helium in a browser through Selkies. The FastAPI backend runs alongside it with the `mock` LLM (no API key required).

## Requirements

- Docker Engine + Compose v2 (Docker Desktop on Windows/macOS).
- Approximately 8 GB of free disk space: the Helium image is approximately 4.3 GB, plus the backend and build cache.
- An internet connection is required for the initial build to download the image, npm packages, and the spaCy `fr_core_news_md` model.

## Running

run command in ./

```bash
docker compose up --build
```

Open **https://localhost:3001** and accept the self-signed certificate. Helium will launch with TextChecker enabled.

- Backend: `http://127.0.0.1:8000` (container-internal only, not exposed to the host).
- Helium UI: `https://localhost:3001` (bound to loopback only).
- Backend data: volume `project3_backend-data` mounted at `/app/data`.
- Helium profile (extension installation, vocabulary notebook, practice history): volume `project3_helium-config` mounted at `/config`.

## Common Commands

bash

```bash
docker compose up -d --build      # run in the background
docker compose logs -f helium     # view Helium logs
docker compose logs -f backend    # view backend logs
docker compose down               # stop containers, preserve data
docker compose down -v            # stop containers and delete data
docker compose build helium       # rebuild after modifying the extension
docker compose up -d              # apply the newly built image
```

If your UID/GID is not 1000, set environment variables to prevent permission issues with the `/config` volume:

bash

```bash
PUID=$(id -u) PGID=$(id -g) docker compose up --build
```

## Architecture
```text
host :3001 ──> helium (Helium + extension)
                    │ network_mode: service:backend
                    └──> backend (FastAPI + spaCy) at 127.0.0.1:8000
```

- The extension uses `http://127.0.0.1:8000` as its default backend address (`extension/src/types/index.ts`). 
- If the backend runs in a separate container, `127.0.0.1` inside Helium would point to Helium itself.

> Therefore, the `helium` service shares the network namespace with `backend`, so the extension does not need to be modified.

`HELIUM_CLI` in `docker/helium/Dockerfile` loads the extension:

```text
--load-extension=/opt/textchecker/extension
--disable-extensions-except=/opt/textchecker/extension
```

This path must remain unchanged: Chromium calculates the ID of an unpacked extension based on its path. Changing the path changes the extension ID and causes previously saved profile data to be lost.

## Security

- **Authentication is disabled by default.** Bind only to `127.0.0.1`. Do not change it to `0.0.0.0` or expose it to the internet.
- The Selkies interface includes a terminal and passwordless `sudo`: anyone who can access the UI effectively has access to the container.
- If LAN access is required, configure `CUSTOM_USER` and `PASSWORD`, then place the service behind an authenticated reverse proxy.
- The backend has no login authentication. Do not publish port `8000`.

## Common Issues

**Port 3001 is already in use.** Change `127.0.0.1:3001:3001` in `docker-compose.yml` to another port.

**The extension does not appear.** Check whether the files were embedded correctly:

bash

```bash
docker compose exec helium ls /opt/textchecker/extension
```

Open `helium://extensions` in Helium to check whether TextChecker is enabled. If you customized `HELIUM_CLI`, make sure to retain both flags: `--load-extension` and `--disable-extensions-except`.

**Unable to connect to the backend.** Check the health check:

bash

```bash
docker compose exec backend python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8000/api/health').read().decode())"
```

The first grammar analysis takes approximately 10 seconds longer because the backend needs to load the spaCy model.

**The side panel does not open.** Helium is Chromium-based but may not include Chrome's side panel UI. In-page features (word lookup, sentence analysis, grammar cards, and sentence generation) should still work. Check the assistant functionality separately.

## Notes

- Do not modify `extension/`, `backend/`, storage key names, messages, or API paths for this packaging setup.
- The LinuxServer Helium image was first released recently (15.04.26). The Dockerfile currently pins the digest of the tested version. To update it, change the digest and rerun all the checks above.
- The desktop application is unaffected: it continues to use `backend.exe` on port 8000 on the host, while Compose does not publish port 8000.