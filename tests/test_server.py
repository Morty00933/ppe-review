import unittest
from unittest.mock import patch
import json
import server


class FrameTests(unittest.TestCase):
    def result(self, value):
        with patch.object(server, "ollama", return_value={
            "done": True, "message": {"content": json.dumps(value)}
        }):
            return server.analyze(b"test")

    def test_valid(self):
        for mask, net in [("lowered", "covered"), ("unclear", "missing"),
                          ("no_person", "no_person"), ("covered", "covered")]:
            row = {"mask": mask, "hairnet": net}
            nose = "no_person" if mask == "no_person" else "no"
            self.assertEqual(self.result(dict(row, nose_above_mask=nose)), row)

    def test_nose_exposed(self):
        result = self.result(dict(mask="covered", hairnet="covered", nose_above_mask="yes"))
        self.assertEqual(result["mask"], "lowered")

    def test_invalid_is_not_a_clean_frame(self):
        for row in [{}, None, {"mask": "covered"},
                    {"mask": "no_person", "hairnet": "missing"},
                    {"mask": "bad", "hairnet": "covered"}]:
            with self.assertRaises(ValueError):
                self.result(row)

    def test_truncation(self):
        with patch.object(server, "ollama", return_value={"done": True, "done_reason": "length"}):
            with self.assertRaises(ValueError):
                server.analyze(b"test")
