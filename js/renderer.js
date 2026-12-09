(function () {
  class GameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = canvas.width;
      this.height = canvas.height;

      // Pre-generate clouds & sparkles for smooth parallax
      this.clouds = [
        { x: 90, y: 78, s: 1.05, speed: 10 },
        { x: 360, y: 120, s: 0.8, speed: 7 },
        { x: 640, y: 65, s: 1.15, speed: 12 },
        { x: 820, y: 170, s: 0.72, speed: 8 },
        { x: 220, y: 245, s: 0.65, speed: 6 },
      ];

      this.sparkles = Array.from({ length: 22 }, (_, i) => ({
        x: (i * 137) % 880 + 10,
        y: (i * 89) % 440 + 20,
        r: 1.5 + (i % 3) * 0.9,
        phase: i * 0.8,
      }));
    }

    render(state, time) {
      const ctx = this.ctx;
      const W = this.width;
      const H = this.height;
      const level = state.level;

      ctx.save();
      ctx.clearRect(0, 0, W, H);

      // Micro screen shake on impact
      if (state.shakeTimer > 0) {
        const mag = state.shakeTimer * 18;
        ctx.translate(
          (Math.random() - 0.5) * mag,
          (Math.random() - 0.5) * mag
        );
      }

      this._drawBackground(ctx, W, H, level.theme, time);
      this._drawDistantIslands(ctx, W, H, level.theme);
      this._drawClouds(ctx, W, time);
      this._drawSparkles(ctx, time);

      // Launch pad indicator
      const currentObj = level.objects[state.currentObjectIndex];
      if (currentObj) {
        this._drawLaunchPad(ctx, currentObj.spawn.x, 530, time);
      }

      // Draw static platforms / ledges
      for (const plat of level.platforms) {
        this._drawPlatform(ctx, plat, level.theme);
      }

      // Draw all target platforms (dim future ones, highlight active one)
      level.objects.forEach((obj, idx) => {
        const isActive = idx === state.currentObjectIndex;
        const isDone = idx < state.currentObjectIndex;
        this._drawTargetPlatform(ctx, obj.target, obj, isActive, isDone, time);
      });

      // Draw static obstacles (crystal bumpers)
      for (const obs of level.obstacles) {
        this._drawCrystalObstacle(ctx, obs, time);
      }

      // Draw moving blockers (Level 2)
      for (const blk of state.movingBlockers) {
        this._drawMovingBlocker(ctx, blk, time);
      }

      // Draw target-steer guide dot if user clicked sky
      if (state.steerTargetX !== null && state.mode === "PLAYING") {
        this._drawSteerGuide(ctx, state.steerTargetX, state.bubble.x, state.bubble.y, time);
      }

      // Subtle directional indicator toward active target platform
      if (currentObj && state.mode === "PLAYING") {
        this._drawTargetDirection(ctx, state.bubble, currentObj.target, time);
      }

      // Draw Bubble + Collectible Object (unless popped)
      if (state.mode === "POPPING") {
        this._drawPoppingBubble(ctx, state, time);
      } else if (state.mode !== "LEVEL_COMPLETE") {
        if (state.allBalanced && state.bubble.vy < -15) {
          this._drawRisingTrail(ctx, state.bubble, time);
        }
        this._drawBubble(ctx, state, currentObj, time);
      }

      // Draw particles & shockwaves
      this._drawParticles(ctx, state.particles);
      this._drawPopups(ctx, state.popups);

      ctx.restore();
    }

    _drawBackground(ctx, W, H, theme, time) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      if (theme === "twilight-pastel") {
        grad.addColorStop(0, "#b8c6ff");
        grad.addColorStop(0.45, "#d8c7ff");
        grad.addColorStop(1, "#ffdcf0");
      } else {
        grad.addColorStop(0, "#a8dcff");
        grad.addColorStop(0.52, "#dcd6ff");
        grad.addColorStop(1, "#ffe9f5");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Soft sun / moon halo
      ctx.save();
      const glowX = theme === "twilight-pastel" ? 760 : 140;
      const glowY = 92;
      const pulse = 1 + Math.sin(time * 1.4) * 0.04;
      const rad = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, 95 * pulse);
      rad.addColorStop(0, "rgba(255, 255, 255, 0.88)");
      rad.addColorStop(0.45, theme === "twilight-pastel" ? "rgba(225, 200, 255, 0.45)" : "rgba(255, 240, 195, 0.48)");
      rad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(glowX, glowY, 95 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawDistantIslands(ctx, W, H, theme) {
      ctx.save();
      ctx.fillStyle = theme === "twilight-pastel" ? "rgba(155, 134, 214, 0.22)" : "rgba(158, 178, 245, 0.24)";

      const islands = [
        { x: 110, y: 455, w: 120, h: 32 },
        { x: 470, y: 410, w: 150, h: 36 },
        { x: 780, y: 440, w: 110, h: 30 },
      ];
      for (const isl of islands) {
        ctx.beginPath();
        ctx.ellipse(isl.x, isl.y, isl.w * 0.5, isl.h * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(isl.x - isl.w * 0.38, isl.y + 4);
        ctx.lineTo(isl.x, isl.y + isl.h * 1.1);
        ctx.lineTo(isl.x + isl.w * 0.38, isl.y + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawClouds(ctx, W, time) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      for (const c of this.clouds) {
        const cx = ((c.x + time * c.speed) % (W + 180)) - 90;
        const cy = c.y;
        const s = c.s;
        ctx.beginPath();
        ctx.arc(cx, cy, 22 * s, 0, Math.PI * 2);
        ctx.arc(cx + 22 * s, cy - 8 * s, 26 * s, 0, Math.PI * 2);
        ctx.arc(cx + 48 * s, cy, 20 * s, 0, Math.PI * 2);
        ctx.arc(cx + 24 * s, cy + 8 * s, 22 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawSparkles(ctx, time) {
      ctx.save();
      for (const sp of this.sparkles) {
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.2 + sp.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawLaunchPad(ctx, x, y, time) {
      ctx.save();
      const pulse = 0.75 + 0.25 * Math.sin(time * 3);
      const grad = ctx.createRadialGradient(x, y, 4, x, y, 44);
      grad.addColorStop(0, `rgba(115, 212, 255, ${0.55 * pulse})`);
      grad.addColorStop(1, "rgba(115, 212, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 44, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#5fc3ff";
      this._roundRect(ctx, x - 34, y - 4, 68, 8, 4);
      ctx.fill();
      ctx.restore();
    }

    _drawPlatform(ctx, plat, theme) {
      ctx.save();
      const { x, y, w, h, type } = plat;

      // Drop shadow
      ctx.fillStyle = "rgba(84, 58, 148, 0.14)";
      this._roundRect(ctx, x + 2, y + 6, w, h, 12);
      ctx.fill();

      // Main floating rock/cloud base
      const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
      if (theme === "twilight-pastel") {
        bodyGrad.addColorStop(0, "#b89eff");
        bodyGrad.addColorStop(1, "#8266d6");
      } else {
        bodyGrad.addColorStop(0, "#c8b6ff");
        bodyGrad.addColorStop(1, "#957fef");
      }
      ctx.fillStyle = bodyGrad;
      this._roundRect(ctx, x, y, w, h, 12);
      ctx.fill();

      // Pastel top cushion cap
      ctx.fillStyle = type === "floor" ? "#a6e6ff" : "#d8c8ff";
      this._roundRect(ctx, x + 2, y, w - 4, 9, 8);
      ctx.fill();

      // Crisp cartoon outline
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
      ctx.lineWidth = 2;
      this._roundRect(ctx, x, y, w, h, 12);
      ctx.stroke();

      ctx.restore();
    }

    _drawTargetPlatform(ctx, target, obj, isActive, isDone, time) {
      ctx.save();
      const { x, y, w, h } = target;
      const cx = x + w / 2;

      if (isActive) {
        // Soft upward beacon column
        const beamGrad = ctx.createLinearGradient(cx, y - 65, cx, y);
        beamGrad.addColorStop(0, "rgba(47, 212, 156, 0)");
        beamGrad.addColorStop(1, "rgba(47, 212, 156, 0.34)");
        ctx.fillStyle = beamGrad;
        ctx.fillRect(x + 14, y - 65, w - 28, 65);
      }

      // Platform body
      ctx.globalAlpha = isActive ? 1 : isDone ? 0.85 : 0.45;
      const padGrad = ctx.createLinearGradient(x, y, x, y + h);
      if (isDone) {
        padGrad.addColorStop(0, "#7decc3");
        padGrad.addColorStop(1, "#3cc494");
      } else if (isActive) {
        padGrad.addColorStop(0, "#75f0c5");
        padGrad.addColorStop(1, "#2eb888");
      } else {
        padGrad.addColorStop(0, "#d2c8f7");
        padGrad.addColorStop(1, "#9d8ee0");
      }
      ctx.fillStyle = padGrad;
      this._roundRect(ctx, x, y, w, h, 12);
      ctx.fill();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      this._roundRect(ctx, x, y, w, h, 12);
      ctx.stroke();

      // Glowing landing strip on top
      ctx.fillStyle = isActive ? "#e6fff5" : "rgba(255,255,255,0.65)";
      this._roundRect(ctx, x + 16, y - 4, w - 32, 8, 4);
      ctx.fill();

      if (isActive) {
        const bob = Math.sin(time * 4) * 4;
        ctx.fillStyle = "#0e7e56";
        ctx.font = "800 12px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("▼ LAND HERE ▼", cx, y - 16 + bob);
      } else if (isDone) {
        // Draw small delivered treasure resting happily on the platform!
        this._drawCollectible(ctx, cx, y - 15, obj, 0.72, time);
      }

      ctx.restore();
    }

    _drawCrystalObstacle(ctx, obs, time) {
      ctx.save();
      const { x, y, w, h } = obs;

      // Warning aura
      ctx.fillStyle = "rgba(255, 107, 139, 0.16)";
      this._roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 12);
      ctx.fill();

      // Crystal base bar
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, "#ff8fab");
      grad.addColorStop(1, "#d94f7a");
      ctx.fillStyle = grad;
      this._roundRect(ctx, x, y, w, h, 9);
      ctx.fill();

      // Cute crystal spikes on top & bottom
      ctx.fillStyle = "#ffc2d1";
      const spikes = 4;
      const step = w / spikes;
      for (let i = 0; i < spikes; i++) {
        const sx = x + i * step + step * 0.5;
        ctx.beginPath();
        ctx.moveTo(sx - 6, y + 2);
        ctx.lineTo(sx, y - 7);
        ctx.lineTo(sx + 6, y + 2);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2;
      this._roundRect(ctx, x, y, w, h, 9);
      ctx.stroke();

      ctx.restore();
    }

    _drawMovingBlocker(ctx, blk, time) {
      ctx.save();
      const { x, y, w, h } = blk;

      // Motion rail hint
      ctx.strokeStyle = "rgba(124, 92, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(blk.minX + 10, y + h / 2);
      ctx.lineTo(blk.maxX + w - 10, y + h / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Shadow
      ctx.fillStyle = "rgba(130, 40, 90, 0.18)";
      this._roundRect(ctx, x + 2, y + 5, w, h, 11);
      ctx.fill();

      // Capsule body
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, "#ff7597");
      grad.addColorStop(0.5, "#b366ff");
      grad.addColorStop(1, "#ff7597");
      ctx.fillStyle = grad;
      this._roundRect(ctx, x, y, w, h, 11);
      ctx.fill();

      // Animated energy core strip
      const pulse = 0.65 + 0.35 * Math.sin(time * 6);
      ctx.fillStyle = `rgba(255, 240, 250, ${pulse.toFixed(2)})`;
      this._roundRect(ctx, x + 12, y + 6, w - 24, h - 12, 5);
      ctx.fill();

      // Side thrusters
      ctx.fillStyle = "#5c3dd8";
      ctx.beginPath();
      ctx.arc(x + 8, y + h / 2, 5, 0, Math.PI * 2);
      ctx.arc(x + w - 8, y + h / 2, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      this._roundRect(ctx, x, y, w, h, 11);
      ctx.stroke();

      ctx.restore();
    }

    _drawTargetDirection(ctx, b, target, time) {
      const tx = target.x + target.w / 2;
      const ty = target.y + target.h / 2;
      const dx = tx - b.x;
      const dy = ty - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < b.radius + 55) return;

      const ang = Math.atan2(dy, dx);
      const orbit = b.radius + 14 + Math.sin(time * 4.5) * 2;
      const px = b.x + Math.cos(ang) * orbit;
      const py = b.y + Math.sin(ang) * orbit;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = "rgba(47, 212, 156, 0.78)";
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawSteerGuide(ctx, targetX, bx, by, time) {
      ctx.save();
      ctx.strokeStyle = "rgba(124, 92, 255, 0.35)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(targetX, by);
      ctx.stroke();
      ctx.setLineDash([]);

      const r = 6 + Math.sin(time * 6) * 1.5;
      ctx.fillStyle = "rgba(124, 92, 255, 0.45)";
      ctx.beginPath();
      ctx.arc(targetX, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawRisingTrail(ctx, b, time) {
      ctx.save();
      for (let i = 1; i <= 3; i++) {
        const offset = ((time * 36 + i * 11) % 30) + b.radius * 0.8;
        const alpha = Math.max(0, 0.48 - i * 0.12);
        const rx = Math.sin(time * 5 + i * 2) * 8;
        ctx.fillStyle = `rgba(120, 230, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x + rx, b.y + offset, 5 - i, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawBubble(ctx, state, obj, time) {
      const b = state.bubble;
      const r = b.radius;

      ctx.save();
      ctx.translate(b.x, b.y);

      // Invulnerability blink after impact
      if (b.hitCooldown > 0 && Math.floor(time * 16) % 2 === 0) {
        ctx.globalAlpha = 0.65;
      }

      // Outer status halo
      if (state.stabilizerTimer > 0) {
        const sRad = r + 14 + Math.sin(time * 10) * 3;
        ctx.strokeStyle = "rgba(47, 212, 156, 0.78)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, sRad, 0, Math.PI * 2);
        ctx.stroke();
      } else if (state.allBalanced) {
        const glow = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r + 16);
        glow.addColorStop(0, "rgba(73, 182, 255, 0)");
        glow.addColorStop(0.6, "rgba(47, 212, 156, 0.35)");
        glow.addColorStop(1, "rgba(47, 212, 156, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, r + 16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Squash & stretch wobble
      const wobbleX = 1 + Math.sin(time * 4.2) * 0.025 + b.squash;
      const wobbleY = 1 + Math.cos(time * 4.2) * 0.025 - b.squash;
      ctx.scale(wobbleX, wobbleY);

      // Draw clearly visible object INSIDE the bubble first
      if (obj) {
        const objBob = Math.sin(time * 3.1) * 3;
        this._drawCollectible(ctx, 0, objBob, obj, 1.0, time);
      }

      // Transparent glass bubble body
      const bubbleFill = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      bubbleFill.addColorStop(0, "rgba(255, 255, 255, 0.35)");
      bubbleFill.addColorStop(0.65, "rgba(150, 220, 255, 0.16)");
      bubbleFill.addColorStop(1, b.hitCooldown > 0 ? "rgba(255, 110, 145, 0.55)" : "rgba(148, 120, 255, 0.44)");
      ctx.fillStyle = bubbleFill;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Iridescent glass rim
      const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
      rimGrad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
      rimGrad.addColorStop(0.5, "rgba(128, 224, 255, 0.88)");
      rimGrad.addColorStop(1, "rgba(182, 130, 255, 0.92)");
      ctx.strokeStyle = b.hitCooldown > 0 ? "#ff6b8b" : rimGrad;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Glossy top-left highlight arc
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, Math.PI * 1.12, Math.PI * 1.46);
      ctx.stroke();

      // Small secondary specular dot
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.beginPath();
      ctx.arc(-r * 0.42, -r * 0.45, 3.3, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glass cracks when bubble integrity is low (<= 2 remaining)
      if (state.impactsRemaining <= 2 && state.impactsRemaining > 0) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(r * 0.45, -r * 0.35);
        ctx.lineTo(r * 0.18, -r * 0.12);
        ctx.lineTo(r * 0.32, r * 0.12);
        if (state.impactsRemaining === 1) {
          ctx.moveTo(-r * 0.5, r * 0.2);
          ctx.lineTo(-r * 0.22, r * 0.08);
          ctx.lineTo(-r * 0.15, r * 0.36);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawPoppingBubble(ctx, state, time) {
      const p = state.popProgress; // 0 -> 1
      const b = state.bubble;
      const obj = state.level.objects[state.currentObjectIndex];

      ctx.save();
      ctx.translate(b.x, b.y);

      // Expanding pop shockwave rings
      ctx.strokeStyle = `rgba(145, 220, 255, ${Math.max(0, 1 - p)})`;
      ctx.lineWidth = 4 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + p * 46, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(182, 130, 255, ${Math.max(0, 0.8 - p)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.7 + p * 68, 0, Math.PI * 2);
      ctx.stroke();

      // Object falls slightly as bubble pops
      if (obj) {
        ctx.globalAlpha = Math.max(0, 1 - p * 0.7);
        this._drawCollectible(ctx, 0, p * 26, obj, 1 - p * 0.15, time);
      }

      ctx.restore();
    }

    _drawCollectible(ctx, x, y, obj, scale, time) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      const kind = obj.kind;
      ctx.fillStyle = obj.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;

      if (kind === "star") {
        ctx.rotate(Math.sin(time * 1.8) * 0.12);
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? 15 : 7;
          const ang = (i * Math.PI) / 5 - Math.PI / 2;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (kind === "crescent") {
        ctx.rotate(-0.2 + Math.sin(time * 2) * 0.1);
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0.4, Math.PI * 1.65);
        ctx.arc(5, -2, 10, Math.PI * 1.55, 0.55, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (kind === "sun") {
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = obj.accent;
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4 + time * 0.7;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 15, Math.sin(ang) * 15, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === "prism") {
        ctx.rotate(Math.sin(time * 1.6) * 0.15);
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(13, 0);
        ctx.lineTo(0, 15);
        ctx.lineTo(-13, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = obj.accent;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 15);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
      } else if (kind === "bell") {
        ctx.rotate(Math.sin(time * 3) * 0.12);
        ctx.beginPath();
        ctx.moveTo(-11, 8);
        ctx.quadraticCurveTo(-11, -13, 0, -13);
        ctx.quadraticCurveTo(11, -13, 11, 8);
        ctx.lineTo(14, 11);
        ctx.lineTo(-14, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = obj.accent;
        ctx.beginPath();
        ctx.arc(0, 12, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Astra core
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = obj.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 6, time * 1.2, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawParticles(ctx, particles) {
      ctx.save();
      for (const pt of particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawPopups(ctx, popups) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "900 15px 'Segoe UI', sans-serif";
      for (const pop of popups) {
        const alpha = Math.max(0, pop.life / pop.maxLife);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
        ctx.lineWidth = 4;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }
  }

  window.GameRenderer = GameRenderer;
})();
