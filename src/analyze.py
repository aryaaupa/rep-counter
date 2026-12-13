"""Compute every reported statistic from results/sessions.csv.gz; write results/summary.json and SI tables.
Usage: python3 -I src/analyze.py <repo_dir>
"""
import json, math, sys
import numpy as np, pandas as pd

R = sys.argv[1]
d = pd.read_csv(f"{R}/results/sessions.csv.gz")
refs = json.load(open(f"{R}/data/refs.json"))
COUNTERS = ["bazi", "nocal", "thresh", "s2s"]
rng = np.random.default_rng(20261213)
S = {}

def wilson(k, n, z=1.96):
    if n == 0: return [None, None]
    p = k / n; den = 1 + z * z / n; c = (p + z * z / (2 * n)) / den
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return [round(100 * max(0, c - h), 2), round(100 * min(1, c + h), 2)]

def exact_stats(df, col):
    x = df[df[col].notna()]; k = int((x[col] == x.truth).sum()); n = len(x); err = x[col] - x.truth
    return {"n": n, "exact": k, "exact_pct": round(100 * k / n, 2) if n else None, "ci95": wilson(k, n),
            "mae": round(float(err.abs().mean()), 3) if n else None,
            "overcount_reps": int(err[err > 0].sum()), "undercount_reps": int(-err[err < 0].sum())}

def boot(df, fn, B=2000, unit="participant"):
    parts = sorted(df[unit].dropna().unique()); groups = {p: df[df[unit] == p] for p in parts}; vals = []
    for _ in range(B):
        v = fn(pd.concat([groups[p] for p in rng.choice(parts, len(parts), replace=True)]))
        if v is not None and np.isfinite(v): vals.append(v)
    return [round(float(np.percentile(vals, 2.5)), 2), round(float(np.percentile(vals, 97.5)), 2)]

def by_cond(df, keys):
    out = []
    for k, g in df.groupby(keys, dropna=False):
        k = k if isinstance(k, tuple) else (k,)
        row = dict(zip(keys, [x.item() if hasattr(x, "item") else x for x in k]))
        row["n_sessions"] = len(g); row["calibrated_pct"] = round(100 * g.cal_done.mean(), 2)
        for c in COUNTERS: row[c] = exact_stats(g, c)
        out.append(row)
    return out

def par(c, key, default=0.0):
    for kv in c.split(";"):
        k, v = kv.split("=")
        if k == key:
            try: return float(v)
            except ValueError: return v
    return default

for col in ("noise", "bias", "gain", "driftRate", "rwSigma", "hetK", "tau", "amp", "depth", "incompleteReturn"):
    d[col] = d.cond.map(lambda c, col=col: par(c, col, 1.0 if col == "depth" else 0.0))
d["drift"] = d.cond.map(lambda c: par(c, "drift", ""))
d["preset"] = d.cond.map(lambda c: par(c, "preset", ""))
d["task"] = d.cond.map(lambda c: par(c, "task", ""))
d["limit"] = np.where(d.movement == "squat", 9.8, 8.4)

# ---- ground-truth QC: a unit is flagged when any annotated episode's excursion from the unit's resting
# angle is below the profile start threshold in that sensor (no threshold counter could detect it).
qc = []
for mv, thr in (("squat", 28), ("sit_to_stand", 24)):
    for correct in (True, False):
        for p in range(1, 11):
            for sysn in ("vicon", "kinect"):
                for knee in ("left", "right"):
                    eps = [e[sysn][knee] for e in refs["uiprmd"]["episodes"] if e["movement"] == mv and e["participant"] == p and e["correct"] == correct]
                    rest = float(np.median([x for e in eps for x in (e[0], e[-1])]))
                    exc = [max(abs(v - rest) for v in e) for e in eps]
                    qc.append({"movement": mv, "correct": int(correct), "participant": p, "system": sysn, "knee": knee,
                               "rest_deg": round(rest, 1), "min_excursion": round(min(exc), 1), "median_excursion": round(float(np.median(exc)), 1),
                               "episodes_below_threshold": int(sum(x < thr for x in exc))})
qc = pd.DataFrame(qc)
S["ground_truth_qc"] = {"flagged_units": qc[qc.episodes_below_threshold > 0].to_dict("records"),
                        "rule": "unit flagged if any annotated repetition's excursion from rest < start threshold"}
