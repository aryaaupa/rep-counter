"""Submission figures (TIFF, 300 dpi, LZW; PNG previews) from results/. Usage: python3 -I src/figures.py <repo_dir>"""
import json, os, sys
import numpy as np, pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image

R = sys.argv[1]; OUT = f"{R}/figures"; os.makedirs(OUT, exist_ok=True)
d = pd.read_csv(f"{R}/results/sessions.csv.gz"); S = json.load(open(f"{R}/results/summary.json"))
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 8, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.titlesize": 9, "axes.titleweight": "bold", "axes.titlelocation": "left", "legend.frameon": False})
C = {"bazi": "#1f5fa8", "nocal": "#8c8c8c", "thresh": "#d9822b", "s2s": "#2e9b6b"}
L = {"bazi": "Bazi", "nocal": "No calibration", "thresh": "Simple threshold", "s2s": "Sit2Stand-derived"}
M = {"bazi": "o", "nocal": "s", "thresh": "^", "s2s": "D"}
RC = {"count_always": ("Count always", "#444444", "x"), "deployed_gate": ("Deployed calibration gate", "#1f5fa8", "o"),
      "end_check_only": ("End check only (exploratory)", "#b23a48", "^"), "gate_plus_end_check": ("Gate + end check (exploratory)", "#6a3d9a", "s")}

def par(c, k, default=0.0):
    for kv in c.split(";"):
        a, b = kv.split("=")
        if a == k:
            try: return float(b)
            except ValueError: return b
    return default
def exact(g, c):
    x = g[g[c].notna()]; return 100 * (x[c] == x.truth).mean() if len(x) else np.nan
def save(fig, name):
    fig.savefig(f"{OUT}/{name}.tiff", dpi=300, bbox_inches="tight", pil_kwargs={"compression": "tiff_lzw"})
    fig.savefig(f"{OUT}/{name}.png", dpi=150, bbox_inches="tight"); plt.close(fig)

# Fig 1: pipeline (from the previous manuscript version), converted to TIFF
if os.path.exists(f"{R}/figures/source/fig1_pipeline.png"):
    Image.open(f"{R}/figures/source/fig1_pipeline.png").convert("RGB").save(f"{OUT}/Fig1.tiff", dpi=(300, 300), compression="tiff_lzw")

# Fig 2: multi-participant replication and Kinect
e1 = d[d.exp == "E1_participants"].assign(noise=lambda x: x.cond.map(lambda c: par(c, "noise")))
fig, ax = plt.subplots(1, 3, figsize=(7.1, 2.5), gridspec_kw={"width_ratios": [1.2, 1.2, 1]})
for i, mv in enumerate(["squat", "sit_to_stand"]):
    g0 = e1[(e1.movement == mv) & (e1.fps >= 8)]
    for c in C:
        per = g0.groupby(["noise", "participant"]).apply(lambda g: exact(g, c)).unstack().astype(float)
        m = per.mean(1); lo, hi = per.min(1), per.max(1)
        ax[i].errorbar(m.index + {"bazi": -.24, "nocal": -.08, "thresh": .08, "s2s": .24}[c], m, yerr=[m - lo, hi - m],
                       color=C[c], marker=M[c], ms=3.5, lw=1, capsize=1.5, label=L[c])
    ax[i].set_title(f"{'AB'[i]}  {'Squat' if mv == 'squat' else 'Sit-to-stand'} (Vicon)")
    ax[i].set_xlabel("Per-frame noise SD (°)"); ax[i].set_ylim(-3, 103); ax[i].set_xticks([0, 2, 4, 6, 8])
ax[0].set_ylabel("Exact-count sessions (%)"); ax[0].legend(loc="lower left", fontsize=7)
e2 = d[d.exp == "E2_kinect"]; xs = np.arange(4); w = .38
for j, s in enumerate(["vicon", "kinect"]):
    ax[2].bar(xs + (j - .5) * w, [exact(e2[e2.system == s], c) for c in C], w, color=[C[c] for c in C], alpha=1 if s == "vicon" else .55,
              edgecolor="black", lw=.4, hatch=None if s == "vicon" else "///")
