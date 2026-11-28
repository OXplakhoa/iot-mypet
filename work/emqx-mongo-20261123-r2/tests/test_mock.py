import json
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import runpy
from unittest import TestCase, mock

SOURCE = Path(__file__).resolve().parents[1] / "mock_esp32_emqx.py"
NOW_MS = 1800000000000


class MockCommandTests(TestCase):
    def setUp(self):
        api = runpy.run_path(str(SOURCE), run_name="offline_mock_fixture")
        self.handle = api["handle_cmd"]
        self.state = api["STATE"]
        self.ack_topic = api["T_ACK"]
        self.client = mock.Mock()
        self.enterContext(mock.patch.object(api["time"], "time", return_value=NOW_MS / 1000))
        self.enterContext(mock.patch.object(api["time"], "sleep"))
        self.enterContext(redirect_stdout(StringIO()))

    def send(self, **fields):
        self.client.reset_mock()
        self.handle(self.client, {"requestId": "offline-fixture", "action": "feed", **fields})
        return [json.loads(call.args[1]) for call in self.client.publish.call_args_list
                if call.args[0] == self.ack_topic]

    def rejected(self, reason, **fields):
        before = self.state["level"]
        acks = self.send(**fields)
        self.assertEqual([(ack["status"], ack.get("reason")) for ack in acks], [("rejected", reason)])
        self.assertEqual(self.state["level"], before)
        self.assertFalse(self.state["feeding"])

    def test_missing_issued_at_rejects_as_malformed(self):
        self.rejected("malformed", ttlMs=30000)

    def test_missing_ttl_rejects_a_command_older_than_default(self):
        self.rejected("expired", issuedAt=NOW_MS - 30001)

    def test_missing_ttl_accepts_at_the_default_boundary(self):
        self.assertEqual([ack["status"] for ack in self.send(issuedAt=NOW_MS - 30000)],
                         ["accepted", "completed"])

    def test_explicit_null_ttl_matches_firmware_default(self):
        self.rejected("expired", issuedAt=NOW_MS - 30001, ttlMs=None)

    def test_explicit_ttl_rejects_expired_command(self):
        self.rejected("expired", issuedAt=NOW_MS - 1001, ttlMs=1000)

    def test_future_command_outside_firmware_skew_allowance_is_expired(self):
        self.rejected("expired", issuedAt=NOW_MS + 5001, ttlMs=30000)

    def test_bad_timestamp_or_ttl_types_are_malformed(self):
        for issued, ttl in [(True, 30000), (float(NOW_MS), 30000), (NOW_MS, True),
                            (NOW_MS, 3.5), (NOW_MS, 0), (NOW_MS, 120001), (NOW_MS, "30000")]:
            with self.subTest(issued=issued, ttl=ttl):
                self.rejected("malformed", issuedAt=issued, ttlMs=ttl)

    def test_guard_refuses_at_or_below_five_percent(self):
        for level in (0.0, 4.9, 5.0):
            with self.subTest(level=level):
                self.state["seen"].clear()
                self.state["level"] = level
                self.rejected("food_level_at_or_below_5_percent", issuedAt=NOW_MS, ttlMs=30000)

    def test_guard_accepts_above_five_percent(self):
        self.state["level"] = 5.1
        self.assertEqual([ack["status"] for ack in self.send(issuedAt=NOW_MS, ttlMs=30000)],
                         ["accepted", "completed"])
