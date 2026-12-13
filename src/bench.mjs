// Bazi repetition-counter computational verification benchmark, v2.
// Code under test (vendor/rep-detector.js, vendor/movement-profiles.js) is the unmodified production
// code. One CSV row per simulated session; every statistic is computed afterwards by analyze.py.
//
// Usage: node src/bench.mjs <vendor_dir> <refs.json> <out.csv.gz> [experiment ...]
import fs from "node:fs";
import zlib from "node:zlib";
import crypto from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [vendor, refsPath, outPath, ...only] = process.argv.slice(2);
const DETECTOR = process.env.BAZI_DETECTOR || path.join(vendor, "rep-detector.js");
const det = await import(pathToFileURL(path.resolve(DETECTOR)).href);
const { movementProfiles } = await import(pathToFileURL(path.resolve(vendor, "movement-profiles.js")).href);
const refs = JSON.parse(fs.readFileSync(refsPath, "utf8"));

const PROFILES = { squat: movementProfiles.bodyweight_squat, sit_to_stand: movementProfiles.sit_to_stand };
const LEAD_S = 5;        // still period before movement (protocol of the planned human study)
const TAIL_S = 2;        // still period after movement
const CAL_WINDOW_S = 3;  // calibration window used for the abstention score

// ---------- deterministic randomness ----------
function seedFrom(str) { return crypto.createHash("sha256").update(str).digest().readUInt32LE(0); }
function rngFor(str) {
  let a = seedFrom(str);
  const next = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let spare = null;
  next.gauss = () => { if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0, v = 0; while (u === 0) u = next(); v = next();
    const r = Math.sqrt(-2 * Math.log(u)); spare = r * Math.sin(2 * Math.PI * v); return r * Math.cos(2 * Math.PI * v); };
  return next;
}
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// ---------- reference sessions (native sampling rate) ----------
// Episodes are joined in recorded order. Where both the end of one episode and the start of the next
// are near the resting angle (< 0.3 x start threshold), the join passes through rest with a seeded
// 0-1 s pause; otherwise (a repetition split across two segments) the episodes are joined directly.
const uEp = refs.uiprmd.episodes;
function uiprmdSession({ participant, movement, system, knee, correct = true }, rng) {
  const hz = system === "vicon" ? refs.uiprmd.vicon_hz : refs.uiprmd.kinect_hz;
  const thr = PROFILES[movement].startThreshold;
  const eps = uEp.filter((e) => e.participant === participant && e.movement === movement && e.correct === correct)
    .sort((a, b) => a.episode - b.episode).map((e) => e[system][knee]);
  const rest = median(eps.flatMap((e) => [e[0], e[e.length - 1]]));
  const v = [];
  const hold = (val, s) => { for (let i = 0; i < Math.round(s * hz); i++) v.push(val); };
  const ramp = (a, b, s) => { const n = Math.round(s * hz); for (let i = 1; i <= n; i++) v.push(a + (b - a) * i / (n + 1)); };
  const near = (x) => Math.abs(x - rest) < 0.3 * thr;
  hold(rest, LEAD_S); ramp(rest, eps[0][0], 0.25);
  const moveStart = v.length / hz;
  eps.forEach((e, i) => {
    v.push(...e);
    if (i < eps.length - 1) {
      const nx = eps[i + 1][0];
      if (process.env.BAZI_JOIN === "rest" || (near(e[e.length - 1]) && near(nx))) { ramp(e[e.length - 1], rest, 0.25); hold(rest, rng()); ramp(rest, nx, 0.25); }
      else ramp(e[e.length - 1], nx, 0.1);
    }
  });
  const moveEnd = v.length / hz;
  const last = eps[eps.length - 1]; ramp(last[last.length - 1], rest, 0.25); hold(rest, TAIL_S);
  return { hz, v, truth: eps.length, rest, moveStart, moveEnd };
}
function opencapSquat(knee) {
  const s = refs.opencap.squat[knee]; const v = [];
  for (let i = 0; i < LEAD_S * 100; i++) v.push(s[0]);
  v.push(...s); for (let i = 0; i < TAIL_S * 100; i++) v.push(s[s.length - 1]);
  return { hz: 100, v, truth: 5, rest: s[0], moveStart: LEAD_S, moveEnd: LEAD_S + s.length / 100 };
}
function opencapWalking(knee) {
  const s = refs.opencap.walking[knee].slice(0, -1); const v = [];
  for (let i = 0; i < LEAD_S * 100; i++) v.push(s[0]);
  for (let k = 0; k < 6; k++) v.push(...s);
  for (let i = 0; i < TAIL_S * 100; i++) v.push(s[0]);
  return { hz: 100, v, truth: 0, rest: s[0], moveStart: LEAD_S, moveEnd: LEAD_S + 6 * s.length / 100 };
}
function still(rest, seconds = 20) { return { hz: 100, v: new Array(seconds * 100).fill(rest), truth: 0, rest, moveStart: LEAD_S, moveEnd: seconds - TAIL_S }; }

