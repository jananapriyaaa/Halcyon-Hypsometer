import { AudioManager } from "./audio.js";
import { CONFIG } from "./config.js";
import { GameLoop } from "./loop.js";
import { Renderer } from "./renderer.js";

function createInitialState() {
  const particleColors = [
    "112, 224, 255", // cyan glow
    "186, 240, 255", // ice glow
    "255, 224, 156", // warm starlight glow
  ];

  const particles = Array.from({ length: 38 }, () => {
    const x = Math.random() * CONFIG.LOGICAL_WIDTH;
    const y = Math.random() * CONFIG.LOGICAL_HEIGHT;
    return {
      x,
      y,
      prevX: x,
      prevY: y,
      vx: -6 + Math.random() * 18,
      vy: -(8 + Math.random() * 18),
      radius: 1.4 + Math.random() * 2.6,
      alpha: 0.35 + Math.random() * 0.45,
      pulseSpeed: 1.4 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
      color: particleColors[Math.floor(Math.random() * particleColors.length)],
    };
  });

  const stars = Array.from({ length: 42 }, () => ({
    x: Math.random() * CONFIG.LOGICAL_WIDTH,
    y: Math.random() * CONFIG.LOGICAL_HEIGHT * 0.52,
    radius: 0.6 + Math.random() * 1.4,
    alpha: 0.25 + Math.random() * 0.55,
    speed: 0.8 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2,
  }));

  const nodes = [
    { id: 1, code: "A1", x: 300, y: 395, altitude: 120, order: 1, activated: false, errorTimer: 0 },
    { id: 3, code: "C3", x: 520, y: 350, altitude: 185, order: 2, activated: false, errorTimer: 0 },
    { id: 2, code: "B2", x: 490, y: 245, altitude: 240, order: 3, activated: false, errorTimer: 0 },
    { id: 5, code: "E5", x: 780, y: 345, altitude: 275, order: 4, activated: false, errorTimer: 0 },
    { id: 4, code: "D4", x: 750, y: 230, altitude: 310, order: 5, activated: false, errorTimer: 0 },
    { id: 6, code: "F6", x: 980, y: 195, altitude: 400, order: 6, activated: false, errorTimer: 0 },
  ];

  const edges = [
    [1, 2],
    [1, 3],
    [2, 3],
    [2, 4],
    [3, 5],
    [4, 5],
    [4, 6],
    [5, 6],
  ];

  return {
    time: 0,
    prevTime: 0,
    screen: "menu",
    selectedLevel: CONFIG.LEVELS[0],
    particles,
    stars,
    nodes,
    edges,
    selectedNodeId: 1,
    hoveredNodeId: null,
    machineActive: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    multiplier: 1,
    maxTimer: 60,
    timer: 60,
    gameOver: false,
    comboPopups: [],
    obstacles: {
      eddy: { x: 640, y: 295, radius: 42, baseX: 640, baseY: 295, range: 110, speed: 0.7 },
      crystalEdges: [[2, 3]], // B2 <-> C3 blocked by crystal barrier
      rotating: { cx: 635, cy: 300, length: 95, angle: 0, speed: 0.55 },
      unstableNodeId: 5, // E5 temporarily disappears
      unstableVisible: true,
      unstableTimer: 0,
      waterHazard: { level: 0, baseLine: 375, amplitude: 52, speed: 0.45 },
    },
    tubes: {
      left: { label: "NODE L", boiling: false, pressure: 0, ready: false, errorTimer: 0 },
      right: { label: "NODE R", boiling: false, pressure: 0, ready: false, errorTimer: 0 },
    },
    tubeNotice: "",
    tubeNoticeTimer: 0,
    ripples: [],
  };
}

