import unittest
from datetime import datetime, timedelta, timezone
import json
import re
from contextlib import nullcontext
from types import SimpleNamespace
from unittest.mock import Mock

from help_requests import HelpPayload, _history_row, _phone_suffix, TITLE_CATEGORIES, create_legacy


class HelpRequestUtilityTests(unittest.TestCase):
    def test_reference_phone_suffix_uses_last_four_digits(self):
        user = {"profile": json.dumps({"phone": "+91 98765 43210"})}
        self.assertEqual(_phone_suffix(user), "3210")

    def test_missing_phone_uses_safe_placeholder_suffix(self):
        self.assertEqual(_phone_suffix({"profile": "{}"}), "0000")

    def test_history_row_exposes_server_calculated_edit_window(self):
        created = (datetime.now(timezone.utc) - timedelta(seconds=20)).isoformat()
        row = {
            "id": 12,
            "title": "Fuel Emergency",
            "description": "Fuel exhausted",
            "created": created,
            "latitude": 26.5,
            "longitude": 74.6,
            "reference_id": "3210130809",
            "attachment_count": 0,
        }
        result = _history_row(dict(row))
        self.assertTrue(result["can_edit"])
        self.assertGreater(result["edit_seconds_remaining"], 0)
        self.assertEqual(result["category_code"], "fuel")

    def test_history_row_locks_requests_older_than_one_minute(self):
        created = (datetime.now(timezone.utc) - timedelta(seconds=75)).isoformat()
        row = {
            "id": 13,
            "title": "Roadside assistance",
            "description": "Flat tyre",
            "created": created,
            "latitude": 26.5,
            "longitude": 74.6,
            "reference_id": "3210130810",
            "attachment_count": 0,
        }
        result = _history_row(dict(row))
        self.assertFalse(result["can_edit"])
        self.assertEqual(result["edit_seconds_remaining"], 0)
        self.assertEqual(result["category_code"], "breakdown")

    def test_legacy_personal_safety_title_maps_to_category(self):
        self.assertEqual(TITLE_CATEGORIES["personal safety"], "personal_safety")

    def test_all_sharing_options_default_to_enabled_for_each_request(self):
        payload = HelpPayload(category="fuel", location={"latitude": 26.5, "longitude": 74.6})
        self.assertTrue(all(payload.share_options.model_dump().values()))

    def test_legacy_help_writer_creates_phone_suffix_plus_utc_time_reference(self):
        class Result:
            def __init__(self, row=None):
                self.row = row
            def fetchone(self):
                return self.row

        db = Mock()
        db.transaction.return_value = nullcontext()
        db.execute.side_effect = [
            Result({"id": "device-1"}),
            Result({"id": 41, "created": "2026-12-29T10:11:12+00:00"}),
            Result(None),
            Result(None),
        ]
        body = SimpleNamespace(
            category="fuel",
            description="Fuel exhausted",
            location=SimpleNamespace(latitude=26.5, longitude=74.6),
        )
        result = create_legacy(body, {"id": "device-1", "profile": json.dumps({"phone": "9876543227"})}, db)
        self.assertRegex(result["reference_id"], r"^3227\d{6}$")
        self.assertEqual(result["attachment_count"], 0)
        self.assertTrue(all(result["share_options"].values()))


if __name__ == "__main__":
    unittest.main()