flag = qc[qc.episodes_below_threshold > 0][["movement", "correct", "participant", "system", "knee"]].assign(qc_flag=1)
d = d.merge(flag, on=["movement", "correct", "participant", "system", "knee"], how="left"); d["qc_flag"] = d.qc_flag.fillna(0)
S["uiprmd_reference_descriptives"] = qc[(qc.correct == 1) & (qc.system == "vicon")].to_dict("records")

# ---- E0, E1
S["E0_opencap_continuity"] = by_cond(d[d.exp == "E0_opencap"], ["fps", "noise"])
e1 = d[d.exp == "E1_participants"]
S["E1_by_condition"] = by_cond(e1, ["movement", "fps", "noise"])
S["E1_overall"] = {c: exact_stats(e1, c) for c in COUNTERS}
S["E1_overall_cluster_ci"] = {c: boot(e1, lambda x, c=c: 100 * (x[c] == x.truth).mean()) for c in COUNTERS}
S["E1_errors_bazi"] = e1[e1.bazi != e1.truth].groupby(["movement", "participant", "knee", "fps", "noise"]).size().reset_index(name="sessions").to_dict("records")
tab = []
for (mv, p), g in e1.groupby(["movement", "participant"]):
    row = {"movement": mv, "participant": int(p), "sessions": len(g)}
    for c in COUNTERS:
        k = int((g[c] == g.truth).sum()); row[c] = f"{100 * k / len(g):.1f} ({wilson(k, len(g))[0]:.1f}-{wilson(k, len(g))[1]:.1f})"
    tab.append(row)
pd.DataFrame(tab).to_csv(f"{R}/results/S1_Table_participant_E1.csv", index=False)
S["E1_participant_level"] = tab

# ---- Kinect vs Vicon agreement
agree = []
for e in refs["uiprmd"]["episodes"]:
    if not e["correct"]: continue
    for knee in ("left", "right"):
        v = np.array(e["vicon"][knee]); k = np.array(e["kinect"][knee]); tv = np.linspace(0, 1, 101)
        vi = np.interp(tv, np.linspace(0, 1, len(v)), v); ki = np.interp(tv, np.linspace(0, 1, len(k)), k)
        agree.append({"movement": e["movement"], "rmse": float(np.sqrt(np.mean((ki - vi) ** 2))),
                      "peak_diff": float(k.max() - v.max()), "rest_diff": float(np.median([k[0] - v[0], k[-1] - v[-1]]))})
ag = pd.DataFrame(agree)
S["kinect_vs_vicon"] = {mv: {m: [round(float(g[m].median()), 1), round(float(g[m].quantile(.05)), 1), round(float(g[m].quantile(.95)), 1)]
                             for m in ("rmse", "peak_diff", "rest_diff")} for mv, g in ag.groupby("movement")}

# ---- E2 (+ sensitivity to the unobserved between-segment join)
e2 = d[d.exp == "E2_kinect"]
S["E2_overall"] = {s: {c: exact_stats(g, c) for c in COUNTERS} for s, g in e2.groupby("system")}
S["E2_bazi_errors"] = e2[e2.bazi != e2.truth].groupby(["system", "movement", "participant", "knee"]).agg(
    sessions=("seed", "size"), mean_count=("bazi", "mean")).reset_index().to_dict("records")
try:
    jr = pd.read_csv(f"{R}/audit/join_rest.csv.gz")
    S["join_sensitivity"] = {"always_via_rest": {f"{x}_{s}": exact_stats(g, "bazi") for (x, s), g in jr.groupby(["exp", "system"])},
                             "direct_when_not_near_rest": {f"{x}_{s}": exact_stats(g, "bazi") for (x, s), g in d[d.exp.isin(["E1_participants", "E2_kinect"])].groupby(["exp", "system"])}}
except FileNotFoundError:
    pass

