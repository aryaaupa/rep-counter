# rep-counter

Reproducibility package for **"When should a home-rehabilitation camera refuse to count? Multi-participant computational verification of a calibration-gated repetition counter"** (Upadhyay & Tamez, submitted to *PLOS Digital Health*).

We replay recorded knee-flexion trajectories from 10 people through the **unmodified** counting logic of Bazi's on-device repetition counter. Each run injects controlled tracking errors: noise, bias, drift, dropouts and shallow movement. We then measure when the counter is right, when it is wrong, and whether its "not measured" rule withholds the right sessions.

> This is a computational verification of counting logic. It does not measure camera accuracy in people and makes no clinical claims.

## Key results

| Finding | Number |
|---|---|
| Exact counts with stable calibration (Vicon, 10 participants) | 13,980 / 14,000 (99.86%) |
| Exact counts driven by real Kinect tracking error | 4,673 / 4,800 (97.35%) |
| Effect of constant and angle-dependent bias | none (7,200 / 7,200 exact) |
| Exact counts under +0.5 °/s drift after calibration | 69.0% |
| Exact counts with 1 lost frame every 2 s (app's pause/cancel handling) | 3.0% |
| Accuracy among reported sessions: count everything vs deployed calibration gate | 83.35% vs 80.43% |
| … gate less accurate than counting everything | all 10 participants; 98.3% of 2,000 error mixtures |
| Exploratory end-of-session check: accuracy among reported | 95.07% |
| … errors it missed under held-out drift types | 68.0% |

Central conclusion: **a stable calibration at the start of a session is not enough evidence to report a count for the whole session.**

## Reproduce

Requirements: Python 3.13 with `requirements.txt` (pinned), Node.js 22.23.5, and optionally LaTeX for the manuscript.

```bash
pip install -r requirements.txt
./run_all.sh
```

`run_all.sh` runs the whole pipeline (about 5 minutes on 2 CPU cores) and is deterministic:

1. Checks input hashes.
2. Runs all 134,600 simulated sessions and the audit variants.
3. Computes every statistic.
4. Draws every figure.
5. Builds the manuscript.
6. Confirms the outputs are byte-identical to the published run.

## Repository layout

```
src/                 bench.mjs (benchmark), analyze.py (statistics), figures.py,
                     extract_uiprmd.py + prepare_refs.py (data preparation)
vendor/              code under test, unmodified (see vendor/README.md)
data/                extracted knee-flexion series with source hashes and licences
results/             sessions.csv.gz (one row per session), summary.json, S1–S4 tables
audit/               alternative runs reported in the paper (see audit/README.md)
figures/             submission figures (TIFF, 300 dpi) and PNG previews
manuscript/          LaTeX source and PDF with figures
docs/AUDIT.md        implementation and data audit
checksums/           SHA-256 of inputs and outputs
```

## Data

| Source | Use | Licence |
|---|---|---|
| UI-PRMD (Vakanski et al., *Data* 2018, doi:10.3390/data3010002) | 10 participants, deep squat and sit-to-stand, Vicon and Kinect | ODC-PDDL v1.0 |
| OpenCap examples (Uhlrich et al., *PLoS Comput Biol* 2023, doi:10.1371/journal.pcbi.1011462) | squat and walking trials | Apache 2.0 |

The UI-PRMD episodes came from a public mirror (`jkaethee/UI-PRMD_Exercise_Model`, commit `475c66a`), and every source file's hash is recorded. To rebuild from the official release (https://webpages.uidaho.edu/ui-prmd/), run:

```bash
python3 -I src/extract_uiprmd.py <UI-PRMD root> data/uiprmd/uiprmd_knee.json
```

## Comparators

Every session is also scored by three comparators:

- a no-calibration ablation;
- a simple threshold counter;
- a peak detector reimplemented from the knee-angle segmentation step of the open-source Sit2Stand analysis (Boswell et al., *npj Digit Med* 2023). No code was copied.

## Citation

See `CITATION.cff`. Code is MIT-licensed (`LICENSE`). Third-party data keep their own licences.
