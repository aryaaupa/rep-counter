"""Extract knee-flexion time series from UI-PRMD segmented episodes.

Vicon: knee flexion = first Euler component of the tibia segment (relative to femur),
       columns 57 (left tibia, segment 20) and 60 (right tibia, segment 21); 100 Hz.
Kinect: knee flexion = angle between thigh and shank directions (geometric definition, as Bazi
        uses on landmarks), from the lower-leg relative rotation (YXZ Euler); 30 Hz.
Usage: python3 -I extract_uiprmd.py <uiprmd_root> <out.json>
"""
import glob, hashlib, json, math, os, sys
import numpy as np

root, out = sys.argv[1], sys.argv[2]

def R1(ax, t):
    c, s = math.cos(t), math.sin(t)
    return {"x": np.array([[1, 0, 0], [0, c, -s], [0, s, c]]),
            "y": np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]),
            "z": np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]

def kinect_knees(pos, ang):
    # Kinect bone offsets in the position files are constant and point along -y, so the knee
    # angle depends only on the lower-leg rotation relative to the upper leg. Euler triplets are
    # applied in YXZ order (the order stated in the UI-PRMD paper); the ZYX order used by a
    # community visualisation script folds deep flexion past 160 deg and was rejected.
    n = ang.shape[0]
    A = ang.reshape(n, 22, 3)
    res = {}
    for side, j in (("left", 15), ("right", 19)):
        out = []
        for fr in A[:, j]:
            t = dict(zip("xyz", np.radians(fr)))
            v = R1("y", t["y"]) @ R1("x", t["x"]) @ R1("z", t["z"]) @ np.array([0, -1.0, 0])
            out.append(math.degrees(math.acos(max(-1.0, min(1.0, -v[1])))))
        res[side] = out
    return res

def sha(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()

data = {"source": "UI-PRMD (Vakanski et al., Data 2018;3:2), ODC-PDDL-1.0; GitHub mirror jkaethee/UI-PRMD_Exercise_Model",
        "vicon_hz": 100, "kinect_hz": 30, "episodes": [], "hashes": {}}
for folder, correct in (("Segmented Movements", True), ("Incorrect Segmented Movements", False)):
    suf = "" if correct else "_inc"
    for m in ("m01", "m05"):
        for s in range(1, 11):
            for e in range(1, 11):
                stem = f"{m}_s{s:02d}_e{e:02d}"
                va = f"{root}/{folder}/Vicon/Angles/{stem}_angles{suf}.txt"
                ka = f"{root}/{folder}/Kinect/Angles/{stem}_angles{suf}.txt"
                kp = f"{root}/{folder}/Kinect/Positions/{stem}_positions{suf}.txt"
                if not all(os.path.exists(x) for x in (va, ka, kp)):
                    continue
                v = np.loadtxt(va, delimiter=",")
                k = kinect_knees(np.loadtxt(kp, delimiter=","), np.loadtxt(ka, delimiter=","))
                for x in (va, ka, kp):
                    data["hashes"][os.path.relpath(x, root)] = sha(x)
                data["episodes"].append({
                    "movement": "squat" if m == "m01" else "sit_to_stand", "participant": s, "episode": e,
                    "correct": correct,
                    "vicon": {"left": np.round(v[:, 57], 3).tolist(), "right": np.round(v[:, 60], 3).tolist()},
                    "kinect": {side: np.round(k[side], 3).tolist() for side in k},
                })
json.dump(data, open(out, "w"))
print(len(data["episodes"]), "episodes")
