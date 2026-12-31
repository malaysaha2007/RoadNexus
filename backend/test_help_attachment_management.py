"""Focused unit tests for Help attachment validation and edit accounting."""
from io import BytesIO
import unittest
from uuid import uuid4

from fastapi import HTTPException

from help_requests import (
    MAX_FILES,
    MAX_TOTAL_BYTES,
    _classify_media,
    _parse_removed_attachment_ids,
    _read_uploads,
    _validate_attachment_update,
)


class FakeUpload:
    def __init__(self, filename, content_type, content):
        self.filename = filename
        self.content_type = content_type
        self.file = BytesIO(content)


class HelpAttachmentManagementTests(unittest.TestCase):
    def test_supported_image_signatures_are_detected_from_bytes(self):
        samples = [
            (b"\xff\xd8\xff\xe0jpeg-data", ("image/jpeg", "image", ".jpg")),
            (b"\x89PNG\r\n\x1a\nimage-data", ("image/png", "image", ".png")),
            (b"GIF89aimage-data", ("image/gif", "image", ".gif")),
            (b"RIFF\x00\x00\x00\x00WEBPimage-data", ("image/webp", "image", ".webp")),
        ]
        for content, expected in samples:
            with self.subTest(expected=expected):
                self.assertEqual(_classify_media(content), expected)

    def test_supported_video_signatures_are_detected_from_bytes(self):
        mp4 = b"\x00\x00\x00\x18ftypisom" + b"\x00" * 8
        webm = b"\x1a\x45\xdf\xa3\x80\x42\x82\x84webm"
        matroska = b"\x1a\x45\xdf\xa3\x80\x42\x82\x88matroska"
        self.assertEqual(_classify_media(mp4), ("video/mp4", "video", ".mp4"))
        self.assertEqual(_classify_media(webm), ("video/webm", "video", ".webm"))
        self.assertEqual(_classify_media(matroska), ("video/x-matroska", "video", ".mkv"))

    def test_unsupported_bytes_are_not_accepted_as_media(self):
        self.assertIsNone(_classify_media(b"this is not a real image or video"))

    def test_upload_filename_is_reduced_to_a_safe_basename_and_real_extension(self):
        jpeg = b"\xff\xd8\xff\xe0jpeg-data"
        uploads = _read_uploads([FakeUpload("../../private\\photo.png", "image/jpeg", jpeg)])
        self.assertEqual(uploads[0].filename, "photo.jpg")
        self.assertEqual(uploads[0].content_type, "image/jpeg")
        self.assertEqual(uploads[0].media_type, "image")
        self.assertEqual(uploads[0].content, jpeg)

    def test_declared_media_type_must_match_detected_content(self):
        jpeg = b"\xff\xd8\xff\xe0jpeg-data"
        with self.assertRaises(HTTPException) as caught:
            _read_uploads([FakeUpload("photo.jpg", "video/mp4", jpeg)])
        self.assertEqual(caught.exception.status_code, 415)

    def test_unknown_file_bytes_are_rejected_even_with_image_mime_type(self):
        with self.assertRaises(HTTPException) as caught:
            _read_uploads([FakeUpload("fake.jpg", "image/jpeg", b"not a jpeg")])
        self.assertEqual(caught.exception.status_code, 415)

    def test_upload_count_limit_is_enforced(self):
        files = [FakeUpload(f"{i}.jpg", "image/jpeg", b"\xff\xd8\xff\xe0x") for i in range(MAX_FILES + 1)]
        with self.assertRaises(HTTPException) as caught:
            _read_uploads(files)
        self.assertEqual(caught.exception.status_code, 413)

    def test_removed_attachment_ids_require_a_json_string_array(self):
        first, second = uuid4(), uuid4()
        parsed = _parse_removed_attachment_ids(f'["{first}","{second}"]')
        self.assertEqual(parsed, [first, second])
        self.assertEqual(_parse_removed_attachment_ids(None), [])
        with self.assertRaises(HTTPException):
            _parse_removed_attachment_ids('{"id":"not-an-array"}')

    def test_duplicate_or_invalid_attachment_ids_are_rejected(self):
        identifier = uuid4()
        with self.assertRaises(HTTPException) as duplicate:
            _parse_removed_attachment_ids(f'["{identifier}","{identifier}"]')
        self.assertEqual(duplicate.exception.status_code, 422)
        with self.assertRaises(HTTPException) as invalid:
            _parse_removed_attachment_ids('["not-a-uuid"]')
        self.assertEqual(invalid.exception.status_code, 422)

    def test_final_limits_are_calculated_after_requested_removals(self):
        first, second = uuid4(), uuid4()
        existing = [
            {"attachment_id": first, "size_bytes": MAX_TOTAL_BYTES - 10},
            {"attachment_id": second, "size_bytes": 10},
        ]
        # Removing the larger file makes room for a new ten-byte upload.
        upload = type("Upload", (), {"content": b"0123456789"})()
        count, size = _validate_attachment_update(existing, [first], [upload])
        self.assertEqual(count, 2)
        self.assertEqual(size, 20)

    def test_final_count_and_size_limits_are_enforced(self):
        identifiers = [uuid4() for _ in range(MAX_FILES)]
        existing = [{"attachment_id": item, "size_bytes": 1} for item in identifiers]
        upload = type("Upload", (), {"content": b"x"})()
        with self.assertRaises(HTTPException) as too_many:
            _validate_attachment_update(existing, [], [upload])
        self.assertEqual(too_many.exception.status_code, 413)

        existing_large = [{"attachment_id": uuid4(), "size_bytes": MAX_TOTAL_BYTES}]
        with self.assertRaises(HTTPException) as too_large:
            _validate_attachment_update(existing_large, [], [upload])
        self.assertEqual(too_large.exception.status_code, 413)

    def test_cannot_remove_an_attachment_not_belonging_to_this_request(self):
        existing = [{"attachment_id": uuid4(), "size_bytes": 10}]
        foreign_id = uuid4()
        with self.assertRaises(HTTPException) as caught:
            _validate_attachment_update(existing, [foreign_id], [])
        self.assertEqual(caught.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