// Independent reference count of the noise-free trajectory (hysteresis at 50% / 25% of the median
// per-unit excursion), used only to flag sessions whose annotation disagrees with the recording.
function referenceCount(ref) {
  const x = ref.v.map((y) => Math.abs(y - ref.rest)); const amp = Math.max(...x);
  let n = 0, up = true;
  for (const y of x) { if (up && y >= 0.5 * amp) up = false; else if (!up && y <= 0.25 * amp) { up = true; n++; } }
  return n;
}

// ---------- drift families (degrees added after calibration, t in s) ----------
function driftAt(t, p, ref, state) {
  if (t < LEAD_S) return 0;
  const u = t - LEAD_S; const span = Math.max(1e-6, ref.moveEnd - LEAD_S);
  let d = (p.driftRate || 0) * u;
  const k = p.drift;
  if (k === "transient") d += p.amp * Math.exp(-0.5 * ((t - (LEAD_S + span / 2)) / p.width) ** 2);
  else if (k === "recovering") { const f = Math.min(1, u / span); d += p.amp * (f < 0.5 ? 2 * f : 2 * (1 - f)); }
  else if (k === "saturating") d += p.amp * (1 - Math.exp(-u / p.tauD));
  else if (k === "quadratic") d += p.amp * Math.min(1, u / span) ** 2;
  else if (k === "oscillatory") d += p.amp * Math.sin(2 * Math.PI * u / p.period + state.phase);
  else if (k === "step") { if (t >= state.stepAt && (!p.recoverAfter || t < state.stepAt + p.recoverAfter)) d += p.amp; }
  return d;
}

// ---------- observation model ----------
function observe(ref, p, rng) {
  const { fps } = p; const dur = (ref.v.length - 1) / ref.hz;
  const phase = rng() / fps; const out = [];
  const tau = p.tau || 0; const phi = tau > 0 ? Math.exp(-1 / (fps * tau)) : 0;
  let ar = rng.gauss(); let rw = 0; let nextSpike = null; let spikeLeft = 0; let lastBurst = -Infinity;
  const thr = PROFILES[p.movement || "squat"].startThreshold;
  const state = { phase: 2 * Math.PI * rng(), stepAt: ref.moveStart + rng() * (ref.moveEnd - ref.moveStart) * 0.8 };
  const depth = p.depth ?? 1; const floorFrac = p.incompleteReturn || 0;
  const excursion = Math.max(...ref.v.map((y) => Math.abs(y - ref.rest)));
  let frame = 0;
  for (let t = phase; t <= dur; t += 1 / fps, frame++) {
    const x = t * ref.hz; const i = Math.min(Math.floor(x), ref.v.length - 2); const f = x - i;
    let theta = ref.v[i] * (1 - f) + ref.v[i + 1] * f;
    // Transparently labelled computational perturbations of movement amplitude (E9).
    theta = ref.rest + depth * (theta - ref.rest);
    if (floorFrac > 0 && t >= ref.moveStart && t <= ref.moveEnd) theta = Math.max(theta, ref.rest + floorFrac * depth * excursion);
    const sd = (t < LEAD_S ? (p.calNoise ?? p.noise ?? 0) : (p.noise ?? 0)) + (p.hetK || 0) * Math.abs(theta);
    ar = phi * ar + Math.sqrt(1 - phi * phi) * rng.gauss();
    if (t >= LEAD_S && p.rwSigma) rw += p.rwSigma * Math.sqrt(1 / fps) * rng.gauss();
    let y = theta + (p.bias || 0) + (p.gain || 0) * theta + driftAt(t, p, ref, state) + rw + sd * ar;
    if (p.spikeWidth && t >= LEAD_S) {
      if (nextSpike === null) nextSpike = frame + 6 + Math.floor(rng() * 6);
      if (frame === nextSpike) { spikeLeft = p.spikeWidth; nextSpike = frame + p.spikeWidth + 6 + Math.floor(rng() * 6); }
      if (spikeLeft > 0) { y = ref.rest + 3 * thr; spikeLeft--; }
    }
    if (p.burstFrames && t >= LEAD_S && t - lastBurst >= (p.burstEvery || 2)) lastBurst = t;
    if (p.burstFrames && t >= LEAD_S && (t - lastBurst) * fps < p.burstFrames - 1e-9) y = NaN;
    if (p.lossP && rng() < p.lossP) continue; // frame not delivered
    out.push({ t, y });
  }
  return out;
}

