"""Authentication, authorization, and isolated incident API tests."""

import asyncio
import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlencode, urlsplit

from jose import jwt

from app import auth_store
from app.auth_models import Role, UserCreate, UserUpdate
from app.auth_security import create_access_token
from app.domains.incidents.service import analysis_store
from app.main import create_app

SECRET = "test-key-not-for-production-123456789"


class AuthApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.env = patch.dict(os.environ, {
            "BRASALAND_AUTH_DB": str(Path(self.temp.name) / "auth.json"),
            "BRASALAND_SUPPLIERS_DB": str(Path(self.temp.name) / "suppliers.json"),
            "BRASALAND_TALENT_DB": str(Path(self.temp.name) / "talent.json"),
            "JWT_SECRET_KEY": SECRET,
            "ACCESS_TOKEN_EXPIRE_MINUTES": "30",
        })
        self.env.start()
        self.app = create_app()
        self.user = auth_store.create_user(UserCreate(email="user@example.com", password="user-password", name="User"))
        self.admin = auth_store.create_user(UserCreate(email="admin@example.com", password="admin-password"))
        auth_store.update_user(self.admin.id, UserUpdate(role=Role.ADMIN))
        self.user_token = create_access_token(self.user.id)
        self.admin_token = create_access_token(self.admin.id)

    def tearDown(self) -> None:
        analysis_store.remove(self.user.id)
        analysis_store.remove(self.admin.id)
        self.env.stop()
        self.temp.cleanup()

    def request(self, method: str, path: str, data=None, token=None, content_type="application/json"):
        return asyncio.run(self.async_request(method, path, data, token, content_type))

    async def async_request(self, method: str, path: str, data=None, token=None, content_type="application/json"):
        url = urlsplit(path)
        if content_type == "application/json":
            body = json.dumps(data).encode() if data is not None else b""
        elif content_type == "application/x-www-form-urlencoded":
            body = urlencode(data).encode()
        else:
            body = data or b""
        messages = []
        sent = False

        async def receive():
            nonlocal sent
            if not sent:
                sent = True
                return {"type": "http.request", "body": body, "more_body": False}
            return {"type": "http.disconnect"}

        async def send(message):
            messages.append(message)

        headers = [(b"content-type", content_type.encode())]
        if token is not None:
            headers.append((b"authorization", f"Bearer {token}".encode()))
        scope = {
            "type": "http", "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1", "method": method, "scheme": "http", "path": url.path,
            "raw_path": url.path.encode(), "query_string": url.query.encode(), "headers": headers,
            "client": ("127.0.0.1", 1234), "server": ("127.0.0.1", 8000),
        }
        await self.app(scope, receive, send)
        start = next(message for message in messages if message["type"] == "http.response.start")
        payload = b"".join(message.get("body", b"") for message in messages if message["type"] == "http.response.body")
        content = dict(start["headers"]).get(b"content-type", b"")
        if payload and content.startswith(b"application/json"):
            return start["status"], json.loads(payload)
        return start["status"], payload

    def test_registration_login_and_profile(self) -> None:
        status, user = self.request("POST", "/users", {
            "email": " New@Example.com ", "password": "new-password",
            "name": "New", "phone": "123", "address": "Street",
        })
        self.assertEqual(status, 201)
        self.assertEqual(user["role"], "user")
        self.assertNotIn("hashed_password", user)
        self.assertNotIn("name", user)
        raw = Path(os.environ["BRASALAND_AUTH_DB"]).read_text(encoding="utf-8")
        self.assertNotIn("new-password", raw)
        stored = auth_store.get_user(user["id"])
        self.assertTrue(stored.hashed_password.startswith("$2"))
        status, login = self.request("POST", "/auth/login", {"email": "NEW@example.com", "password": "new-password"})
        self.assertEqual(status, 200)
        self.assertEqual(jwt.decode(login["access_token"], SECRET, algorithms=["HS256"])["sub"], user["id"])
        status, me = self.request("GET", "/auth/me", token=login["access_token"])
        self.assertEqual(status, 200)
        self.assertEqual(me["profile"]["phone"], "123")
        self.assertNotIn("hashed_password", me)
        status, profile = self.request("PUT", "/profiles/me", {"phone": None, "address": "New street"}, login["access_token"])
        self.assertEqual(status, 200)
        self.assertIsNone(profile["phone"])
        self.assertEqual(profile["address"], "New street")
        self.assertEqual(self.request("GET", "/profiles/me", token=login["access_token"])[1]["name"], "New")
        self.assertEqual(self.request("POST", "/users", {"email": "new@example.com", "password": "x"})[0], 409)
        self.assertEqual(self.request("POST", "/users", {"email": "x@example.com", "password": "x", "role": "admin"})[0], 422)
        for password in ("x" * 73, "x\x00y", "\ud800"):
            status, error = self.request("POST", "/users", {"email": "bad@example.com", "password": password})
            self.assertEqual(status, 422)
            self.assertNotIn(password, json.dumps(error))
        self.assertEqual(self.request("POST", "/auth/login", {"email": "new@example.com", "password": "wrong"})[0], 401)
        status, form_token = self.request("POST", "/auth/login", {
            "username": "new@example.com", "password": "new-password",
        }, content_type="application/x-www-form-urlencoded")
        self.assertEqual(status, 200)
        self.assertEqual(form_token["token_type"], "bearer")

    def test_talent_requires_staff_and_persists_candidate_workflow(self) -> None:
        path = "/talent/records"
        candidate = {
            "full_name": "Sample Candidate", "email": "candidate@example.com",
            "phone": "+57 300 123 4567", "position": "Assistant",
            "linkedin_url": None, "cv_url": None, "experience_years": 2.5,
        }
        self.assertEqual(self.request("GET", path)[0], 401)
        self.assertEqual(self.request("GET", path, token=self.user_token)[0], 403)
        self.assertEqual(self.request("POST", path, candidate, self.user_token)[0], 403)
        self.assertEqual(self.request("GET", path, token=self.admin_token)[1]["data"], [])
        auth_store.update_user(self.user.id, UserUpdate(role=Role.MANAGER))
        self.assertEqual(self.request("GET", path, token=self.user_token)[0], 200)
        status, created = self.request("POST", path, candidate, self.user_token)
        self.assertEqual(status, 201)
        auth_store.update_user(self.user.id, UserUpdate(role=Role.USER))
        self.assertEqual(created["status"], "received")
        candidate_path = f"{path}/{created['id']}"
        self.assertEqual(self.request("GET", candidate_path, token=self.user_token)[0], 403)
        self.assertEqual(self.request("GET", f"{candidate_path}/notes", token=self.user_token)[0], 403)
        status, updated = self.request("PATCH", candidate_path, {"stage": "review"}, self.admin_token)
        self.assertEqual(status, 200)
        self.assertEqual(updated["stage"], "review")
        self.assertEqual(self.request("GET", f"{path}?stage=review", token=self.admin_token)[1]["total"], 1)
        self.assertEqual(self.request("GET", f"{path}?stage=pending", token=self.admin_token)[1]["total"], 0)
        status, updated = self.request("PUT", candidate_path, {**candidate, "position": "Coordinator"}, self.admin_token)
        self.assertEqual(status, 200)
        self.assertEqual(updated["position"], "Coordinator")
        self.assertEqual(self.request("PATCH", candidate_path, {"status": "unknown"}, self.admin_token)[0], 422)
        note_path = f"{candidate_path}/notes"
        self.assertEqual(self.request("POST", note_path, {"content": "   "}, self.admin_token)[0], 422)
        status, note = self.request("POST", note_path, {"content": "Interview scheduled"}, self.admin_token)
        self.assertEqual(status, 201)
        self.assertEqual(self.request("GET", candidate_path, token=self.admin_token)[1]["notes_count"], 1)
        self.assertEqual(self.request("GET", note_path, token=self.admin_token)[1]["data"][0]["id"], note["id"])
        self.assertEqual(self.request("DELETE", f"{note_path}/{note['id']}", token=self.user_token)[0], 403)
        self.assertEqual(self.request("DELETE", f"{note_path}/{note['id']}", token=self.admin_token)[0], 204)
        self.assertEqual(self.request("GET", candidate_path, token=self.admin_token)[1]["notes_count"], 0)
        self.assertEqual(self.request("DELETE", f"{note_path}/{note['id']}", token=self.admin_token)[0], 404)
        self.app = create_app()
        self.assertEqual(self.request("GET", candidate_path, token=self.admin_token)[1]["stage"], "review")
        self.assertEqual(self.request("GET", f"{path}/missing", token=self.admin_token)[0], 404)

    def test_talent_rejects_invalid_input_without_echoing_personal_data(self) -> None:
        path = "/talent/records"
        invalid = {
            "full_name": "Private Candidate", "email": "not-an-email",
            "phone": "123", "position": "Assistant", "experience_years": -1,
        }
        status, error = self.request("POST", path, invalid, self.admin_token)
        self.assertEqual(status, 422)
        self.assertNotIn("Private Candidate", json.dumps(error))
        self.assertNotIn("not-an-email", json.dumps(error))
        self.assertEqual(self.request("GET", path, token=self.admin_token)[1]["data"], [])

    def test_tokens_fail_closed(self) -> None:
        expired = jwt.encode({"sub": self.user.id, "exp": datetime.now(timezone.utc) - timedelta(minutes=1)}, SECRET, algorithm="HS256")
        missing_exp = jwt.encode({"sub": self.user.id}, SECRET, algorithm="HS256")
        invalid_exp = jwt.encode({"sub": self.user.id, "exp": []}, SECRET, algorithm="HS256")
        wrong_secret = jwt.encode({"sub": self.user.id, "exp": datetime.now(timezone.utc) + timedelta(minutes=2)}, "wrong-secret", algorithm="HS256")
        unknown = jwt.encode({"sub": "unknown", "exp": datetime.now(timezone.utc) + timedelta(minutes=2)}, SECRET, algorithm="HS256")
        for token in (None, "malformed", expired, missing_exp, invalid_exp, wrong_secret, unknown):
            with self.subTest(token=token):
                self.assertEqual(self.request("GET", "/auth/me", token=token)[0], 401)
        self.assertEqual(self.request("GET", "/auth/me", token=self.user_token)[0], 200)
        auth_store.update_user(self.user.id, UserUpdate(is_active=False))
        self.assertEqual(self.request("GET", "/auth/me", token=self.user_token)[0], 401)

    def test_owner_admin_and_role_restrictions(self) -> None:
        for method in ("GET", "PUT", "DELETE"):
            data = {"email": "other@example.com"} if method == "PUT" else None
            self.assertEqual(self.request(method, f"/users/{self.admin.id}", data, self.user_token)[0], 403)
        self.assertEqual(self.request("GET", "/users", token=self.user_token)[0], 403)
        self.assertEqual(self.request("GET", "/users", token=self.admin_token)[0], 200)
        self.assertEqual(self.request("GET", f"/users/{self.user.id}", token=self.user_token)[0], 200)
        self.assertEqual(self.request("PUT", f"/users/{self.user.id}", {"role": "admin"}, self.user_token)[0], 403)
        self.assertEqual(self.request("PUT", f"/users/{self.user.id}", {"role": "owner"}, self.admin_token)[0], 422)
        self.assertEqual(self.request("PUT", f"/users/{self.user.id}", {"email": None}, self.user_token)[0], 422)
        self.assertEqual(self.request("PUT", f"/users/{self.user.id}", {"email": "admin@example.com"}, self.user_token)[0], 409)
        self.assertEqual(self.request("PUT", f"/users/{self.user.id}", {"password": "changed-password"}, self.user_token)[0], 200)
        self.assertEqual(self.request("POST", "/auth/login", {"email": self.user.email, "password": "user-password"})[0], 401)
        self.assertEqual(self.request("POST", "/auth/login", {"email": self.user.email, "password": "changed-password"})[0], 200)
        self.assertEqual(self.request("PUT", f"/users/{self.user.id}", {"role": "manager"}, self.admin_token)[0], 200)
        self.assertEqual(self.request("GET", "/suppliers", token=self.user_token)[0], 200)
        self.assertEqual(self.request("DELETE", f"/users/{self.user.id}", token=self.admin_token)[0], 204)
        self.assertIsNone(auth_store.get_profile(self.user.id))
        self.assertEqual(self.request("GET", "/auth/me", token=self.user_token)[0], 401)

    def test_existing_routes_require_staff(self) -> None:
        routes = [
            ("POST", "/suppliers", {}), ("GET", "/suppliers", None),
            ("GET", "/suppliers/1", None), ("PATCH", "/suppliers/1/rate", {}),
            ("PATCH", "/suppliers/1/status", {}), ("DELETE", "/suppliers/1", None),
            ("POST", "/api/incidents/analyze", None), ("GET", "/api/incidents/results/export", None),
        ]
        for method, path, body in routes:
            with self.subTest(method=method, path=path):
                self.assertEqual(self.request(method, path, body)[0], 401)
                self.assertEqual(self.request(method, path, body, self.user_token)[0], 403)
        self.assertEqual(self.request("GET", "/health")[0], 200)

    def test_incident_results_are_isolated_by_uploader(self) -> None:
        auth_store.update_user(self.user.id, UserUpdate(role=Role.MANAGER))
        fixture = Path(__file__).resolve().parents[3] / "scripts" / "incidents-brasaland.csv"
        boundary = "test-boundary"
        body = (
            f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="incidents.csv"\r\n'
            "Content-Type: text/csv\r\n\r\n"
        ).encode() + fixture.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
        status, result = self.request("POST", "/api/incidents/analyze", body, self.user_token, f"multipart/form-data; boundary={boundary}")
        self.assertEqual(status, 200)
        self.assertEqual(result["total_records"], 100)
        self.assertEqual(self.request("GET", "/api/incidents/results/export", token=self.admin_token)[0], 404)
        status, csv = self.request("GET", "/api/incidents/results/export", token=self.user_token)
        self.assertEqual(status, 200)
        self.assertIn(b"invalid_records,4,", csv)

    def test_password_verification_does_not_block_other_requests(self) -> None:
        started = threading.Event()
        release = threading.Event()

        def slow_verify(*_args):
            started.set()
            return release.wait(timeout=2)

        async def run_concurrently():
            with patch("app.domains.auth.bcrypt.verify", side_effect=slow_verify):
                login = asyncio.create_task(self.async_request("POST", "/auth/login", {
                    "email": self.user.email, "password": "user-password",
                }))
                try:
                    self.assertTrue(await asyncio.to_thread(started.wait, 1))
                    status, _ = await asyncio.wait_for(self.async_request("GET", "/health"), timeout=0.5)
                    self.assertEqual(status, 200)
                finally:
                    release.set()
                self.assertEqual((await login)[0], 200)

        asyncio.run(run_concurrently())

    def test_admin_command_and_configuration(self) -> None:
        result = subprocess.run(
            [sys.executable, "-m", "app.admin", self.user.email],
            capture_output=True, text=True, check=True,
        )
        self.assertIn("Administrator role granted", result.stdout)
        self.assertEqual(auth_store.get_user(self.user.id).role, Role.ADMIN)
        self.assertNotEqual(subprocess.run(
            [sys.executable, "-m", "app.admin", "missing@example.com"],
            capture_output=True, text=True,
        ).returncode, 0)
        for env in ({"JWT_SECRET_KEY": ""}, {"ACCESS_TOKEN_EXPIRE_MINUTES": "0"}, {"ACCESS_TOKEN_EXPIRE_MINUTES": "bad"}):
            with self.subTest(env=env), patch.dict(os.environ, env):
                with self.assertRaises(RuntimeError):
                    async def start():
                        app = create_app()
                        async with app.router.lifespan_context(app):
                            pass
                    asyncio.run(start())


if __name__ == "__main__":
    unittest.main()
