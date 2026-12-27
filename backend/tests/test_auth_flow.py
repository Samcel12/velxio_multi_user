"""End-to-end auth + classroom flow for the multi-user stack.

Covers the regression class of the 2026-12 upstream merges: routers not
included, DB never initialized, first user not admin, cookies unusable
over plain HTTP. Runs the real FastAPI app via TestClient, so a missing
requirements.txt entry or a broken app.pro wiring fails loudly here
instead of at container boot.
"""

import asyncio

import pytest
from fastapi.testclient import TestClient

from app.database.base import Base
from app.database.session import get_engine
from app.main import app


@pytest.fixture(autouse=True)
def fresh_db():
    """Drop and recreate the schema so "first registered user" is
    deterministic in every test (the first account becomes ADMIN)."""

    async def _reset() -> None:
        engine = get_engine()
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.drop_all)
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(_reset())
    yield
    asyncio.run(_reset())


def test_first_user_admin_then_student():
    with TestClient(app) as client:
        r1 = client.post(
            "/api/auth/register",
            json={"email": "admin@example.com", "username": "admin", "password": "password123"},
        )
        assert r1.status_code == 201, r1.text
        me1 = client.get("/api/auth/me")
        assert me1.status_code == 200, me1.text
        assert me1.json()["role"] == "admin"

        r2 = client.post(
            "/api/auth/register",
            json={"email": "student@example.com", "username": "student", "password": "password123"},
        )
        assert r2.status_code == 201, r2.text
        me2 = client.get("/api/auth/me")
        assert me2.status_code == 200
        assert me2.json()["role"] == "student"


def test_login_logout_flow():
    with TestClient(app) as client:
        reg = client.post(
            "/api/auth/register",
            json={"email": "login@example.com", "username": "loginer", "password": "password123"},
        )
        assert reg.status_code == 201, reg.text
        assert client.get("/api/auth/me").status_code == 200

        client.post("/api/auth/logout")
        assert client.get("/api/auth/me").status_code == 401

        bad = client.post(
            "/api/auth/login",
            json={"email": "login@example.com", "password": "wrongpassword"},
        )
        assert bad.status_code == 401

        ok = client.post(
            "/api/auth/login",
            json={"email": "login@example.com", "password": "password123"},
        )
        assert ok.status_code == 200, ok.text
        me = client.get("/api/auth/me")
        assert me.status_code == 200
        assert me.json()["email"] == "login@example.com"


def test_refresh_token_flow():
    with TestClient(app) as client:
        reg = client.post(
            "/api/auth/register",
            json={"email": "refresh@example.com", "username": "refresher", "password": "password123"},
        )
        assert reg.status_code == 201
        refresh_token = reg.json()["refresh_token"]

        client.post("/api/auth/logout")
        assert client.get("/api/auth/me").status_code == 401

        refreshed = client.post("/api/auth/refresh", json={"refresh_token": refresh_token})
        assert refreshed.status_code == 200, refreshed.text
        assert client.get("/api/auth/me").status_code == 200


def test_classroom_requires_teacher_or_admin():
    with TestClient(app) as client:
        # admin (first account) may create a classroom.
        client.post(
            "/api/auth/register",
            json={"email": "teacher@example.com", "username": "teacher", "password": "password123"},
        )
        created = client.post("/api/classrooms", json={"name": "Test Class"})
        assert created.status_code == 201, created.text
        assert created.json()["code"]

        # a student may not.
        client.post(
            "/api/auth/register",
            json={"email": "pupil@example.com", "username": "pupil", "password": "password123"},
        )
        # The register response also logged the student in (cookies set),
        # so /me reflects the student without a second login.
        forbidden = client.post("/api/classrooms", json={"name": "Nope"})
        assert forbidden.status_code == 403
