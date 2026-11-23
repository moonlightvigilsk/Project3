"""Entry point of `backend.exe`, the backend bundled with the desktop app (US-25).

The desktop app (desktop/src-tauri/src/sidecar.rs) starts it with:
- TC_BACKEND_PORT: port on 127.0.0.1 (default 8000, the extension's default backend),
- DATABASE_URL: the SQLite file in the app data folder (app/core/config.py reads it),
- CORS_ORIGINS: the desktop windows' origin.
It only listens on 127.0.0.1. Build: `uv run --system-certs python scripts/build_sidecar.py`.
"""

import os

import uvicorn

# Imported here, not by name ("app.main:app"), so that PyInstaller sees and bundles the app.
from app.main import app


def main() -> None:
    port = int(os.environ.get("TC_BACKEND_PORT", "8000"))
    # No access log: the desktop app keeps the output in a log file.
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning", access_log=False)


if __name__ == "__main__":
    main()
