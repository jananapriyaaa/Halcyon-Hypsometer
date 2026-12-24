import { CONFIG } from "./config.js";

/**
 * Handles DPR-aware HTML5 Canvas sizing and scales drawing operations
 * cleanly to a fixed logical landscape resolution (1280x720).
 */
export class Renderer {
  constructor(canvas, container) {
    this.canvas = canvas;
    this.container = container;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.dpr = 1;
    this.displayWidth = CONFIG.LOGICAL_WIDTH;
    this.displayHeight = CONFIG.LOGICAL_HEIGHT;
    this.scale = 1;

    this.resize();
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));

    this.dpr = Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR);
    this.displayWidth = width;
    this.displayHeight = height;

    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);

    this.scale = Math.min(
      width / CONFIG.LOGICAL_WIDTH,
      height / CONFIG.LOGICAL_HEIGHT
    );
  }

  beginFrame() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Map logical coordinates to physical canvas pixels
    const totalScaleX = (this.displayWidth * this.dpr) / CONFIG.LOGICAL_WIDTH;
    const totalScaleY = (this.displayHeight * this.dpr) / CONFIG.LOGICAL_HEIGHT;
    ctx.setTransform(totalScaleX, 0, 0, totalScaleY, 0, 0);
  }

  render(state, alpha) {
    this.beginFrame();

    const ctx = this.ctx;
    const w = CONFIG.LOGICAL_WIDTH;
    const h = CONFIG.LOGICAL_HEIGHT;
    const time = state.prevTime + (state.time - state.prevTime) * alpha;

    this._drawSky(ctx, w, h, time);
    this._drawGrid(ctx, w, h);
    this._drawMountains(ctx, w, h, time);
    this._drawParticles(ctx, state, alpha);
    this._drawHypsometerReticle(ctx, w, h, time);
  }

  _drawSky(ctx, w, h, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, CONFIG.COLORS.skyTop);
    gradient.addColorStop(0.58, CONFIG.COLORS.skyMid);
    gradient.addColorStop(1, CONFIG.COLORS.skyHorizon);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    // Soft oscillating atmospheric glow
    const glowX = w * 0.5 + Math.sin(time * 0.25) * 32;
    const glowY = h * 0.42 + Math.cos(time * 0.2) * 14;
    const radial = ctx.createRadialGradient(glowX, glowY, 12, glowX, glowY, 260);
    radial.addColorStop(0, CONFIG.COLORS.sunGlow);
    radial.addColorStop(1, "rgba(255, 224, 150, 0)");
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);

    ctx.beginPath();
    ctx.arc(glowX, glowY, 24, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COLORS.sunCore;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  _drawGrid(ctx, w, h) {
    ctx.strokeStyle = CONFIG.COLORS.grid;
    ctx.lineWidth = 1;
    const step = 80;

    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  _drawMountains(ctx, w, h, time) {
    const drawRidge = (baseY, amp, freq, phase, color) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 32) {
        const y =
          baseY +
          Math.sin(x * freq + phase) * amp +
          Math.cos(x * freq * 0.47 - phase * 0.6) * (amp * 0.45);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    drawRidge(h * 0.72, 42, 0.0045, time * 0.08, CONFIG.COLORS.mountainFar);
    drawRidge(h * 0.82, 30, 0.0065, -time * 0.14 + 1.8, CONFIG.COLORS.mountainNear);
  }

  _drawParticles(ctx, state, alpha) {
    for (const p of state.particles) {
      const x = p.prevX + (p.x - p.prevX) * alpha;
      const y = p.prevY + (p.y - p.prevY) * alpha;
      ctx.beginPath();
      ctx.arc(x, y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(210, 236, 255, ${p.alpha})`;
      ctx.fill();
    }
  }

  _drawHypsometerReticle(ctx, w, h, time) {
    const cx = w * 0.5;
    const cy = h * 0.48 + Math.sin(time * 1.1) * 10;
    const pulse = 1 + Math.sin(time * 2.2) * 0.04;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer calibrated ring
    ctx.beginPath();
    ctx.arc(0, 0, 92 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = CONFIG.COLORS.accentSoft;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner ring with rotating arc
    ctx.beginPath();
    const startAngle = time * 0.8;
    ctx.arc(0, 0, 66, startAngle, startAngle + Math.PI * 1.2);
    ctx.strokeStyle = CONFIG.COLORS.accent;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.stroke();

    // Horizon ticks
    ctx.beginPath();
    ctx.moveTo(-124, 0);
    ctx.lineTo(-76, 0);
    ctx.moveTo(76, 0);
    ctx.lineTo(124, 0);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 16);
    ctx.strokeStyle = "rgba(232, 241, 250, 0.72)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Foundation status label
    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SYSTEM READY", 0, 134);

    ctx.fillStyle = CONFIG.COLORS.textMuted;
    ctx.font = "500 13px ui-monospace, SFMono-Regular, Menlo, monospace";
    const simulatedAlt = (1200 + Math.sin(time * 0.65) * 42).toFixed(1);
    ctx.fillText(`ALT ${simulatedAlt} m  •  FIXED STEP 60 Hz`, 0, 158);

    ctx.restore();
  }
}
