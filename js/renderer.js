import { CONFIG } from "./config.js";

/**
 * Handles DPR-aware HTML5 Canvas sizing and scales drawing operations
 * cleanly to a fixed logical landscape resolution (1280x720).
 * Renders the animated ocean waves, glowing particles, and atmosphere.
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
    this._drawStars(ctx, state, time);
    this._drawGrid(ctx, w, h);
    this._drawHorizonGlow(ctx, w, h, time);
    this._drawOceanWaves(ctx, w, h, time);
    this._drawGlowingParticles(ctx, state, alpha, time);

    if (state.screen === "playing") {
      this._drawGameplayReticle(ctx, w, h, time, state.selectedLevel);
    }
  }

  _drawSky(ctx, w, h, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    gradient.addColorStop(0, CONFIG.COLORS.skyTop);
    gradient.addColorStop(0.55, CONFIG.COLORS.skyMid);
    gradient.addColorStop(1, CONFIG.COLORS.skyHorizon);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    // Luminous atmospheric sun/orb above the ocean horizon
    const glowX = w * 0.5 + Math.sin(time * 0.18) * 28;
    const glowY = h * 0.58 + Math.cos(time * 0.15) * 8;

    const outerGlow = ctx.createRadialGradient(glowX, glowY, 18, glowX, glowY, 340);
    outerGlow.addColorStop(0, CONFIG.COLORS.sunGlow);
    outerGlow.addColorStop(0.45, CONFIG.COLORS.sunWarm);
    outerGlow.addColorStop(1, "rgba(124, 224, 255, 0)");
    ctx.fillStyle = outerGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.beginPath();
    ctx.arc(glowX, glowY, 34, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COLORS.sunCore;
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  _drawStars(ctx, state, time) {
    for (const s of state.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(220, 244, 255, ${s.alpha * twinkle})`;
      ctx.fill();
    }
  }

  _drawGrid(ctx, w, h) {
    ctx.strokeStyle = CONFIG.COLORS.grid;
    ctx.lineWidth = 1;
    const step = 80;

    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h * 0.65);
    }
    for (let y = step; y < h * 0.65; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  _drawHorizonGlow(ctx, w, h, time) {
    const shimmer = 0.2 + Math.sin(time * 0.9) * 0.05;
    const band = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.66);
    band.addColorStop(0, "rgba(86, 194, 255, 0)");
    band.addColorStop(0.5, `rgba(120, 224, 255, ${shimmer})`);
    band.addColorStop(1, "rgba(86, 194, 255, 0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, h * 0.56, w, h * 0.12);
  }

  _drawOceanWaves(ctx, w, h, time) {
    const layers = [
      {
        baseY: h * 0.64,
        amp1: 16,
        amp2: 8,
        freq1: 0.0055,
        freq2: 0.013,
        speed1: 0.55,
        speed2: -0.35,
        fill: CONFIG.COLORS.waveBack,
        crest: "rgba(130, 226, 255, 0.28)",
        lineWidth: 2,
      },
      {
        baseY: h * 0.72,
        amp1: 22,
        amp2: 11,
        freq1: 0.0046,
        freq2: 0.011,
        speed1: -0.72,
        speed2: 0.48,
        fill: CONFIG.COLORS.waveMid,
        crest: "rgba(110, 212, 255, 0.36)",
        lineWidth: 2.5,
      },
      {
        baseY: h * 0.81,
        amp1: 28,
        amp2: 13,
        freq1: 0.0038,
        freq2: 0.009,
        speed1: 0.92,
        speed2: -0.58,
        fill: CONFIG.COLORS.waveFront,
        crest: "rgba(160, 240, 255, 0.45)",
        lineWidth: 3,
      },
    ];

    for (const layer of layers) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const y =
          layer.baseY +
          Math.sin(x * layer.freq1 + time * layer.speed1) * layer.amp1 +
          Math.cos(x * layer.freq2 + time * layer.speed2) * layer.amp2;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = layer.fill;
      ctx.fill();

      // Luminous foam crest
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y =
          layer.baseY +
          Math.sin(x * layer.freq1 + time * layer.speed1) * layer.amp1 +
          Math.cos(x * layer.freq2 + time * layer.speed2) * layer.amp2;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = layer.crest;
      ctx.lineWidth = layer.lineWidth;
      ctx.stroke();
    }
  }

  _drawGlowingParticles(ctx, state, alpha, time) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (const p of state.particles) {
      const x = p.prevX + (p.x - p.prevX) * alpha;
      const y = p.prevY + (p.y - p.prevY) * alpha;
      const pulse = 0.7 + 0.3 * Math.sin(time * p.pulseSpeed + p.phase);
      const glowRadius = p.radius * 4.5;

      const grad = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
      grad.addColorStop(0, `rgba(${p.color}, ${p.alpha * pulse})`);
      grad.addColorStop(0.35, `rgba(${p.color}, ${p.alpha * 0.38 * pulse})`);
      grad.addColorStop(1, `rgba(${p.color}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawGameplayReticle(ctx, w, h, time, level) {
    const cx = w * 0.5;
    const cy = h * 0.44 + Math.sin(time * 1.1) * 10;
    const pulse = 1 + Math.sin(time * 2.2) * 0.04;

    ctx.save();
    ctx.translate(cx, cy);

    ctx.beginPath();
    ctx.arc(0, 0, 92 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = CONFIG.COLORS.accentSoft;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    const startAngle = time * 0.85;
    ctx.arc(0, 0, 66, startAngle, startAngle + Math.PI * 1.2);
    ctx.strokeStyle = CONFIG.COLORS.accent;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-124, 0);
    ctx.lineTo(-76, 0);
    ctx.moveTo(76, 0);
    ctx.lineTo(124, 0);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 16);
    ctx.strokeStyle = "rgba(232, 241, 250, 0.78)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = "600 19px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `LEVEL ${level.id} — ${level.name.toUpperCase()}`,
      0,
      134
    );

    ctx.fillStyle = CONFIG.COLORS.textMuted;
    ctx.font = "500 13px ui-monospace, SFMono-Regular, Menlo, monospace";
    const simulatedAlt = (1200 + Math.sin(time * 0.65) * 42).toFixed(1);
    ctx.fillText(`ALT ${simulatedAlt} m  •  TARGET ${level.depth}`, 0, 158);

    ctx.restore();
  }
}
