# Adversarial scientific and reproducibility audit

Date: 2026-12-13. Scope: manuscript v2 (`Bazi_PLOSDH_manuscript_v2.pdf`), its benchmark and its data, audited before the v3 revision in this repository. All v3 numbers come from `results/summary.json`.

## Summary verdict

The central finding survived and was strengthened: **a stable calibration at the start does not justify reporting a session count.** The audit found errors in v2 serious enough that v2 must not be submitted. v3 corrects them. v3 is scientifically sound as a computational verification. Before submission it still needs the author-only items in PLACEHOLDERS.md and an independent read-through by a co-author or advisor.

## 1. Data provenance (UI-PRMD)

| Check | Result |
|---|---|
| Licence | PASS. The publisher page states ODC-PDDL v1.0. |
| Participants, movements, sampling rates | PASS. 10 subjects × 10 repetitions; Vicon 100 Hz, Kinect 30 Hz (Vakanski et al. 2018). |
| File naming and folder structure match the official description | PASS. `mXX_sYY_eZZ_angles[_inc].txt`, comma-separated ASCII. |
| Byte-level hashes against the original release | **UNRESOLVED.** The publisher lists no checksums, and its download host is not reachable from the build environment. Mirror hashes are recorded per file; the authors should download the official archive and re-run `extract_uiprmd.py`. |
| Vicon knee-angle extraction | PASS, with a caveat. Columns 57 and 60 are segments 20 and 21 (left and right tibia) in the published segment order. The column-to-axis mapping is not documented by the dataset and was identified empirically. |
| Kinect knee-angle extraction | CORRECTED. The community script's ZYX Euler order folded deep flexion to >160°. YXZ (the order the paper states) gives values consistent with Vicon (median RMSE 9.0–9.6°). |
| Kinect version | CORRECTED. v2 wrote "Kinect v2"; the dataset paper says "Microsoft Kinect" only. |

## 2. Benchmark implementation, leakage, ground truth and consistency

| Finding | Severity | Status |
|---|---|---|
| Lost landmarks: v2 only reset the detector's frame counters; the app (`pose.js`) pauses measurement and calls `cancelPending()` | **High**: changes results | FIXED. v3 follows `pose.js`. This exposed a new failure mode (E10). |
| Calibration: v2 ignored lost frames during calibration; the app restarts collection | Medium | FIXED |
| App keeps calibrating for the whole session; benchmark protocol stops at 5 s | Low | DISCLOSED. Quantified: 34 of 8,512 not-measured sessions would calibrate late, 17.6% exact. |
| Session joins: v2 always ramped through rest, which created an extra repetition where a repetition was split across segments (participant 7 incorrect squat, episodes 4–5) and hid the Kinect non-return | **High** | FIXED. Direct joins when not near rest. Both join rules are reported (Kinect 97.35% vs 100%). |
| Ground truth: participant 10's incorrect sit-to-stand episode 1 contains no movement (5.7–6.7°) but is labelled a repetition | Medium | FIXED. QC rule flags the unit; reported separately. |
| Walking: v2 used both knees; the OpenCap left-knee trace is not a closed cycle (24°→71°), so repeating it inserted 47° jumps | **High**: walking false positives inflated about 4× | FIXED. Right knee only, matching v1. Detector version was ruled out as the cause (`audit/walking_pre_e9aac53`). |
| Abstention threshold chosen on participants 1–5 and tested on 6–10, but on the same drift families | Medium (condition leakage) | FIXED. Two-fold cross-fitting; held-out drift families (E8) never used for tuning. |
| v2 "deployed gate" in the abstention analysis used the 3-s window rule, not the production decision | Low (99.15% agreement) | FIXED. v3 uses the production decision. |
| v2 abstract and results numbers that changed in v3 (E1, E2, E3d, abstention, walking, E6) | — | All updated from `summary.json`. Sensitivity of each to the fixes is described above. |
| Single-knee signal vs the app's bilateral fusion and tracking-quality gate | Scope | DISCLOSED as a limitation. |
| Figure, table, abstract and results consistency (v3) | — | PASS. Each figure is drawn from the same `sessions.csv.gz` / `summary.json`. Table 1 session counts match `summary.json totals`. |

## 3–5, 8–9. New analyses (post hoc; labelled as such in v3)

- **E8 drift families** (transient, recovering, saturating, quadratic, oscillatory, step): the end-of-session check missed 68.0% of errors, including all transient and recovering drift. It is reported as exploratory and partial.
- **E9 amplitude** (computational scaling of recorded movements, transparently labelled): exact counting is retained down to about 0.3× excursion and lost at 0.2×. Incomplete return at or above 0.2× excursion prevents counting.
- **Mixture robustness**: in 2,000 Dirichlet mixtures over 49 condition groups, the deployed gate was less accurate than counting every session in 98.3% of mixtures. The end check was more accurate in 100%.
- **Participant-level abstention** with out-of-fold thresholds, Wilson and participant-bootstrap intervals: the gate was less accurate in all 10 participants (S2 Table).
- **Walking discrepancy**: explained (above).
- **E10 landmark loss** (new): with the deployed pause-and-cancel behaviour, one lost frame every 2 s gives 3.0% exact counts, versus 100% with counter reset only. This is a product issue, reported as a finding, not fixed or tuned here.

## 6. Citations

All 12 references verified against PubMed (Essery, Mañas, Yue, Das, Asaeda, Boswell, Vakanski, Uhlrich) or publisher and preprint records (Geifman: NeurIPS 2017 / arXiv:1705.08500; Abedi: CRV 2023, pp. 288–295; BlazePose: arXiv:2006.10204; Wilson: JASA 22:209–212). Each quoted figure (70%; 67%, range 47–97%; ICC 0.773, RMSE 25.4°, 15.7%; ICC 0.005–0.68; about 19°) matches its abstract. DOIs resolve to the stated records.

## 7. Sit2Stand comparator

| Check | Result |
|---|---|
| Filtering (`smooth_ts` → `butter_lowpass_filter`, `lfilter`, 6 Hz, order 5) | Faithful. Cutoff capped at 0.8 × Nyquist below 15 frames/s (documented adaptation). |
| `peakdet` and delta | Faithful to the knee-angle variant present (commented out) in `get_segments`. The published analysis used head height plus 5-repetition-specific repair logic, which is not reimplemented. |
| Interpretation | v3 states the comparator is used outside its design (offline, repetitions assumed present, no abstention). Its negative-control failures are framed as scope, not as defects of the published method. It outperformed Bazi under drift, dropouts and incomplete return, and this is reported. |
| Licence | The Sit2Stand analysis repository has no licence file; the comparator is a clean reimplementation, with no code copied. |

## 10. Reproducibility

PASS. A fresh copy rebuilt everything with `run_all.sh` in 4 min 14 s. The session file and all primary audit files were byte-identical (decompressed SHA-256) to the reference run. Dependencies are pinned; input and output hashes are in `checksums/`.

## Unresolved limitations

1. UI-PRMD files not verified against publisher checksums (none published).
2. Inter-segment data in UI-PRMD are unobserved; one Kinect result depends on the join rule.
3. Single-knee signal only; bilateral fusion and the tracking-quality gate are untested.
4. Error models are parametric; real phone drift and dropout statistics are unknown.
5. E8–E10 are post hoc. Nothing is independently replicated, and the authors develop the system.
6. Repository licence, archival DOI, competing interests, CRediT, funding and ethics determination need the authors (PLACEHOLDERS.md).