ax[2].set_xticks(xs, ["Bazi", "No cal.", "Thresh.", "S2S"]); ax[2].set_ylim(0, 103)
ax[2].set_title("C  Vicon vs Kinect"); ax[2].set_ylabel("Exact-count sessions (%)")
fig.tight_layout(); save(fig, "Fig2")

# Fig 3: error structures
fig, ax = plt.subplots(1, 4, figsize=(7.1, 2.3), sharey=True)
g = d[d.exp == "E3a_gain"].assign(gain=lambda x: x.cond.map(lambda c: par(c, "gain")), bias=lambda x: x.cond.map(lambda c: par(c, "bias")))
for c in C:
    for b, ls in ((0, "-"), (15, "--")):
        s = g[g.bias == b].groupby("gain").apply(lambda x: exact(x, c)); ax[0].plot(s.index, s.values, ls, color=C[c], marker=M[c], ms=2.5, lw=1, label=L[c] if b == 0 else None)
ax[0].set_title("A  Gain error"); ax[0].set_xlabel("Gain (solid +0°, dashed +15°)")
g = d[(d.exp == "E3b_drift") & ~d.cond.str.contains("rwSigma")].assign(r=lambda x: x.cond.map(lambda c: par(c, "driftRate")))
for c in C: s = g.groupby("r").apply(lambda x: exact(x, c)); ax[1].plot(s.index, s.values, color=C[c], marker=M[c], ms=2.5, lw=1)
ax[1].set_title("B  Linear drift"); ax[1].set_xlabel("Drift (°/s)")
g = d[(d.exp == "E3b_drift") & d.cond.str.contains("rwSigma")].assign(r=lambda x: x.cond.map(lambda c: par(c, "rwSigma")))
for c in C: s = g.groupby("r").apply(lambda x: exact(x, c)); ax[2].plot(s.index, s.values, color=C[c], marker=M[c], ms=2.5, lw=1)
ax[2].set_title("C  Random walk"); ax[2].set_xlabel("σ (°/√s)"); ax[2].set_xscale("log", base=2)
g = d[(d.exp == "E3c_hetero") & d.cond.str.contains("noise=2;")].assign(k=lambda x: x.cond.map(lambda c: par(c, "hetK")))
for c in C: s = g.groupby("k").apply(lambda x: exact(x, c)); ax[3].plot(s.index, s.values, color=C[c], marker=M[c], ms=2.5, lw=1)
cal = g.groupby("k").cal_done.mean() * 100; ax[3].plot(cal.index, cal.values, ":", color=C["bazi"], lw=1.2, label="Bazi calibrated")
ax[3].set_title("D  Heteroscedastic"); ax[3].set_xlabel("k in SD = 2° + k·θ")
ax[0].set_ylabel("Exact-count sessions (%)"); ax[0].set_ylim(-3, 103)
h1, l1 = ax[0].get_legend_handles_labels(); h2, l2 = ax[3].get_legend_handles_labels()
fig.legend(h1 + h2, l1 + l2, loc="lower center", ncol=5, bbox_to_anchor=(0.5, -0.1), fontsize=7); fig.tight_layout(); save(fig, "Fig3")

# Fig 4: movement amplitude and landmark loss
fig, ax = plt.subplots(1, 3, figsize=(7.1, 2.4))
e9 = d[d.exp == "E9_rom"].assign(depth=lambda x: x.cond.map(lambda c: par(c, "depth", 1.0)), inc=lambda x: x.cond.map(lambda c: par(c, "incompleteReturn")))
for c in C:
    s = e9[(e9.inc == 0) & (e9.system == "vicon")].groupby("depth").apply(lambda x: exact(x, c)); ax[0].plot(s.index, s.values, color=C[c], marker=M[c], ms=2.5, lw=1, label=L[c])
    s = e9[(e9.depth == 1) & (e9.system == "vicon")].groupby("inc").apply(lambda x: exact(x, c)); ax[1].plot(s.index, s.values, color=C[c], marker=M[c], ms=2.5, lw=1)