function updateState(state, dt) {
  state.prevTime = state.time;
  state.time += dt;

  const w = CONFIG.LOGICAL_WIDTH;
  const h = CONFIG.LOGICAL_HEIGHT;

  for (const p of state.particles) {
    p.prevX = p.x;
    p.prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.x > w + 16) {
      p.x = -16;
      p.prevX = p.x;
    } else if (p.x < -16) {
      p.x = w + 16;
      p.prevX = p.x;
    }

    if (p.y < -16) {
      p.y = h + 12;
      p.prevY = p.y;
    }
  }

  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const r = state.ripples[i];
    r.radius += 110 * dt;
    r.alpha -= 1.45 * dt;
    if (r.alpha <= 0) {
      state.ripples.splice(i, 1);
    }
  }

  // Update countdown timer during active gameplay
  if (state.screen === "playing" && !state.gameOver && state.timer > 0) {
    state.timer = Math.max(0, state.timer - dt);
    if (state.timer === 0) {
      state.gameOver = true;
      if (state.onTimeExpired) state.onTimeExpired();
    }
  }

  // Update floating combo notifications
  for (let i = state.comboPopups.length - 1; i >= 0; i--) {
    const popup = state.comboPopups[i];
    popup.y -= 36 * dt;
    popup.alpha -= 0.72 * dt;
    if (popup.alpha <= 0) state.comboPopups.splice(i, 1);
  }

  // Update dynamic obstacles only on levels > 1 (Level 1: Sheltered Cove has no active tidal obstacles)
  if (state.selectedLevel.id > 1) {
    const obs = state.obstacles;
    obs.eddy.x = obs.eddy.baseX + Math.sin(state.time * obs.eddy.speed) * obs.eddy.range;
    obs.eddy.y = obs.eddy.baseY + Math.cos(state.time * obs.eddy.speed * 1.4) * 38;
    obs.rotating.angle += obs.rotating.speed * dt;
    obs.unstableTimer += dt;
    obs.unstableVisible = Math.sin(obs.unstableTimer * 0.9) > -0.35;
    obs.waterHazard.level =
      obs.waterHazard.baseLine + Math.sin(state.time * obs.waterHazard.speed) * obs.waterHazard.amplitude;
  }

  // Update node error shake timers
  for (const node of state.nodes) {
    if (node.errorTimer > 0) node.errorTimer = Math.max(0, node.errorTimer - dt);
  }

  // Update barometric tubes (boiling -> rising pressure -> ready)
  for (const key of ["left", "right"]) {
    const tube = state.tubes[key];
    if (tube.errorTimer > 0) tube.errorTimer = Math.max(0, tube.errorTimer - dt);
    if (tube.boiling && !tube.ready) {
      if (Math.random() < dt * 4.5 && state.audio && state.audio.playBubble) {
        try {
          state.audio.playBubble();
        } catch {}
      }
      tube.pressure = Math.min(1, tube.pressure + 0.34 * dt);
      if (tube.pressure >= 1) {
        tube.ready = true;
        tube.boiling = false;
        state.tubeNotice =
          key === "left"
            ? "NODE L calibrated! Now activate NODE R."
            : "Both barometric tubes calibrated — target state reached!";
        state.tubeNoticeTimer = 3.2;

        // Check full level completion (all nodes recorded + both tubes calibrated)
        if (
          state.tubes.left.ready &&
          state.tubes.right.ready &&
          state.nodes.every((n) => n.activated) &&
          state.onLevelComplete
        ) {
          state.onLevelComplete();
        }
      }
    }
  }

  if (state.tubeNoticeTimer > 0) {
    state.tubeNoticeTimer = Math.max(0, state.tubeNoticeTimer - dt);
    if (state.tubeNoticeTimer === 0) state.tubeNotice = "";
  }
}