# ---- E3
S["E3a_gain"] = by_cond(d[d.exp == "E3a_gain"], ["bias", "gain"])
S["E3b_drift_linear"] = by_cond(d[(d.exp == "E3b_drift") & (d.rwSigma == 0)], ["driftRate"])
S["E3b_drift_randomwalk"] = by_cond(d[(d.exp == "E3b_drift") & (d.rwSigma > 0)], ["rwSigma"])
S["E3c_hetero"] = by_cond(d[d.exp == "E3c_hetero"], ["noise", "hetK"])
S["E3d_combined"] = by_cond(d[d.exp == "E3d_combined"], ["system", "preset"])

# ---- E5 negatives
neg = []
for (task, cond), g in d[d.exp == "E5_negatives"].groupby(["task", "cond"]):
    row = {"task": task, "cond": cond, "fps": int(par(cond, "fps")), "noise": par(cond, "noise"), "sessions": len(g),
           "calibrated_pct": round(100 * g.cal_done.mean(), 1)}
    for c in COUNTERS:
        x = g[c].dropna(); row[c + "_mean_false"] = round(float(x.mean()), 2) if len(x) else None
        row[c + "_max"] = int(x.max()) if len(x) else None; row[c + "_sessions_with_any"] = int((x > 0).sum())
    row["bazi_too_fast_discards_mean"] = round(float(g.bazi_fast.mean()), 2) if g.bazi_fast.notna().any() else None
    neg.append(row)
S["E5_negatives"] = neg

# ---- E6 incorrect (QC-flagged units reported separately)
e6 = d[d.exp == "E6_incorrect"]
S["E6_incorrect_all"] = by_cond(e6, ["movement", "fps"])
S["E6_incorrect_qc_pass"] = by_cond(e6[e6.qc_flag == 0], ["movement", "fps"])
S["E6_bazi_errors"] = e6[e6.bazi != e6.truth].groupby(["movement", "participant", "knee", "qc_flag"]).agg(sessions=("seed", "size"), mean=("bazi", "mean")).reset_index().to_dict("records")

# ---- E7 sensitivity
sens = []
for (cfg, split), g in d[d.exp == "E7_sensitivity"].assign(
        cfg=lambda x: x.cond.str.extract(r"cfg=([^;]+)")[0], split=lambda x: x.cond.str.extract(r"split=([^;]+)")[0]).groupby(["cfg", "split"]):
    m = g.bazi.notna()
    sens.append({"config": cfg, "split": split, "sessions": len(g), "exact_pct": round(100 * (g.bazi[m] == g.truth[m]).mean(), 2),
                 "exact_by_condition": {c: round(100 * (x.bazi[x.bazi.notna()] == x.truth[x.bazi.notna()]).mean(), 1)
                                        for c, x in g.groupby(g.cond.str.replace(r"cfg=[^;]+;split=[^;]+;", "", regex=True))}})
S["E7_sensitivity"] = sens

# ---- E10 landmark-loss bursts: deployed pause/cancel behaviour vs a counter-reset-only alternative
for col in ("burstFrames", "burstEvery"):
    d[col] = d.cond.map(lambda c, col=col: par(c, col, 0.0))
S["E10_landmark_loss_deployed"] = by_cond(d[d.exp == "E10_landmark_loss"], ["burstFrames", "burstEvery"])
try:
    alt = pd.read_csv(f"{R}/audit/e10_reset.csv.gz")
    for col in ("burstFrames", "burstEvery"): alt[col] = alt.cond.map(lambda c, col=col: par(c, col, 0.0))
    S["E10_landmark_loss_reset_only_alternative"] = by_cond(alt, ["burstFrames", "burstEvery"])
except FileNotFoundError:
    pass
try:
    wk = {}
    for name in ("walking_pre_e9aac53", "walking_both_knees_v2"):
        x = pd.read_csv(f"{R}/audit/{name}.csv.gz"); x = x[x.cond.str.contains("walking")]
        wk[name] = x.groupby(["knee", "fps"]).bazi.mean().round(2).reset_index().to_dict("records")
    S["walking_audit"] = wk
except FileNotFoundError:
    pass

# ---- E9 shallow / incomplete movements
S["E9_rom"] = by_cond(d[d.exp == "E9_rom"], ["system", "depth", "incompleteReturn"])

