// Evidence-informed movement measurement profiles for Axion.
//
// These profiles decide WHAT Axion may describe from a camera session. They do not
// define diagnoses, injury-risk thresholds, or universal "good form." Each metric is
// intentionally tied to a camera view and an uncertainty floor so changes smaller
// than plausible measurement error are not presented as meaningful change.
//
// Source registry is limited to peer-reviewed PubMed/PMC/NIH-indexed or university
// biomechanics validation work. Values below are conservative engineering floors
// informed by those studies; they are NOT a validation of Axion itself.

export const EVIDENCE_PROFILE_SCHEMA_VERSION = 2;

export const EVIDENCE_SOURCES = Object.freeze({
  opencap: Object.freeze({
    label: "OpenCap smartphone biomechanics validation",
    institution: "Stanford University Bioengineering",
    pmcid: "PMC10586693",
    doi: "10.1371/journal.pcbi.1011462",
    use: "Multi-view smartphone kinematics; reported mean joint-angle MAE about 4.5° across walking, squat, sit-to-stand and drop-jump tasks.",
  }),
  fppa_systematic: Object.freeze({
    label: "2D frontal-plane kinematics systematic review/meta-analysis",
    pmid: "29895235",
    doi: "10.2519/jospt.2018.8006",
    use: "2D frontal-plane measures can be reliable but are task dependent and are not interchangeable with 3D kinematics.",
  }),
  fppa_mdc: Object.freeze({
    label: "2D frontal-plane projection angle test-retest reliability",
    pmid: "31574410",
    doi: "10.1016/j.ptsp.2019.09.011",
    use: "Reported SEM about 0.9–3.5° and MDC about 2.3–9.8° across lower-extremity tasks.",
  }),
  sit_to_stand: Object.freeze({
    label: "Clinical kinematic assessment of sit-to-stand",
    pmid: "2374780",
    doi: "10.1093/ptj/70.8.511",
    use: "Supports joint-angle and event-timing description using trunk, knee and ankle angles and reproducible movement events.",
  }),
  sit_to_stand_modern: Object.freeze({
    label: "Sit-to-stand/stand-to-sit kinematics",
    pmcid: "PMC12404020",
    pmid: "40891804",
    doi: "10.1111/ajag.70089",
    use: "Supports task duration, trunk/hip/knee/ankle ROM, angular velocity and AP/ML movement descriptors.",
  }),
  lunge: Object.freeze({
    label: "Anterior lunge biomechanical analysis",
    pmid: "22889652",
    doi: "10.4085/1062-6050-47.4.16",
    use: "Supports describing hip, knee and ankle peak flexion during forward lunges; kinetics cannot be inferred from camera angles alone.",
  }),
  shoulder_pose: Object.freeze({
    label: "Smartphone 2D pose shoulder ROM vs 3D motion capture",
    pmid: "38257626",
    pmcid: "PMC10818695",
    doi: "10.3390/s24020534",
    institution: "Queensland University of Technology / University of Queensland",
    use: "Supports planar shoulder ROM tracking; camera position materially affects estimates.",
  }),
  shoulder_rom: Object.freeze({
    label: "Camera-based shoulder ROM comparison",
    pmid: "41049664",
    doi: "10.1016/j.jseint.2025.05.026",
    use: "Reported smallest detectable differences about 4.4–7.9° depending shoulder movement.",
  }),
  neck_rom: Object.freeze({
    label: "Smartphone neck ROM systematic review/meta-analysis",
    pmcid: "PMC8832814",
    pmid: "35144583",
    use: "Supports cautious sagittal/frontal neck ROM measurement; evidence quality is limited and transverse-plane rotation is less secure.",
  }),
  ankle_2d: Object.freeze({
    label: "2D ankle dorsiflexion/heel-raise validation",
    pmcid: "PMC10526702",
    doi: "10.1016/j.ptsp.2023.05.006",
    use: "2D ankle measures were reliable but overestimated 3D measures; methods are not interchangeable.",
  }),
  ankle_wblt: Object.freeze({
    label: "Weight-bearing ankle dorsiflexion 2D reliability",
    pmid: "41248182",
    doi: "10.1177/10538127251395837",
    use: "Reported inter-rater SEM 1.65° and MDC95 4.57° for a standardized weight-bearing lunge test.",
  }),
  wblt_review: Object.freeze({
    label: "Weight-bearing lunge test systematic review",
    pmid: "25704110",
    doi: "10.1016/j.math.2015.01.004",
    use: "Strong evidence for WBLT reliability; average MDC about 4.6–4.7° or 1.6–1.9 cm depending rater context.",
  }),
  single_leg_squat: Object.freeze({
    label: "Single-leg squat 2D frontal-plane knee alignment",
    pmid: "25540705",
    pmcid: "PMC4275194",
    use: "Reported good 2D reliability and SEM on the order of 2–4° for standardized single-leg squat FPPA, with task-specific limitations.",
  }),
  gait_symmetry: Object.freeze({
    label: "Gait symmetry method comparison",
    pmid: "19932621",
    doi: "10.1016/j.gaitpost.2009.10.014",
    use: "Supports step length, swing time and stance time with symmetry ratio for gait symmetry reporting.",
  }),
  markerless_gait: Object.freeze({
    label: "Clinical markerless gait reliability/validity",
    pmid: "38188911",
    pmcid: "PMC10771829",
    doi: "10.3389/fped.2023.1331176",
    use: "Supports practical markerless lower-limb kinematic gait analysis when capture protocol is standardized; the published validation population was pediatric and does not validate Axion.",
  }),
  balance_sway: Object.freeze({
    label: "Postural sway measure reliability",
    pmid: "29989455",
    pmcid: "PMC6328343",
    doi: "10.1123/jab.2017-0322",
    use: "Angular velocity measures were among the more reliable sway descriptors across balance tasks.",
  }),
  balance_cop: Object.freeze({
    label: "Portable force-plate postural sway test-retest reliability",
    pmid: "42390291",
    pmcid: "PMC13326530",
    doi: "10.1002/pri.70270",
    use: "Displacement and velocity outcomes were among the more repeatable sway measures across standing tasks. Axion camera body sway is only a proxy and must not be labeled force-plate center of pressure.",
  }),
  pushup: Object.freeze({
    label: "Push-up kinematic and kinetic analysis",
    pmid: "2334780",
    use: "Supports elbow/shoulder kinematics and rep speed as descriptive variables; camera-only analysis cannot infer joint load.",
  }),
});

