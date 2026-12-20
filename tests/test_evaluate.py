import unittest

from evaluate import episodes, evaluate


def frame(name, actual, predicted):
    return {"frame": name, "actual": {"mask": actual, "hairnet": "covered"},
            "predicted": {"mask": predicted, "hairnet": "covered"}}


class EvaluationTest(unittest.TestCase):
    def test_metrics(self):
        report = evaluate([
            frame("a", "missing", "lowered"), frame("b", "covered", "missing"),
            frame("c", "missing", "unclear"), frame("d", "unclear", "lowered"),
            {"frame": "e", "actual": {"mask": "no_person", "hairnet": "no_person"},
             "predicted": {"mask": "no_person", "hairnet": "no_person"}},
        ])
        self.assertEqual(report["mask"], {
            "tp": 1, "fp": 1, "fn": 1, "tn": 1, "skipped": 1, "uncertain": 1,
            "precision": 0.5, "recall": 0.5, "f1": 0.5, "coverage": 0.75, "accuracy": 0.5,
        })
        self.assertIsNone(report["hairnet"]["f1"])
        self.assertIsNone(evaluate([frame("a", "unclear", "covered")])["mask"]["coverage"])

    def test_input(self):
        row = frame("a", "missing", "covered")
        for bad in [[], [row, row], [frame("b", "missing", "unknown")]]:
            with self.assertRaises(ValueError):
                evaluate(bad)


class InvalidPairs(unittest.TestCase):
    def test_bad_episodes_and_duplicate_frames(self):
        with self.assertRaises(ValueError):
            evaluate([frame("a","covered","missing"), frame(" a ","covered","missing")])
        for bad in ([], [None], [["no_person","covered"]], [["missing","lowered"]]):
            with self.assertRaises(ValueError):
                episodes(bad, 3)
        with self.assertRaises(ValueError):
            episodes([["missing","covered"]], 0)

    def test_incomplete_or_contradictory(self):
        for row in [None, {"frame": "x"}, frame("x", "covered", "no_person")]:
            with self.assertRaises(ValueError):
                evaluate([row])
