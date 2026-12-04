/* Number helpers shared by the model and the window: clamping, rounding and showing seconds. */
// slack when comparing times, for rounding errors
const EPSILON = 1e-9;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const formatSeconds = (v) => String(Math.round(v * 100) / 100);
const snapToTenth = (v) => Math.round(v * 10) / 10;
