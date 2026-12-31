import unittest
from datetime import datetime, timezone
from unittest.mock import Mock

from fastapi import FastAPI, HTTPException

from help_requests import install


class FakeResult:
    def __init__(self, rows=None, row=None):
        self.rows = rows or []
        self.row = row

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.row


class HelpHistoryEndpointTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        app = FastAPI()
        install(app, device=lambda: None, connection=lambda: None)
        cls.endpoint = staticmethod(next(
            route.endpoint for route in app.routes
            if getattr(route, "path", None) == "/help/requests/search"
        ))

    def test_search_is_account_scoped_and_returns_pagination_metadata(self):
        db = Mock()
        db.execute.side_effect = [
            FakeResult(row={"total": 2}),
            FakeResult(rows=[{
                "id": 15,
                "title": "Fuel Emergency",
                "description": "Fuel exhausted near NH-48",
                "created": datetime.now(timezone.utc).isoformat(),
                "latitude": None,
                "longitude": None,
                "reference_id": "1234150012",
                "share_options": {},
                "attachment_count": 0,
            }]),
        ]

        response = self.endpoint(
            q="NH-48", category="roadside", limit=1, offset=0,
            user={"id": "owner-1"}, db=db,
        )

        self.assertEqual(response["total"], 2)
        self.assertEqual(response["offset"], 0)
        self.assertEqual(response["limit"], 1)
        self.assertTrue(response["has_more"])
        self.assertEqual(len(response["items"]), 1)
        self.assertEqual(response["items"][0]["category_code"], "fuel")

        count_sql, count_parameters = db.execute.call_args_list[0].args
        page_sql, page_parameters = db.execute.call_args_list[1].args
        self.assertIn("a.owner=%s", count_sql)
        self.assertIn("Roadside assistance", count_parameters)
        self.assertIn("Fuel Emergency", count_parameters)
        self.assertEqual(count_parameters[0], "owner-1")
        self.assertIn("ORDER BY a.id DESC", page_sql)
        self.assertEqual(page_parameters[-2:], [1, 0])

    def test_search_does_not_treat_percent_or_underscore_as_wildcards(self):
        db = Mock()
        db.execute.side_effect = [
            FakeResult(row={"total": 0}),
            FakeResult(rows=[]),
        ]
        response = self.endpoint(
            q="50%_off", category="all", limit=20, offset=0,
            user={"id": "owner-2"}, db=db,
        )
        self.assertEqual(response["items"], [])
        self.assertFalse(response["has_more"])
        _, parameters = db.execute.call_args_list[0].args
        self.assertEqual(parameters, ["owner-2", "50%_off"])

    def test_search_rejects_invalid_category_and_page_bounds(self):
        db = Mock()
        with self.assertRaises(HTTPException) as invalid_category:
            self.endpoint(q="", category="invalid", limit=20, offset=0,
                          user={"id": "owner-3"}, db=db)
        self.assertEqual(invalid_category.exception.status_code, 422)

        with self.assertRaises(HTTPException) as invalid_limit:
            self.endpoint(q="", category="all", limit=100, offset=0,
                          user={"id": "owner-3"}, db=db)
        self.assertEqual(invalid_limit.exception.status_code, 422)
        db.execute.assert_not_called()


if __name__ == "__main__":
    unittest.main()
