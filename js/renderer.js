import { CONFIG } from "./config.js";

/**
 * DPR-aware HTML5 Canvas 2D renderer for the Halcyon Hypsometer tidepool world.
 * Uses deep blue, teal, turquoise, and golden highlights with animated water
 * reflections, distant coastal scenery, framing rocks, swaying sea plants,
 * and glowing bioluminescent particles—keeping the center gameplay area clear.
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

    // 1. Sky, stars, and golden horizon glow
    this._drawSky(ctx, w, h, time);
    this._drawStars(ctx, state, time);
    this._drawGrid(ctx, w, h);

    // 2. Distant coastal headlands & sea stacks (with cavern framing on Level 5)
    this._drawCoastalScenery(ctx, w, h, time);
    if (state.screen === "playing" && state.selectedLevel && state.selectedLevel.id === 5) {
      this._drawCavernArch(ctx, w, h);
    }

    // 3. Animated tidepool water, reflections & caustic shimmer
    this._drawHorizonGlow(ctx, w, h, time);
    this._drawOceanWaves(ctx, w, h, time);
    this._drawWaterReflections(ctx, w, h, time);

    // 4. Framing rocks and swaying sea plants (kept near edges/bottom)
    this._drawSeaPlants(ctx, w, h, time);
    this._drawTidepoolRocks(ctx, w, h);

    // 5. Glowing bioluminescent & golden particles
    this._drawGlowingParticles(ctx, state, alpha, time);

    // 6. Vertical elevation shafts, obstacles, node network, hypsometer machine & combo HUD
    if (state.screen === "playing") {
      this._drawElevationShafts(ctx, w, h, state);
      this._drawObstacles(ctx, w, h, state, time);
      this._drawNodeNetwork(ctx, state, time);
      this._drawHypsometerMachine(ctx, w, h, state, time);
      this._drawComboHUD(ctx, w, state);
      this._drawGameplayHint(ctx, w, h, state);
    }
  }

  _drawSky(ctx, w, h, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    gradient.addColorStop(0, CONFIG.COLORS.skyTop);
    gradient.addColorStop(0.42, CONFIG.COLORS.skyMid);
    gradient.addColorStop(0.76, CONFIG.COLORS.skyTeal);
    gradient.addColorStop(1, CONFIG.COLORS.skyHorizon);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    // Golden-turquoise sun low over the coastal horizon
    const sunX = w * 0.5 + Math.sin(time * 0.14) * 20;
    const sunY = h * 0.55 + Math.cos(time * 0.12) * 5;

    const outerGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 390);
    outerGlow.addColorStop(0, CONFIG.COLORS.sunGlow);
    outerGlow.addColorStop(0.38, "rgba(72, 214, 212, 0.18)");
    outerGlow.addColorStop(1, "rgba(18, 91, 112, 0)");
    ctx.fillStyle = outerGlow;
    ctx.fillRect(0, 0, w, h);

    // Subtle golden sun disc
    ctx.beginPath();
    ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COLORS.sunCore;
    ctx.globalAlpha = 0.34;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  _drawStars(ctx, state, time) {
    for (const s of state.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(224, 248, 255, ${s.alpha * twinkle})`;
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
      ctx.lineTo(x, h * 0.58);
    }
    for (let y = step; y < h * 0.58; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  _drawCoastalScenery(ctx, w, h, time) {
    const horizonY = h * 0.6;

    // Far left headland
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(0, horizonY - 68);
    ctx.quadraticCurveTo(w * 0.08, horizonY - 78, w * 0.16, horizonY - 42);
    ctx.quadraticCurveTo(w * 0.24, horizonY - 22, w * 0.32, horizonY);
    ctx.closePath();
    ctx.fillStyle = CONFIG.COLORS.coastFar;
    ctx.fill();

    // Far right headland
    ctx.beginPath();
    ctx.moveTo(w, horizonY);
    ctx.lineTo(w, horizonY - 82);
    ctx.quadraticCurveTo(w * 0.9, horizonY - 92, w * 0.82, horizonY - 48);
    ctx.quadraticCurveTo(w * 0.75, horizonY - 18, w * 0.68, horizonY);
    ctx.closePath();
    ctx.fillStyle = CONFIG.COLORS.coastFar;
    ctx.fill();

    // Distant sea stack silhouettes (subtle, off-center)
    ctx.fillStyle = CONFIG.COLORS.coastMid;
    const drawStack = (x, width, height) => {
      ctx.beginPath();
      ctx.moveTo(x - width * 0.5, horizonY);
      ctx.lineTo(x - width * 0.38, horizonY - height * 0.85);
      ctx.quadraticCurveTo(x, horizonY - height, x + width * 0.35, horizonY - height * 0.78);
      ctx.lineTo(x + width * 0.5, horizonY);
      ctx.closePath();
      ctx.fill();
    };
    drawStack(w * 0.21, 34, 48);
    drawStack(w * 0.79, 44, 62);
    drawStack(w * 0.84, 22, 34);

    // Subtle warm lighthouse beacon on right headland
    const beaconX = w * 0.915;
    const beaconY = horizonY - 82;
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.55));
    const beaconGlow = ctx.createRadialGradient(beaconX, beaconY, 1, beaconX, beaconY, 26);
    beaconGlow.addColorStop(0, `rgba(255, 226, 150, ${0.75 * pulse})`);
    beaconGlow.addColorStop(1, "rgba(255, 226, 150, 0)");
    ctx.fillStyle = beaconGlow;
    ctx.beginPath();
    ctx.arc(beaconX, beaconY, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawCavernArch(ctx, w, h) {
    ctx.save();
    ctx.fillStyle = "rgba(4, 14, 24, 0.72)";

    // Upper left cavern overhang & stalactites
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.28, 0);
    ctx.lineTo(w * 0.22, 46);
    ctx.lineTo(w * 0.16, 28);
    ctx.lineTo(w * 0.11, 78);
    ctx.lineTo(w * 0.06, 48);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.fill();

    // Upper right cavern overhang & stalactites
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.72, 0);
    ctx.lineTo(w * 0.78, 52);
    ctx.lineTo(w * 0.84, 30);
    ctx.lineTo(w * 0.89, 86);
    ctx.lineTo(w * 0.94, 52);
    ctx.lineTo(w, 136);
    ctx.closePath();
    ctx.fill();

    // Subtle turquoise mineral rim along cavern edges
    ctx.strokeStyle = "rgba(92, 225, 230, 0.24)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, 46);
    ctx.lineTo(w * 0.11, 78);
    ctx.moveTo(w * 0.78, 52);
    ctx.lineTo(w * 0.89, 86);
    ctx.stroke();

    ctx.restore();
  }

  _drawHorizonGlow(ctx, w, h, time) {
    const shimmer = 0.22 + Math.sin(time * 0.85) * 0.05;
    const band = ctx.createLinearGradient(0, h * 0.54, 0, h * 0.64);
    band.addColorStop(0, "rgba(255, 218, 138, 0)");
    band.addColorStop(0.5, `rgba(255, 218, 138, ${shimmer})`);
    band.addColorStop(1, "rgba(72, 220, 218, 0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, h * 0.54, w, h * 0.12);
  }

  _drawOceanWaves(ctx, w, h, time) {
    const layers = [
      {
        baseY: h * 0.62,
        amp1: 11,
        amp2: 6,
        freq1: 0.0058,
        freq2: 0.013,
        speed1: 0.52,
        speed2: -0.32,
        fill: CONFIG.COLORS.waveBack,
        crest: "rgba(116, 238, 232, 0.34)",
        lineWidth: 2,
      },
      {
        baseY: h * 0.71,
        amp1: 16,
        amp2: 8,
        freq1: 0.0048,
        freq2: 0.011,
        speed1: -0.68,
        speed2: 0.44,
        fill: CONFIG.COLORS.waveMid,
        crest: "rgba(92, 225, 230, 0.42)",
        lineWidth: 2.5,
      },
      {
        baseY: h * 0.82,
        amp1: 20,
        amp2: 10,
        freq1: 0.004,
        freq2: 0.009,
        speed1: 0.86,
        speed2: -0.52,
        fill: CONFIG.COLORS.waveFront,
        crest: "rgba(148, 246, 240, 0.48)",
        lineWidth: 2.8,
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

  _drawWaterReflections(ctx, w, h, time) {
    const centerX = w * 0.5 + Math.sin(time * 0.14) * 20;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Shimmering golden reflection ribbons down the center of the tidepool
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const y = h * 0.625 + t * (h * 0.34);
      const sway = Math.sin(time * (1.2 + t * 0.8) + i * 1.1) * (10 + t * 24);
      const width = 44 + t * 140 + Math.sin(time * 1.9 + i) * 14;
      const alpha = (1 - t * 0.62) * (0.16 + 0.1 * Math.sin(time * 2.1 + i * 0.9));

      ctx.beginPath();
      ctx.roundRect(centerX + sway - width * 0.5, y, width, 2.5 + t * 2.5, 4);
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(116, 238, 232, ${alpha * 0.85})`
          : `rgba(255, 220, 140, ${alpha})`;
      ctx.fill();
    }

    ctx.restore();
  }

  _drawSeaPlants(ctx, w, h, time) {
    // Swaying kelp fronds tucked along the left and right lower edges
    const fronds = [
      { x: 54, height: 150, width: 12, phase: 0.2, speed: 1.3 },
      { x: 88, height: 118, width: 10, phase: 1.4, speed: 1.6 },
      { x: 132, height: 86, width: 8, phase: 2.1, speed: 1.45 },
      { x: w - 60, height: 162, width: 13, phase: 0.8, speed: 1.25 },
      { x: w - 104, height: 122, width: 10, phase: 2.5, speed: 1.55 },
      { x: w - 148, height: 88, width: 8, phase: 1.1, speed: 1.4 },
    ];

    for (const f of fronds) {
      const sway = Math.sin(time * f.speed + f.phase) * 18;
      const baseY = h + 8;
      const midX = f.x + sway * 0.45;
      const midY = baseY - f.height * 0.52;
      const tipX = f.x + sway;
      const tipY = baseY - f.height;

      const grad = ctx.createLinearGradient(f.x, baseY, tipX, tipY);
      grad.addColorStop(0, CONFIG.COLORS.kelpDark);
      grad.addColorStop(0.65, CONFIG.COLORS.kelpMid);
      grad.addColorStop(1, CONFIG.COLORS.kelpTip);

      ctx.beginPath();
      ctx.moveTo(f.x - f.width * 0.5, baseY);
      ctx.quadraticCurveTo(midX - f.width * 0.6, midY, tipX, tipY);
      ctx.quadraticCurveTo(midX + f.width * 0.6, midY, f.x + f.width * 0.5, baseY);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  _drawTidepoolRocks(ctx, w, h) {
    const drawRock = (points, fill, rimColor) => {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1]);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      // Subtle top rim highlight (golden/turquoise water reflection)
      ctx.beginPath();
      ctx.moveTo(points[1][0], points[1][1]);
      ctx.lineTo(points[2][0], points[2][1]);
      if (points[3]) ctx.lineTo(points[3][0], points[3][1]);
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    // Left foreground tidepool rocks
    drawRock(
      [
        [-10, h + 10],
        [-10, h - 108],
        [72, h - 122],
        [146, h - 68],
        [218, h - 28],
        [258, h + 10],
      ],
      CONFIG.COLORS.rockDark,
      CONFIG.COLORS.rockGoldRim
    );
    drawRock(
      [
        [96, h + 10],
        [124, h - 54],
        [182, h - 62],
        [232, h - 24],
        [268, h + 10],
      ],
      CONFIG.COLORS.rockMid,
      CONFIG.COLORS.rockHighlight
    );

    // Right foreground tidepool rocks
    drawRock(
      [
        [w + 10, h + 10],
        [w + 10, h - 118],
        [w - 86, h - 130],
        [w - 156, h - 72],
        [w - 234, h - 22],
        [w - 270, h + 10],
      ],
      CONFIG.COLORS.rockDark,
      CONFIG.COLORS.rockGoldRim
    );
    drawRock(
      [
        [w - 108, h + 10],
        [w - 138, h - 58],
        [w - 196, h - 66],
        [w - 246, h - 24],
        [w - 282, h + 10],
      ],
      CONFIG.COLORS.rockMid,
      CONFIG.COLORS.rockHighlight
    );
  }

  _drawGlowingParticles(ctx, state, alpha, time) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (const p of state.particles) {
      const x = p.prevX + (p.x - p.prevX) * alpha;
      const y = p.prevY + (p.y - p.prevY) * alpha;
      const pulse = 0.68 + 0.32 * Math.sin(time * p.pulseSpeed + p.phase);
      const glowRadius = p.radius * 4.8;

      const grad = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
      grad.addColorStop(0, `rgba(${p.color}, ${p.alpha * pulse})`);
      grad.addColorStop(0.35, `rgba(${p.color}, ${p.alpha * 0.36 * pulse})`);
      grad.addColorStop(1, `rgba(${p.color}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawElevationShafts(ctx, w, h, state) {
    const topY = 148;
    const bottomY = 440;
    const activeCount = state.nodes.filter((n) => n.activated).length;
    const progress = activeCount / state.nodes.length;

    ctx.save();

    // Vertical shaft columns behind each node group
    for (const node of state.nodes) {
      ctx.fillStyle = "rgba(10, 38, 56, 0.34)";
      ctx.fillRect(node.x - 10, topY, 20, bottomY - topY);

      ctx.strokeStyle = node.activated
        ? "rgba(255, 217, 125, 0.42)"
        : "rgba(120, 224, 232, 0.16)";
      ctx.lineWidth = 1;
      ctx.strokeRect(node.x - 10, topY, 20, bottomY - topY);

      // Horizontal elevation tick marks along shaft
      for (let i = 0; i <= 5; i++) {
        const ty = bottomY - ((bottomY - topY) / 5) * i;
        ctx.beginPath();
        ctx.moveTo(node.x - 10, ty);
        ctx.lineTo(node.x - 3, ty);
        ctx.strokeStyle = "rgba(200, 238, 248, 0.25)";
        ctx.stroke();
      }
    }

    // Left-edge elevation ruler labels
    ctx.fillStyle = "rgba(168, 210, 220, 0.65)";
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "right";
    [100, 200, 300, 400].forEach((alt) => {
      const t = (alt - 100) / 320;
      const y = bottomY - t * (bottomY - topY);
      ctx.fillText(`${alt}m`, 270, y + 3);
      ctx.beginPath();
      ctx.moveTo(276, y);
      ctx.lineTo(286, y);
      ctx.strokeStyle = "rgba(120, 224, 232, 0.35)";
      ctx.stroke();
    });

    // Top-center measurement progress bar & guided tutorial for Level 1
    const barW = 280;
    const barH = 8;
    const barX = (w - barW) * 0.5;
    const barY = 74;

    ctx.fillStyle = "rgba(7, 22, 36, 0.72)";
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 999);
    ctx.fill();

    ctx.fillStyle = progress >= 1 ? "#ffd97d" : "#5ce1e6";
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(8, barW * progress), barH, 999);
    ctx.fill();

    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      `ELEVATION SEQUENCE: ${activeCount}/${state.nodes.length} (${Math.round(progress * 100)}%)`,
      w * 0.5,
      barY - 8
    );

    if (state.selectedLevel && state.selectedLevel.id === 1) {
      const nextNode = state.nodes
        .filter((n) => !n.activated)
        .sort((a, b) => a.order - b.order)[0];
      let guideText = "";
      if (nextNode) {
        guideText = `TUTORIAL: Select & activate ${nextNode.code} (#${nextNode.order} • ${nextNode.altitude} m) to build your combo!`;
      } else if (!state.tubes.left.ready) {
        guideText = "TUTORIAL: Click NODE L (or press 1) to start boiling & calibrate.";
      } else if (!state.tubes.right.ready) {
        guideText = "TUTORIAL: Click NODE R (or press 2) to finish hypsometer calibration.";
      } else {
        guideText = "SHELTERED COVE COMPLETE — All basic elevation measurements recorded!";
      }

      ctx.fillStyle = "rgba(255, 217, 125, 0.92)";
      ctx.font = "600 12px system-ui, -apple-system, sans-serif";
      ctx.fillText(guideText, w * 0.5, barY + 28);
    }

    ctx.restore();
  }

  _drawObstacles(ctx, w, h, state, time) {
    // Level 1 (Sheltered Cove): no active tidal obstacles
    if (state.selectedLevel && state.selectedLevel.id === 1) return;

    const obs = state.obstacles;
    if (!obs) return;

    ctx.save();

    // 5. Water-level hazard band (changes available low routes)
    const waterY = obs.waterHazard.level;
    const waterGrad = ctx.createLinearGradient(0, waterY, 0, 445);
    waterGrad.addColorStop(0, "rgba(255, 130, 110, 0.22)");
    waterGrad.addColorStop(1, "rgba(18, 92, 118, 0.14)");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(260, waterY, 760, Math.max(0, 445 - waterY));
    ctx.beginPath();
    ctx.moveTo(260, waterY);
    ctx.lineTo(1020, waterY);
    ctx.strokeStyle = "rgba(255, 168, 120, 0.6)";
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Crystal barriers on blocked edges
    for (const [aId, bId] of obs.crystalEdges) {
      const a = state.nodes.find((n) => n.id === aId);
      const b = state.nodes.find((n) => n.id === bId);
      if (!a || !b) continue;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;

      ctx.save();
      ctx.translate(mx, my);
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fillStyle = "rgba(165, 232, 255, 0.72)";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 1. Moon-tide eddy (moving swirling current)
    const eddy = obs.eddy;
    ctx.save();
    ctx.translate(eddy.x, eddy.y);
    ctx.rotate(time * 2.1);
    const eddyGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, eddy.radius);
    eddyGrad.addColorStop(0, "rgba(64, 210, 235, 0.38)");
    eddyGrad.addColorStop(1, "rgba(12, 62, 92, 0)");
    ctx.fillStyle = eddyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, eddy.radius, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 3; i++) {
      const start = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, eddy.radius * 0.65, start, start + Math.PI * 0.45);
      ctx.strokeStyle = "rgba(180, 245, 255, 0.7)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();

    // 3. Rotating barrier beam
    const rot = obs.rotating;
    const half = rot.length * 0.5;
    ctx.save();
    ctx.translate(rot.cx, rot.cy);
    ctx.rotate(rot.angle);
    ctx.fillStyle = "rgba(255, 138, 102, 0.85)";
    ctx.strokeStyle = "#ffd9c2";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-half, -5, rot.length, 10, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 4. Unstable platform visual indicator ring around E5
    const unstableNode = state.nodes.find((n) => n.id === obs.unstableNodeId);
    if (unstableNode) {
      ctx.beginPath();
      ctx.arc(unstableNode.x, unstableNode.y, 26, 0, Math.PI * 2);
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = obs.unstableVisible
        ? "rgba(255, 217, 125, 0.65)"
        : "rgba(255, 107, 107, 0.8)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  _drawNodeNetwork(ctx, state, time) {
    const nodes = state.nodes;
    const edges = state.edges;
    const selectedId = state.selectedNodeId;
    const hoveredId = state.hoveredNodeId;

    // 1. Draw connections between nodes
    for (const [aId, bId] of edges) {
      const a = nodes.find((n) => n.id === aId);
      const b = nodes.find((n) => n.id === bId);
      if (!a || !b) continue;

      const isAdjacentToSelected = a.id === selectedId || b.id === selectedId;
      const bothActive = a.activated && b.activated;

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);

      if (bothActive) {
        ctx.strokeStyle = "rgba(255, 217, 125, 0.75)";
        ctx.lineWidth = 3.2;
      } else if (isAdjacentToSelected) {
        ctx.strokeStyle = "rgba(92, 225, 230, 0.62)";
        ctx.lineWidth = 2.6;
      } else {
        ctx.strokeStyle = "rgba(160, 220, 235, 0.24)";
        ctx.lineWidth = 1.6;
      }
      ctx.stroke();
    }

    // 2. Draw activation ripples
    for (const r of state.ripples) {
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = r.alpha;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 3. Draw measurement nodes
    for (const node of nodes) {
      const isSelected = node.id === selectedId;
      const isHovered = node.id === hoveredId;
      const bob = Math.sin(time * 1.6 + node.id * 0.9) * 3;
      const shakeX = node.errorTimer > 0 ? Math.sin(time * 55) * 4.5 : 0;
      const nx = node.x + shakeX;
      const y = node.y + bob;

      // Soft outer aura for selected / active nodes
      if (isSelected || node.activated || isHovered) {
        const auraRadius = isSelected ? 42 + Math.sin(time * 4) * 4 : 32;
        const grad = ctx.createRadialGradient(node.x, y, 6, node.x, y, auraRadius);
        const auraColor = node.activated
          ? "255, 217, 125"
          : "92, 225, 230";
        grad.addColorStop(0, `rgba(${auraColor}, ${isSelected ? 0.38 : 0.22})`);
        grad.addColorStop(1, `rgba(${auraColor}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(node.x, y, auraRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hover ring
      if (isHovered && !isSelected) {
        ctx.beginPath();
        ctx.arc(node.x, y, 25, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(238, 248, 255, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Animated selection ring
      if (isSelected) {
        const ringPulse = 27 + Math.sin(time * 4.5) * 2.5;
        ctx.beginPath();
        ctx.arc(node.x, y, ringPulse, 0, Math.PI * 2);
        ctx.strokeStyle = node.activated ? CONFIG.COLORS.gold : CONFIG.COLORS.accent;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Rotating calibration ticks
        ctx.save();
        ctx.translate(node.x, y);
        ctx.rotate(time * 0.9);
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const angle = (i * Math.PI) / 2;
          ctx.moveTo(Math.cos(angle) * 31, Math.sin(angle) * 31);
          ctx.lineTo(Math.cos(angle) * 38, Math.sin(angle) * 38);
        }
        ctx.strokeStyle = "rgba(238, 248, 255, 0.78)";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // Node core circle
      ctx.beginPath();
      ctx.arc(nx, y, 16, 0, Math.PI * 2);
      ctx.fillStyle =
        node.errorTimer > 0
          ? "#ff6b6b"
          : node.activated
            ? "#ffd97d"
            : isSelected
              ? "#5ce1e6"
              : "#0f3a52";
      ctx.fill();
      ctx.strokeStyle =
        node.errorTimer > 0
          ? "#ffe0e0"
          : node.activated
            ? "#fff4cf"
            : isSelected
              ? "#e8fbff"
              : "rgba(120, 224, 232, 0.65)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Node ID / label
      ctx.fillStyle = node.activated || isSelected ? "#061826" : CONFIG.COLORS.text;
      ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(node.code, nx, y + 0.5);

      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = isSelected ? CONFIG.COLORS.text : CONFIG.COLORS.textMuted;
      ctx.font = isSelected
        ? "600 13px system-ui, -apple-system, sans-serif"
        : "500 11px system-ui, -apple-system, sans-serif";
      ctx.fillText(`#${node.order} • ${node.altitude} m`, nx, y + 36);
    }
  }

  _drawHypsometerMachine(ctx, w, h, state, time) {
    const cx = w * 0.5;
    const baseY = h - 78;
    const leftX = cx - 150;
    const rightX = cx + 150;

    const leftTube = state.tubes.left;
    const rightTube = state.tubes.right;
    const bothReady = leftTube.ready && rightTube.ready;
    const anyBoiling = leftTube.boiling || rightTube.boiling;

    const activeNodes = state.nodes.filter((n) => n.activated).length;
    const totalNodes = state.nodes.length;
    const ratio = (leftTube.pressure + rightTube.pressure) * 0.5;
    const isRunning = state.machineActive || activeNodes > 0 || anyBoiling || bothReady;
    const isFull = bothReady;
    const status = isFull
      ? "CALIBRATED"
      : anyBoiling
        ? "BOILING"
        : isRunning
          ? "ACTIVE"
          : "STANDBY";
    const statusColor = isFull
      ? "#ffd97d"
      : anyBoiling
        ? "#ff9f68"
        : isRunning
          ? "#5ce1e6"
          : "#8eb2c4";

    ctx.save();

    // Base chassis platform
    ctx.fillStyle = "rgba(7, 22, 36, 0.88)";
    ctx.strokeStyle = isRunning ? "rgba(92, 225, 230, 0.52)" : "rgba(160, 220, 235, 0.24)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 210, baseY - 12, 420, 32, 14);
    ctx.fill();
    ctx.stroke();

    // Connected measurement tubes (left chamber -> center gauge -> right chamber)
    const drawTube = (x1, y1, x2, y2, flowOffset) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(x1, y1 - 36, x2, y2 - 36, x2, y2);
      ctx.strokeStyle = "rgba(14, 42, 62, 0.9)";
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.strokeStyle = isRunning
        ? "rgba(92, 225, 230, 0.45)"
        : "rgba(160, 220, 235, 0.22)";
      ctx.lineWidth = 10;
      ctx.stroke();

      // Animated fluid pulse dots inside tube when active
      if (isRunning) {
        ctx.save();
        ctx.setLineDash([12, 18]);
        ctx.lineDashOffset = -(time * (isFull ? 90 : 52) + flowOffset);
        ctx.strokeStyle = isFull ? "#ffd97d" : "#5ce1e6";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }

      // Glass highlight
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    drawTube(leftX + 24, baseY - 46, cx - 28, baseY - 46, 0);
    drawTube(cx + 28, baseY - 46, rightX - 24, baseY - 46, 15);

    // Helper to draw each hypsometer chamber (Node L & Node R)
    const drawChamber = (x, tube, phase, stepNum) => {
      const topY = baseY - 96;
      const cw = 48;
      const ch = 84;
      const shakeX = tube.errorTimer > 0 ? Math.sin(time * 55) * 4 : 0;
      const cxTube = x + shakeX;
      const levelRatio = tube.pressure;
      const fluidH = Math.max(14, ch * (0.24 + levelRatio * 0.68));
      const wobble = tube.boiling ? Math.sin(time * 12 + phase) * 3.5 : isRunning ? Math.sin(time * 3.5 + phase) * 1.8 : 0;
      const accent =
        tube.errorTimer > 0
          ? "#ff6b6b"
          : tube.ready
            ? "#ffd97d"
            : tube.boiling
              ? "#ff9f68"
              : "#5ce1e6";

      // Metallic end cap
      ctx.fillStyle = "#16394e";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(cxTube - cw * 0.5 - 4, topY - 8, cw + 8, 12, 5);
      ctx.fill();
      ctx.stroke();

      // Glass cylinder
      ctx.fillStyle = "rgba(8, 28, 44, 0.85)";
      ctx.strokeStyle = tube.boiling || tube.ready || tube.errorTimer > 0 ? accent : "rgba(160, 220, 235, 0.36)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cxTube - cw * 0.5, topY, cw, ch, 8);
      ctx.fill();
      ctx.stroke();

      // Animated fluid column
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cxTube - cw * 0.5 + 3, topY + 3, cw - 6, ch - 6, 5);
      ctx.clip();

      const fluidTop = topY + ch - fluidH + wobble;
      const grad = ctx.createLinearGradient(0, fluidTop, 0, topY + ch);
      if (tube.ready) {
        grad.addColorStop(0, "rgba(255, 226, 148, 0.94)");
        grad.addColorStop(1, "rgba(232, 168, 62, 0.76)");
      } else if (tube.boiling) {
        grad.addColorStop(0, "rgba(255, 176, 108, 0.92)");
        grad.addColorStop(1, "rgba(22, 148, 172, 0.78)");
      } else {
        grad.addColorStop(0, "rgba(92, 225, 230, 0.86)");
        grad.addColorStop(1, "rgba(20, 124, 152, 0.72)");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(cxTube - cw * 0.5, fluidTop, cw, fluidH + 10);

      // Rising bubbles (faster and denser while boiling)
      if (tube.boiling || tube.ready) {
        const bubbleCount = tube.boiling ? 7 : 3;
        const speedMult = tube.boiling ? 2.2 : 0.7;
        for (let i = 0; i < bubbleCount; i++) {
          const bPhase = (time * (speedMult + i * 0.18) + phase + i * 0.27) % 1;
          const bx = cxTube - 12 + ((i * 9) % 24) + Math.sin(time * 5 + i) * 2.2;
          const by = topY + ch - bPhase * fluidH;
          ctx.beginPath();
          ctx.arc(bx, by, tube.boiling ? 2.5 : 1.9, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
          ctx.fill();
        }
      }
      ctx.restore();

      // Vertical pressure indicator bar beside the tube
      const barX = stepNum === 1 ? cxTube - cw * 0.5 - 12 : cxTube + cw * 0.5 + 6;
      ctx.fillStyle = "rgba(6, 20, 32, 0.8)";
      ctx.fillRect(barX, topY + 6, 5, ch - 12);
      const fillH = (ch - 12) * levelRatio;
      ctx.fillStyle = accent;
      ctx.fillRect(barX, topY + 6 + (ch - 12) - fillH, 5, fillH);

      // State badge above the chamber
      ctx.fillStyle = accent;
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      const badgeText = tube.ready
        ? "READY"
        : tube.boiling
          ? `${Math.round(levelRatio * 100)}%`
          : `STEP ${stepNum}`;
      ctx.fillText(badgeText, cxTube, topY - 14);

      // Label
      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(tube.label, cxTube, baseY + 8);
    };

    drawChamber(leftX, leftTube, 0, 1);
    drawChamber(rightX, rightTube, 1.7, 2);

    // Sequence feedback notice above the center gauge
    if (state.tubeNotice) {
      ctx.fillStyle = state.tubeNotice.includes("blocked") ? "#ff8a8a" : "#ffd97d";
      ctx.font = "600 12px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(state.tubeNotice, cx, baseY - 118);
    }

    // Central pressure gauge / valve dial
    const gaugeY = baseY - 46;
    ctx.beginPath();
    ctx.arc(cx, gaugeY, 28, 0, Math.PI * 2);
    ctx.fillStyle = "#081c2c";
    ctx.fill();
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Gauge needle
    const targetAngle = -Math.PI * 0.78 + ratio * Math.PI * 1.56;
    const jitter = isRunning ? Math.sin(time * 6.5) * 0.05 : 0;
    const angle = targetAngle + jitter;
    ctx.beginPath();
    ctx.moveTo(cx, gaugeY);
    ctx.lineTo(cx + Math.cos(angle) * 18, gaugeY + Math.sin(angle) * 18);
    ctx.strokeStyle = isFull ? "#ffd97d" : "#eef8ff";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, gaugeY, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = statusColor;
    ctx.fill();

    // Machine operating status badge
    ctx.fillStyle = statusColor;
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`HYPSOMETER: ${status}`, cx, baseY + 8);

    ctx.restore();
  }

  _drawComboHUD(ctx, w, state) {
    ctx.save();

    // Left: Score & Combo multiplier badge
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(7, 22, 36, 0.72)";
    ctx.strokeStyle = state.multiplier > 1 ? "rgba(255, 217, 125, 0.6)" : "rgba(120, 224, 232, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(24, 60, 178, 44, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CONFIG.COLORS.textMuted;
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("SCORE", 38, 76);
    ctx.fillText("COMBO", 124, 76);

    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = "700 16px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`${state.score}`, 38, 95);

    ctx.fillStyle = state.multiplier > 1 ? "#ffd97d" : "#5ce1e6";
    ctx.fillText(`x${state.multiplier}`, 124, 95);

    // Right: Countdown timer badge with smooth animated bar
    const maxTime = state.maxTimer || 60;
    const timeRatio = Math.max(0, Math.min(1, state.timer / maxTime));
    const lowTime = state.timer <= 10;
    const warnPulse = lowTime ? 0.55 + 0.45 * Math.sin(state.time * 10) : 1;

    ctx.fillStyle = "rgba(7, 22, 36, 0.76)";
    ctx.strokeStyle = lowTime
      ? `rgba(255, 107, 107, ${0.45 + 0.5 * warnPulse})`
      : "rgba(120, 224, 232, 0.25)";
    ctx.beginPath();
    ctx.roundRect(w - 154, 60, 130, 50, 12);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = CONFIG.COLORS.textMuted;
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("MISSION TIME", w - 89, 75);

    ctx.fillStyle = lowTime ? "#ff7d7d" : "#eef8ff";
    ctx.font = "700 16px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(`${state.timer.toFixed(1)}s`, w - 89, 94);

    // Timer progress bar
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.roundRect(w - 142, 100, 106, 4, 999);
    ctx.fill();

    ctx.fillStyle = lowTime ? "#ff6b6b" : timeRatio < 0.4 ? "#ffd97d" : "#5ce1e6";
    ctx.beginPath();
    ctx.roundRect(w - 142, 100, Math.max(2, 106 * timeRatio), 4, 999);
    ctx.fill();

    // Subtle pulsing red warning border when time is low
    if (lowTime && state.timer > 0) {
      ctx.strokeStyle = `rgba(255, 92, 92, ${0.28 * warnPulse})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, 720 - 10);
    }

    // Animated floating combo popups
    for (const p of state.comboPopups) {
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.font = "800 15px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.text, p.x, p.y);
    }

    ctx.restore();
  }

  _drawGameplayHint(ctx, w, h, state) {
    const activeCount = state.nodes.filter((n) => n.activated).length;
    const total = state.nodes.length;

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(238, 248, 255, 0.76)";
    ctx.font = "500 13px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(
      `NODES ACTIVE: ${activeCount}/${total}   •   WASD / ARROWS: Navigate   •   ENTER / CLICK: Activate`,
      w * 0.5,
      h - 24
    );
    ctx.restore();
  }
}
