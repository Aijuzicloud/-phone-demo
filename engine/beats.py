#!/usr/bin/env python3
"""Find tempo and the first downbeat of a music file, so scene cuts can land on bars.

Usage: beats.py <audio> <out.json>
Writes {"bpm": float, "downbeat": seconds, "duration": seconds}. Standard library only.
"""

import json
import math
import subprocess
import sys
from array import array

RATE = 11025
HOP = 256
MIN_BPM, MAX_BPM = 70, 180


def decode(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    samples = array("h")
    samples.frombytes(raw[: len(raw) - len(raw) % 2])
    return samples


def onset_envelope(samples):
    """Rise in loudness per hop. Full band, so the kick (where most bars start) outweighs hi-hats."""
    energies = []
    for start in range(0, len(samples) - HOP, HOP):
        total = 0
        for i in range(start, start + HOP):
            total += samples[i] * samples[i]
        energies.append(math.log1p(total / HOP))
    env = [0.0] + [max(0.0, energies[i] - energies[i - 1]) for i in range(1, len(energies))]
    mean = sum(env) / max(1, len(env))
    return [max(0.0, v - mean) for v in env]


def tempo(env):
    hop_s = HOP / RATE
    best = (0.0, 0.0)
    lo = int(60 / MAX_BPM / hop_s)
    hi = int(60 / MIN_BPM / hop_s) + 1
    scores = {}
    for lag in range(lo, hi + 1):
        s = sum(env[i] * env[i - lag] for i in range(lag, len(env)))
        bpm = 60 / (lag * hop_s)
        weight = math.exp(-0.5 * (math.log2(bpm / 120) / 0.9) ** 2)
        scores[lag] = s
        if s * weight > best[0]:
            best = (s * weight, lag)
    lag = best[1]
    a, b, c = scores.get(lag - 1, 0), scores[lag], scores.get(lag + 1, 0)
    denom = a - 2 * b + c
    shift = 0.5 * (a - c) / denom if denom else 0
    return 60 / ((lag + shift) * hop_s)


def comb(env, period, phase):
    score, t = 0.0, phase
    while t < len(env) - 1:
        i = int(t)
        frac = t - i
        score += env[i] * (1 - frac) + env[i + 1] * frac
        t += period
    return score


def refine(env, bpm):
    """Fine tempo over the whole track: a 0.5% error drifts a quarter beat within 30 seconds."""
    hop_s = HOP / RATE
    best = (-1.0, bpm)
    for step in range(-60, 61):
        candidate = bpm * (1 + step * 0.0005)
        period = 60 / candidate / hop_s
        score = max(comb(env, period, period * k / 16) for k in range(16))
        if score > best[0]:
            best = (score, candidate)
    return best[1]


def downbeat(env, bpm):
    """Beat phase with the most onset energy, then the bar phase (of 4) with the loudest beats."""
    hop_s = HOP / RATE
    period = 60 / bpm / hop_s
    best_phase, best_score = 0.0, -1.0
    steps = 32
    for k in range(steps):
        phase = period * k / steps
        score = 0.0
        t = phase
        while t < len(env) - 1:
            i = int(t)
            score += env[i] + 0.5 * env[i + 1]
            t += period
        if score > best_score:
            best_phase, best_score = phase, score
    bar_scores = [0.0] * 4
    t, n = best_phase, 0
    while t < len(env) - 1:
        bar_scores[n % 4] += env[int(t)]
        t += period
        n += 1
    first = max(range(4), key=lambda k: bar_scores[k])
    return (best_phase + first * period) * hop_s


def main():
    if len(sys.argv) != 3:
        raise SystemExit("usage: beats.py <audio> <out.json>")
    samples = decode(sys.argv[1])
    duration = len(samples) / RATE
    env = onset_envelope(samples)
    bpm = refine(env, tempo(env))
    first = downbeat(env, bpm)
    result = {"bpm": round(bpm, 2), "downbeat": round(first, 3), "duration": round(duration, 3)}
    with open(sys.argv[2], "w") as f:
        json.dump(result, f)
    print(f"music: {result['bpm']} bpm, first downbeat {result['downbeat']}s, {result['duration']}s long")


if __name__ == "__main__":
    main()
