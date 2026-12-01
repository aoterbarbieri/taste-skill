#!/usr/bin/env python3
"""Algoritmo SM-2 para tarjetas en JSON. Solo biblioteca estándar.

cards.json: [{"id": 1, "front": "...", "back": "...", "ease": 2.5, "repetitions": 0,
              "interval_days": 0, "lapses": 0, "due_at": 0}]
"""
from __future__ import annotations

import json
import sys
import time


def sm2(card: dict, quality: int, now: float | None = None) -> dict:
    now = time.time() if now is None else now
    q = max(0, min(5, int(quality)))
    ease = float(card.get("ease", 2.5))
    reps = int(card.get("repetitions", 0))
    interval = float(card.get("interval_days", 0))
    lapses = int(card.get("lapses", 0))
    if q < 3:
        reps, interval, lapses = 0, 1.0, lapses + 1
    else:
        reps += 1
        interval = 1.0 if reps == 1 else 6.0 if reps == 2 else round(interval * ease, 1)
    ease = max(1.3, ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    return {**card, "ease": round(ease, 3), "repetitions": reps, "interval_days": interval, "lapses": lapses,
            "due_at": now + interval * 86400}


def due(cards: list[dict], now: float | None = None, limit: int = 100) -> list[dict]:
    now = time.time() if now is None else now
    pending = [c for c in cards if float(c.get("due_at", 0)) <= now]
    return sorted(pending, key=lambda c: (-int(c.get("lapses", 0)), float(c.get("due_at", 0))))[:limit]


def main() -> None:
    cmd, path = sys.argv[1], sys.argv[2]
    cards = json.load(open(path, encoding="utf-8"))
    if cmd == "due":
        for c in due(cards):
            print(f"[{c['id']}] {c['front']}")
    elif cmd == "review":
        cid, q = int(sys.argv[3]), int(sys.argv[4])
        cards = [sm2(c, q) if c["id"] == cid else c for c in cards]
        json.dump(cards, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print(json.dumps(next(c for c in cards if c["id"] == cid), ensure_ascii=False))


if __name__ == "__main__":
    main()