const metric = (key, label, options = {}) => {
  const inferredStatistic = /asymmetry|flexion|bend|elevation|angle/.test(key)
    ? "max"
    : /tilt|offset/.test(key) ? "max_abs" : "mean";
  return Object.freeze({
    key,
    label,
    unit: "deg",
    source: "biomechanics",
    uncertaintyFloor: 8,
    uncertaintyStatus: "engineering_guardrail_not_axion_validated_mdc",
    scoreRole: "stability",
    statistic: options.statistic || inferredStatistic,
    ...options,
  });
};

const FAMILY_PROFILES = Object.freeze({
  neck: Object.freeze({
    family: "neck_rom",
    cameraView: "front_or_side_by_motion",
    evidence: ["neck_rom"],
    metrics: [
      metric("movement_range", "Movement excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
      metric("tempo", "Movement time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Transverse-plane neck rotation is reported descriptively and should not be treated as a precise clinical ROM measurement from a single camera.",
  }),
  shoulder: Object.freeze({
    family: "shoulder_rom",
    cameraView: "motion_plane",
    evidence: ["shoulder_pose", "shoulder_rom"],
    metrics: [
      metric("left_shoulder_elevation_deg", "Left shoulder elevation"),
      metric("right_shoulder_elevation_deg", "Right shoulder elevation"),
      metric("shoulder_elevation_asymmetry_deg", "Shoulder elevation asymmetry", { scoreRole: "symmetry" }),
      metric("left_elbow_flexion_deg", "Left elbow flexion"),
      metric("right_elbow_flexion_deg", "Right elbow flexion"),
      metric("trunk_image_tilt_deg", "Trunk lean", { uncertaintyFloor: 5 }),
      metric("movement_range", "Primary movement excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
      metric("tempo", "Rep time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Shoulder plane and camera orientation must be consistent. Internal/external rotation is not graded as an absolute anatomical angle from a generic single-camera view.",
  }),
  elbow: Object.freeze({
    family: "upper_limb_push_pull",
    cameraView: "side_or_front",
    evidence: ["pushup", "shoulder_pose"],
    metrics: [
      metric("left_elbow_flexion_deg", "Left elbow flexion", { uncertaintyFloor: 6 }),
      metric("right_elbow_flexion_deg", "Right elbow flexion", { uncertaintyFloor: 6 }),
      metric("elbow_flexion_asymmetry_deg", "Elbow flexion asymmetry", { uncertaintyFloor: 6, scoreRole: "symmetry" }),
      metric("trunk_image_tilt_deg", "Trunk lean", { uncertaintyFloor: 5 }),
      metric("movement_range", "Primary movement excursion", { source: "rep", unit: "deg", uncertaintyFloor: 6, scoreRole: "repeatability" }),
      metric("tempo", "Rep time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Camera kinematics describe movement only; they do not estimate wrist/elbow/shoulder joint load.",
  }),
  trunk: Object.freeze({
    family: "trunk_control",
    cameraView: "side_or_front_by_motion",
    evidence: ["opencap", "sit_to_stand"],
    metrics: [
      metric("trunk_image_tilt_deg", "Image-plane trunk tilt", { uncertaintyFloor: 6 }),
      metric("trunk_3d_tilt_deg", "Pose-estimated trunk tilt", { uncertaintyFloor: 8 }),
      metric("shoulder_pelvis_counter_tilt_deg", "Shoulder-pelvis counter-tilt", { uncertaintyFloor: 6 }),
      metric("pelvis_line_tilt_deg", "Pelvis line tilt", { uncertaintyFloor: 5 }),
      metric("movement_range", "Primary movement excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
      metric("tempo", "Rep/hold time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Surface camera geometry cannot verify muscle activation or spinal segment loading.",
  }),
  hip: Object.freeze({
    family: "hip_motion",
    cameraView: "side_for_flexion_extension_front_for_abduction_adduction",
    evidence: ["opencap"],
    metrics: [
      metric("left_hip_flexion_deg", "Left hip angle", { uncertaintyFloor: 8 }),
      metric("right_hip_flexion_deg", "Right hip angle", { uncertaintyFloor: 8 }),
      metric("hip_flexion_asymmetry_deg", "Hip angle asymmetry", { uncertaintyFloor: 8, scoreRole: "symmetry" }),
      metric("pelvis_line_tilt_deg", "Pelvis line tilt", { uncertaintyFloor: 5 }),
      metric("trunk_image_tilt_deg", "Trunk lean", { uncertaintyFloor: 6 }),
      metric("movement_range", "Primary movement excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
      metric("tempo", "Rep/hold time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Hip-angle meaning depends on the capture plane; values from different camera orientations should not be pooled.",
  }),
  squat: Object.freeze({
    family: "squat_transfer",
    cameraView: "side_for_flexion_front_for_alignment",
    evidence: ["opencap", "fppa_systematic", "fppa_mdc"],
    metrics: [
      metric("left_knee_image_bend_deg", "Left image-plane knee bend", { uncertaintyFloor: 8 }),
      metric("right_knee_image_bend_deg", "Right image-plane knee bend", { uncertaintyFloor: 8 }),
      metric("knee_flexion_asymmetry_deg", "Knee flexion asymmetry", { uncertaintyFloor: 8, scoreRole: "symmetry" }),
      metric("left_hip_image_bend_deg", "Left image-plane hip bend", { uncertaintyFloor: 8 }),
      metric("right_hip_image_bend_deg", "Right image-plane hip bend", { uncertaintyFloor: 8 }),
      metric("trunk_image_tilt_deg", "Trunk lean", { uncertaintyFloor: 6 }),
      metric("frontal_knee_projection_asymmetry_deg", "Frontal knee projection asymmetry", { uncertaintyFloor: 10, scoreRole: "symmetry", requiredView: "front" }),
      metric("pelvis_line_tilt_deg", "Pelvis line tilt", { uncertaintyFloor: 5, requiredView: "front" }),
      metric("movement_range", "Primary knee excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
      metric("tempo", "Rep time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Single-camera sagittal and frontal measurements answer different questions. Axion must not label 2D FPPA as a 3D knee-abduction angle.",
  }),
  sit_to_stand: Object.freeze({
    family: "sit_to_stand",
    cameraView: "side",
    evidence: ["opencap", "sit_to_stand", "sit_to_stand_modern"],
    metrics: [
      metric("left_knee_image_bend_deg", "Left knee flexion", { uncertaintyFloor: 8 }),
      metric("right_knee_image_bend_deg", "Right knee flexion", { uncertaintyFloor: 8 }),
      metric("left_hip_image_bend_deg", "Left hip flexion", { uncertaintyFloor: 8 }),
      metric("right_hip_image_bend_deg", "Right hip flexion", { uncertaintyFloor: 8 }),
      metric("trunk_image_tilt_deg", "Trunk flexion/lean", { uncertaintyFloor: 6 }),
      metric("tempo", "Transfer time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
      metric("movement_range", "Primary knee excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
    ],
    caution: "Axion reports transfer timing and kinematics; it does not infer lower-limb force or power from a single RGB camera.",
  }),
  knee: Object.freeze({
    family: "knee_rom",
    cameraView: "side",
    evidence: ["opencap"],
    metrics: [
      metric("left_knee_image_bend_deg", "Left knee flexion", { uncertaintyFloor: 8 }),
      metric("right_knee_image_bend_deg", "Right knee flexion", { uncertaintyFloor: 8 }),
      metric("knee_flexion_asymmetry_deg", "Knee flexion asymmetry", { uncertaintyFloor: 8, scoreRole: "symmetry" }),
      metric("movement_range", "Knee excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
      metric("tempo", "Rep/hold time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
  }),
  lunge_step: Object.freeze({
    family: "lunge_step",
    cameraView: "side_or_45deg",
    evidence: ["lunge", "opencap", "fppa_mdc"],
    metrics: [
      metric("left_knee_image_bend_deg", "Left knee flexion", { uncertaintyFloor: 8 }),
      metric("right_knee_image_bend_deg", "Right knee flexion", { uncertaintyFloor: 8 }),
      metric("left_hip_image_bend_deg", "Left hip flexion", { uncertaintyFloor: 8 }),
      metric("right_hip_image_bend_deg", "Right hip flexion", { uncertaintyFloor: 8 }),
      metric("left_ankle_image_angle_deg", "Left ankle angle", { uncertaintyFloor: 6 }),
      metric("right_ankle_image_angle_deg", "Right ankle angle", { uncertaintyFloor: 6 }),
      metric("trunk_image_tilt_deg", "Trunk lean", { uncertaintyFloor: 6 }),
      metric("movement_range", "Primary movement excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
      metric("tempo", "Rep time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
  }),
  single_leg_squat: Object.freeze({
    family: "single_leg_squat",
    cameraView: "front_full_body",
    evidence: ["single_leg_squat", "fppa_systematic", "fppa_mdc"],
    metrics: [
      metric("frontal_knee_projection_asymmetry_deg", "Frontal knee projection difference", { uncertaintyFloor: 8, scoreRole: "symmetry", requiredView: "front" }),
      metric("pelvis_line_tilt_deg", "Pelvis drop/tilt", { uncertaintyFloor: 5, requiredView: "front" }),
      metric("trunk_image_tilt_deg", "Trunk lean", { uncertaintyFloor: 6, requiredView: "front" }),
      metric("left_knee_image_bend_deg", "Left image-plane knee bend", { uncertaintyFloor: 8 }),
      metric("right_knee_image_bend_deg", "Right image-plane knee bend", { uncertaintyFloor: 8 }),
      metric("movement_range", "Primary knee excursion", { source: "rep", unit: "deg", uncertaintyFloor: 8, scoreRole: "repeatability" }),
      metric("tempo", "Rep time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "The 2D frontal-plane projection is a task-specific image measurement, not a substitute for 3D knee abduction/adduction kinematics or an injury-risk diagnosis.",
  }),
  weight_bearing_dorsiflexion: Object.freeze({
    family: "weight_bearing_dorsiflexion",
    cameraView: "side",
    evidence: ["wblt_review", "ankle_wblt", "ankle_2d"],
    metrics: [
      metric("left_ankle_image_angle_deg", "Left weight-bearing ankle angle", { uncertaintyFloor: 5, uncertaintyStatus: "rounded_from_task_literature_mdc_not_axion_mdc" }),
      metric("right_ankle_image_angle_deg", "Right weight-bearing ankle angle", { uncertaintyFloor: 5, uncertaintyStatus: "rounded_from_task_literature_mdc_not_axion_mdc" }),
      metric("ankle_image_angle_asymmetry_deg", "Ankle angle asymmetry", { uncertaintyFloor: 5, scoreRole: "symmetry", uncertaintyStatus: "rounded_from_task_literature_mdc_not_axion_mdc" }),
      metric("movement_range", "Weight-bearing dorsiflexion excursion", { source: "rep", unit: "deg", uncertaintyFloor: 5, scoreRole: "repeatability", uncertaintyStatus: "rounded_from_task_literature_mdc_not_axion_mdc" }),
      metric("tempo", "Trial time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Axion measures camera-derived angle only. Distance-to-wall and inclinometer WBLT values should not be treated as numerically interchangeable without direct Axion validation.",
  }),
  ankle: Object.freeze({
    family: "ankle_foot",
    cameraView: "side",
    evidence: ["ankle_2d", "ankle_wblt"],
    metrics: [
      metric("left_ankle_image_angle_deg", "Left ankle angle", { uncertaintyFloor: 5 }),
      metric("right_ankle_image_angle_deg", "Right ankle angle", { uncertaintyFloor: 5 }),
      metric("ankle_angle_asymmetry_deg", "Ankle angle asymmetry", { uncertaintyFloor: 5, scoreRole: "symmetry" }),
      metric("movement_range", "Ankle/heel excursion", { source: "rep", unit: "deg_or_pct", uncertaintyFloor: 5, scoreRole: "repeatability" }),
      metric("tempo", "Rep/hold time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Small isolated toe motions can fall below full-body pose resolution and should be marked low-confidence rather than guessed.",
  }),
  balance: Object.freeze({
    family: "balance",
    cameraView: "front_full_body",
    evidence: ["balance_sway", "balance_cop"],
    metrics: [
      metric("trunk_image_tilt_deg", "Trunk sway angle", { uncertaintyFloor: 3 }),
      metric("pelvis_line_tilt_deg", "Pelvis sway/tilt", { uncertaintyFloor: 3 }),
      metric("shoulder_line_tilt_deg", "Shoulder sway/tilt", { uncertaintyFloor: 3 }),
      metric("movement_range", "Body-sway proxy", { source: "rep", unit: "pct_or_deg", uncertaintyFloor: 3, scoreRole: "stability" }),
      metric("tempo", "Hold/step time", { source: "rep", unit: "s", uncertaintyFloor: 0.15, scoreRole: "repeatability" }),
    ],
    caution: "Webcam body sway is not center of pressure. Axion must never label camera sway as force-plate CoP.",
  }),
  gait: Object.freeze({
    family: "gait_step",
    cameraView: "side_or_front_full_body",
    evidence: ["gait_symmetry", "markerless_gait"],
    metrics: [
      metric("tempo", "Step-cycle time", { source: "rep", unit: "s", uncertaintyFloor: 0.08, scoreRole: "repeatability" }),
      metric("movement_range", "Step excursion", { source: "rep", unit: "pct", uncertaintyFloor: 3, scoreRole: "repeatability" }),
      metric("knee_flexion_asymmetry_deg", "Knee flexion asymmetry", { uncertaintyFloor: 8, scoreRole: "symmetry" }),
      metric("pelvis_line_tilt_deg", "Pelvis tilt", { uncertaintyFloor: 5 }),
    ],
    caution: "Step length requires a calibrated spatial scale. Without calibration, Axion reports normalized excursion and temporal symmetry only.",
  }),
});

const GROUPS = Object.freeze({
  neck: ["chin_tuck","cervical_rotation","cervical_side_bend","upper_trap_stretch"],
  shoulder: ["shoulder_pendulum","wall_crawl","cross_body_shoulder_stretch","shoulder_external_rotation","side_lying_shoulder_external_rotation","shoulder_internal_rotation","scapular_retraction","assisted_shoulder_flexion","standing_shoulder_abduction","band_shoulder_extension","shoulder_scaption","serratus_wall_slide","doorway_chest_stretch","supine_chest_opening","wall_angels","prone_y_raise"],
  elbow: ["push_up","wall_push_up","seated_row","pull_up","biceps_curl","triceps_extension","wrist_flexor_stretch","forearm_rotation"],
  trunk: ["thoracic_extension_chair","open_book","abdominal_bracing","dead_bug","bridge","bird_dog","modified_front_plank","side_plank_knees","bent_leg_raise","standing_side_bend","pelvic_tilt","knee_to_chest","cat_camel","seated_trunk_rotation","lower_trunk_rotation","quadruped_rock_back"],
  hip: ["clamshell","reverse_clamshell","hip_abduction","hip_adduction","prone_hip_extension","standing_hip_flexion","standing_hip_extension","figure_four_stretch","half_kneeling_hip_flexor_stretch","lateral_band_walk","standing_hip_abduction"],
  squat: ["half_squat","wall_sit","bodyweight_squat"],
  single_leg_squat: ["single_leg_squat"],
  sit_to_stand: ["sit_to_stand"],
  knee: ["leg_extension","short_arc_quad","quadriceps_set","straight_leg_raise","standing_quad_stretch","hamstring_curl","hamstring_bridge","supine_hamstring_stretch","seated_hamstring_stretch","terminal_knee_extension","heel_slide","seated_knee_flexion"],
  lunge_step: ["forward_lunge","step_up","lateral_step_up"],
  ankle: ["heel_raise","seated_calf_raise","heel_cord_stretch","bent_knee_heel_cord_stretch","tibialis_raise","ankle_dorsiflexion","ankle_pumps","ankle_plantar_flexion","ankle_range_of_motion","towel_curl","toe_yoga"],
  weight_bearing_dorsiflexion: ["weight_bearing_dorsiflexion_lunge"],
  balance: ["single_leg_balance","supported_weight_shift","standing_clock_reach","tandem_stance"],
  gait: ["marching_in_place","supported_side_stepping","lateral_toe_tap","seated_march","heel_to_toe_walk"],
});

const DIRECT_TASK_EVIDENCE = new Set([
  "bodyweight_squat",
  "sit_to_stand",
  "single_leg_squat",
  "forward_lunge",
  "push_up",
  "heel_raise",
  "standing_shoulder_abduction",
  "weight_bearing_dorsiflexion_lunge",
]);

const GEOMETRY_ONLY_TASKS = new Set([
  "abdominal_bracing",
  "quadriceps_set",
  "towel_curl",
  "toe_yoga",
  "pelvic_tilt",
  "scapular_retraction",
]);

function evidenceSupportFor(exerciseKey) {
  if (DIRECT_TASK_EVIDENCE.has(exerciseKey)) return "direct_task_literature";
  if (GEOMETRY_ONLY_TASKS.has(exerciseKey)) return "descriptive_geometry_only";
  return "analogous_joint_or_task_family_literature";
}

const BY_EXERCISE = {};
Object.entries(GROUPS).forEach(([family, keys]) => {
  keys.forEach((key) => {
    BY_EXERCISE[key] = Object.freeze({
      ...FAMILY_PROFILES[family],
      evidenceSupport: evidenceSupportFor(key),
      evidenceSupportMeaning: DIRECT_TASK_EVIDENCE.has(key)
        ? "Peer-reviewed literature includes the same or closely matched task, but Axion itself still requires direct validation."
        : GEOMETRY_ONLY_TASKS.has(key)
          ? "Axion reports visible geometry/timing only; the cited literature does not validate this exact exercise-camera measurement."
          : "Peer-reviewed literature supports related joint or task-family measurement, not this exact Axion exercise-camera protocol.",
    });
  });
});

export const evidenceMovementProfiles = Object.freeze(BY_EXERCISE);

export function getEvidenceMovementProfile(exerciseKey) {
  return evidenceMovementProfiles[exerciseKey] || null;
}

export function assertEvidenceProfileCoverage(exerciseKeys = []) {
  return exerciseKeys.filter((key) => !evidenceMovementProfiles[key]);
}

export function primaryCaptureView(exerciseKey) {
  const profile = getEvidenceMovementProfile(exerciseKey);
  if (!profile) return "unknown";
  const sidePrimary = new Set([
    "side",
    "side_or_45deg",
    "side_for_flexion_front_for_alignment",
  ]);
  const frontPrimary = new Set(["front", "front_full_body"]);
  if (sidePrimary.has(profile.cameraView)) return "side";
  if (frontPrimary.has(profile.cameraView)) return "front";
  return "unknown";
}

export function evidenceCameraHint(exerciseKey) {
  const profile = getEvidenceMovementProfile(exerciseKey);
  if (!profile) return null;
  const hints = {
    side: "Use a true side view and keep the measured joints in the camera plane.",
    front: "Face the camera squarely and keep both sides of the body visible.",
    side_or_front: "Use the view prescribed for the movement and keep the working joints visible.",
    motion_plane: "Align the camera perpendicular to the primary plane of arm motion.",
    front_full_body: "Face the camera squarely with the full body and feet visible.",
    side_or_front_full_body: "Keep the full body visible; use a side view for timing/flexion or a front view for symmetry.",
    side_or_45deg: "Use a side or approximately 45° view with both legs and feet visible.",
    side_or_front_by_motion: "Use a side view for flexion/extension and a front view for side-bending.",
    front_or_side_by_motion: "Use a side view for flexion/extension and a front view for side-bending; rotation remains lower-confidence.",
    side_for_flexion_extension_front_for_abduction_adduction: "Use a side view for flexion/extension and a front view for abduction/adduction.",
    side_for_flexion_front_for_alignment: "Use a side view for flexion angles. A separate front view is required for frontal alignment measures.",
  };
  return hints[profile.cameraView] || "Keep the working joints fully visible in a consistent camera view.";
}