// ---------- counters ----------
// Lost landmarks follow pose.js: a non-finite value pauses measurement and cancels the pending
// repetition (repCycle.cancelPending()); the detector is not updated on that frame.
function runDetector(frames, profile, baseline, fromT) {
  const d = det.createRepCycleDetector(profile); let n = 0, fast = 0, slow = 0;
  for (const { t, y } of frames) {
    if (t < fromT) continue;
    if (!Number.isFinite(y)) { if (process.env.BAZI_NAN === "reset_only") d.update(NaN, t * 1000); else d.cancelPending(); continue; }
    const r = d.update(Math.abs(y - baseline), t * 1000);
    if (r.completed) n++; if (r.discardReason === "too_fast") fast++; if (r.discardReason === "too_slow") slow++;
  }
  return { n, fast, slow };
}
// Calibration as in pose.js calibrate(): samples accumulate, decideCalibration decides, "restart"
// clears; a lost landmark before calibration also clears (pauseMeasurement). Protocol mode stops at
// the end of the still period (not measured); live mode keeps trying for the whole session, as the app does.
function calibrate(frames, thr, untilT) {
  let samples = [], start = null;
  for (const { t, y } of frames) {
    if (t >= untilT) break;
    if (!Number.isFinite(y)) { samples = []; start = null; continue; }
    if (start === null) start = t;
    samples.push(y);
    const d = det.decideCalibration(samples, thr, (t - start) * 1000);
    if (d.action === "done") return { done: true, baseline: d.window.baseline, at: t };
    if (d.action === "restart") { samples = []; start = t; }
  }
  return { done: false };
}
function thresholdCounter(frames, thr, fromT) {
  let n = 0, prev = -Infinity;
  for (const { t, y } of frames) { if (t < fromT || !Number.isFinite(y)) continue; if (y >= thr && prev < thr) n++; prev = y; }
  return n;
}
function quantile(xs, q) { const s = [...xs].sort((a, b) => a - b); const h = (s.length - 1) * q; const lo = Math.floor(h);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (h - lo); }
// Sit2Stand-derived comparator (Boswell et al., npj Digit Med 2023; stanfordnmbl/sit2stand-analysis
// utils.py): NaN filled by linear interpolation (fill_nan), 5th-order Butterworth low-pass applied
// causally as scipy.signal.lfilter (smooth_ts -> butter_lowpass_filter, 6 Hz), then Billauer's peakdet
// with delta = (q97 - q03) / 2 on the knee signal (the knee-angle variant in get_segments). Count =
// number of maxima. Offline; designed for sessions known to contain repetitions.
function sit2standCounter(frames, fps) {
  const ys = frames.map((f) => f.y); const idx = ys.map((y, i) => (Number.isFinite(y) ? i : -1)).filter((i) => i >= 0);
  if (idx.length < 4) return 0;
  const x = ys.map((y, i) => { if (Number.isFinite(y)) return y; let a = -1, b = -1;
    for (const j of idx) { if (j < i) a = j; else { b = j; break; } }
    if (a < 0) return ys[b]; if (b < 0) return ys[a]; return ys[a] + (ys[b] - ys[a]) * (i - a) / (b - a); });
  const { b, a } = refs.butter[String(fps)]; const y = new Array(x.length).fill(0);
  for (let n = 0; n < x.length; n++) { let acc = 0;
    for (let k = 0; k < b.length; k++) if (n - k >= 0) acc += b[k] * x[n - k];
    for (let k = 1; k < a.length; k++) if (n - k >= 0) acc -= a[k] * y[n - k];
    y[n] = acc / a[0]; }
  const delta = (quantile(y, 0.97) - quantile(y, 0.03)) / 2; if (!(delta > 0)) return 0;
  let mx = -Infinity, mn = Infinity, look = true, peaks = 0;
  for (const v of y) { if (v > mx) mx = v; if (v < mn) mn = v;
    if (look) { if (v < mx - delta) { peaks++; mn = v; look = false; } }
    else if (v > mn + delta) { mx = v; look = true; } }
  return peaks;
}

