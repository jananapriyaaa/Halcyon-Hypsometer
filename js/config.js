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

  // Level definitions for the Level Selection screen
  LEVELS: Object.freeze([
    { id: 1, name: "Calm Horizon", difficulty: "Easy", depth: "120 m", unlocked: true },
    { id: 2, name: "Azure Drift", difficulty: "Easy", depth: "280 m", unlocked: true },
    { id: 3, name: "Tradewind Ridge", difficulty: "Normal", depth: "460 m", unlocked: true },
    { id: 4, name: "Thermal Current", difficulty: "Normal", depth: "720 m", unlocked: true },
    { id: 5, name: "Tempest Crest", difficulty: "Hard", depth: "1,050 m", unlocked: true },
    { id: 6, name: "Halcyon Zenith", difficulty: "Master", depth: "1,600 m", unlocked: false },
  ]),

  // Color palette
  COLORS: Object.freeze({
    skyTop: "#06101e",
    skyMid: "#0d2540",
    skyHorizon: "#1c5072",
    sunGlow: "rgba(124, 224, 255, 0.26)",
    sunWarm: "rgba(255, 224, 150, 0.22)",
    sunCore: "#eaf9ff",
    grid: "rgba(160, 220, 255, 0.055)",
    waveBack: "#0f3654",
    waveMid: "#0c2b45",
    waveFront: "#081f33",
    waveCrest: "rgba(130, 226, 255, 0.35)",
    accent: "#56c2ff",
    accentSoft: "rgba(86, 194, 255, 0.2)",
    text: "#e8f1fa",
    textMuted: "#a9c3dc",
  }),
});
