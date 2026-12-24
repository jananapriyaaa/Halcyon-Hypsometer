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
    { id: 1, code: "A1", x: 300, y: 310, altitude: 120, activated: false },
    { id: 2, code: "B2", x: 490, y: 225, altitude: 240, activated: false },
    { id: 3, code: "C3", x: 520, y: 400, altitude: 185, activated: false },
    { id: 4, code: "D4", x: 750, y: 215, altitude: 310, activated: false },
    { id: 5, code: "E5", x: 780, y: 395, altitude: 275, activated: false },
    { id: 6, code: "F6", x: 980, y: 305, altitude: 400, activated: false },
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
}

function bootstrap() {
  const shell = document.getElementById("game-shell");
  const canvas = document.getElementById("game-canvas");
  const gameHud = document.getElementById("game-hud");
  const fpsReadout = document.getElementById("fps-readout");
  const levelBadge = document.getElementById("level-badge");
  const levelTitle = document.getElementById("level-title");

  const screens = {
    menu: document.getElementById("screen-menu"),
    levels: document.getElementById("screen-levels"),
    howto: document.getElementById("screen-howto"),
  };

  const pauseOverlay = document.getElementById("pause-overlay");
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

  const loop = new GameLoop({
    update: (dt) => updateState(state, dt),
    render: (alpha) => renderer.render(state, alpha),
    onStats: ({ fps, paused }) => {
      fpsReadout.textContent = paused ? "PAUSED" : `FPS: ${fps}`;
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
    CONFIG.LEVELS.forEach((level) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card";
      if (level.id === state.selectedLevel.id) card.classList.add("selected");
      card.disabled = !level.unlocked;

      card.innerHTML = `
        <div class="level-top">
          <span class="level-num">${level.unlocked ? `LEVEL ${level.id}` : "LOCKED"}</span>
          <span class="level-diff">${level.difficulty}</span>
        </div>
        <div class="level-name">${level.name}</div>
        <div class="level-depth">Target ${level.depth}</div>
      `;

      card.addEventListener("mouseenter", () => {
        if (level.unlocked) audio.playHover();
      });
      card.addEventListener("click", () => {
        if (!level.unlocked) return;
        audio.playConfirm();
        state.selectedLevel = level;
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
    const hitRadius = 30;
    return state.nodes.find((node) => Math.hypot(node.x - x, node.y - y) <= hitRadius) || null;
  };

  const spawnRipple = (node, color) => {
    state.ripples.push({ x: node.x, y: node.y, radius: 18, alpha: 0.9, color });
  };

  const activateNode = (nodeId) => {
    const node = state.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    node.activated = !node.activated;
    state.machineActive = state.nodes.some((n) => n.activated);
    audio.playConfirm();
    spawnRipple(node, node.activated ? "#ffd97d" : "#5ce1e6");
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

  canvas.addEventListener("click", (event) => {
    if (state.screen !== "playing" || loop.paused) return;
    const { x, y } = getLogicalPointer(event);
    const target = findNodeAt(x, y);
    if (!target) return;

    if (state.selectedNodeId === target.id) {
      activateNode(target.id);
    } else {
      state.selectedNodeId = target.id;
      audio.playClick();
      spawnRipple(target, "rgba(92, 225, 230, 0.85)");
    }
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