// ---------- one session ----------
const HEADER = "exp,cond,dataset,system,movement,correct,participant,knee,seed,fps,truth,ref_count,cal_done,cal_spread,bazi,bazi_fast,bazi_slow,forced,nocal,thresh,s2s,end_shift,deliv_fps,nan_frac,live_cal_at,live_count";
function runSession(exp, condKey, unit, seed, p) {
  const rng = rngFor(`${exp}|${condKey}|${JSON.stringify(unit)}|${seed}`);
  const movement = unit.movement || "squat";
  const prof = p.profile || PROFILES[movement];
  let ref;
  if (unit.dataset === "uiprmd") ref = uiprmdSession(unit, rng);
  else if (unit.dataset === "opencap_squat") ref = opencapSquat(unit.knee);
  else if (unit.dataset === "opencap_walking") ref = opencapWalking(unit.knee);
  else if (unit.dataset === "still") ref = still(unit.rest ?? 5);
  const frames = observe(ref, { ...p, movement }, rng);
  const thr = prof.startThreshold;
  const cal = calibrate(frames, thr, LEAD_S);
  const live = cal.done ? cal : calibrate(frames, thr, Infinity);
  const calSamples = frames.filter((f) => f.t < CAL_WINDOW_S && Number.isFinite(f.y)).map((f) => f.y);
  const w = det.assessCalibrationWindow(calSamples, thr, 10);
  const bazi = cal.done ? runDetector(frames, prof, cal.baseline, cal.at + 1e-9) : null;
  const liveCount = live.done ? runDetector(frames, prof, live.baseline, live.at + 1e-9).n : "";
  const forced = w.baseline === null ? null : runDetector(frames, prof, w.baseline, CAL_WINDOW_S);
  const nocal = runDetector(frames, prof, 0, CAL_WINDOW_S);
  // Exploratory end-of-session check (not deployed): median of the final 2 s minus the 3-s baseline.
  const dur = (ref.v.length - 1) / ref.hz;
  const tail = frames.filter((f) => f.t >= dur - TAIL_S && Number.isFinite(f.y)).map((f) => f.y);
  const endShift = w.baseline === null || tail.length === 0 ? "" : (median(tail) - w.baseline).toFixed(3);
  const post = frames.filter((f) => f.t >= LEAD_S);
  const delivFps = (post.length / Math.max(1e-9, dur - LEAD_S)).toFixed(3);
  const nanFrac = (post.filter((f) => !Number.isFinite(f.y)).length / Math.max(1, post.length)).toFixed(4);
  return [exp, condKey, unit.dataset, unit.system || "", movement, unit.correct === false ? 0 : 1, unit.participant ?? "",
    unit.knee, seed, p.fps, ref.truth, referenceCount(ref), cal.done ? 1 : 0, w.spread === null ? "" : w.spread.toFixed(3),
    bazi ? bazi.n : "", bazi ? bazi.fast : "", bazi ? bazi.slow : "", forced ? forced.n : "", nocal.n,
    thresholdCounter(frames, thr, CAL_WINDOW_S), sit2standCounter(frames, p.fps), endShift, delivFps, nanFrac,
    live.done ? live.at.toFixed(2) : "", liveCount].join(",");
}

// ---------- experiments ----------
const KNEES = ["left", "right"]; const PARTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; const MOVES = ["squat", "sit_to_stand"];
const uiUnits = (extra = {}) => MOVES.flatMap((movement) => PARTS.flatMap((participant) => KNEES.map((knee) =>
  ({ dataset: "uiprmd", system: "vicon", movement, participant, knee, ...extra }))));
const grid = (o) => Object.entries(o).reduce((acc, [k, vs]) => acc.flatMap((a) => (Array.isArray(vs) ? vs : [vs]).map((v) => ({ ...a, [k]: v }))), [{}]);
const key = (o) => Object.entries(o).filter(([k]) => k !== "profile").map(([k, v]) => `${k}=${v}`).join(";");
const BASE = { fps: 12, noise: 2, calNoise: 1 };