# ---- error direction (reported Bazi counts, UI-PRMD, all experiments except E7)
ui = d[(d.dataset == "uiprmd") & d.bazi.notna() & (d.exp != "E7_sensitivity")]; err = ui.bazi - ui.truth
S["bazi_error_direction_uiprmd"] = {"sessions": len(ui), "exact": int((err == 0).sum()), "over_sessions": int((err > 0).sum()),
                                    "under_sessions": int((err < 0).sum()), "over_reps": int(err[err > 0].sum()), "under_reps": int(-err[err < 0].sum())}

# ---- live calibration (the app keeps calibrating) vs protocol (not measured after the still period)
lv = d[(d.dataset == "uiprmd") & (d.cal_done == 0) & d.exp.isin(["E3c_hetero", "E3d_combined", "E4_coverage"])]
late = lv[lv.live_count.notna()]
S["live_calibration"] = {"protocol_not_measured": len(lv), "calibrated_later_in_live_mode": len(late),
                         "late_exact_pct": round(100 * (late.live_count == late.truth).mean(), 2) if len(late) else None,
                         "late_mean_signed_error": round(float((late.live_count - late.truth).mean()), 2) if len(late) else None}

# ================= Abstention =================
POOL_EXPS = ["E3b_drift", "E3c_hetero", "E3d_combined", "E4_coverage"]
pool = d[(d.dataset == "uiprmd") & d.exp.isin(POOL_EXPS) & d.forced.notna()].copy()
pool["ok"] = pool.forced == pool.truth; pool["abs_end"] = pool.end_shift.abs()
pool["gate"] = pool.cal_done == 1          # deployed (protocol) calibration decision
pool["gate_win"] = pool.cal_spread <= pool.limit  # same rule on the fixed 3-s window
pool["group"] = pool.exp + "|" + pool.cond

def choose_T(df):
    g = df[df.gate]; cands = np.round(np.arange(2, 40.5, 0.5), 1)
    util = [((g.abs_end <= t) & g.ok).sum() - ((g.abs_end <= t) & ~g.ok).sum() for t in cands]
    return float(cands[int(np.argmax(util))])

def rules(df, T):
    return {"count_always": np.ones(len(df), bool), "deployed_gate": df.gate.to_numpy(),
            "end_check_only": (df.abs_end <= T).to_numpy(), "gate_plus_end_check": (df.gate & (df.abs_end <= T)).to_numpy()}

def rule_eval(df, acc):
    a = df[acc]; r = df[~acc]
    return {"sessions": len(df), "coverage_pct": round(100 * len(a) / len(df), 2),
            "exact_among_reported_pct": round(100 * a.ok.mean(), 2) if len(a) else None,
            "exact_among_reported_ci95": wilson(int(a.ok.sum()), len(a)),
            "exact_among_withheld_pct": round(100 * r.ok.mean(), 2) if len(r) else None,
            "wrong_reported": int((~a.ok).sum()), "correct_withheld": int(r.ok.sum())}

def aurc(df, score):
    s = df.sort_values(score, kind="mergesort"); ok = s.ok.to_numpy()
    return float(np.mean(1 - np.cumsum(ok) / np.arange(1, len(s) + 1)))

folds = {"A": ([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]), "B": ([6, 7, 8, 9, 10], [1, 2, 3, 4, 5])}
oof = []; fold_out = {}
for name, (dev_p, test_p) in folds.items():
    T = choose_T(pool[pool.participant.isin(dev_p)]); t = pool[pool.participant.isin(test_p)].copy(); t["T"] = T
    for rn, acc in rules(t, T).items(): t["acc_" + rn] = acc
    oof.append(t)
    fold_out[name] = {"dev_participants": dev_p, "T_deg": T, "test": {rn: rule_eval(t, acc) for rn, acc in rules(t, T).items()}}
