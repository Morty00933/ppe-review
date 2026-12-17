"""Покадровая оценка СИЗ по парам ручной и машинной разметки."""

import json
import sys
from pathlib import Path

from server import FIELDS


def ratio(a, b):
    return a / b if b else None


def evaluate(rows):
    if not isinstance(rows, list) or not rows:
        raise ValueError("Нужен непустой список кадров")
    seen = set()
    result = {}
    for key in ("mask", "hairnet"):
        tp = fp = fn = tn = skipped = unclear = 0
        for row in rows:
            if not isinstance(row, dict):
                raise ValueError("Ожидается объект кадра")
            frame = row.get("frame")
            if not isinstance(frame, str) or not frame.strip() or (key, frame) in seen:
                raise ValueError("Укажите уникальный идентификатор кадра")
            seen.add((key, frame))
            for side in ("actual", "predicted"):
                labels = row.get(side)
                if not isinstance(labels, dict) or not {"mask", "hairnet"} <= labels.keys():
                    raise ValueError(f"В {frame} нужны mask и hairnet для {side}")
                if (labels["mask"] == "no_person") != (labels["hairnet"] == "no_person"):
                    raise ValueError(f"Противоречивая разметка {side} в {frame}")
            actual, predicted = row["actual"][key], row["predicted"][key]
            if actual not in FIELDS[key] or predicted not in FIELDS[key]:
                raise ValueError(f"Недопустимый статус {key} в {frame}")
            if actual == "unclear":
                skipped += 1
                continue
            unclear += predicted == "unclear"
            violation = ("missing", "lowered")
            if actual in violation:
                if predicted in violation:
                    tp += 1
                else:
                    fn += 1
            elif predicted in violation:
                fp += 1
            else:
                tn += 1
        result[key] = dict(
            tp=tp, fp=fp, fn=fn, tn=tn, skipped=skipped, uncertain=unclear,
            accuracy=ratio(tp + tn, tp + tn + fp + fn),
            precision=ratio(tp, tp + fp), recall=ratio(tp, tp + fn),
            f1=ratio(2 * tp, 2 * tp + fp + fn),
            coverage=ratio(len(rows) - skipped - unclear, len(rows) - skipped),
        )
    return result


if __name__ == "__main__":
    data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
    print(json.dumps(evaluate(data), indent=2))
