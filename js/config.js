export const CONFIG = Object.freeze({
  // Logical (virtual) landscape coordinate space
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,

  // Fixed-timestep simulation settings
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.05, // Clamp tab-switch / lag spikes to 50ms
  FPS_SMOOTHING: 0.12,

  // Max DPR cap to keep high-DPI rendering crisp and fast
  MAX_DPR: 2,

  // Color palette
  COLORS: Object.freeze({
    skyTop: "#0e1d30",
    skyMid: "#1b3a59",
    skyHorizon: "#3c6e8f",
    sunGlow: "rgba(255, 224, 150, 0.28)",
    sunCore: "#ffebc2",
    grid: "rgba(180, 220, 255, 0.08)",
    mountainFar: "#1a3047",
    mountainNear: "#112233",
    accent: "#56c2ff",
    accentSoft: "rgba(86, 194, 255, 0.22)",
    text: "#e8f1fa",
    textMuted: "#a9c3dc",
  }),
});
