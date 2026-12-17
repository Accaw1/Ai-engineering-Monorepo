"""Supplier API validation, persistence and seed tests."""

import asyncio
import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlencode

from tinydb.table import Table

from app import auth_store
from app.auth_models import Role, UserCreate, UserUpdate
from app.auth_security import create_access_token
from app.main import create_app
from app.supplier_database import initialize_database


class SupplierApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.env = patch.dict(os.environ, {
            "BRASALAND_SUPPLIERS_DB": str(Path(self.temp.name) / "db.json"),
            "BRASALAND_AUTH_DB": str(Path(self.temp.name) / "auth.json"),
            "JWT_SECRET_KEY": "test-key-not-for-production-123456789",
            "ACCESS_TOKEN_EXPIRE_MINUTES": "30",
            "DATABASE_URL": "",
        })
        self.env.start()
        initialize_database()
        user = auth_store.create_user(UserCreate(email="staff@example.com", password="test-password"))
        auth_store.update_user(user.id, UserUpdate(role=Role.MANAGER))
        self.token = create_access_token(user.id)
        self.app = create_app()

    def tearDown(self) -> None:
        self.env.stop()
        self.temp.cleanup()

    def request(self, method: str, path: str, data: dict | None = None, **query):
        body = json.dumps(data).encode() if data is not None else b""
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

        scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1",
            "method": method,
            "scheme": "http",
            "path": path,
            "raw_path": path.encode(),
            "query_string": urlencode(query).encode(),
            "headers": [(b"content-type", b"application/json"), (b"authorization", f"Bearer {self.token}".encode())],
            "client": ("127.0.0.1", 1234),
            "server": ("127.0.0.1", 8000),
        }
        asyncio.run(self.app(scope, receive, send))
        status = next(message["status"] for message in messages if message["type"] == "http.response.start")
        payload = b"".join(message.get("body", b"") for message in messages if message["type"] == "http.response.body")
        return status, json.loads(payload) if payload else None

    def test_seed_filters_and_idempotence(self) -> None:
        status, suppliers = self.request("GET", "/suppliers")
        self.assertEqual(status, 200)
        self.assertEqual(len(suppliers), 15)
        self.assertEqual(len(self.request("GET", "/suppliers", country="Colombia")[1]), 9)
        self.assertEqual(len(self.request("GET", "/suppliers", country="USA")[1]), 6)
        meat = self.request("GET", "/suppliers", country="USA", category="carne")[1]
        self.assertEqual([item["name"] for item in meat], ["Miami Meat Distributors LLC"])
        self.assertEqual(self.request("GET", "/suppliers", category="lacteos")[1][0]["name"], "Distribuidora RefriCol")
        self.assertEqual(self.request("GET", "/suppliers", category="unknown")[0], 422)
        result = subprocess.run([sys.executable, "-m", "app.seed"], capture_output=True, text=True, check=True)
        self.assertIn("Inserted 0 supplier(s)", result.stdout)
        self.assertEqual(len(self.request("GET", "/suppliers")[1]), 15)

    def test_validation_precedes_storage(self) -> None:
        valid = {
            "name": "New supplier",
            "country": "USA",
            "categories": ["carne", "bebidas"],
            "rate_per_unit": 2.5,
            "currency": "USD",
            "status": "active",
        }
        invalid = [
            {"country": None},
            {"country": "Colombia"},
            {"currency": "COP"},
            {"categories": []},
            {"categories": ["unknown"]},
            {"status": "deleted"},
            {"rate_per_unit": 0},
            {"rate_per_unit": -1},
            {"rate_per_unit": float("inf")},
            {"rate_per_unit": float("nan")},
            {"rate_per_unit": "2"},
            {"name": "   "},
            {"updated_at": "2020-01-01T00:00:00Z"},
        ]
        for changes in invalid:
            with self.subTest(changes=changes):
                self.assertEqual(self.request("POST", "/suppliers", {**valid, **changes})[0], 422)
        self.assertEqual(len(self.request("GET", "/suppliers")[1]), 15)
        status, created = self.request("POST", "/suppliers", valid)
        self.assertEqual(status, 201)
        self.assertIsInstance(created["id"], int)
        self.assertEqual(created["currency"], "USD")
        self.assertIsNotNone(datetime.fromisoformat(created["updated_at"]).tzinfo)
        self.assertEqual(self.request("GET", f"/suppliers/{created['id']}")[1], created)

    def test_application_lifespan_seeds_new_database(self) -> None:
        fresh = str(Path(self.temp.name) / "fresh.json")
        with patch.dict(os.environ, {"BRASALAND_SUPPLIERS_DB": fresh}):
            app = create_app()

            async def start_application():
                async with app.router.lifespan_context(app):
                    self.assertTrue(Path(fresh).exists())
                    self.app = app

            asyncio.run(start_application())
            self.assertEqual(len(self.request("GET", "/suppliers")[1]), 15)

    def test_delete_not_found_does_not_remove_a_missing_document(self) -> None:
        with patch.object(Table, "remove", side_effect=AssertionError("missing document passed to TinyDB")):
            status, body = self.request("DELETE", "/suppliers/9999")
        self.assertEqual(status, 404)
        self.assertEqual(body["detail"], "Supplier not found")
        self.assertEqual(len(self.request("GET", "/suppliers")[1]), 15)

    def test_updates_deletion_and_restart(self) -> None:
        original = self.request("GET", "/suppliers/1")[1]
        before = datetime.now(timezone.utc)
        status, updated = self.request("PATCH", "/suppliers/1/rate", {"rate_per_unit": 123.45})
        after = datetime.now(timezone.utc)
        self.assertEqual(status, 200)
        self.assertEqual(updated["rate_per_unit"], 123.45)
        self.assertLessEqual(before, datetime.fromisoformat(updated["updated_at"]))
        self.assertLessEqual(datetime.fromisoformat(updated["updated_at"]), after)
        self.assertNotEqual(updated["updated_at"], original["updated_at"])
        self.assertEqual(self.request("PATCH", "/suppliers/1/rate", {"rate_per_unit": 0})[0], 422)
        self.assertEqual(self.request("PATCH", "/suppliers/1/rate", {"rate_per_unit": float("inf")})[0], 422)
        self.assertEqual(self.request("PATCH", "/suppliers/1/status", {"status": "inactive"})[0], 422)
        status, suspended = self.request("PATCH", "/suppliers/1/status", {"status": "suspended"})
        self.assertEqual(status, 200)
        self.assertEqual(suspended["updated_at"], updated["updated_at"])
        self.assertEqual(suspended["status"], "suspended")
        for method, path, data in [
            ("GET", "/suppliers/9999", None),
            ("PATCH", "/suppliers/9999/rate", {"rate_per_unit": 2}),
            ("PATCH", "/suppliers/9999/status", {"status": "active"}),
            ("DELETE", "/suppliers/9999", None),
        ]:
            self.assertEqual(self.request(method, path, data)[0], 404)
        self.assertEqual(self.request("DELETE", "/suppliers/2")[0], 204)
        initialize_database()
        self.app = create_app()
        self.assertEqual(self.request("GET", "/suppliers/1")[1], suspended)
        self.assertEqual(self.request("GET", "/suppliers/2")[0], 404)
        self.assertEqual(len(self.request("GET", "/suppliers")[1]), 14)


if __name__ == "__main__":
    unittest.main()