function bootstrap() {
  const shell = document.getElementById("game-shell");
  const canvas = document.getElementById("game-canvas");
  const gameHud = document.getElementById("game-hud");
  const fpsReadout = document.getElementById("fps-readout");
  const levelBadge = document.getElementById("level-badge");
  const levelTitle = document.getElementById("level-title");
  const hudNodes = document.getElementById("hud-nodes");
  const hudStatus = document.getElementById("hud-status");
  const hudCombo = document.getElementById("hud-combo");
  const hudRestartBtn = document.getElementById("hud-restart-btn");

  const screens = {
    menu: document.getElementById("screen-menu"),
    levels: document.getElementById("screen-levels"),
    howto: document.getElementById("screen-howto"),
  };

  const pauseOverlay = document.getElementById("pause-overlay");
  const loseOverlay = document.getElementById("lose-overlay");
  const loseSummary = document.getElementById("lose-summary");
  const retryBtn = document.getElementById("retry-btn");
  const loseMenuBtn = document.getElementById("lose-menu-btn");
  const winOverlay = document.getElementById("win-overlay");
  const winTitle = document.getElementById("win-title");
  const winStars = document.getElementById("win-stars");
  const winSummary = document.getElementById("win-summary");
  const nextLevelBtn = document.getElementById("next-level-btn");
  const winRetryBtn = document.getElementById("win-retry-btn");
  const winMenuBtn = document.getElementById("win-menu-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const resumeBtn = document.getElementById("resume-btn");
  const pauseMenuBtn = document.getElementById("pause-menu-btn");
  const menuBtn = document.getElementById("menu-btn");
  const hudSoundBtn = document.getElementById("hud-sound-btn");

  const btnPlay = document.getElementById("btn-play");
  const btnLevels = document.getElementById("btn-levels");
  const btnHowTo = document.getElementById("btn-howto");
  const btnSound = document.getElementById("btn-sound");
  const soundIcon = document.getElementById("sound-icon");
  const soundLabel = document.getElementById("sound-label");
  const howtoPlayBtn = document.getElementById("howto-play-btn");
  const levelsGrid = document.getElementById("levels-grid");

  const state = createInitialState();
  const renderer = new Renderer(canvas, shell);
  const audio = new AudioManager();
  state.audio = audio;

  const STORAGE_KEY = "halcyon_hypsometer_progress";
  const loadProgress = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { unlockedLevel: 1, stars: {} };
  };
  const saveProgress = (prog) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
    } catch {}
  };
  const progress = loadProgress();

  state.onTimeExpired = () => {
    const activeNodes = state.nodes.filter((n) => n.activated).length;
    loseSummary.textContent = `Measured: ${activeNodes}/${state.nodes.length}  •  Score: ${state.score}  •  Best Combo: ${state.bestCombo}`;
    loseOverlay.classList.remove("hidden");
    audio.playWarning();
  };

  state.onLevelComplete = () => {
    if (state.gameOver) return;
    state.gameOver = true;
    const timeRatio = state.timer / Math.max(1, state.maxTimer);
    const earnedStars = timeRatio >= 0.45 ? 3 : timeRatio >= 0.2 ? 2 : 1;
    const lvlId = state.selectedLevel.id;
    const prevBest = progress.stars[lvlId] || 0;
    if (earnedStars > prevBest) progress.stars[lvlId] = earnedStars;
    if (lvlId < 5 && progress.unlockedLevel < lvlId + 1) {
      progress.unlockedLevel = lvlId + 1;
    }
    saveProgress(progress);

    const activeNodes = state.nodes.filter((n) => n.activated).length;
    winTitle.textContent = `Level ${lvlId} Complete!`;
    winStars.textContent = "★".repeat(earnedStars) + "☆".repeat(3 - earnedStars);
    winSummary.textContent = `Measured: ${activeNodes}/${state.nodes.length}  •  Score: ${state.score}  •  Best Combo: ${state.bestCombo}  •  Time Left: ${state.timer.toFixed(1)}s`;
    nextLevelBtn.style.display = lvlId < 5 ? "" : "none";
    winOverlay.classList.remove("hidden");
    audio.playConfirm();
  };

  const applyLevelLayout = (level) => {
    if (level.id === 2) {
      // Level 2: Moon-Tide Passage — 3 measurement nodes, moving moon-tide eddies, blocked route
      state.nodes = [
        { id: 1, code: "A1", x: 340, y: 380, altitude: 140, order: 1, activated: false, errorTimer: 0 },
        { id: 2, code: "B2", x: 640, y: 240, altitude: 220, order: 2, activated: false, errorTimer: 0 },
        { id: 3, code: "C3", x: 940, y: 340, altitude: 310, order: 3, activated: false, errorTimer: 0 },
      ];
      state.edges = [
        [1, 2],
        [2, 3],
        [1, 3], // Direct route blocked by crystal barrier
      ];
      state.obstacles.crystalEdges = [[1, 3]];
      state.obstacles.eddy = { x: 640, y: 300, radius: 46, baseX: 640, baseY: 300, range: 165, speed: 0.95 };
      state.obstacles.unstableNodeId = -1;
      state.maxTimer = 45;
      state.timer = 45;
    } else if (level.id === 3) {
      // Level 3: Crystal Depths — 4 connected nodes, crystal barriers, unstable platform
      state.nodes = [
        { id: 1, code: "A1", x: 300, y: 390, altitude: 160, order: 1, activated: false, errorTimer: 0 },
        { id: 2, code: "B2", x: 520, y: 245, altitude: 260, order: 2, activated: false, errorTimer: 0 },
        { id: 3, code: "C3", x: 760, y: 365, altitude: 340, order: 3, activated: false, errorTimer: 0 },
        { id: 4, code: "D4", x: 960, y: 215, altitude: 460, order: 4, activated: false, errorTimer: 0 },
      ];
      state.edges = [
        [1, 2],
        [2, 3],
        [3, 4],
        [1, 3], // Blocked by crystal barrier
        [2, 4], // Blocked by crystal barrier
      ];
      state.obstacles.crystalEdges = [[1, 3], [2, 4]];
      state.obstacles.unstableNodeId = 3;
      state.obstacles.eddy = { x: 640, y: 295, radius: 44, baseX: 640, baseY: 295, range: 130, speed: 0.85 };
      state.maxTimer = 40;
      state.timer = 40;
    } else if (level.id === 4) {
      // Level 4: The Eddying Abyss — 5 connected nodes, rotating & stronger currents, changing water levels
      state.nodes = [
        { id: 1, code: "A1", x: 280, y: 390, altitude: 180, order: 1, activated: false, errorTimer: 0 },
        { id: 2, code: "B2", x: 460, y: 245, altitude: 310, order: 2, activated: false, errorTimer: 0 },
        { id: 3, code: "C3", x: 640, y: 365, altitude: 420, order: 3, activated: false, errorTimer: 0 },
        { id: 4, code: "D4", x: 820, y: 225, altitude: 560, order: 4, activated: false, errorTimer: 0 },
        { id: 5, code: "E5", x: 990, y: 315, altitude: 720, order: 5, activated: false, errorTimer: 0 },
      ];
      state.edges = [
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [1, 3], // Blocked by crystal barrier
        [2, 4],
      ];
      state.obstacles.crystalEdges = [[1, 3]];
      state.obstacles.unstableNodeId = 3;
      state.obstacles.eddy = { x: 640, y: 295, radius: 50, baseX: 640, baseY: 295, range: 185, speed: 1.15 };
      state.obstacles.rotating = { cx: 640, cy: 295, length: 115, angle: 0, speed: 0.9 };
      state.obstacles.waterHazard = { level: 375, baseLine: 372, amplitude: 68, speed: 0.65 };
      state.maxTimer = 42;
      state.timer = 42;
    } else if (level.id === 5) {
      // Level 5: Halcyon Final Descent — 6 connected nodes, all obstacles combined, faster tides
      state.nodes = [
        { id: 1, code: "A1", x: 280, y: 395, altitude: 220, order: 1, activated: false, errorTimer: 0 },
        { id: 3, code: "C3", x: 470, y: 350, altitude: 390, order: 2, activated: false, errorTimer: 0 },
        { id: 2, code: "B2", x: 500, y: 230, altitude: 520, order: 3, activated: false, errorTimer: 0 },
        { id: 5, code: "E5", x: 740, y: 360, altitude: 690, order: 4, activated: false, errorTimer: 0 },
        { id: 4, code: "D4", x: 790, y: 220, altitude: 860, order: 5, activated: false, errorTimer: 0 },
        { id: 6, code: "F6", x: 990, y: 290, altitude: 1050, order: 6, activated: false, errorTimer: 0 },
      ];
      state.edges = [
        [1, 3],
        [3, 2],
        [2, 5],
        [5, 4],
        [4, 6],
        [1, 2], // Blocked by crystal barrier
        [3, 5],
        [5, 6],
        [4, 6], // Final calibration route
      ];
      state.obstacles.crystalEdges = [[1, 2], [3, 5]];
      state.obstacles.unstableNodeId = 5;
      state.obstacles.eddy = { x: 640, y: 295, radius: 54, baseX: 640, baseY: 295, range: 210, speed: 1.35 };
      state.obstacles.rotating = { cx: 640, cy: 295, length: 128, angle: 0, speed: 1.15 };
      state.obstacles.waterHazard = { level: 375, baseLine: 368, amplitude: 74, speed: 0.85 };
      state.maxTimer = 48;
      state.timer = 48;
    } else {
      state.nodes = [
        { id: 1, code: "A1", x: 300, y: 395, altitude: 120, order: 1, activated: false, errorTimer: 0 },
        { id: 3, code: "C3", x: 520, y: 350, altitude: 185, order: 2, activated: false, errorTimer: 0 },
        { id: 2, code: "B2", x: 490, y: 245, altitude: 240, order: 3, activated: false, errorTimer: 0 },
        { id: 5, code: "E5", x: 780, y: 345, altitude: 275, order: 4, activated: false, errorTimer: 0 },
        { id: 4, code: "D4", x: 750, y: 230, altitude: 310, order: 5, activated: false, errorTimer: 0 },
        { id: 6, code: "F6", x: 980, y: 195, altitude: 400, order: 6, activated: false, errorTimer: 0 },
      ];
      state.edges = [
        [1, 2],
        [1, 3],
        [2, 3],
        [2, 4],
        [3, 5],
        [4, 5],
        [4, 6],
        [5, 6],
      ];
      state.obstacles.crystalEdges = [[2, 3]];
      state.obstacles.eddy = { x: 640, y: 295, radius: 42, baseX: 640, baseY: 295, range: 110, speed: 0.7 };
      state.maxTimer = 60;
      state.timer = 60;
    }
  };

  const resetMission = () => {
    applyLevelLayout(state.selectedLevel);
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.multiplier = 1;
    state.gameOver = false;
    state.machineActive = false;
    state.selectedNodeId = state.nodes[0].id;
    state.comboPopups = [];
    state.ripples = [];
    state.tubeNotice = "";
    state.tubeNoticeTimer = 0;
    state.tubes.left = { label: "NODE L", boiling: false, pressure: 0, ready: false, errorTimer: 0 };
    state.tubes.right = { label: "NODE R", boiling: false, pressure: 0, ready: false, errorTimer: 0 };
    loseOverlay.classList.add("hidden");
    winOverlay.classList.add("hidden");
  };

  nextLevelBtn.addEventListener("click", () => {
    const nextLvl = CONFIG.LEVELS.find((l) => l.id === state.selectedLevel.id + 1);
    if (nextLvl) {
      state.selectedLevel = nextLvl;
      levelBadge.textContent = `LVL ${nextLvl.id}`;
      levelTitle.textContent = nextLvl.name;
    }
    audio.playConfirm();
    resetMission();
    renderLevelCards();
  });

  winRetryBtn.addEventListener("click", () => {
    audio.playConfirm();
    resetMission();
  });

  winMenuBtn.addEventListener("click", () => {
    audio.playClick();
    resetMission();
    renderLevelCards();
    showScreen("menu");
  });

  retryBtn.addEventListener("click", () => {
    audio.playConfirm();
    resetMission();
  });

  loseMenuBtn.addEventListener("click", () => {
    audio.playClick();
    resetMission();
    showScreen("menu");
  });

  const loop = new GameLoop({
    update: (dt) => updateState(state, dt),
    render: (alpha) => renderer.render(state, alpha),
    onStats: ({ fps, paused }) => {
      fpsReadout.textContent = paused ? "PAUSED" : `FPS: ${fps}`;
      if (state.screen === "playing") {
        const remaining = state.nodes.filter((n) => !n.activated).length;
        hudNodes.textContent = remaining === 0 ? "Nodes: Done" : `Nodes: ${remaining} left`;
        hudCombo.textContent = `x${state.multiplier}`;
        const status =
          state.tubes.left.ready && state.tubes.right.ready
            ? "CALIBRATED"
            : state.tubes.left.boiling || state.tubes.right.boiling
              ? "BOILING"
              : state.machineActive
                ? "ACTIVE"
                : "STANDBY";
        hudStatus.textContent = status;
      }
    },
  });

  const syncSoundUI = (enabled) => {
    const icon = enabled ? "🔊" : "🔇";
    soundIcon.textContent = icon;
    soundLabel.textContent = enabled ? "Sound: On" : "Sound: Off";
    btnSound.setAttribute("aria-pressed", String(enabled));
    hudSoundBtn.textContent = icon;
    hudSoundBtn.setAttribute("aria-pressed", String(enabled));
  };

  const syncPauseUI = (paused) => {
    pauseOverlay.classList.toggle("hidden", !paused);
    pauseBtn.setAttribute("aria-pressed", String(paused));
    pauseBtn.textContent = paused ? "Resume" : "Pause";
    fpsReadout.textContent = paused ? "PAUSED" : `FPS: ${Math.round(loop.fps)}`;
  };

  const showScreen = (target) => {
    state.screen = target;

    // Reset pause when switching screens
    if (loop.paused) {
      loop.setPaused(false);
      syncPauseUI(false);
    }

    gameHud.classList.toggle("hidden", target !== "playing");
    if (target === "playing") {
      levelBadge.textContent = `LVL ${state.selectedLevel.id}`;
      levelTitle.textContent = state.selectedLevel.name;
    }

    Object.entries(screens).forEach(([key, el]) => {
      if (key === target) {
        el.hidden = false;
        requestAnimationFrame(() => el.classList.add("active"));
      } else {
        el.classList.remove("active");
        setTimeout(() => {
          if (state.screen !== key) el.hidden = true;
        }, 320);
      }
    });
  };

  const renderLevelCards = () => {
    levelsGrid.innerHTML = "";
    CONFIG.LEVELS.slice(0, 5).forEach((level) => {
      const isUnlocked = level.id <= progress.unlockedLevel;
      const bestStars = progress.stars[level.id] || 0;
      const starText = bestStars > 0 ? "★".repeat(bestStars) + "☆".repeat(3 - bestStars) : "☆☆☆";

      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card";
      if (level.id === state.selectedLevel.id) card.classList.add("selected");
      card.disabled = !isUnlocked;

      card.innerHTML = `
        <div class="level-top">
          <span class="level-num">${isUnlocked ? `LEVEL ${level.id}` : "LOCKED"}</span>
          <span class="level-diff">${level.difficulty}</span>
        </div>
        <div class="level-name">${level.name}</div>
        <div class="level-depth">${isUnlocked ? starText : `Target ${level.depth}`}</div>
      `;

      card.addEventListener("mouseenter", () => {
        if (isUnlocked) audio.playHover();
      });
      card.addEventListener("click", () => {
        if (!isUnlocked) return;
        audio.playConfirm();
        state.selectedLevel = level;
        resetMission();
        renderLevelCards();
        showScreen("playing");
      });

      levelsGrid.appendChild(card);
    });
  };

  const attachHoverSound = (el) => {
    el.addEventListener("mouseenter", () => audio.playHover());
  };

  // Menu button wiring
  [btnPlay, btnLevels, btnHowTo, btnSound, howtoPlayBtn].forEach(attachHoverSound);

  btnPlay.addEventListener("click", () => {
    audio.playConfirm();
    showScreen("playing");
  });

  btnLevels.addEventListener("click", () => {
    audio.playClick();
    renderLevelCards();
    showScreen("levels");
  });

  btnHowTo.addEventListener("click", () => {
    audio.playClick();
    showScreen("howto");
  });

  btnSound.addEventListener("click", () => {
    syncSoundUI(audio.toggle());
  });

  hudSoundBtn.addEventListener("click", () => {
    syncSoundUI(audio.toggle());
  });

  hudRestartBtn.addEventListener("click", () => {
    audio.playConfirm();
    resetMission();
  });

  howtoPlayBtn.addEventListener("click", () => {
    audio.playConfirm();
    showScreen("playing");
  });

  document.querySelectorAll(".back-to-menu").forEach((btn) => {
    attachHoverSound(btn);
    btn.addEventListener("click", () => {
      audio.playClick();
      showScreen("menu");
    });
  });

  menuBtn.addEventListener("click", () => {
    audio.playClick();
    showScreen("menu");
  });

  pauseMenuBtn.addEventListener("click", () => {
    audio.playClick();
    showScreen("menu");
  });

  const togglePause = () => {
    if (state.screen !== "playing") return;
    syncPauseUI(loop.togglePause());
  };

  pauseBtn.addEventListener("click", togglePause);
  resumeBtn.addEventListener("click", togglePause);

  const getLogicalPointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CONFIG.LOGICAL_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CONFIG.LOGICAL_HEIGHT,
    };
  };

  const findNodeAt = (x, y) => {
    const hitRadius = 36;
    return state.nodes.find((node) => Math.hypot(node.x - x, node.y - y) <= hitRadius) || null;
  };

  const spawnRipple = (node, color) => {
    state.ripples.push({ x: node.x, y: node.y, radius: 18, alpha: 0.9, color });
  };

  const spawnPopup = (x, y, text, color) => {
    state.comboPopups.push({ x, y, text, color, alpha: 1 });
  };

  const registerCorrect = (x, y, basePoints, timeBonus) => {
    state.combo += 1;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    state.multiplier = Math.min(5, 1 + Math.floor((state.combo - 1) / 2));
    const gained = basePoints * state.multiplier;
    state.score += gained;
    state.timer = Math.min(99, state.timer + timeBonus);
    const label =
      state.multiplier > 1
        ? `x${state.multiplier} COMBO! +${gained}  +${timeBonus}s`
        : `+${gained}  +${timeBonus}s`;
    spawnPopup(x, y - 28, label, state.multiplier > 1 ? "#ffd97d" : "#5ce1e6");
    if (state.multiplier > 1) audio.playCombo(state.multiplier);
  };

  const resetCombo = (x, y) => {
    if (state.combo > 0) {
      spawnPopup(x, y - 28, "COMBO RESET", "#ff6b6b");
    }
    state.combo = 0;
    state.multiplier = 1;
  };

  const checkLevelComplete = () => {
    if (state.gameOver) return;
    if (
      state.tubes.left.ready &&
      state.tubes.right.ready &&
      state.nodes.every((n) => n.activated) &&
      state.onLevelComplete
    ) {
      state.onLevelComplete();
    }
  };

  const activateNode = (nodeId) => {
    if (state.gameOver) return;
    const node = state.nodes.find((n) => n.id === nodeId);
    if (!node) return;

    if (node.activated) {
      state.tubeNotice = `${node.code} (${node.altitude} m) already recorded.`;
      state.tubeNoticeTimer = 1.8;
      audio.playHover();
      return;
    }

    // Find next required node in ascending elevation sequence
    const nextRequired = state.nodes
      .filter((n) => !n.activated)
      .sort((a, b) => a.order - b.order)[0];

    if (nextRequired && node.id !== nextRequired.id) {
      node.errorTimer = 0.55;
      resetCombo(node.x, node.y);
      state.tubeNotice = `Wrong sequence: Measure ${nextRequired.code} (${nextRequired.altitude} m) next.`;
      state.tubeNoticeTimer = 2.6;
      spawnRipple(node, "#ff6b6b");
      audio.playClick();
      return;
    }

    node.activated = true;
    state.machineActive = true;
    const completedCount = state.nodes.filter((n) => n.activated).length;
    if (completedCount === state.nodes.length) {
      registerCorrect(node.x, node.y, 200, 8);
      if (state.tubes.left.ready && state.tubes.right.ready) {
        state.tubeNotice = "All measurements & calibration complete!";
      } else {
        state.tubeNotice = "Elevation sequence complete! Now click NODE L & NODE R to calibrate.";
      }
      state.tubeNoticeTimer = 3.4;
    } else {
      registerCorrect(node.x, node.y, 100, 4);
      state.tubeNotice = `Recorded ${node.code} at ${node.altitude} m (${completedCount}/${state.nodes.length}).`;
      state.tubeNoticeTimer = 2.2;
    }
    audio.playConfirm();
    spawnRipple(node, "#ffd97d");
    checkLevelComplete();
  };

  const pointToSegmentDist = (px, py, x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  };

  const segmentsIntersect = (ax, ay, bx, by, cx, cy, dx, dy) => {
    const cross = (ux, uy, vx, vy) => ux * vy - uy * vx;
    const d1 = cross(bx - ax, by - ay, cx - ax, cy - ay);
    const d2 = cross(bx - ax, by - ay, dx - ax, dy - ay);
    const d3 = cross(dx - cx, dy - cy, ax - cx, ay - cy);
    const d4 = cross(dx - cx, dy - cy, bx - cx, by - cy);
    return d1 * d2 < 0 && d3 * d4 < 0;
  };

  const getEdgeBlockReason = (a, b) => {
    // Level 1 (Sheltered Cove): beginner-friendly with no active tidal obstacles
    if (state.selectedLevel.id === 1) return null;

    const obs = state.obstacles;
    // 1. Crystal barrier blocks specific routes
    const isCrystal = obs.crystalEdges.some(
      ([x, y]) => (x === a.id && y === b.id) || (x === b.id && y === a.id)
    );
    if (isCrystal) return "Crystal barrier blocking this route.";

    // 2. Moon-tide eddy blocks moving current path
    if (pointToSegmentDist(obs.eddy.x, obs.eddy.y, a.x, a.y, b.x, b.y) < obs.eddy.radius - 6) {
      return "Moon-tide eddy blocking path — wait for it to drift.";
    }

    // 3. Rotating barrier crosses path
    const half = obs.rotating.length * 0.5;
    const rx1 = obs.rotating.cx - Math.cos(obs.rotating.angle) * half;
    const ry1 = obs.rotating.cy - Math.sin(obs.rotating.angle) * half;
    const rx2 = obs.rotating.cx + Math.cos(obs.rotating.angle) * half;
    const ry2 = obs.rotating.cy + Math.sin(obs.rotating.angle) * half;
    if (segmentsIntersect(a.x, a.y, b.x, b.y, rx1, ry1, rx2, ry2)) {
      return "Rotating barrier blocking route — wait for gap.";
    }

    // 4. Unstable platform temporarily unavailable
    if (b.id === obs.unstableNodeId && !obs.unstableVisible) {
      return "Unstable platform submerged — wait for it to resurface.";
    }

    // 5. Water-level hazard submerges low nodes
    if (b.y > obs.waterHazard.level + 8) {
      return "High water hazard blocking this node.";
    }

    return null;
  };

  const navigateConnected = (dx, dy) => {
    const current = state.nodes.find((n) => n.id === state.selectedNodeId);
    if (!current) return;

    const neighborIds = state.edges
      .filter(([a, b]) => a === current.id || b === current.id)
      .map(([a, b]) => (a === current.id ? b : a));

    let bestNode = null;
    let bestScore = -Infinity;

    for (const id of neighborIds) {
      const candidate = state.nodes.find((n) => n.id === id);
      if (!candidate) continue;
      const vx = candidate.x - current.x;
      const vy = candidate.y - current.y;
      const dist = Math.hypot(vx, vy) || 1;
      const alignment = (vx * dx + vy * dy) / dist;
      if (alignment > 0.2 && alignment > bestScore) {
        bestScore = alignment;
        bestNode = candidate;
      }
    }

    if (bestNode) {
      const blockedReason = getEdgeBlockReason(current, bestNode);
      if (blockedReason) {
        state.tubeNotice = blockedReason;
        state.tubeNoticeTimer = 2.0;
        spawnRipple(bestNode, "#ff8a8a");
        audio.playClick();
        return;
      }
      state.selectedNodeId = bestNode.id;
      audio.playHover();
      spawnRipple(bestNode, "rgba(92, 225, 230, 0.8)");
    }
  };

  canvas.addEventListener("mousemove", (event) => {
    if (state.screen !== "playing" || loop.paused) return;
    const { x, y } = getLogicalPointer(event);
    const hovered = findNodeAt(x, y);
    state.hoveredNodeId = hovered ? hovered.id : null;
    canvas.style.cursor = hovered ? "pointer" : "default";
  });

  canvas.addEventListener("mouseleave", () => {
    state.hoveredNodeId = null;
    canvas.style.cursor = "default";
  });

  const findTubeAt = (x, y) => {
    const cx = CONFIG.LOGICAL_WIDTH * 0.5;
    const baseY = CONFIG.LOGICAL_HEIGHT - 78;
    const leftX = cx - 150;
    const rightX = cx + 150;
    const topY = baseY - 104;
    const bottomY = baseY + 12;

    if (y >= topY && y <= bottomY) {
      if (x >= leftX - 34 && x <= leftX + 34) return "left";
      if (x >= rightX - 34 && x <= rightX + 34) return "right";
    }
    return null;
  };

  const activateTube = (key) => {
    const tube = state.tubes[key];
    if (!tube) return;

    // Enforce activation sequence: NODE L must reach READY before NODE R
    if (key === "right" && !state.tubes.left.ready) {
      tube.errorTimer = 0.65;
      resetCombo(CONFIG.LOGICAL_WIDTH * 0.5 + 150, CONFIG.LOGICAL_HEIGHT - 160);
      state.tubeNotice = "Sequence blocked: Calibrate NODE L first.";
      state.tubeNoticeTimer = 2.6;
      audio.playClick();
      return;
    }

    if (tube.ready) {
      state.tubeNotice = `${tube.label} already at required measurement state.`;
      state.tubeNoticeTimer = 2.0;
      audio.playHover();
      return;
    }

    if (!tube.boiling) {
      tube.boiling = true;
      state.machineActive = true;
      state.tubeNotice = `${tube.label} boiling started — pressure rising...`;
      state.tubeNoticeTimer = 2.4;
      audio.playConfirm();
    }
  };

  canvas.addEventListener("click", (event) => {
    if (state.screen !== "playing" || loop.paused) return;
    const { x, y } = getLogicalPointer(event);

    const tubeKey = findTubeAt(x, y);
    if (tubeKey) {
      activateTube(tubeKey);
      return;
    }

    const target = findNodeAt(x, y);
    if (!target) return;

    state.selectedNodeId = target.id;
    activateNode(target.id);
  });

  window.addEventListener("keydown", (event) => {
    if (state.screen === "playing" && (event.code === "Space" || event.code === "Escape")) {
      event.preventDefault();
      togglePause();
      return;
    }

    if (state.screen !== "menu" && event.code === "Escape") {
      audio.playClick();
      showScreen("menu");
      return;
    }

    if (state.screen !== "playing" || loop.paused) return;

    switch (event.code) {
      case "ArrowRight":
      case "KeyD":
        event.preventDefault();
        navigateConnected(1, 0);
        break;
      case "ArrowLeft":
      case "KeyA":
        event.preventDefault();
        navigateConnected(-1, 0);
        break;
      case "ArrowUp":
      case "KeyW":
        event.preventDefault();
        navigateConnected(0, -1);
        break;
      case "ArrowDown":
      case "KeyS":
        event.preventDefault();
        navigateConnected(0, 1);
        break;
      case "Enter":
      case "KeyE":
        event.preventDefault();
        activateNode(state.selectedNodeId);
        break;
      case "Digit1":
        event.preventDefault();
        activateTube("left");
        break;
      case "Digit2":
        event.preventDefault();
        activateTube("right");
        break;
      default:
        break;
    }
  });

  window.addEventListener("resize", () => {
    renderer.resize();
    renderer.render(state, 1);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.screen === "playing" && !loop.paused) {
      loop.setPaused(true);
      syncPauseUI(true);
    }
  });

  renderLevelCards();
  renderer.render(state, 1);
  loop.start();
}

bootstrap();
