// Pure, dependency-free movement-cycle logic shared by the live camera tracker
// (pose.js) and the camera-free simulated tracker (simulated-tracker.js).
// Keeping it free of MediaPipe imports lets it run under node:test directly.
//
// These are experimental heuristics. They detect a repeatable movement cycle
// relative to a calibrated baseline; they are not clinically validated and do
// not grade whether a movement was performed correctly.

export const MIN_TRACKING_SCORE = 0.62;

export const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

// Calibration is accepted only when enough reliable frames agree on a stable
// starting position. A median baseline is intentionally resistant to one-frame
// landmark spikes that would otherwise shift every threshold in the session.
export function assessCalibrationWindow(samples, startThreshold, minSamples = 20) {
  const finite = samples.filter(Number.isFinite);
  if (finite.length < minSamples) return { stable: false, baseline: null, spread: null };
  const sorted = [...finite].sort((a, b) => a - b);
  const percentile = (ratio) => sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio))];
  const spread = percentile(0.9) - percentile(0.1);
  const maxSpread = Math.max(3, Math.min(10, startThreshold * 0.35));
  return { stable: spread <= maxSpread, baseline: median(finite), spread };
}

// Calibration needs a steady starting position. "Too few pose frames yet" is not the same as
// "the person moved": slow devices keep collecting instead of restarting, so a phone at a few
// pose frames per second can still calibrate (after 6 s with at least 10 steady samples).
export const CALIBRATION_WINDOW_MS = 3000;
export const SLOW_DEVICE_WINDOW_MS = 6000;
export const SLOW_DEVICE_MIN_SAMPLES = 10;
export const CALIBRATION_GIVE_UP_MS = 15000;
export function decideCalibration(samples, startThreshold, elapsedMs) {
  if (elapsedMs < CALIBRATION_WINDOW_MS) return { action: "collect", window: null };
  const full = assessCalibrationWindow(samples, startThreshold);
  if (full.spread !== null) return { action: full.stable ? "done" : "restart", window: full };
  if (elapsedMs >= SLOW_DEVICE_WINDOW_MS) {
    const slow = assessCalibrationWindow(samples, startThreshold, SLOW_DEVICE_MIN_SAMPLES);
    if (slow.spread !== null) return { action: slow.stable ? "done" : "restart", window: slow };
  }
  return { action: elapsedMs >= CALIBRATION_GIVE_UP_MS ? "restart" : "collect", window: null };
}

export function acceptsTrackingQuality(score) {
  return Number.isFinite(score) && score >= MIN_TRACKING_SCORE;
}

// Deterministic hysteresis. A repetition requires a sustained movement away from
// baseline (>= startThreshold for minActiveFrames consecutive frames) and a
// sustained, controlled return (minReturnFrames consecutive frames back near
// baseline). "Back near baseline" means within returnThreshold, or at least
// RETURN_FRACTION of the way back from this rep's peak: people rarely sit or stand
// back to exactly the calibrated angle, and a fixed band left real reps unfinished
// until they were discarded as too slow. The return level stays well below the
// start threshold, so the hysteresis gap remains. Brief landmark noise cannot increment the counter, and a
// non-finite sample (lost landmark) never counts as a "return".
export const RETURN_FRACTION = 0.6;
const MAX_RETURN_LEVEL_SHARE = 0.75; // of startThreshold

export function returnLevel(profile, peak) {
  const fromPeak = Number.isFinite(peak) ? peak * (1 - RETURN_FRACTION) : 0;
  return Math.max(profile.returnThreshold, Math.min(profile.startThreshold * MAX_RETURN_LEVEL_SHARE, fromPeak));
}

export function createRepCycleDetector(profile) {
  let stage = "up";
  let peak = 0;
  let activeFrames = 0;
  let returnFrames = 0;
  let repStart = null;
  let lastRepFinishedAt = -Infinity;

  return {
    update(movementDelta, now) {
      let started = false;
      let completed = false;
      let discarded = false;
      let discardReason = null;
      let durationMs = null;

      if (!Number.isFinite(movementDelta)) {
        activeFrames = 0;
        returnFrames = 0;
        return { stage, started, completed, discarded, discardReason, durationMs };
      }

      if (movementDelta >= profile.startThreshold) {
        activeFrames += 1;
        returnFrames = 0;
        if (activeFrames >= profile.minActiveFrames && stage !== "down") {
          stage = "down";
          repStart = now;
          peak = movementDelta;
          started = true;
        }
        if (stage === "down") peak = Math.max(peak, movementDelta);
      } else if (movementDelta <= (stage === "down" ? returnLevel(profile, peak) : profile.returnThreshold)) {
        returnFrames += 1;
        activeFrames = 0;
        if (stage === "down" && returnFrames >= profile.minReturnFrames) {
          durationMs = repStart == null ? 0 : now - repStart;
          discardReason = durationMs < profile.minRepMs
            ? "too_fast"
            : durationMs > profile.maxRepMs
              ? "too_slow"
              : now - lastRepFinishedAt < 300
                ? "duplicate_refractory_window"
                : null;
          completed = discardReason === null;
          discarded = !completed;
          if (completed) lastRepFinishedAt = now;
          stage = "up";
          repStart = null;
          peak = 0;
        }
      } else {
        activeFrames = 0;
        returnFrames = 0;
      }

      return { stage, started, completed, discarded, discardReason, durationMs };
    },
    reset() {
      peak = 0;
      stage = "up";
      activeFrames = 0;
      returnFrames = 0;
      repStart = null;
      lastRepFinishedAt = -Infinity;
    },
    cancelPending() {
      peak = 0;
      stage = "up";
      activeFrames = 0;
      returnFrames = 0;
      repStart = null;
    },
    getStage() {
      return stage;
    },
  };
}
