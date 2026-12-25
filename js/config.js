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
    { id: 1, name: "Sheltered Cove", difficulty: "Beginner", depth: "120 m", unlocked: true },
    { id: 2, name: "Moon-Tide Passage", difficulty: "Easy", depth: "280 m", unlocked: true },
    { id: 3, name: "Crystal Depths", difficulty: "Normal", depth: "460 m", unlocked: true },
    { id: 4, name: "The Eddying Abyss", difficulty: "Hard", depth: "720 m", unlocked: true },
    { id: 5, name: "Halcyon Final Descent", difficulty: "Master", depth: "1,050 m", unlocked: true },
    { id: 6, name: "Halcyon Zenith", difficulty: "Master", depth: "1,600 m", unlocked: false },
  ]),

  // Tidepool color palette: deep blue, teal, turquoise, and golden highlights
  COLORS: Object.freeze({
    // Sky & distant atmosphere
    skyTop: "#061428",
    skyMid: "#0c3352",
    skyTeal: "#125b70",
    skyHorizon: "#1e7a8c",
    goldHorizon: "rgba(255, 214, 130, 0.34)",
    sunGlow: "rgba(255, 224, 148, 0.38)",
    sunCore: "#fff3cc",

    // Distant coastal scenery
    coastFar: "#0b2e44",
    coastMid: "#082436",
    coastNear: "#061b29",

    // Tidepool water & waves
    waterSurface: "rgba(38, 178, 192, 0.28)",
    waveBack: "#0c4e66",
    waveMid: "#093a52",
    waveFront: "#062538",
    waveCrest: "rgba(116, 238, 232, 0.42)",
    goldShimmer: "rgba(255, 220, 140, 0.42)",

    // Rocks & seabed framing
    rockDark: "#071824",
    rockMid: "#0d2938",
    rockHighlight: "rgba(120, 224, 220, 0.22)",
    rockGoldRim: "rgba(255, 218, 136, 0.28)",

    // Sea plants
    kelpDark: "#0a4a4e",
    kelpMid: "#137574",
    kelpTip: "#3ad1c4",

    // Accents & UI text
    grid: "rgba(140, 230, 232, 0.045)",
    accent: "#5ce1e6",
    accentSoft: "rgba(92, 225, 230, 0.24)",
    gold: "#ffd97d",
    text: "#eef8ff",
    textMuted: "#a8d2dc",
  }),
});
