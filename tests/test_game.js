const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

// Minimal DOM & Canvas mock verifying every ID and DOM interaction used by game.js
function createElementMock(tagName, id = "") {
  const listeners = {};
  const classSet = new Set();
  const attrs = {};
  const children = [];
  const el = {
    tagName: tagName.toUpperCase(),
    id,
    dataset: {},
    style: {},
    textContent: "",
    _innerHTML: "",
    disabled: false,
    width: 900,
    height: 580,
    children,
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] !== undefined ? attrs[k] : null; },
    classList: {
      add(...cls) { cls.forEach((c) => classSet.add(c)); },
      remove(...cls) { cls.forEach((c) => classSet.delete(c)); },
      toggle(c, force) {
        if (force === undefined) {
          if (classSet.has(c)) classSet.delete(c);
          else classSet.add(c);
        } else if (force) classSet.add(c);
        else classSet.delete(c);
      },
      contains(c) { return classSet.has(c); },
    },
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    dispatchEvent(evt) {
      evt.target = el;
      if (!evt.stopPropagation) evt.stopPropagation = () => {};
      if (!evt.preventDefault) evt.preventDefault = () => {};
      (listeners[evt.type] || []).forEach((fn) => fn(evt));
    },
    click() {
      this.dispatchEvent({ type: "click" });
    },
    appendChild(child) {
      children.push(child);
      return child;
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 200, height: 20 };
    },
    querySelector(sel) {
      const cls = sel.startsWith(".") ? sel.slice(1) : sel;
      return el._queryMap && el._queryMap[cls] ? el._queryMap[cls] : createElementMock("div");
    },
    getContext() {
      const grad = { addColorStop() {} };
      return new Proxy(
        {
          createLinearGradient: () => grad,
          createRadialGradient: () => grad,
          measureText: () => ({ width: 50 }),
        },
        {
          get(target, prop) {
            if (prop in target) return target[prop];
            return () => {};
          },
          set() { return true; },
        }
      );
    },
    set innerHTML(val) {
      el._innerHTML = val;
      if (val === "") children.length = 0;
      if (val.includes("meter-dec")) {
        el._queryMap = {
          "meter-dec": createElementMock("button"),
          "meter-inc": createElementMock("button"),
          "meter-track": createElementMock("div"),
          "meter-needle": createElementMock("div"),
          "meter-status-text": createElementMock("span"),
        };
      }
    },
    get innerHTML() {
      return el._innerHTML;
    },
  };
  return el;
}

// Parse all element IDs and classes from index.html
const idMap = new Map();
const idRegex = /id="([^"]+)"([^>]*)/g;
let match;
while ((match = idRegex.exec(html)) !== null) {
  const id = match[1];
  const rest = match[2] || "";
  const el = createElementMock("div", id);
  const clsMatch = /class="([^"]+)"/.exec(rest);
  if (clsMatch) {
    clsMatch[1].split(/\s+/).forEach((c) => el.classList.add(c));
  }
  idMap.set(id, el);
}

const tagRegex = /<([a-z0-9]+)([^>]*)>/gi;
while ((match = tagRegex.exec(html)) !== null) {
  const attrs = match[2];
  const idM = /id="([^"]+)"/.exec(attrs);
  const clsM = /class="([^"]+)"/.exec(attrs);
  if (idM) {
    const el = idMap.get(idM[1]);
    el.tagName = match[1].toUpperCase();
    if (clsM) clsM[1].split(/\s+/).forEach((c) => el.classList.add(c));
  }
}

const windowListeners = {};
const storage = {};
let rafQueue = [];

const sandbox = {
  console,
  Math,
  Date,
  JSON,
  parseInt,
  parseFloat,
  isNaN,
  String,
  Number,
  Array,
  Object,
  Set,
  Map,
  localStorage: {
    getItem: (k) => (k in storage ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); },
  },
  document: {
    getElementById(id) {
      if (!idMap.has(id)) {
        throw new Error(`Missing DOM element in index.html for id="${id}"`);
      }
      return idMap.get(id);
    },
    createElement(tag) {
      return createElementMock(tag);
    },
  },
  window: null,
  requestAnimationFrame(fn) {
    rafQueue.push(fn);
    return rafQueue.length;
  },
};
sandbox.window = sandbox;
sandbox.window.addEventListener = (type, fn) => {
  if (!windowListeners[type]) windowListeners[type] = [];
  windowListeners[type].push(fn);
};
sandbox.window.dispatchEvent = (evt) => {
  if (!evt.preventDefault) evt.preventDefault = () => {};
  (windowListeners[evt.type] || []).forEach((fn) => fn(evt));
};