const EXPERIMENTS = {
  E0_opencap: { units: KNEES.map((knee) => ({ dataset: "opencap_squat", knee })), seeds: 50,
    conds: grid({ fps: [5, 8, 12, 30], noise: [0, 2, 4, 6], calNoise: [1] }) },
  E1_participants: { units: uiUnits(), seeds: 10, conds: grid({ fps: [5, 8, 10, 12, 15, 20, 30], noise: [0, 2, 4, 6, 8], calNoise: [1] }) },
  E2_kinect: { units: [...uiUnits(), ...uiUnits({ system: "kinect" })], seeds: 10,
    conds: grid({ fps: [8, 12, 15, 30], noise: [0, 2, 4], calNoise: [1] }) },
  E3a_gain: { units: uiUnits(), seeds: 10, conds: grid({ ...Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, [v]])), bias: [0, 15], gain: [-0.5, -0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3] }) },
  E3b_drift: { units: uiUnits(), seeds: 10, conds: [
    ...grid({ fps: [12], noise: [2], calNoise: [1], driftRate: [-4, -2, -1, -0.5, 0, 0.5, 1, 2, 4] }),
    ...grid({ fps: [12], noise: [2], calNoise: [1], rwSigma: [0.5, 1, 2, 4] })] },
  E3c_hetero: { units: uiUnits(), seeds: 10, conds: grid({ fps: [12], noise: [1, 2], hetK: [0, 0.025, 0.05, 0.1, 0.15] }) },
  E3d_combined: { units: [...uiUnits(), ...uiUnits({ system: "kinect" })], seeds: 10, conds: [
    { preset: "mild", fps: 30, noise: 2, tau: 0.1, bias: 5, gain: -0.1, driftRate: 0.25, lossP: 0.05, burstFrames: 0 },
    { preset: "moderate", fps: 15, noise: 3, tau: 0.3, bias: 15, gain: -0.2, driftRate: 0.5, hetK: 0.02, lossP: 0.1, burstFrames: 2 },
    { preset: "severe", fps: 10, noise: 4, tau: 0.3, bias: 25, gain: -0.3, driftRate: 1, hetK: 0.04, lossP: 0.2, burstFrames: 3 }] },
  E4_coverage: { units: [...uiUnits(), ...uiUnits({ system: "kinect" })], seeds: 10, conds: [
    ...grid({ fps: [12], noise: [1, 2, 3, 4, 5, 6, 8], tau: [0, 0.3, 1] }),
    ...grid({ fps: [12], noise: [2, 4], tau: [0.3], bias: [15], gain: [-0.2], driftRate: [0.5] })] },
  // Landmark-loss bursts (every 2 s) of 1-3 frames: pose.js pause/cancel behaviour vs counter reset only.
  E10_landmark_loss: { units: uiUnits(), seeds: 10, conds: grid({ ...BASE, burstFrames: [1, 2, 3], burstEvery: [2, 5] }) },
  E6_incorrect: { units: uiUnits({ correct: false }), seeds: 10, conds: grid({ fps: [12, 30], noise: [2], calNoise: [1] }) },
  // New drift families that challenge the end-of-session check (never used to choose its threshold).
  E8_drift_families: { units: uiUnits(), seeds: 10, conds: [
    ...grid({ ...BASE, drift: ["transient"], amp: [10, 20, 30, -20], width: [3] }),
    ...grid({ ...BASE, drift: ["recovering"], amp: [10, 20, 30, -20] }),
    ...grid({ ...BASE, drift: ["saturating"], amp: [10, 20, -20], tauD: [5, 20] }),
    ...grid({ ...BASE, drift: ["quadratic"], amp: [10, 20, 40] }),
    ...grid({ ...BASE, drift: ["oscillatory"], amp: [5, 10, 20], period: [5, 20] }),
    ...grid({ ...BASE, drift: ["step"], amp: [15, 30, -15], recoverAfter: [0, 5] }),
  ].map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))) },
  // Shallow and incomplete movements: computational perturbations of the recorded amplitude.
  E9_rom: { units: [...uiUnits(), ...uiUnits({ system: "kinect" })], seeds: 10, conds: [
    ...grid({ ...BASE, depth: [0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.75, 1] }),
    ...grid({ ...BASE, incompleteReturn: [0.1, 0.2, 0.3, 0.4, 0.5] }),
    ...grid({ ...BASE, depth: [0.4], incompleteReturn: [0.2] })] },
};
for (const e of Object.values(EXPERIMENTS)) e.conds = e.conds.map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
const NEG = [
  // Walking uses the right knee only: the OpenCap trial spans one right-leg gait cycle; the left-knee
  // trace starts at 24 deg and ends at 71 deg, so repeating it would insert a 47 deg jump per cycle.
  ...grid({ fps: [8, 10, 12, 15, 20, 30], noise: [2] }).map((c) => ({ units: (process.env.BAZI_WALK_KNEES === "both" ? KNEES : ["right"]).map((knee) => ({ dataset: "opencap_walking", knee })), c: { ...c, task: "walking" } })),
  ...grid({ fps: [12, 30], noise: [1, 2, 3, 4, 6] }).map((c) => ({ units: [{ dataset: "still", knee: "na" }], c: { ...c, task: "still" } })),
  ...grid({ fps: [12, 30], noise: [1], spikeWidth: [1, 2, 3] }).map((c) => ({ units: [{ dataset: "still", knee: "na" }], c: { ...c, task: "spikes" } })),
];
function sensitivityConfigs() {
  const out = []; const mod = (name, f) => out.push({ name, f });
  for (const s of [0.6, 0.8, 1.2, 1.4]) mod(`start_x${s}`, (p) => ({ ...p, startThreshold: p.startThreshold * s, returnThreshold: p.returnThreshold * s }));
  for (const s of [0.5, 1.5, 2]) mod(`return_x${s}`, (p) => ({ ...p, returnThreshold: p.returnThreshold * s }));
  for (const k of [1, 2, 4, 5]) mod(`frames_${k}`, (p) => ({ ...p, minActiveFrames: k, minReturnFrames: k }));
  for (const ms of [250, 700]) mod(`minRep_${ms}`, (p) => ({ ...p, minRepMs: ms }));
  mod("production", (p) => p);
  return out;
}

