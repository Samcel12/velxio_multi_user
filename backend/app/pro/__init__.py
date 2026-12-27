"""Multi-user platform extension for the Velxio Multi-User fork.

main.py probes for this package at import time (its `from app.pro import
register_pro` hook, wrapped in try/except ImportError) and silently skips
it when absent. Housing the auth/classroom/projects wiring here keeps
main.py untouched, so future upstream merges can no longer amputate the
routers the way the 2026-12 merges did.
"""

from fastapi import FastAPI

from app.core.hooks import register_lifespan_startup


def register_pro(app: FastAPI) -> None:
    """Include the multi-user routers and register the DB/auth hooks."""
    # Importing dependencies registers the get_current_user_id hook as an
    # import side effect (see app/core/dependencies.py), which the OSS
    # compile/metrics routes consume via hooks.get_current_user_id().
    from app.api.routes import auth, classroom, projects
    from app.core.dependencies import get_current_user_id  # noqa: F401
    from app.database import init_db

    app.include_router(auth.router, prefix="/api/auth", tags=["authentication"])
    app.include_router(classroom.router, prefix="/api", tags=["classrooms"])
    app.include_router(projects.router, prefix="/api/projects", tags=["projects"])

    # Create the SQLite schema on startup (Base.metadata.create_all).
    register_lifespan_startup(init_db)
