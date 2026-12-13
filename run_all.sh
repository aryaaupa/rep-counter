#!/usr/bin/env bash
# Reproduce every result, table and figure. ~5 min on 2 CPU cores. Deterministic.
set -euo pipefail
cd "$(dirname "$0")"
sha256sum -c checksums/inputs.sha256
python3 -I src/prepare_refs.py data/opencap data/uiprmd/uiprmd_knee.json data/refs.json
node src/bench.mjs vendor data/refs.json results/sessions.csv.gz
# Audit runs (alternatives that are reported but are not the primary analysis)
BAZI_JOIN=rest node src/bench.mjs vendor data/refs.json audit/join_rest.csv.gz E1_participants E2_kinect
BAZI_NAN=reset_only node src/bench.mjs vendor data/refs.json audit/e10_reset.csv.gz E10_landmark_loss
BAZI_WALK_KNEES=both node src/bench.mjs vendor data/refs.json audit/walking_both_knees_v2.csv.gz E5_negatives
BAZI_DETECTOR=audit/rep-detector-pre-e9aac53.js node src/bench.mjs vendor data/refs.json audit/walking_pre_e9aac53.csv.gz E5_negatives
python3 -I src/analyze.py .
python3 -I src/figures.py .
(cd manuscript && latexmk -pdf -interaction=nonstopmode -quiet manuscript.tex) || echo "LaTeX not available; skipped manuscript PDF"
echo "Verifying outputs against checksums/outputs.sha256 ..."
(zcat results/sessions.csv.gz | sha256sum | sed "s|-|results/sessions.csv (decompressed)|"; sha256sum results/summary.json results/S*_Table*.csv) | diff - checksums/outputs.sha256 && echo "OK: identical to the published run."
