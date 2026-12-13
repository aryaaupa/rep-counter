# Implementation and data audit

Before submission, the benchmark, data and analysis were audited against the live application code, the dataset documentation and the cited sources. This file records what was checked, what was corrected, and what remains open. All reported numbers come from `results/summary.json`.

## Data provenance

| Check | Outcome |
|---|---|
| UI-PRMD licence | ODC-PDDL v1.0, as stated by the publisher |
| Participants, repetitions, sampling rates | 10 × 10; Vicon 100 Hz, Kinect 30 Hz (Vakanski et al. 2018) |
| File naming and structure | Matches the publisher's description |
| Byte-level match to the official release | **Open.** The publisher lists no checksums. Mirror hashes are recorded per file. |
| Vicon knee angle | Tibia segments 20 and 21 (published order), relative to the femur. The axis mapping was identified empirically. |
| Kinect knee angle | Thigh–shank angle from the lower-leg rotation (YXZ Euler, the order the dataset paper states). ZYX folds deep flexion and was rejected. |

## Corrections made during the audit

| Issue | Correction |
|---|---|
| Lost landmarks only reset the detector's frame counters; the app (`pose.js`) pauses and cancels the pending repetition | Benchmark follows `pose.js`. This revealed the landmark-loss failure mode (E10). |
| Lost frames during calibration were ignored; the app restarts collection | Benchmark restarts collection |
| Episodes were always joined through rest, which split one repetition in two and hid a real Kinect non-return | Direct joins when not near rest; both join rules reported |
| One annotated "incorrect" repetition contains no movement | Rule-based ground-truth flag; reported separately |
| Walking used the left knee, whose trace in the OpenCap trial is not a closed cycle | Right knee only; detector version ruled out as a cause (`audit/`) |
| Abstention threshold tuned and tested on the same drift families | Two-fold participant cross-fitting; held-out drift families (E8) |
| Abstention analysis used a 3-s window rule rather than the production decision | Production decision used (99.15% agreement) |

## Added analyses (post hoc, labelled in the manuscript)

- E8: transient, recovering, saturating, quadratic, oscillatory and step drift.
- E9: computational scaling of movement amplitude and incomplete return.
- E10: landmark-loss bursts under the deployed handling and under a counter-reset alternative.
- Mixture robustness (2,000 Dirichlet weightings) and participant-level abstention with confidence intervals.

## Citations

All 12 references were checked against PubMed or publisher and preprint records, and every quoted figure matches its source.

## Reproducibility

A fresh copy rebuilt every output with `run_all.sh`. Session-level and audit outputs were byte-identical (decompressed SHA-256 in `checksums/outputs.sha256`).

## Open limitations

1. UI-PRMD files are not verified against publisher checksums, because none are published.
2. Data between UI-PRMD segments is unobserved; one Kinect result depends on the join rule.
3. Single-knee signal only; the app's bilateral fusion and tracking-quality gate are not tested.
4. Error models are parametric; real phone drift and dropout statistics are unknown.
5. E8–E10 are post hoc, and the benchmark has not been independently replicated.
