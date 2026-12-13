# Code under test

These files are copied **unmodified** from the Bazi application repository, `packages/axion/`, at commit `5301338` (byte-identical to commit `fdce94b`).

| File | SHA-256 |
|---|---|
| `rep-detector.js` | `32d8c44a44ebf5c54bf8adf0abee27f6bd4b5a85ba0632b4f0aeb9210aa82cd0` |
| `movement-profiles.js` | `c4c6c4e70baa13ccb23d9cfdf06240d50bcbf352736b06057e36c7cb05b8cbd8` |
| `evidence-movement-profiles.js` | `c5ddea5d511bf1d24c2a8dbc0ad141db489fbcb955c670fb853fb6350a491e6d` (import dependency only) |

The benchmark uses `assessCalibrationWindow`, `decideCalibration` and `createRepCycleDetector` from `rep-detector.js`, plus the `bodyweight_squat` and `sit_to_stand` profiles. Calibration and lost-landmark handling follow the app's `pose.js`, which is not vendored. See the Methods section of the manuscript.