ax[0].set_title("A  Shallower movement"); ax[0].set_xlabel("Excursion scale (× recorded)"); ax[0].set_ylabel("Exact-count sessions (%)")
ax[1].set_title("B  Incomplete return"); ax[1].set_xlabel("Floor between reps (× excursion)")
dep = pd.DataFrame([{"b": r["burstFrames"], "e": r["burstEvery"], "x": r["bazi"]["exact_pct"]} for r in S["E10_landmark_loss_deployed"]])
alt = pd.DataFrame([{"b": r["burstFrames"], "e": r["burstEvery"], "x": r["bazi"]["exact_pct"]} for r in S.get("E10_landmark_loss_reset_only_alternative", [])])
for e, ls in ((2, "-"), (5, "--")):
    s = dep[dep.e == e].sort_values("b"); ax[2].plot(s.b, s.x, ls, color=C["bazi"], marker="o", ms=3, lw=1.2, label=f"Deployed (pause/cancel), every {e} s")
    if len(alt): s = alt[alt.e == e].sort_values("b"); ax[2].plot(s.b, s.x, ls, color="#999999", marker="o", ms=3, lw=1.2, label=f"Counter reset only, every {e} s")
ax[2].set_title("C  Landmark-loss bursts (Bazi)"); ax[2].set_xlabel("Frames lost per burst"); ax[2].set_xticks([1, 2, 3])
for a in ax: a.set_ylim(-3, 103)
ax[0].legend(fontsize=6.3, loc="lower right"); ax[2].legend(fontsize=6, loc="center right"); fig.tight_layout(); save(fig, "Fig4")

# Fig 5: abstention
A = S["abstention"]; cv = S["abstention_curves"]
fig, ax = plt.subplots(1, 3, figsize=(7.1, 2.6), gridspec_kw={"width_ratios": [1.15, 1.1, 1]})
for s, rn in (("score_cal", "deployed_gate"), ("score_end", "end_check_only"), ("score_both", "gate_plus_end_check")):
    ax[0].plot(np.array(cv[s]["coverage"]) * 100, np.array(cv[s]["exact"]) * 100, color=RC[rn][1], lw=1.2)
for rn, (lab, col, mk) in RC.items():
    r = A["out_of_fold_all_participants"][rn]; ax[0].plot(r["coverage_pct"], r["exact_among_reported_pct"], mk, color=col, ms=5, mfc="white", label=lab)
ax[0].set_xlabel("Coverage (%)"); ax[0].set_ylabel("Exact among reported (%)"); ax[0].set_ylim(70, 101); ax[0].set_xlim(0, 101)
ax[0].set_title("A  Accuracy-coverage"); ax[0].legend(fontsize=5.8, loc="lower left")
pl = pd.DataFrame(S["abstention_participant_level"])
for k, rn in enumerate(RC):
    ax[1].scatter(np.full(len(pl), k) + np.linspace(-.18, .18, len(pl)), pl[rn + "_exact_pct"], s=9, color=RC[rn][1])
    ax[1].hlines(pl[rn + "_exact_pct"].median(), k - .28, k + .28, color="black", lw=1)
ax[1].set_xticks(range(4), ["Always", "Gate", "End", "Both"]); ax[1].set_ylabel("Exact among reported (%)")
ax[1].set_title("B  Per participant (out-of-fold)")
# mixture robustness: recompute distribution from summary quantiles is not possible; draw named mixtures instead
nm = S["mixture_robustness"]["named_mixtures"]; names = list(nm); y = np.arange(len(names))
for k, rn in enumerate(RC):
    ax[2].scatter([nm[n][rn]["exact_among_reported_pct"] for n in names], y + (k - 1.5) * .15, color=RC[rn][1], marker=RC[rn][2], s=14)
ax[2].set_yticks(y, [n.replace("_", " ") for n in names], fontsize=6.5); ax[2].set_xlabel("Exact among reported (%)")
ax[2].set_title("C  By error mixture")
fig.tight_layout(); save(fig, "Fig5")

