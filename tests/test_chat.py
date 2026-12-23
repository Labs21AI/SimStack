# SPDX-License-Identifier: MPL-2.0
import json
import unittest
from unittest.mock import patch

from builder import launch


class ChatTests(unittest.TestCase):
    def test_request(self):
        with patch.object(launch.http.client, "HTTPSConnection") as https:
            conn = https.return_value
            response = conn.getresponse.return_value
            response.status = 200
            response.read.return_value = json.dumps({"output": [{"content": [
                {"type": "output_text", "text": '{"reply":"OK"}'}
            ]}]}).encode()
            self.assertEqual(launch.converse("test-secret", "scenario"), '{"reply":"OK"}')
            method, path, payload, headers = conn.request.call_args.args
            self.assertEqual((method, path), ("POST", "/v1/responses"))
            self.assertEqual(headers["Authorization"], "Bearer test-secret")
            self.assertNotIn("test-secret", payload)
            self.assertFalse(json.loads(payload)["store"])
            conn.close.assert_called_once()

    def test_prompt_cap(self):
        with patch.object(launch, "request_text") as request:
            with self.assertRaises(ValueError):
                launch.converse("unused", "x" * 48001)
            request.assert_not_called()
