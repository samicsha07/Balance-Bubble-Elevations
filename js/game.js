(function () {
  const STORAGE_KEY = "balance_bubble_elevations_stars_v1";
  const SCORE_STORAGE_KEY = "balance_bubble_elevations_scores_v1";

  class BalanceBubbleGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.renderer = new window.GameRenderer(this.canvas);

      // Screens & Modals
      this.menuScreen = document.getElementById("menu-screen");
      this.gameScreen = document.getElementById("game-screen");
      this.instructionsModal = document.getElementById("instructions-modal");
      this.pauseModal = document.getElementById("pause-modal");
      this.completeModal = document.getElementById("complete-modal");
      this.gameoverModal = document.getElementById("gameover-modal");
      this.tutorialToast = document.getElementById("tutorial-toast");

      // HUD Elements
      this.hudLevelName = document.getElementById("hud-level-name");
      this.hudObjectProgress = document.getElementById("hud-object-progress");
      this.hudElevationPct = document.getElementById("hud-elevation-pct");
      this.hudElevationBar = document.getElementById("hud-elevation-bar");
      this.hudBalanceStatus = document.getElementById("hud-balance-status");
      this.hudImpactText = document.getElementById("hud-impact-text");
      this.hudImpactPips = document.getElementById("hud-impact-pips");
      this.hudEnergyGroup = document.getElementById("hud-energy-group");
      this.hudEnergyText = document.getElementById("hud-energy-text");
      this.hudEnergyBar = document.getElementById("hud-energy-bar");
      this.hudSyncBadge = document.getElementById("hud-sync-badge");
      this.metersContainer = document.getElementById("meters-container");

      this.hudElevCtrlVal = document.getElementById("hud-elev-ctrl-val");
      this.elevTrack = document.getElementById("elev-track");
      this.elevFill = document.getElementById("elev-fill");
      this.elevThumb = document.getElementById("elev-thumb");
      this.btnStabilize = document.getElementById("btn-stabilize");
      this.hudStabSub = document.getElementById("hud-stab-sub");
      this.btnMute = document.getElementById("btn-mute");

      // State
      this.mode = "MENU"; // MENU, PLAYING, PAUSED, POPPING, LEVEL_COMPLETE, GAME_OVER
      this.currentLevelId = 1;
      this.state = null;
      this.keys = {};
      this.draggingMeterIndex = null;
      this.draggingElev = false;
      this.lastTime = 0;
      this.elapsedTime = 0;
      this.modalReturnToMenu = true;
      this.tutorialDismissed = false;

      this._bindUI();
      this._bindInput();
      this._refreshMenuStars();
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    _loadStars() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      } catch (e) {
        return {};
      }
    }

    _saveStars(levelId, stars) {
      try {
        const data = this._loadStars();
        data[levelId] = Math.max(data[levelId] || 0, stars);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {
        // Ignore storage errors
      }
      this._refreshMenuStars();
    }

    _loadBestScores() {
      try {
        return JSON.parse(localStorage.getItem(SCORE_STORAGE_KEY) || "{}");
      } catch (e) {
        return {};
      }
    }

    _saveBestScore(levelId, score) {
      let isNewBest = false;
      try {
        const data = this._loadBestScores();
        const prev = data[levelId] || 0;
        if (score > prev) {
          data[levelId] = score;
          localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(data));
          isNewBest = true;
        }
      } catch (e) {
        // Ignore storage errors
      }
      this._refreshMenuStars();
      return isNewBest;
    }

    _refreshMenuStars() {
      const saved = this._loadStars();
      const scores = this._loadBestScores();
      [1, 2].forEach((lvl) => {
        const el = document.getElementById(`menu-stars-${lvl}`);
        if (el) {
          const count = saved[lvl] || 0;
          el.textContent = "★".repeat(count) + "☆".repeat(3 - count);
        }
        const bestEl = document.getElementById(`menu-best-${lvl}`);
        if (bestEl) {
          const best = scores[lvl] || 0;
          bestEl.textContent = best > 0 ? `Best: ${best}` : "Best: —";
        }
      });
    }

    _bindUI() {
      document.getElementById("btn-play").addEventListener("click", () => {
        window.SoundFX.click();
        this.startLevel(1);
      });

      document.getElementById("btn-select-lvl1").addEventListener("click", () => {
        window.SoundFX.click();
        this.startLevel(1);
      });

      document.getElementById("btn-select-lvl2").addEventListener("click", () => {
        window.SoundFX.click();
        this.startLevel(2);
      });

      document.getElementById("btn-instructions").addEventListener("click", () => {
        window.SoundFX.click();
        this.instructionsModal.classList.remove("hidden");
      });

      document.getElementById("btn-close-instructions").addEventListener("click", () => {
        window.SoundFX.click();
        this.instructionsModal.classList.add("hidden");
      });

      document.getElementById("btn-pause").addEventListener("click", () => {
        window.SoundFX.click();
        this.togglePause();
      });

      document.getElementById("btn-restart").addEventListener("click", () => {
        window.SoundFX.click();
        this.startLevel(this.currentLevelId);
      });

      this.btnMute.addEventListener("click", () => {
        const muted = window.SoundFX.toggleMute();
        this.btnMute.textContent = muted ? "🔇" : "🔊";
      });

      document.getElementById("btn-dismiss-toast").addEventListener("click", () => {
        this.tutorialDismissed = true;
        this.tutorialToast.classList.add("hidden");
      });

      // Pause Modal buttons
      document.getElementById("btn-resume").addEventListener("click", () => {
        window.SoundFX.click();
        this.togglePause(false);
      });

      document.getElementById("btn-pause-restart").addEventListener("click", () => {
        window.SoundFX.click();
        this.pauseModal.classList.add("hidden");
        this.startLevel(this.currentLevelId);
      });

      document.getElementById("btn-pause-instructions").addEventListener("click", () => {
        window.SoundFX.click();
        this.instructionsModal.classList.remove("hidden");
      });

      document.getElementById("btn-pause-menu").addEventListener("click", () => {
        window.SoundFX.click();
        this.goToMenu();
      });

      // Complete Modal buttons
      document.getElementById("btn-next-level").addEventListener("click", () => {
        window.SoundFX.click();
        const nextId = this.currentLevelId === 1 ? 2 : 1;
        this.startLevel(nextId);
      });

      document.getElementById("btn-complete-replay").addEventListener("click", () => {
        window.SoundFX.click();
        this.startLevel(this.currentLevelId);
      });

      document.getElementById("btn-complete-menu").addEventListener("click", () => {
        window.SoundFX.click();
        this.goToMenu();
      });

      // Game Over Modal buttons
      document.getElementById("btn-retry").addEventListener("click", () => {
        window.SoundFX.click();
        this.startLevel(this.currentLevelId);
      });

      document.getElementById("btn-gameover-menu").addEventListener("click", () => {
        window.SoundFX.click();
        this.goToMenu();
      });

      // Elevation control widget
      document.getElementById("btn-elev-down").addEventListener("click", () => {
        this._nudgeElevation(-12);
      });

      document.getElementById("btn-elev-up").addEventListener("click", () => {
        this._nudgeElevation(12);
      });

      this.elevTrack.addEventListener("mousedown", (e) => {
        this.draggingElev = true;
        this._setElevationFromPointer(e);
      });

      this.elevTrack.addEventListener("touchstart", (e) => {
        e.preventDefault();
        this.draggingElev = true;
        this._setElevationFromPointer(e);
      }, { passive: false });

      this.btnStabilize.addEventListener("click", () => {
        this.activateStabilizer();
      });
    }

    _bindInput() {
      window.addEventListener("keydown", (e) => {
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", " "].includes(e.key)) {
          if (this.mode === "PLAYING") e.preventDefault();
        }

        if (e.key === "Escape") {
          if (!this.instructionsModal.classList.contains("hidden")) {
            this.instructionsModal.classList.add("hidden");
            return;
          }
          if (this.mode === "PLAYING" || this.mode === "PAUSED") {
            this.togglePause();
          }
          return;
        }

        if (this.mode !== "PLAYING") return;

        if (e.key === "r" || e.key === "R") {
          this.startLevel(this.currentLevelId);
          return;
        }

        if (e.key === "m" || e.key === "M") {
          const muted = window.SoundFX.toggleMute();
          this.btnMute.textContent = muted ? "🔇" : "🔊";
          return;
        }

        if (e.key === " " || e.code === "Space") {
          this.activateStabilizer();
          return;
        }

        if (e.key === "Tab") {
          e.preventDefault();
          this.state.selectedMeter = (this.state.selectedMeter + 1) % this.state.meters.length;
          this._renderMeterCardsSelection();
          return;
        }

        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= this.state.meters.length) {
          this.state.selectedMeter = num - 1;
          this._renderMeterCardsSelection();
          return;
        }

        this.keys[e.key] = true;
      });

      window.addEventListener("keyup", (e) => {
        this.keys[e.key] = false;
      });

      // Canvas click / touch to guide bubble horizontally
      const steerFromEvent = (e) => {
        if (this.mode !== "PLAYING") return;
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const x = (this._getClientX(e) - rect.left) * scaleX;
        this.state.steerTargetX = Math.max(45, Math.min(this.canvas.width - 45, x));
      };

      this.canvas.addEventListener("mousedown", steerFromEvent);
      this.canvas.addEventListener("touchstart", (e) => {
        e.preventDefault();
        steerFromEvent(e);
      }, { passive: false });

      const onMove = (e) => {
        if (this.mode !== "PLAYING") return;
        if (this.draggingMeterIndex !== null) {
          this._setMeterFromPointer(this.draggingMeterIndex, e);
        }
        if (this.draggingElev) {
          this._setElevationFromPointer(e);
        }
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("touchmove", onMove, { passive: true });

      const onEnd = () => {
        this.draggingMeterIndex = null;
        this.draggingElev = false;
      };

      window.addEventListener("mouseup", onEnd);
      window.addEventListener("touchend", onEnd);
    }

    goToMenu() {
      this.mode = "MENU";
      this.pauseModal.classList.add("hidden");
      this.completeModal.classList.add("hidden");
      this.gameoverModal.classList.add("hidden");
      this.instructionsModal.classList.add("hidden");
      this.gameScreen.classList.remove("active");
      this.menuScreen.classList.add("active");
      this._refreshMenuStars();
    }

    startLevel(levelId) {
      const level = window.GAME_LEVELS[levelId];
      if (!level) return;

      this.currentLevelId = levelId;
      this.menuScreen.classList.remove("active");
      this.gameScreen.classList.add("active");
      this.pauseModal.classList.add("hidden");
      this.completeModal.classList.add("hidden");
      this.gameoverModal.classList.add("hidden");
      this.instructionsModal.classList.add("hidden");

      const firstObj = level.objects[0];
      this.state = {
        level,
        mode: "PLAYING",
        currentObjectIndex: 0,
        score: 0,
        energy: level.maxEnergy,
        emptyEnergyTimer: 0,
        impactsRemaining: level.maxImpacts,
        elevationControl: 65,
        selectedMeter: 0,
        stabilizerTimer: 0,
        stabilizerCooldown: 0,
        allBalanced: false,
        wasBalanced: false,
        steerTargetX: null,
        shakeTimer: 0,
        popProgress: 0,
        outOfEnergyWarnTimer: 0,
        levelElapsed: 0,
        meters: level.meters.map((m, idx) => ({
          ...m,
          value: m.initial,
          phase: idx * 1.7 + 0.5,
          driftDir: idx % 2 === 0 ? 1 : -1,
        })),
        movingBlockers: level.movingBlockers.map((b) => ({ ...b })),
        bubble: {
          x: firstObj.spawn.x,
          y: firstObj.spawn.y,
          vx: 0,
          vy: 0,
          radius: level.bubbleRadius,
          hitCooldown: 0,
          squash: 0,
        },
        particles: [],
        popups: [],
      };

      this.mode = "PLAYING";
      this.keys = {};
      this._buildMeterDOM();
      this._buildImpactPips();
      this._updateTutorialToast();
      this._syncHUD();
      window.SoundFX.levelStart();
    }

    _updateTutorialToast() {
      if (this.currentLevelId === 1 && !this.tutorialDismissed) {
        this.tutorialToast.classList.remove("hidden");
        document.getElementById("tutorial-text").innerHTML =
          "<strong>Tip:</strong> Keep all 3 meters inside the green Safe Zones so the bubble rises! Click any meter or press <kbd>1</kbd>-<kbd>3</kbd> + <kbd>←</kbd>/<kbd>→</kbd>. Click the sky to steer left/right.";
      } else {
        this.tutorialToast.classList.add("hidden");
      }
    }

    togglePause(forceState) {
      if (this.mode !== "PLAYING" && this.mode !== "PAUSED") return;
      const shouldPause = typeof forceState === "boolean" ? forceState : this.mode === "PLAYING";
      if (shouldPause) {
        this.mode = "PAUSED";
        this.state.mode = "PAUSED";
        this.pauseModal.classList.remove("hidden");
      } else {
        this.mode = "PLAYING";
        this.state.mode = "PLAYING";
        this.pauseModal.classList.add("hidden");
      }
    }

    _buildMeterDOM() {
      this.metersContainer.innerHTML = "";
      this.meterElements = [];

      this.state.meters.forEach((m, idx) => {
        const card = document.createElement("div");
        card.className = "meter-card";
        card.dataset.index = idx;

        card.innerHTML = `
          <div class="meter-top">
            <span class="meter-title-wrap">
              <span class="meter-key">${idx + 1}</span>
              <span>${m.label}</span>
            </span>
            <span class="meter-status-text"></span>
          </div>
          <div class="meter-bar-row">
            <button class="mini-btn meter-dec" type="button" aria-label="Decrease ${m.label}">−</button>
            <div class="meter-track" data-meter="${idx}">
              <div class="meter-safe-zone" style="left:${m.safeMin}%; width:${m.safeMax - m.safeMin}%;"></div>
              <div class="meter-needle"></div>
            </div>
            <button class="mini-btn meter-inc" type="button" aria-label="Increase ${m.label}">+</button>
          </div>
        `;

        card.addEventListener("mousedown", () => {
          this.state.selectedMeter = idx;
          this._renderMeterCardsSelection();
        });

        const decBtn = card.querySelector(".meter-dec");
        const incBtn = card.querySelector(".meter-inc");
        const track = card.querySelector(".meter-track");
        const needle = card.querySelector(".meter-needle");
        const statusText = card.querySelector(".meter-status-text");

        decBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.state.selectedMeter = idx;
          this._adjustMeter(idx, -6, true);
        });

        incBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.state.selectedMeter = idx;
          this._adjustMeter(idx, 6, true);
        });

        track.addEventListener("mousedown", (e) => {
          e.stopPropagation();
          this.state.selectedMeter = idx;
          this.draggingMeterIndex = idx;
          this._setMeterFromPointer(idx, e, true);
          this._renderMeterCardsSelection();
        });

        track.addEventListener("touchstart", (e) => {
          e.stopPropagation();
          e.preventDefault();
          this.state.selectedMeter = idx;
          this.draggingMeterIndex = idx;
          this._setMeterFromPointer(idx, e, true);
          this._renderMeterCardsSelection();
        }, { passive: false });

        this.metersContainer.appendChild(card);
        this.meterElements.push({ card, track, needle, statusText });
      });

      this._renderMeterCardsSelection();
    }

    _renderMeterCardsSelection() {
      if (!this.meterElements) return;
      this.meterElements.forEach((el, idx) => {
        el.card.classList.toggle("selected", idx === this.state.selectedMeter);
      });
    }

    _buildImpactPips() {
      this.hudImpactPips.innerHTML = "";
      const max = this.state.level.maxImpacts;
      this.impactPipEls = [];
      for (let i = 0; i < max; i++) {
        const pip = document.createElement("div");
        pip.className = "impact-pip";
        this.hudImpactPips.appendChild(pip);
        this.impactPipEls.push(pip);
      }
    }

    _getClientX(e) {
      if (e.touches && e.touches.length > 0) return e.touches[0].clientX;
      if (e.changedTouches && e.changedTouches.length > 0) return e.changedTouches[0].clientX;
      return e.clientX;
    }

    _setMeterFromPointer(idx, e, isClick = false) {
      if (this.mode !== "PLAYING") return;
      const track = this.meterElements[idx].track;
      const rect = track.getBoundingClientRect();
      const pct = Math.max(0, Math.min(100, ((this._getClientX(e) - rect.left) / rect.width) * 100));
      const meter = this.state.meters[idx];
      const delta = pct - meter.value;
      if (Math.abs(delta) < 0.2) return;

      if (this.state.level.hasEnergyLimit) {
        const cost = isClick ? this.state.level.energyPerClick : Math.abs(delta) * 0.08;
        if (!this._spendEnergy(cost)) return;
      }
      meter.value = pct;
    }

    _adjustMeter(idx, delta, isClick = false) {
      if (this.mode !== "PLAYING") return;
      const meter = this.state.meters[idx];
      if (this.state.level.hasEnergyLimit) {
        const cost = isClick ? this.state.level.energyPerClick : Math.abs(delta) * 0.12;
        if (!this._spendEnergy(cost)) return;
      }
      meter.value = Math.max(0, Math.min(100, meter.value + delta));
    }

    _setElevationFromPointer(e) {
      if (this.mode !== "PLAYING") return;
      const rect = this.elevTrack.getBoundingClientRect();
      const pct = Math.max(0, Math.min(100, ((this._getClientX(e) - rect.left) / rect.width) * 100));
      this.state.elevationControl = Math.round(pct);
    }

    _nudgeElevation(delta) {
      if (this.mode !== "PLAYING") return;
      this.state.elevationControl = Math.max(0, Math.min(100, this.state.elevationControl + delta));
    }

    _spendEnergy(amount) {
      if (!this.state.level.hasEnergyLimit) return true;
      if (this.state.energy <= 0) {
        if (this.state.outOfEnergyWarnTimer <= 0) {
          this.state.outOfEnergyWarnTimer = 0.9;
          this._spawnPopup(this.state.bubble.x, this.state.bubble.y - 36, "No Energy!", "#ff5c7c");
        }
        return false;
      }
      this.state.energy = Math.max(0, this.state.energy - amount);
      return true;
    }

    activateStabilizer() {
      if (this.mode !== "PLAYING") return;
      const s = this.state;
      if (s.stabilizerCooldown > 0 || s.stabilizerTimer > 0) return;
      if (s.level.hasEnergyLimit && s.energy < s.level.stabilizerCost) {
        this._spawnPopup(s.bubble.x, s.bubble.y - 38, "Need Energy!", "#ff5c7c");
        return;
      }
      if (s.level.hasEnergyLimit) {
        this._spendEnergy(s.level.stabilizerCost);
      }

      s.stabilizerTimer = s.level.stabilizerDuration;
      s.stabilizerCooldown = s.level.stabilizerCooldown + s.level.stabilizerDuration;
      window.SoundFX.stabilize();
      this._spawnParticles(s.bubble.x, s.bubble.y, 14, "#2fd49c");
      this._spawnPopup(s.bubble.x, s.bubble.y - 38, "Stabilizer Active!", "#0e9d6c");
    }

    _loop(timestamp) {
      if (!this.lastTime) this.lastTime = timestamp;
      const dt = Math.min(0.05, (timestamp - this.lastTime) / 1000);
      this.lastTime = timestamp;
      this.elapsedTime += dt;

      if (this.state) {
        if (this.mode === "PLAYING") {
          this._update(dt);
          this._syncHUD();
        } else if (this.mode === "POPPING") {
          this._updatePopping(dt);
        }
        this.renderer.render(this.state, this.elapsedTime);
      }

      requestAnimationFrame(this._loop);
    }

    _update(dt) {
      const s = this.state;
      const lvl = s.level;
      s.levelElapsed += dt;

      if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);
      if (s.outOfEnergyWarnTimer > 0) s.outOfEnergyWarnTimer = Math.max(0, s.outOfEnergyWarnTimer - dt);
      if (s.stabilizerCooldown > 0) s.stabilizerCooldown = Math.max(0, s.stabilizerCooldown - dt);
      if (s.stabilizerTimer > 0) s.stabilizerTimer = Math.max(0, s.stabilizerTimer - dt);

      // 1. Handle continuous keyboard controls
      const meterAdjustSpeed = 48; // units/sec
      if (this.keys["ArrowLeft"]) {
        if (!lvl.hasEnergyLimit || this._spendEnergy(lvl.energyPerKeySec * dt)) {
          const m = s.meters[s.selectedMeter];
          m.value = Math.max(0, m.value - meterAdjustSpeed * dt);
        }
      }
      if (this.keys["ArrowRight"]) {
        if (!lvl.hasEnergyLimit || this._spendEnergy(lvl.energyPerKeySec * dt)) {
          const m = s.meters[s.selectedMeter];
          m.value = Math.min(100, m.value + meterAdjustSpeed * dt);
        }
      }
      if (this.keys["ArrowUp"]) {
        s.elevationControl = Math.min(100, s.elevationControl + 55 * dt);
      }
      if (this.keys["ArrowDown"]) {
        s.elevationControl = Math.max(0, s.elevationControl - 55 * dt);
      }

      // 2. Update balance meters (dynamic drift or stabilizer pull)
      let allInZone = true;
      let accuracySum = 0;

      for (const m of s.meters) {
        const center = (m.safeMin + m.safeMax) / 2;
        if (s.stabilizerTimer > 0) {
          const diff = center - m.value;
          m.value += Math.sign(diff) * Math.min(Math.abs(diff), 44 * dt);
        } else {
          const wave = Math.sin(s.levelElapsed * m.driftFreq + m.phase);
          const drift = (m.driftDir * 0.45 + wave * 0.85) * lvl.driftBaseSpeed * m.driftAmp;
          m.value = Math.max(0, Math.min(100, m.value + drift * dt));
          if (m.value <= 2) m.driftDir = 1;
          if (m.value >= 98) m.driftDir = -1;
        }

        const inZone = m.value >= m.safeMin && m.value <= m.safeMax;
        if (!inZone) {
          allInZone = false;
        } else {
          const halfSpan = (m.safeMax - m.safeMin) / 2;
          const distRatio = Math.abs(m.value - center) / Math.max(1, halfSpan);
          accuracySum += 1 - distRatio * 0.28;
        }
      }

      s.allBalanced = allInZone;
      if (allInZone && !s.wasBalanced) {
        window.SoundFX.balanceSafe();
      }
      s.wasBalanced = allInZone;

      // Energy exhaustion lose check in Level 2
      if (lvl.hasEnergyLimit && s.energy <= 0 && !s.allBalanced) {
        s.emptyEnergyTimer += dt;
        if (s.emptyEnergyTimer >= 1.35) {
          this._triggerGameOver("energy");
          return;
        }
      } else {
        s.emptyEnergyTimer = 0;
      }

      // 3. Update moving blockers (Level 2)
      for (const blk of s.movingBlockers) {
        blk.x += blk.dir * blk.speed * dt;
        if (blk.x <= blk.minX) {
          blk.x = blk.minX;
          blk.dir = 1;
        } else if (blk.x >= blk.maxX) {
          blk.x = blk.maxX;
          blk.dir = -1;
        }
      }

      // 4. Bubble physics & elevation
      const b = s.bubble;
      if (b.hitCooldown > 0) b.hitCooldown = Math.max(0, b.hitCooldown - dt);
      b.squash *= Math.pow(0.02, dt);

      const currentObj = lvl.objects[s.currentObjectIndex];
      const targetCenterX = currentObj.target.x + currentObj.target.w / 2;

      if (s.allBalanced) {
        const avgAccuracy = accuracySum / s.meters.length;
        const targetVy = -lvl.riseMaxSpeed * (s.elevationControl / 100) * avgAccuracy;
        b.vy += (targetVy - b.vy) * Math.min(1, 10 * dt);
      } else {
        // Unbalanced: gently sinks & drifts slightly erratically
        const sinkVy = b.y < 488 ? 26 : 0;
        b.vy += (sinkVy - b.vy) * Math.min(1, 5 * dt);
      }

      // Horizontal guidance (A/D keys, clicked sky target, or gentle assistive breeze when balanced)
      let desiredVx = 0;
      if (this.keys["a"] || this.keys["A"]) {
        s.steerTargetX = null;
        desiredVx = -lvl.steerSpeed;
      } else if (this.keys["d"] || this.keys["D"]) {
        s.steerTargetX = null;
        desiredVx = lvl.steerSpeed;
      } else if (s.steerTargetX !== null) {
        const dx = s.steerTargetX - b.x;
        if (Math.abs(dx) < 6) {
          s.steerTargetX = null;
        } else {
          desiredVx = Math.sign(dx) * Math.min(lvl.steerSpeed, Math.abs(dx) * 4.5);
        }
      } else if (s.allBalanced) {
        // Gentle assistive breeze toward target platform X so pure Arrow+Space play works too
        const dx = targetCenterX - b.x;
        if (Math.abs(dx) > 10) {
          desiredVx = Math.sign(dx) * Math.min(34, Math.abs(dx) * 0.45);
        }
      } else {
        // Subtle unbalanced wobble
        desiredVx = Math.sin(s.levelElapsed * 3.8) * 46;
      }

      b.vx += (desiredVx - b.vx) * Math.min(1, 8 * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Room boundary cushions
      const W = this.canvas.width;
      const H = this.canvas.height;
      if (b.x - b.radius < 14) {
        b.x = 14 + b.radius;
        b.vx = Math.abs(b.vx) * 0.4;
      } else if (b.x + b.radius > W - 14) {
        b.x = W - 14 - b.radius;
        b.vx = -Math.abs(b.vx) * 0.4;
      }
      if (b.y - b.radius < 18) {
        b.y = 18 + b.radius;
        b.vy = Math.abs(b.vy) * 0.3;
      }
      if (b.y + b.radius > 530) {
        b.y = 530 - b.radius;
        if (b.vy > 0) b.vy = 0;
      }

      // 5. Check Target Platform delivery
      const t = currentObj.target;
      if (
        b.x >= t.x - 4 &&
        b.x <= t.x + t.w + 4 &&
        b.y + b.radius >= t.y - 10 &&
        b.y - b.radius <= t.y + t.h + 6
      ) {
        this._handleObjectDelivered();
        return;
      }

      // 6. Check Obstacle & Moving Blocker & Ledge Collisions
      const hazards = [
        ...lvl.obstacles,
        ...s.movingBlockers,
        ...lvl.platforms.filter((p) => p.type === "ledge"),
      ];

      for (const rect of hazards) {
        if (this._resolveCircleRectCollision(b, rect)) {
          if (b.hitCooldown <= 0) {
            this._handleBubbleImpact();
            if (this.mode !== "PLAYING") return;
          }
        }
      }

      // 7. Update Particles & Popups
      this._updateParticlesAndPopups(dt);
    }

    _resolveCircleRectCollision(b, rect) {
      const closestX = Math.max(rect.x, Math.min(b.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(b.y, rect.y + rect.h));
      const dx = b.x - closestX;
      const dy = b.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= b.radius * b.radius) return false;

      const dist = Math.sqrt(distSq);
      let nx = 0;
      let ny = -1;
      if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        // Center is inside rect; push out along shallowest axis
        const leftPen = b.x - rect.x;
        const rightPen = rect.x + rect.w - b.x;
        const topPen = b.y - rect.y;
        const botPen = rect.y + rect.h - b.y;
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === leftPen) { nx = -1; ny = 0; }
        else if (minPen === rightPen) { nx = 1; ny = 0; }
        else if (minPen === topPen) { nx = 0; ny = -1; }
        else { nx = 0; ny = 1; }
      }

      const overlap = b.radius - dist + 2;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= 1.6 * dot * nx;
        b.vy -= 1.6 * dot * ny;
      }
      b.vx += nx * 95;
      b.vy += ny * 95;
      return true;
    }

    _handleBubbleImpact() {
      const s = this.state;
      const b = s.bubble;
      s.impactsRemaining = Math.max(0, s.impactsRemaining - 1);
      b.hitCooldown = 0.85;
      b.squash = 0.28;
      s.shakeTimer = 0.24;

      window.SoundFX.impact();
      this._spawnParticles(b.x, b.y, 10, "#ff7597");
      this._spawnPopup(b.x, b.y - 34, "Impact! -1", "#e03b63");
      this._buildImpactPips();
      this._syncHUD();

      if (s.impactsRemaining <= 0) {
        this.mode = "POPPING";
        s.mode = "POPPING";
        s.popProgress = 0;
        window.SoundFX.pop();
        this._spawnParticles(b.x, b.y, 24, "#8be0ff");
      }
    }

    _updatePopping(dt) {
      const s = this.state;
      s.popProgress += dt / 0.72;
      this._updateParticlesAndPopups(dt);
      if (s.popProgress >= 1) {
        this._triggerGameOver("popped");
      }
    }

    _handleObjectDelivered() {
      const s = this.state;
      const lvl = s.level;
      const obj = lvl.objects[s.currentObjectIndex];

      const objScore = 300 + s.impactsRemaining * 60 + (s.allBalanced ? 50 : 0);
      s.score += objScore;

      window.SoundFX.deliver();
      this._spawnParticles(s.bubble.x, s.bubble.y, 22, obj.color);
      this._spawnPopup(s.bubble.x, s.bubble.y - 20, `${obj.name} Delivered! +${objScore}`, "#0e8f61");

      s.currentObjectIndex += 1;

      if (s.currentObjectIndex >= lvl.objects.length) {
        // Level Complete!
        const energyBonus = lvl.hasEnergyLimit ? Math.round(s.energy * 4) : 0;
        s.score += energyBonus;

        let stars = 1;
        if (s.score >= 1200 && s.impactsRemaining >= 2) stars = 2;
        if (s.score >= 1450 && s.impactsRemaining >= Math.ceil(lvl.maxImpacts * 0.6)) stars = 3;
        if (lvl.hasEnergyLimit && s.energy < 10 && stars === 3) stars = 2;

        this._saveStars(lvl.id, stars);
        const isNewBest = this._saveBestScore(lvl.id, s.score);
        this.mode = "LEVEL_COMPLETE";
        s.mode = "LEVEL_COMPLETE";
        window.SoundFX.levelComplete();
        this._showCompleteModal(stars, isNewBest);
      } else {
        // Spawn next object's bubble cleanly on its launch pad
        const nextObj = lvl.objects[s.currentObjectIndex];
        s.impactsRemaining = lvl.maxImpacts;
        s.steerTargetX = null;
        s.bubble.x = nextObj.spawn.x;
        s.bubble.y = nextObj.spawn.y;
        s.bubble.vx = 0;
        s.bubble.vy = 0;
        s.bubble.hitCooldown = 0.6;
        this._buildImpactPips();
        this._syncHUD();
      }
    }

    _showCompleteModal(stars, isNewBest = false) {
      const s = this.state;
      const lvl = s.level;
      document.getElementById("complete-title").textContent =
        lvl.id === 1 ? "Level 1 Complete!" : "Adventure Complete!";
      document.getElementById("complete-subtitle").textContent =
        lvl.id === 1
          ? "All 3 treasures reached their sky platforms! Ready for the Advanced Challenge?"
          : "Incredible mastery! You balanced all 4 meters and conquered the moving blockers!";
      document.getElementById("complete-stars").textContent =
        "★".repeat(stars) + "☆".repeat(3 - stars);
      document.getElementById("complete-score").textContent = s.score;
      document.getElementById("complete-new-best").classList.toggle("hidden", !isNewBest);
      document.getElementById("complete-integrity").textContent = `${s.impactsRemaining} / ${lvl.maxImpacts}`;

      const energyRow = document.getElementById("complete-energy-row");
      if (lvl.hasEnergyLimit) {
        energyRow.style.display = "flex";
        document.getElementById("complete-energy").textContent = `${Math.round(s.energy)} / ${lvl.maxEnergy}`;
      } else {
        energyRow.style.display = "none";
      }

      const nextBtn = document.getElementById("btn-next-level");
      nextBtn.textContent = lvl.id === 1 ? "Next Level →" : "Replay Level 1";

      this.completeModal.classList.remove("hidden");
    }

    _triggerGameOver(reason) {
      const s = this.state;
      const lvl = s.level;
      this.mode = "GAME_OVER";
      s.mode = "GAME_OVER";
      window.SoundFX.gameOver();

      const icon = document.getElementById("gameover-icon");
      const title = document.getElementById("gameover-title");
      const reasonEl = document.getElementById("gameover-reason");

      if (reason === "energy") {
        icon.textContent = "🔋";
        title.textContent = "Energy Exhausted!";
        reasonEl.textContent = "You ran out of adjustment energy before stabilizing the bubble.";
      } else {
        icon.textContent = "🫧";
        title.textContent = "Bubble Popped!";
        reasonEl.textContent = "Your bubble took too many obstacle impacts and popped!";
      }

      document.getElementById("gameover-delivered").textContent =
        `${s.currentObjectIndex} / ${lvl.objects.length}`;
      document.getElementById("gameover-score").textContent = s.score;

      this.gameoverModal.classList.remove("hidden");
    }

    _spawnParticles(x, y, count, color) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 45 + Math.random() * 140;
        this.state.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.5 + Math.random() * 3.5,
          color,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
        });
      }
    }

    _spawnPopup(x, y, text, color) {
      this.state.popups.push({
        x,
        y,
        text,
        color,
        life: 1.0,
        maxLife: 1.0,
      });
    }

    _updateParticlesAndPopups(dt) {
      const s = this.state;
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 80 * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.popups.length - 1; i >= 0; i--) {
        const pop = s.popups[i];
        pop.y -= 28 * dt;
        pop.life -= dt;
        if (pop.life <= 0) s.popups.splice(i, 1);
      }
    }

    _syncHUD() {
      const s = this.state;
      const lvl = s.level;
      const obj = lvl.objects[Math.min(s.currentObjectIndex, lvl.objects.length - 1)];

      this.hudLevelName.textContent = lvl.name;
      this.hudObjectProgress.textContent = `Object ${Math.min(s.currentObjectIndex + 1, lvl.objects.length)} / ${lvl.objects.length} · ${obj.name}`;

      // Elevation Progress based on current bubble vertical climb toward target pad
      const startY = obj.spawn.y;
      const goalY = obj.target.y + obj.target.h / 2;
      const pct = Math.max(0, Math.min(100, Math.round(((startY - s.bubble.y) / Math.max(1, startY - goalY)) * 100)));
      this.hudElevationPct.textContent = `${pct}%`;
      this.hudElevationBar.style.width = `${pct}%`;

      if (s.allBalanced) {
        this.hudBalanceStatus.textContent =
          s.elevationControl <= 4 ? "Balanced · Hovering in place" : "Balanced · Bubble rising smoothly!";
        this.hudSyncBadge.textContent = "BALANCED";
        this.hudSyncBadge.classList.add("balanced");
      } else {
        this.hudBalanceStatus.textContent = lvl.hint || "Adjust meters into green safe zones to rise";
        this.hudSyncBadge.textContent = "UNBALANCED";
        this.hudSyncBadge.classList.remove("balanced");
      }

      // Impact counter
      this.hudImpactText.textContent = `${s.impactsRemaining} / ${lvl.maxImpacts}`;
      if (this.impactPipEls) {
        this.impactPipEls.forEach((pip, idx) => {
          pip.classList.toggle("lost", idx >= s.impactsRemaining);
        });
      }

      // Energy meter
      if (lvl.hasEnergyLimit) {
        const ePct = Math.max(0, Math.min(100, (s.energy / lvl.maxEnergy) * 100));
        this.hudEnergyText.textContent = `${Math.round(s.energy)} / ${lvl.maxEnergy}`;
        this.hudEnergyBar.style.width = `${ePct}%`;
        this.hudEnergyBar.classList.toggle("low", ePct <= 25);
      } else {
        this.hudEnergyText.textContent = "Unlimited";
        this.hudEnergyBar.style.width = "100%";
        this.hudEnergyBar.classList.remove("low");
      }

      // Meters UI
      this.meterElements.forEach((el, idx) => {
        const m = s.meters[idx];
        const inZone = m.value >= m.safeMin && m.value <= m.safeMax;
        el.needle.style.left = `${m.value}%`;
        el.card.classList.toggle("in-zone", inZone);
        el.card.classList.toggle("out-zone", !inZone);
        el.statusText.textContent = inZone ? `Safe (${Math.round(m.value)}%)` : `Out (${Math.round(m.value)}%)`;
      });

      // Elevation control UI
      const elevVal = Math.round(s.elevationControl);
      this.hudElevCtrlVal.textContent = `${elevVal}%`;
      this.elevFill.style.width = `${elevVal}%`;
      this.elevThumb.style.left = `${elevVal}%`;
      this.elevTrack.setAttribute("aria-valuenow", String(elevVal));

      // Stabilizer button state
      this.btnStabilize.classList.toggle("active-pulse", s.stabilizerTimer > 0);
      if (s.stabilizerTimer > 0) {
        this.btnStabilize.disabled = true;
        this.hudStabSub.textContent = `Stabilizing... ${s.stabilizerTimer.toFixed(1)}s`;
      } else if (s.stabilizerCooldown > 0) {
        this.btnStabilize.disabled = true;
        this.hudStabSub.textContent = `Recharging (${s.stabilizerCooldown.toFixed(1)}s)`;
      } else if (lvl.hasEnergyLimit && s.energy < lvl.stabilizerCost) {
        this.btnStabilize.disabled = true;
        this.hudStabSub.textContent = `Need ${lvl.stabilizerCost} Energy`;
      } else {
        this.btnStabilize.disabled = false;
        this.hudStabSub.textContent = lvl.hasEnergyLimit
          ? `Ready · Costs ${lvl.stabilizerCost} Energy`
          : "Ready · Pulls all meters to center";
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.game = new BalanceBubbleGame();
  });
})();
