import unittest
from datetime import datetime, timedelta, timezone
import json
import re
from contextlib import nullcontext
from types import SimpleNamespace
from unittest.mock import Mock

from help_requests import HelpPayload, _history_row, _history_filter_clause, _phone_suffix, _stored_description, TITLE_CATEGORIES, create_legacy


class HelpRequestUtilityTests(unittest.TestCase):
    def test_reference_phone_suffix_uses_last_four_digits(self):
        user = {"profile": json.dumps({"phone": "+91 98765 43210"})}
        self.assertEqual(_phone_suffix(user), "3210")

    def test_missing_phone_uses_safe_placeholder_suffix(self):
        self.assertEqual(_phone_suffix({"profile": "{}"}), "0000")

    def test_history_row_exposes_server_calculated_edit_window(self):
        created = (datetime.now(timezone.utc) - timedelta(minutes=4, seconds=20)).isoformat()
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

    def test_history_row_locks_requests_older_than_five_minutes(self):
        created = (datetime.now(timezone.utc) - timedelta(minutes=5, seconds=15)).isoformat()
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

    def test_history_filter_searches_all_categories_by_default(self):
        clause, parameters = _history_filter_clause("all", "NH-48")
        self.assertIn("a.owner=%s", clause)
        self.assertIn("a.kind='Help'", clause)
        self.assertIn("position(%s in lower(concat_ws", clause)
        self.assertEqual(parameters, ["nh-48"])

    def test_history_filter_maps_roadside_to_fuel_and_breakdown(self):
        clause, parameters = _history_filter_clause("roadside", "fuel")
        self.assertIn("a.title IN (%s,%s)", clause)
        self.assertEqual(parameters, ["Roadside assistance", "Fuel Emergency", "fuel"])

    def test_history_filter_treats_like_wildcards_as_literal_search_text(self):
        clause, parameters = _history_filter_clause("all", "  50%_off  ")
        self.assertIn("position(%s in", clause)
        self.assertEqual(parameters, ["50%_off"])

    def test_history_filter_rejects_unknown_categories(self):
        from fastapi import HTTPException
        with self.assertRaises(HTTPException) as caught:
            _history_filter_clause("unexpected", "test")
        self.assertEqual(caught.exception.status_code, 422)

    def test_all_optional_sharing_options_default_to_disabled(self):
        payload = HelpPayload(category="fuel", location={"latitude": 26.5, "longitude": 74.6})
        self.assertFalse(any(payload.share_options.model_dump().values()))

    def test_manual_location_is_accepted_without_gps_coordinates(self):
        payload = HelpPayload(category="fuel", manual_location="NH-48 near the next exit")
        self.assertIsNone(payload.location)
        self.assertEqual(payload.manual_location, "NH-48 near the next exit")

    def test_manual_location_is_required_when_gps_is_unavailable(self):
        from pydantic import ValidationError
        with self.assertRaises(ValidationError):
            HelpPayload(category="fuel")

    def test_manual_location_is_saved_in_the_description(self):
        payload = HelpPayload(category="fuel", manual_location="NH-48 near the next exit")
        self.assertEqual(
            _stored_description(payload),
            "Landmark · NH-48 near the next exit",
        )

    def test_manual_location_replaces_an_existing_landmark_line(self):
        payload = HelpPayload(
            category="fuel",
            manual_location="Near the next exit",
            description="Fuel exhausted\nLandmark · Old location",
        )
        self.assertEqual(
            _stored_description(payload),
            "Fuel exhausted\nLandmark · Near the next exit",
        )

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
        self.assertFalse(any(result["share_options"].values()))


if __name__ == "__main__":
    unittest.main()
