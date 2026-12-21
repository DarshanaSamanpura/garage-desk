"""Tests for the course server's deployment settings. Standard library only:

    python -m unittest docs/manual/course/server/test_course_server.py
"""

from __future__ import annotations

import os
import subprocess  # nosec B404
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import course_server as cs


class Addresses(unittest.TestCase):
    def setUp(self) -> None:
        self.saved = dict(cs.PROVISION), dict(cs.PUBLIC)

    def tearDown(self) -> None:
        cs.PROVISION.clear()
        cs.PROVISION.update(self.saved[0])
        cs.PUBLIC.clear()
        cs.PUBLIC.update(self.saved[1])

    def test_ping_names_the_addresses_the_page_links_to(self) -> None:
        cs.PUBLIC.update(practice_url="https://garagedesk.example", mailbox_url="https://mail.example")
        status, body = cs.Handler._read(SimpleNamespace(), "/api/course/ping")  # type: ignore[arg-type,misc]
        self.assertEqual(status, 200)
        self.assertEqual(body, {"ok": True, "practice_url": "https://garagedesk.example",
                                "mailbox_url": "https://mail.example"})

    def test_local_defaults_are_unchanged(self) -> None:
        self.assertEqual(self.saved[1], {"practice_url": "http://localhost:5182",
                                         "mailbox_url": "http://localhost:8025"})
        self.assertEqual(self.saved[0]["mailpit"], "http://localhost:8025")

    def _ran(self, call: object) -> list[str]:
        cs.PROVISION.update(python=sys.executable, api="http://backend:8000", mailpit="http://mailpit:8025")
        done = subprocess.CompletedProcess([], 1, stdout="", stderr="stopped")
        with mock.patch.object(cs.subprocess, "run", return_value=done) as run:
            call()  # type: ignore[operator]
        return list(run.call_args.args[0])

    def test_practice_companies_reach_the_app_and_mailpit_as_configured(self) -> None:
        args = self._ran(lambda: cs.run_provision("ravi", False))
        self.assertIn("provision.py", args[1])
        self.assertEqual(args[args.index("--api") + 1], "http://backend:8000")
        self.assertEqual(args[args.index("--mailpit") + 1], "http://mailpit:8025")

    def test_the_week_reaches_the_app_and_mailpit_as_configured(self) -> None:
        args = self._ran(lambda: cs.run_week("ravi"))
        self.assertIn("week.py", args[1])
        self.assertEqual(args[args.index("--api") + 1], "http://backend:8000")
        self.assertEqual(args[args.index("--mailpit") + 1], "http://mailpit:8025")


class Admin(unittest.TestCase):
    def test_settings_name_the_admin_when_there_is_no_file(self) -> None:
        env = {"COURSE_ADMIN_EMAIL": " Lead@Example.com ", "COURSE_ADMIN_PIN": "4821"}
        with mock.patch.object(cs, "ADMIN_PATH", Path("no-such-dir/admin.json")), \
                mock.patch.dict(os.environ, env):
            self.assertEqual(cs._admin(), {"email": "lead@example.com", "pin": "4821"})

    def test_no_file_and_no_settings_means_no_export(self) -> None:
        env = {k: v for k, v in os.environ.items() if not k.startswith("COURSE_ADMIN_")}
        with mock.patch.object(cs, "ADMIN_PATH", Path("no-such-dir/admin.json")), \
                mock.patch.dict(os.environ, env, clear=True):
            self.assertIsNone(cs._admin())


class TeamProgress(unittest.TestCase):
    """Everyone's names, emails and progress go only to the admin's email and PIN."""

    def _handler(self, body: dict[str, str] | None = None) -> cs.Handler:
        h = cs.Handler.__new__(cs.Handler)
        h._body = lambda: dict(body or {})  # type: ignore[method-assign]
        return h

    def test_there_is_no_open_read_of_the_team(self) -> None:
        self.assertIsNone(self._handler()._read("/api/course/team"))

    def test_the_team_needs_the_admin_pin(self) -> None:
        admin = {"email": "lead@example.com", "pin": "4821"}
        rows = [{"email": "ravi@example.com"}]
        with mock.patch.object(cs, "_admin", return_value=admin),                 mock.patch.object(cs, "team", return_value=rows):
            wrong = self._handler({"email": "lead@example.com", "pin": "0000"})._write("POST", "/api/course/team")
            right = self._handler({"email": "lead@example.com", "pin": "4821"})._write("POST", "/api/course/team")
        self.assertEqual(wrong, (cs.HTTPStatus.FORBIDDEN, {"error": "wrong email or PIN"}))
        self.assertEqual(right, (cs.HTTPStatus.OK, rows))


if __name__ == "__main__":
    unittest.main()