vm.createContext(sandbox);
["js/audio.js", "js/levels.js", "js/renderer.js", "js/game.js"].forEach((rel) => {
  const code = fs.readFileSync(path.join(root, rel), "utf8");
  vm.runInContext(code, sandbox, { filename: rel });
});

sandbox.window.dispatchEvent({ type: "DOMContentLoaded" });
const game = sandbox.game;
assert(game, "window.game must be initialized");
assert.strictEqual(game.mode, "MENU", "Game starts on MENU");

let simNow = 1000;
function stepFrames(count, dtMs = 16.666) {
  for (let i = 0; i < count; i++) {
    simNow += dtMs;
    const fns = rafQueue.splice(0, rafQueue.length);
    fns.forEach((fn) => fn(simNow));
  }
}

function steerAroundStaticHazards(state) {
  const b = state.bubble;
  const obj = state.level.objects[state.currentObjectIndex];
  const goalX = obj.target.x + obj.target.w / 2;
  const hazards = [
    ...state.level.obstacles,
    ...state.level.platforms.filter((p) => p.type === "ledge"),
  ];
  const blocking = hazards.find(
    (h) =>
      h.y < b.y &&
      b.y - (h.y + h.h) < 75 &&
      b.x + b.radius + 14 > h.x &&
      b.x - b.radius - 14 < h.x + h.w
  );
  if (blocking) {
    const leftClear = blocking.x - b.radius - 26;
    const rightClear = blocking.x + blocking.w + b.radius + 26;
    if (leftClear < 45) return rightClear;
    if (rightClear > 855) return leftClear;
    return Math.abs(b.x - leftClear) <= Math.abs(b.x - rightClear) ? leftClear : rightClear;
  }
  return goalX;
}

// 1. Instructions modal
idMap.get("btn-instructions").click();
assert(!idMap.get("instructions-modal").classList.contains("hidden"), "Instructions modal opens");
idMap.get("btn-close-instructions").click();
assert(idMap.get("instructions-modal").classList.contains("hidden"), "Instructions modal closes");

// 2. Level 1 start, pause, rise, restart
idMap.get("btn-play").click();
assert.strictEqual(game.mode, "PLAYING");
assert.strictEqual(game.state.level.id, 1);
assert.strictEqual(game.state.meters.length, 3);
assert.strictEqual(game.state.impactsRemaining, 5);

sandbox.window.dispatchEvent({ type: "keydown", key: "Escape" });
assert.strictEqual(game.mode, "PAUSED");
idMap.get("btn-resume").click();
assert.strictEqual(game.mode, "PLAYING");

const startY = game.state.bubble.y;
for (const m of game.state.meters) {
  m.value = (m.safeMin + m.safeMax) / 2;
}
stepFrames(60);
assert(game.state.allBalanced, "Meters should be balanced");
assert(game.state.bubble.y < startY - 30, "Bubble rises when balanced");

sandbox.window.dispatchEvent({ type: "keydown", key: "r" });
assert.strictEqual(game.state.bubble.y, game.state.level.objects[0].spawn.y, "R restarts level");

// 3. Collision & pop
const obs = game.state.level.obstacles[0];
for (let hit = 1; hit <= 5; hit++) {
  game.state.bubble.hitCooldown = 0;
  game.state.bubble.x = obs.x + obs.w / 2;
  game.state.bubble.y = obs.y + obs.h / 2;
  stepFrames(1);
  assert.strictEqual(game.state.impactsRemaining, 5 - hit);
}
assert.strictEqual(game.mode, "POPPING");
stepFrames(60);
assert.strictEqual(game.mode, "GAME_OVER");
assert.strictEqual(idMap.get("gameover-title").textContent, "Bubble Popped!");