oof = pd.concat(oof)
oof["score_cal"] = oof.cal_spread / oof.limit; oof["score_end"] = oof.abs_end / oof["T"]
oof["score_both"] = np.maximum(oof.score_cal, oof.score_end)
RN = ["count_always", "deployed_gate", "end_check_only", "gate_plus_end_check"]
def acc_of(x, rn): a = x[x["acc_" + rn]]; return 100 * a.ok.mean() if len(a) else np.nan
def cov_of(x, rn): return 100 * x["acc_" + rn].mean()
S["abstention"] = {
    "pool": "UI-PRMD Vicon and Kinect sessions from " + ", ".join(POOL_EXPS) + "; counts use the 3-s baseline for every rule",
    "folds": fold_out,
    "out_of_fold_all_participants": {rn: rule_eval(oof, oof["acc_" + rn].to_numpy()) for rn in RN},
    "out_of_fold_cluster_ci": {rn: {"exact_among_reported": boot(oof, lambda x, rn=rn: acc_of(x, rn)),
                                    "coverage": boot(oof, lambda x, rn=rn: cov_of(x, rn)),
                                    "difference_vs_count_always": boot(oof, lambda x, rn=rn: acc_of(x, rn) - acc_of(x, "count_always"))} for rn in RN[1:]},
    "aurc_out_of_fold": {s: round(aurc(oof, s), 4) for s in ("score_cal", "score_end", "score_both")},
    "aurc_cluster_ci": {s: boot(oof, lambda x, s=s: aurc(x, s), B=500) for s in ("score_cal", "score_end", "score_both")},
    "by_experiment": {ex: {rn: rule_eval(g, g["acc_" + rn].to_numpy()) for rn in RN} for ex, g in oof.groupby("exp")},
    "by_system": {s: {rn: rule_eval(g, g["acc_" + rn].to_numpy()) for rn in RN} for s, g in oof.groupby("system")},
    "window_rule_vs_deployed_agreement_pct": round(100 * (pool.gate == pool.gate_win).mean(), 2),
}
pl = []
for p, g in oof.groupby("participant"):
    row = {"participant": int(p), "sessions": len(g), "T_deg": float(g["T"].iloc[0])}
    for rn in RN:
        a = g[g["acc_" + rn]]; k = int(a.ok.sum())
        row[rn + "_coverage_pct"] = round(100 * len(a) / len(g), 1)
        row[rn + "_exact_pct"] = round(100 * k / len(a), 1) if len(a) else None
        row[rn + "_exact_ci95"] = wilson(k, len(a))
    pl.append(row)
S["abstention_participant_level"] = pl
pd.DataFrame([{k: (f"{v[0]}-{v[1]}" if isinstance(v, list) else v) for k, v in r.items()} for r in pl]).to_csv(f"{R}/results/S2_Table_participant_abstention.csv", index=False)
curves = {}
for s in ("score_cal", "score_end", "score_both"):
    srt = oof.sort_values(s, kind="mergesort"); ok = srt.ok.to_numpy(); cov = np.arange(1, len(ok) + 1) / len(ok)
    acc = np.cumsum(ok) / np.arange(1, len(ok) + 1); idx = np.unique(np.linspace(0, len(ok) - 1, 300).astype(int))
    curves[s] = {"coverage": cov[idx].round(4).tolist(), "exact": acc[idx].round(4).tolist()}
S["abstention_curves"] = curves

# ---- robustness to the mixture of error conditions (Dirichlet weights over condition groups)
groups = sorted(oof.group.unique())
GA = {rn: oof.groupby("group")["acc_" + rn].mean().reindex(groups).to_numpy() for rn in RN}
GO = {rn: (oof.ok & oof["acc_" + rn]).groupby(oof.group).mean().reindex(groups).to_numpy() for rn in RN}
def mix_metrics(w):
    out = {}
    for rn in RN:
        cov = float(w @ GA[rn]); out[rn] = (100 * cov, 100 * float(w @ GO[rn]) / cov if cov > 0 else np.nan)
    return out
draws = []
for _ in range(2000):
    w = rng.dirichlet(np.ones(len(groups))); m = mix_metrics(w)
    draws.append({rn + "_cov": m[rn][0] for rn in RN} | {rn + "_acc": m[rn][1] for rn in RN})
dr = pd.DataFrame(draws)
q = lambda s: [round(float(s.quantile(.05)), 2), round(float(s.median()), 2), round(float(s.quantile(.95)), 2)]
named = {}
for name, sel in {"uniform_over_conditions": lambda g: True, "calibration_noise_only": lambda g: g.startswith("E4") and "drift" not in g,
                  "drift_only": lambda g: g.startswith("E3b"), "combined_failures": lambda g: g.startswith("E3d"),
                  "heteroscedastic": lambda g: g.startswith("E3c")}.items():
    w = np.array([1.0 if sel(g) else 0.0 for g in groups]); w = w / w.sum(); m = mix_metrics(w)
    named[name] = {rn: {"coverage_pct": round(m[rn][0], 2), "exact_among_reported_pct": round(m[rn][1], 2)} for rn in RN}
