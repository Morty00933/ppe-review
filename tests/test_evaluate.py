import unittest

from evaluate import evaluate


def frame(name, actual, predicted):
    return {"frame": name, "actual": {"mask": actual, "hairnet": "covered"},
            "predicted": {"mask": predicted, "hairnet": "covered"}}


class EvaluationTest(unittest.TestCase):
    def test_metrics(self):
        report = evaluate([
            frame("a", "missing", "lowered"), frame("b", "covered", "missing"),
            frame("c", "missing", "unclear"), frame("d", "unclear", "lowered"),
            frame("e", "no_person", "no_person"),
        ])
        self.assertEqual(report["mask"], dict(
            tp=1, fp=1, fn=1, tn=1, skipped=1, uncertain=1,
            precision=0.5, recall=0.5, f1=0.5, coverage=0.75,
        ))
        self.assertIsNone(report["hairnet"]["f1"])
        self.assertIsNone(evaluate([frame("a", "unclear", "covered")])["mask"]["coverage"])

    def test_input(self):
        row = frame("a", "missing", "covered")
        for bad in [[], [row, row], [frame("b", "missing", "unknown")]]:
            with self.assertRaises(ValueError):
                evaluate(bad)