// 4. Level 1 completion
idMap.get("btn-retry").click();
let safety = 0;
while (game.mode === "PLAYING" && safety < 4000) {
  for (const m of game.state.meters) m.value = (m.safeMin + m.safeMax) / 2;
  game.state.steerTargetX = steerAroundStaticHazards(game.state);
  game.state.elevationControl = 100;
  stepFrames(1);
  safety++;
}
assert.strictEqual(game.mode, "LEVEL_COMPLETE");

// 5. Level 2 keyboard-driven playthrough
idMap.get("btn-next-level").click();
assert.strictEqual(game.mode, "PLAYING");
assert.strictEqual(game.state.level.id, 2);
assert.strictEqual(game.state.meters.length, 4);

safety = 0;
while (game.mode === "PLAYING" && safety < 5000) {
  const s = game.state;
  const b = s.bubble;
  const outCount = s.meters.filter((m) => m.value < m.safeMin || m.value > m.safeMax).length;
  if (outCount >= 2 && s.stabilizerCooldown <= 0 && s.stabilizerTimer <= 0 && s.energy >= s.level.stabilizerCost) {
    sandbox.window.dispatchEvent({ type: "keydown", key: " " });
  }
  let worstIdx = -1;
  let worstMargin = 999;
  s.meters.forEach((m, idx) => {
    const margin = Math.min(m.value - m.safeMin, m.safeMax - m.value);
    if (margin < worstMargin) {
      worstMargin = margin;
      worstIdx = idx;
    }
  });
  sandbox.window.dispatchEvent({ type: "keyup", key: "ArrowLeft" });
  sandbox.window.dispatchEvent({ type: "keyup", key: "ArrowRight" });
  if (worstIdx !== -1 && worstMargin < 6.5 && s.stabilizerTimer <= 0) {
    sandbox.window.dispatchEvent({ type: "keydown", key: String(worstIdx + 1) });
    const m = s.meters[worstIdx];
    const center = (m.safeMin + m.safeMax) / 2;
    sandbox.window.dispatchEvent({ type: "keydown", key: m.value < center ? "ArrowRight" : "ArrowLeft" });
  }
  s.steerTargetX = steerAroundStaticHazards(s);
  const blockerAbove = s.movingBlockers.some(
    (blk) =>
      blk.y + blk.h < b.y &&
      b.y - (blk.y + blk.h) < 70 &&
      b.x + b.radius + 90 > blk.x &&
      b.x - b.radius - 90 < blk.x + blk.w
  );
  s.elevationControl = blockerAbove ? 0 : 100;
  stepFrames(1);
  safety++;
}
assert.strictEqual(game.mode, "LEVEL_COMPLETE");

// 6. Energy exhaustion lose condition
idMap.get("btn-complete-replay").click();
game.state.energy = 0;
game.state.meters[0].value = 5;
stepFrames(100);
assert.strictEqual(game.mode, "GAME_OVER");
assert.strictEqual(idMap.get("gameover-title").textContent, "Energy Exhausted!");

// 7. Verify M mute shortcut, ARIA slider value, and best score persistence
idMap.get("btn-gameover-menu").click();
assert.strictEqual(game.mode, "MENU");
assert(idMap.get("menu-best-1").textContent.startsWith("Best: "), "Menu should show Level 1 best score");
assert(idMap.get("menu-best-2").textContent.startsWith("Best: "), "Menu should show Level 2 best score");

idMap.get("btn-play").click();
assert.strictEqual(idMap.get("elev-track").getAttribute("aria-valuenow"), "65", "Initial ARIA elevation value is 65");
sandbox.window.dispatchEvent({ type: "keydown", key: "m" });
assert.strictEqual(idMap.get("btn-mute").textContent, "🔇", "M key mutes sound");
sandbox.window.dispatchEvent({ type: "keydown", key: "m" });
assert.strictEqual(idMap.get("btn-mute").textContent, "🔊", "M key unmutes sound");

console.log("ALL_GAME_TESTS_PASSED");
