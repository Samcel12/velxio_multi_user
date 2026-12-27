"""Point the multi-user stack at a throwaway SQLite DB before anything
imports app modules: session.py binds the engine at import time, so the
env var must be set first (conftest runs before test collection imports
the app).
"""

import os
import tempfile

if "DATABASE_URL" not in os.environ:
    _tmp = tempfile.mkdtemp(prefix="velxio-test-").replace("\\", "/")
    os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_tmp}/velxio-test.db"
