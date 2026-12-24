import { CONFIG } from "./config.js";
import { GameLoop } from "./loop.js";
import { Renderer } from "./renderer.js";

function createInitialState() {
  const particles = Array.from({ length: 28 }, (_, i) => {
    const x = (i / 28) * CONFIG.LOGICAL_WIDTH;
    const y = Math.random() * CONFIG.LOGICAL_HEIGHT * 0.72;
    return {
      x,
      y,
      prevX: x,
      prevY: y,
      vx: 14 + Math.random() * 26,
      vy: -2 + Math.random() * 4,
      radius: 1.2 + Math.random() * 2.2,
      alpha: 0.16 + Math.random() * 0.34,
    };
  });

  return {
    time: 0,
    prevTime: 0,
    particles,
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

    if (p.x > w + p.radius) {
      p.x = -p.radius;
      p.prevX = p.x;
    }
    if (p.y < -p.radius) {
      p.y = h * 0.75;
      p.prevY = p.y;
    } else if (p.y > h * 0.75) {
      p.y = -p.radius;
      p.prevY = p.y;
    }
  }
}

function bootstrap() {
  const shell = document.getElementById("game-shell");
  const canvas = document.getElementById("game-canvas");
  const fpsReadout = document.getElementById("fps-readout");
  const resReadout = document.getElementById("res-readout");
  const pauseBtn = document.getElementById("pause-btn");
  const resumeBtn = document.getElementById("resume-btn");
  const pauseOverlay = document.getElementById("pause-overlay");

  const state = createInitialState();
  const renderer = new Renderer(canvas, shell);

  const updateResolutionReadout = () => {
    resReadout.textContent = `${renderer.displayWidth}×${renderer.displayHeight}`;
  };
  updateResolutionReadout();

  const loop = new GameLoop({
    update: (dt) => updateState(state, dt),
    render: (alpha) => renderer.render(state, alpha),
    onStats: ({ fps, paused }) => {
      fpsReadout.textContent = paused ? "PAUSED" : `FPS: ${fps}`;
    },
  });

  const syncPauseUI = (paused) => {
    pauseOverlay.classList.toggle("hidden", !paused);
    pauseBtn.setAttribute("aria-pressed", String(paused));
    pauseBtn.textContent = paused ? "Resume" : "Pause";
    fpsReadout.textContent = paused ? "PAUSED" : `FPS: ${Math.round(loop.fps)}`;
  };

  const togglePause = () => {
    syncPauseUI(loop.togglePause());
  };

  pauseBtn.addEventListener("click", togglePause);
  resumeBtn.addEventListener("click", togglePause);

  window.addEventListener("keydown", (event) => {
    if (event.code === "Space" || event.code === "Escape") {
      event.preventDefault();
      togglePause();
    }
  });

  window.addEventListener("resize", () => {
    renderer.resize();
    updateResolutionReadout();
    renderer.render(state, 1);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !loop.paused) {
      loop.setPaused(true);
      syncPauseUI(true);
    }
  });

  // Render an initial frame immediately, then start the loop
  renderer.render(state, 1);
  loop.start();
}

bootstrap();
