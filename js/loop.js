import { CONFIG } from "./config.js";

/**
 * Fixed-timestep game loop using requestAnimationFrame with an accumulator
 * and delta-time clamping for smooth animations and consistent updates.
 */
export class GameLoop {
  constructor({ update, render, onStats }) {
    this.update = update;
    this.render = render;
    this.onStats = onStats;

    this.running = false;
    this.paused = false;
    this.rafId = 0;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this.fps = 60;
    this._statsTimer = 0;

    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTimestamp = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  setPaused(nextPaused) {
    this.paused = Boolean(nextPaused);
    if (!this.paused) {
      // Reset timestamp so resuming doesn't jump forward
      this.lastTimestamp = performance.now();
      this.accumulator = 0;
    }
  }

  togglePause() {
    this.setPaused(!this.paused);
    return this.paused;
  }

  _tick(timestamp) {
    if (!this.running) return;

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const clampedDt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_FRAME_DT);

    if (rawDt > 0) {
      const instantFps = 1 / rawDt;
      this.fps += (instantFps - this.fps) * CONFIG.FPS_SMOOTHING;
    }

    if (!this.paused) {
      this.accumulator += clampedDt;

      while (this.accumulator >= CONFIG.FIXED_DT) {
        this.update(CONFIG.FIXED_DT);
        this.accumulator -= CONFIG.FIXED_DT;
      }

      const alpha = this.accumulator / CONFIG.FIXED_DT;
      this.render(alpha);
    }

    this._statsTimer += clampedDt;
    if (this._statsTimer >= 0.2 && this.onStats) {
      this._statsTimer = 0;
      this.onStats({ fps: Math.round(this.fps), paused: this.paused });
    }

    this.rafId = requestAnimationFrame(this._tick);
  }
}