const gz = zlib.createGzip(); const ws = fs.createWriteStream(outPath); gz.pipe(ws);
gz.write(HEADER + "\n");
let total = 0; const t0 = Date.now();
const want = (e) => only.length === 0 || only.includes(e);
for (const [name, e] of Object.entries(EXPERIMENTS)) {
  if (!want(name)) continue;
  for (const c of e.conds) for (const u of e.units) for (let s = 0; s < e.seeds; s++) { gz.write(runSession(name, key(c), u, s, c) + "\n"); total++; }
  console.error(name, total, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
if (want("E5_negatives")) {
  for (const { units, c } of NEG) for (const u of units) for (let s = 0; s < (u.dataset === "opencap_walking" ? 100 : 50); s++) { gz.write(runSession("E5_negatives", key(c), u, s, c) + "\n"); total++; }
  console.error("E5_negatives", total);
}
if (want("E7_sensitivity")) {
  const sensConds = [...grid({ fps: [8, 12], noise: [2, 6], calNoise: [1] }),
    { fps: 12, noise: 2, calNoise: 1, driftRate: 0.5 }, { fps: 12, noise: 2, calNoise: 1, lossP: 0.2 },
    { fps: 12, noise: 2, calNoise: 1, burstFrames: 3 }, { fps: 5, noise: 4, calNoise: 1 }];
  for (const cfg of sensitivityConfigs()) for (const c of sensConds)
    for (const [ds, units] of [["dev", KNEES.map((knee) => ({ dataset: "opencap_squat", knee }))], ["test", uiUnits()],
      ["walking", [{ dataset: "opencap_walking", knee: "right" }]]])
      for (const u of units) for (let s = 0; s < (ds === "test" ? 5 : ds === "walking" ? 100 : 50); s++) {
        const p = { ...c, profile: cfg.f(PROFILES[u.movement || "squat"]) };
        gz.write(runSession("E7_sensitivity", `cfg=${cfg.name};split=${ds};` + key(c), u, s, p) + "\n"); total++;
      }
  console.error("E7_sensitivity", total);
}
gz.end(); await new Promise((r) => ws.on("finish", r));
const hash = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
fs.writeFileSync(outPath.replace(/\.csv\.gz$/, ".manifest.json"), JSON.stringify({
  sessions: total, node: process.version, experiments: only.length ? only : "all",
  sha256: { "rep-detector.js": hash(DETECTOR), "movement-profiles.js": hash(path.join(vendor, "movement-profiles.js")),
    "bench.mjs": hash(new URL(import.meta.url).pathname), "refs.json": hash(refsPath), "output": hash(outPath) },
  profiles: PROFILES }, null, 2));
console.error("done", total, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
