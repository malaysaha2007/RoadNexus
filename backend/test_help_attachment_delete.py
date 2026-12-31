"""Ownership and lifecycle tests for deleting saved Help attachments."""
from contextlib import nullcontext
from unittest.mock import Mock
from uuid import uuid4
import unittest

from fastapi import FastAPI, HTTPException

from help_requests import install


class HelpAttachmentDeleteEndpointTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        app = FastAPI()
        install(app, device=lambda: None, connection=lambda: None)
        cls.endpoint = staticmethod(next(
            route.endpoint for route in app.routes
            if getattr(route, "path", None) == "/help/requests/{request_id}/attachments/{attachment_id}/remove"
        ))

    def test_delete_is_scoped_to_request_owner_and_help_record(self):
        request_id = 42
        attachment_id = uuid4()
        db = Mock()
        db.transaction.return_value = nullcontext()
        db.execute.return_value.fetchone.return_value = {"attachment_id": attachment_id}

        result = self.endpoint(
            request_id=request_id,
            attachment_id=attachment_id,
            user={"id": "owner-7"},
            db=db,
        )

        self.assertEqual(result, {"deleted": True, "attachment_id": str(attachment_id)})
        sql, parameters = db.execute.call_args.args
        self.assertIn("DELETE FROM attachments", sql)
        self.assertIn("USING activity", sql)
        self.assertIn("h.owner=%s", sql)
        self.assertIn("h.kind='Help'", sql)
        self.assertEqual(parameters, (request_id, "owner-7", attachment_id))

    def test_missing_or_foreign_attachment_returns_the_same_not_found_response(self):
        db = Mock()
        db.transaction.return_value = nullcontext()
        db.execute.return_value.fetchone.return_value = None

        with self.assertRaises(HTTPException) as caught:
            self.endpoint(
                request_id=43,
                attachment_id=uuid4(),
                user={"id": "owner-8"},
                db=db,
            )

        self.assertEqual(caught.exception.status_code, 404)
        self.assertEqual(
            caught.exception.detail,
            "This attachment could not be found for this Help request.",
        )

    def test_file_deletion_does_not_depend_on_request_edit_deadline(self):
        db = Mock()
        db.transaction.return_value = nullcontext()
        attachment_id = uuid4()
        db.execute.return_value.fetchone.return_value = {"attachment_id": attachment_id}

        self.endpoint(
            request_id=44,
            attachment_id=attachment_id,
            user={"id": "owner-9"},
            db=db,
        )

        sql = db.execute.call_args.args[0]
        self.assertNotIn("created", sql.lower())
        self.assertNotIn("editable_until", sql.lower())
        self.assertNotIn("EDIT_WINDOW", sql)


if __name__ == "__main__":
    unittest.main()
