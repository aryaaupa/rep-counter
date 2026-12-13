# rep-counter: computational verification of the Bazi repetition counter

Code, data and results for the manuscript *"When should a home-rehabilitation camera refuse to count? Multi-participant computational verification of a calibration-gated repetition counter"* (Upadhyay & Tamez, submitted to PLOS Digital Health).

This is a **computational verification of counting logic**. It is not an evaluation of camera accuracy in people and makes no clinical claims.

## Reproduce everything

```bash
pip install -r requirements.txt          # Python 3.13; pinned versions
# Node.js 22.23.5 (see package.json "engines")
./run_all.sh                             # ~5 min on 2 CPU cores; deterministic
sha256sum -c checksums/outputs.sha256    # confirms an identical run (sessions file is hashed decompressed)
```

`run_all.sh` checks the input hashes, rebuilds `data/refs.json`, runs the 134,600-session benchmark and the audit runs, computes every statistic, draws every figure and builds the manuscript PDF (if LaTeX is installed).

## Layout

| Path | Contents |
|---|---|
| `vendor/` | Code under test, **unmodified**, from the Bazi repository at commit `5301338` (byte-identical to `fdce94b`): `rep-detector.js`, `movement-profiles.js`, `evidence-movement-profiles.js` (import dependency). |
| `src/bench.mjs` | Benchmark. One CSV row per simulated session. Lost-landmark and calibration handling follow the app's `pose.js`. |
| `src/analyze.py` | Every reported statistic, written to `results/summary.json` and the S1–S4 tables. |
| `src/figures.py` | Figures 2–8 (TIFF, 300 dpi, LZW, at most 7.5 in wide; PNG previews). Fig 1 is the pipeline diagram from the previous manuscript version. |
| `src/extract_uiprmd.py`, `src/prepare_refs.py` | UI-PRMD knee-flexion extraction and reference assembly. |
| `data/uiprmd/uiprmd_knee.json` | Extracted knee-flexion series for 400 segmented episodes, with SHA-256 of every source file. |
| `data/opencap/` | OpenCap squat and walking knee-flexion series (Apache 2.0; license and attribution included). |
| `results/` | `sessions.csv.gz` (134,600 rows), `summary.json`, `sessions.manifest.json`, S1–S4 tables. |
| `audit/` | Alternative runs reported in the paper: joins forced through rest, counter-reset-only landmark loss, walking with both knees, and walking with the detector version that predates commit `e9aac53`. |
| `figures/` | Submission figures. |
| `manuscript/` | LaTeX source and PDF. |
| `checksums/` | Input and output SHA-256. |
| `AUDIT.md` | Audit report: passed and failed checks, corrections and open limitations. |
| `PLACEHOLDERS.md` | Items that need author confirmation before submission. |

## Data sources

- **UI-PRMD** (Vakanski et al., *Data* 2018;3:2, doi:10.3390/data3010002), released under the Open Data Commons Public Domain Dedication and License v1.0 (https://webpages.uidaho.edu/ui-prmd/). The segmented episodes were obtained from the public mirror `github.com/jkaethee/UI-PRMD_Exercise_Model` at commit `475c66a`. The publisher lists no checksums, so these files have **not** been verified byte-for-byte against the original release (see AUDIT.md). To re-extract from an official download:
  `python3 -I src/extract_uiprmd.py <UI-PRMD root containing "Segmented Movements" and "Incorrect Segmented Movements"> data/uiprmd/uiprmd_knee.json`
- **OpenCap** examples (Uhlrich et al., *PLoS Comput Biol* 2023), from `opencap-org/opencap-processing` at commit `72b5416`, Apache 2.0.

## Comparator

`sit2standCounter` in `src/bench.mjs` reimplements the knee-angle variant of the segmentation step in `stanfordnmbl/sit2stand-analysis` (commit `eb45993`, `utils.py`): linear gap filling, a causal 5th-order Butterworth low-pass at 6 Hz, then Billauer's public-domain `peakdet` with delta = (q97 − q03)/2. No code was copied. It is used outside its original design (the five-repetition sit-to-stand test, segmented on head height).

## Licence

**Not yet chosen.** The authors must add a LICENSE file before this repository is made public (see PLACEHOLDERS.md). Third-party data keep their own licences (above).

## Citation

Upadhyay A, Tamez AL. When should a home-rehabilitation camera refuse to count? (manuscript under review). Archive DOI: *to be added after deposit*.
