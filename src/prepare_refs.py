"""Assemble reference trajectories and filter coefficients for bench.mjs.
Usage: python3 -I src/prepare_refs.py <opencap_dir> <uiprmd_knee.json> <out_refs.json>
"""
import csv, hashlib, json, sys
import numpy as np
from scipy.signal import butter

repo, uiprmd, out = sys.argv[1:4]

def opencap(name):
    path = f"{repo}/{name}.csv"
    rows = list(csv.DictReader(open(path)))
    t = [float(r["time_s"]) for r in rows]
    return {"t": t, "right": [float(r["knee_angle_r_deg"]) for r in rows],
            "left": [float(r["knee_angle_l_deg"]) for r in rows],
            "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest()}

# Sit2Stand comparator: 5th-order Butterworth low-pass at 6 Hz (Boswell et al. 2023 code, smooth_ts);
# where 6 Hz is at or above Nyquist, the cutoff is capped at 0.8 x Nyquist (documented adaptation).
butter_coeffs = {}
for fps in (5, 8, 10, 12, 15, 20, 24, 30):
    cutoff = min(6.0, 0.8 * fps / 2)
    b, a = butter(5, cutoff / (fps / 2), btype="low")
    butter_coeffs[str(fps)] = {"b": b.tolist(), "a": a.tolist(), "cutoff_hz": cutoff}

u = json.load(open(uiprmd))
json.dump({"opencap": {"squat": opencap("squat"), "walking": opencap("walking")},
           "uiprmd": u, "butter": butter_coeffs}, open(out, "w"))
print("ok", len(u["episodes"]))