S["mixture_robustness"] = {
    "n_condition_groups": len(groups), "n_mixtures": len(dr),
    "gate_minus_always_exact": q(dr.deployed_gate_acc - dr.count_always_acc),
    "share_mixtures_gate_improves_by_1pt": round(100 * ((dr.deployed_gate_acc - dr.count_always_acc) >= 1).mean(), 1),
    "share_mixtures_gate_lower_than_always": round(100 * (dr.deployed_gate_acc < dr.count_always_acc).mean(), 1),
    "share_mixtures_end_only_higher_than_always": round(100 * (dr.end_check_only_acc > dr.count_always_acc).mean(), 1),
    "share_mixtures_gate_plus_end_higher_than_always": round(100 * (dr.gate_plus_end_check_acc > dr.count_always_acc).mean(), 1),
    "end_only_minus_always_exact": q(dr.end_check_only_acc - dr.count_always_acc),
    "gate_plus_end_minus_always_exact": q(dr.gate_plus_end_check_acc - dr.count_always_acc),
    "share_mixtures_gate_plus_end_improves_by_1pt": round(100 * ((dr.gate_plus_end_check_acc - dr.count_always_acc) >= 1).mean(), 1),
    "gate_plus_end_exact_q05_q50_q95": q(dr.gate_plus_end_check_acc), "deployed_gate_exact_q05_q50_q95": q(dr.deployed_gate_acc),
    "gate_coverage_q05_q50_q95": q(dr.deployed_gate_cov), "gate_plus_end_coverage_q05_q50_q95": q(dr.gate_plus_end_check_cov),
    "named_mixtures": named}

# ---- E8: drift families that were never used to set T (T from the out-of-fold choice per participant fold)
Tmap = {p: oof[oof.participant == p]["T"].iloc[0] for p in oof.participant.unique()}
e8 = d[(d.exp == "E8_drift_families") & d.forced.notna()].copy()
e8["T"] = e8.participant.map(Tmap); e8["ok"] = e8.forced == e8.truth; e8["gate"] = e8.cal_done == 1
e8["end_ok"] = e8.end_shift.abs() <= e8["T"]; e8["both"] = e8.gate & e8.end_ok
fam = []
for (dr_, amp, cond), g in e8.groupby(["drift", "amp", "cond"]):
    wrong = g[~g.ok]; right = g[g.ok]
    fam.append({"family": dr_, "amp": amp, "cond": cond, "sessions": len(g),
                "count_always_exact_pct": round(100 * g.ok.mean(), 1),
                "gate_coverage_pct": round(100 * g.gate.mean(), 1),
                "gate_plus_end_coverage_pct": round(100 * g.both.mean(), 1),
                "gate_plus_end_exact_pct": round(100 * g[g.both].ok.mean(), 1) if g.both.any() else None,
                "wrong_sessions_caught_by_end_check_pct": round(100 * (~wrong.end_ok).mean(), 1) if len(wrong) else None,
                "correct_sessions_withheld_by_end_check_pct": round(100 * (~right.end_ok).mean(), 1) if len(right) else None,
                "bazi_signed_error_mean": round(float((g.bazi - g.truth).mean()), 2)})
S["E8_drift_families"] = fam
w8 = e8[~e8.ok]
S["E8_overall"] = {"sessions": len(e8), "wrong_sessions": len(w8),
                   "wrong_reported_by_gate_plus_end": int((w8.both).sum()),
                   "share_wrong_missed_by_end_check_pct": round(100 * w8.end_ok.mean(), 1),
                   "by_family_share_wrong_missed": {f: round(100 * g.end_ok.mean(), 1) for f, g in w8.groupby("drift")},
                   "gate_plus_end": rule_eval(e8, e8.both.to_numpy()), "count_always": rule_eval(e8, np.ones(len(e8), bool))}

S["totals"] = {"sessions": int(len(d)), "by_experiment": d.exp.value_counts().sort_index().to_dict()}
json.dump(S, open(f"{R}/results/summary.json", "w"), indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))
print("ok", len(d))
