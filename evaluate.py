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
            if not isinstance(row, dict) or not row:
                raise ValueError("Ожидается объект кадра")
            frame = row.get("frame")
            if not isinstance(frame, str) or not frame.strip() or len(frame) > 128 or (key, frame.strip()) in seen:
                raise ValueError("Укажите уникальный идентификатор кадра")
            seen.add((key, frame.strip()))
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
        result[key] = {
            "tp": tp, "fp": fp, "fn": fn, "tn": tn, "skipped": skipped, "uncertain": unclear,
            "accuracy": ratio(tp + tn, tp + tn + fp + fn),
            "precision": ratio(tp, tp + fp), "recall": ratio(tp, tp + fn),
            "f1": ratio(2 * tp, 2 * tp + fp + fn),
            "coverage": ratio(len(rows) - skipped - unclear, len(rows) - skipped),
        }
    return result


def episodes(frames, step):
    """Consecutive samples only. Split on a missing observation or another state."""
    if type(step) is not int or step <= 0 or not frames:
        raise ValueError("Нужны кадры и положительный шаг в секундах")
    result = []
    active = {}
    for i, pair in enumerate(frames):
        if (not isinstance(pair, list) or len(pair) != 2 or pair[0] not in FIELDS["mask"]
                or pair[1] not in FIELDS["hairnet"] or (pair[0] == "no_person") != (pair[1] == "no_person")):
            raise ValueError("Некорректная пара статусов СИЗ")
        for kind, status in zip(("Маска", "Шапочка"), pair, strict=True):
            if status not in ("lowered", "missing"):
                active.pop(kind, None)
            elif kind in active:
                active[kind][2] = i * step
            else:
                active[kind] = [kind, i*step, i*step]
                result.append(active[kind])
    return result


if __name__ == "__main__":
    data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
    print(json.dumps(evaluate(data), indent=2))