# Fig 6: drift families that were not used to set the end-check threshold
fam = pd.DataFrame(S["E8_drift_families"]); fam = fam[fam.wrong_sessions_caught_by_end_check_pct.notna()]
fam["label"] = fam.apply(lambda r: f"{r.family} {r.amp:+.0f}°" + (f" ({r.cond.split(';')[-1]})" if r.family in ("saturating", "oscillatory", "step") else ""), axis=1)
fam = fam.sort_values(["family", "amp"])
fig, ax = plt.subplots(figsize=(5.2, 0.22 * len(fam) + 0.8))
yy = np.arange(len(fam))
ax.barh(yy, 100 - fam.count_always_exact_pct, color="#cccccc", label="Sessions counted wrongly (%)")
ax.barh(yy, (100 - fam.count_always_exact_pct) * fam.wrong_sessions_caught_by_end_check_pct / 100, color="#b23a48", label="… of which caught by end check")
ax.set_yticks(yy, fam.label, fontsize=6.3); ax.invert_yaxis(); ax.set_xlabel("Sessions (%)"); ax.legend(fontsize=6.5, loc="upper center", bbox_to_anchor=(0.5, -0.09), ncol=2)
ax.set_title("Drift families held out from threshold selection"); fig.tight_layout(); save(fig, "Fig6")

# Fig 7: negative controls
n = pd.DataFrame(S["E5_negatives"])
fig, ax = plt.subplots(1, 2, figsize=(6.5, 2.3))
wk = n[n.task == "walking"].sort_values("fps")
for c in C: ax[0].plot(wk.fps, wk[c + "_mean_false"], color=C[c], marker=M[c], ms=3, lw=1, label=L[c])
ax[0].axhline(6, color="k", lw=.5, ls=":"); ax[0].set_title("A  Walking, right knee (true 0)"); ax[0].set_xlabel("Frames/s"); ax[0].set_ylabel("Mean false repetitions")
st = n[(n.task == "still") & (n.fps == 12)].sort_values("noise")
for c in C: ax[1].plot(st.noise, st[c + "_mean_false"], color=C[c], marker=M[c], ms=3, lw=1)
ax[1].set_title("B  Standing still 20 s, 12 frames/s"); ax[1].set_xlabel("Noise SD (°)"); ax[1].set_ylabel("Mean false repetitions")
ax[0].legend(fontsize=6.5, loc="center right"); fig.tight_layout(); save(fig, "Fig7")

# Fig 8: start-threshold sensitivity
sens = [r for r in S["E7_sensitivity"] if r["config"].startswith("start_") or r["config"] == "production"]
scale = lambda cfg: 1.0 if cfg == "production" else float(cfg.split("x")[1])
fig, ax = plt.subplots(figsize=(3.6, 2.6))
for split, cond, lab, col, ls in (("test", "fps=12;noise=2;calNoise=1;driftRate=0.5", "UI-PRMD, drift 0.5°/s", "#1f5fa8", "-"),
                                  ("dev", "fps=5;noise=4;calNoise=1", "OpenCap squat, 5 frames/s", "#d9822b", "-"),
                                  ("walking", "fps=12;noise=2;calNoise=1", "Walking: zero counted", "#b23a48", "--")):
    rs = sorted([(scale(r["config"]), r["exact_by_condition"][cond]) for r in sens if r["split"] == split])
    ax.plot([a for a, _ in rs], [b for _, b in rs], ls, color=col, marker="o", ms=3, lw=1.2, label=lab)
ax.axvline(1, color="k", lw=.5, ls=":"); ax.text(1.01, 97, "deployed", fontsize=6.5, va="top")
ax.set_xlabel("Start-threshold scale"); ax.set_ylabel("Exact sessions (%)"); ax.set_ylim(-3, 103); ax.legend(fontsize=6.5, loc="upper left")
fig.tight_layout(); save(fig, "Fig8")
print("figures ok")
