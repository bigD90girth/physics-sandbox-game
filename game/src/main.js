// Main: wires the yard together — challenge tabs, toolbar, mouse and
// keyboard, the build/test loop, scoring and the screenshot scenes.

import { PARTS, PART_ORDER } from './parts.js';
import { CHALLENGES, CHALLENGE_ORDER } from './challenges.js';
import { createSim, buildYard, hangWreckingBall, spawnCrate, setPlacedStatic, resetPlaced, clearPlaced, stepSim, spawnDust } from './simulate.js';
import { drawScene } from './render.js';
import { createTools, selectPart, placeAt, deleteAt, ghostFor, snap } from './tools.js';
import { sfxPlace, sfxDelete, sfxThud, sfxWin, sfxLose } from './audio.js';
import { SHOTS } from './shots.js';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const tabsEl = document.getElementById('tabs');
const partsEl = document.getElementById('parts');
const budgetEl = document.getElementById('bnum');
const bfillEl = document.getElementById('bfill');
const goalEl = document.getElementById('goaltext');
const testBtn = document.getElementById('testBtn');
const quakeBtn = document.getElementById('quakeBtn');
const resetBtn = document.getElementById('resetBtn');
const bannerEl = document.getElementById('banner');
const hintEl = document.getElementById('hint');

const game = {
  sim: null,
  challenge: CHALLENGES.bridge,
  tools: null,
  freezeShot: false,
  scored: false,
  cloudDrift: 0,
};

function newSim() {
  game.sim = createSim();
  buildYard(game.sim, game.challenge);
  game.tools = createTools(game.sim, updateUI);
  game.tools.budget = game.challenge.budget;
  game.freezeShot = false;
  game.scored = false;
}

function switchChallenge(key) {
  if (game.sim && game.sim.testing) stopTest();
  game.challenge = CHALLENGES[key];
  newSim();
  bannerEl.style.display = 'none';
  updateUI();
}

export function startTest() {
  const sim = game.sim;
  if (sim.testing) return;
  setPlacedStatic(sim, false);
  sim.testing = true;
  sim.testTime = 0;
  game.scored = false;
  if (game.challenge.key === 'bridge') spawnCrate(sim, game.challenge, 0);
  if (game.challenge.key === 'catapult') spawnCrate(sim, game.challenge, 0);
  if (game.challenge.key === 'tower') hangWreckingBall(sim, game.challenge);
  if (game.challenge.key === 'free') hangWreckingBall(sim, { crane: { x: 640, y: 120 }, ballR: 36 });
  if (game.challenge.key === 'vehicle') {
    // Gentle launch: the kick only starts the roll, the wheel motors do
    // the driving. The old hard kick (10, -3) tore the axles on test start.
    for (const p of sim.placed) Matter.Body.setVelocity(p.body, { x: 6, y: -1.5 });
  }
  testBtn.textContent = 'STOP';
  testBtn.classList.add('test-on');
  updateUI();
}

function stopTest() {
  const sim = game.sim;
  resetPlaced(sim);
  setPlacedStatic(sim, true);
  sim.testing = false;
  bannerEl.style.display = 'none';
  testBtn.textContent = 'TEST IT \u25B6';
  testBtn.classList.remove('test-on');
  updateUI();
}

export function showResult(res) {
  const big = document.getElementById('bBig');
  const stars = document.getElementById('bStars');
  const sub = document.getElementById('bSub');
  big.textContent = res.held ? 'HELD!' : 'COLLAPSED!';
  big.style.color = res.held ? '#7ec850' : '#ff8a70';
  stars.textContent = res.held ? '\u2605'.repeat(res.stars) + '\u2606'.repeat(3 - res.stars) : '';
  sub.textContent = res.note;
  bannerEl.style.display = 'block';
  if (res.held) sfxWin(); else sfxLose();
}

function updateUI() {
  const ch = game.challenge;
  goalEl.textContent = ch.goal;
  budgetEl.textContent = `${game.sim.spent} / ${ch.budget}`;
  bfillEl.style.width = `${Math.max(0, 100 - (game.sim.spent / ch.budget) * 100)}%`;
  bfillEl.style.background = game.sim.spent > ch.budget * 0.85 ? '#e05a3a' : '#7ec850';
  for (const el of tabsEl.children) el.classList.toggle('on', el.dataset.key === ch.key);
  for (const el of partsEl.children) el.classList.toggle('on', el.dataset.key === game.tools.selected);
}

// ---- toolbar ----
for (const key of CHALLENGE_ORDER) {
  const ch = CHALLENGES[key];
  const b = document.createElement('button');
  b.className = 'tab';
  b.textContent = ch.tab;
  b.dataset.key = key;
  b.onclick = () => switchChallenge(key);
  tabsEl.appendChild(b);
}
for (const key of PART_ORDER) {
  const def = PARTS[key];
  const b = document.createElement('button');
  b.className = 'pbtn';
  b.dataset.key = key;
  // Ten parts now fill the bar, so the cost lives in the hint line on
  // selection instead of on every button.
  b.innerHTML = `<span class="sw" style="background:${def.color}"></span>${def.label}`;
  b.onclick = () => { selectPart(game.tools, key); hintEl.textContent = `${def.label} selected (${def.cost} budget) — click the yard to place it.`; };
  partsEl.appendChild(b);
}
const delBtn = document.createElement('button');
delBtn.className = 'pbtn';
delBtn.dataset.key = 'delete';
delBtn.textContent = 'Delete';
delBtn.onclick = () => { selectPart(game.tools, 'delete'); hintEl.textContent = 'Delete mode — click a part to remove it.'; };
partsEl.appendChild(delBtn);

testBtn.onclick = () => { if (game.sim.testing) stopTest(); else startTest(); };
resetBtn.onclick = () => { if (game.sim.testing) stopTest(); clearPlaced(game.sim); bannerEl.style.display = 'none'; updateUI(); };
quakeBtn.onclick = () => { game.sim.quakeTime = 1.5; sfxThud(); };
document.getElementById('bEdit').onclick = () => stopTest();
document.getElementById('bRetry').onclick = () => { stopTest(); };

// ---- mouse + keyboard ----
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (1280 / r.width), y: (e.clientY - r.top) * (720 / r.height) };
}
cv.addEventListener('mousemove', (e) => { game.tools.mouse = canvasPos(e); });
cv.addEventListener('click', (e) => {
  const p = canvasPos(e);
  if (game.tools.selected === 'delete') {
    const msg = deleteAt(game.tools, p.x, p.y);
    if (msg) { sfxDelete(); hintEl.textContent = msg; }
    return;
  }
  const msg = placeAt(game.tools, p.x, p.y);
  if (msg) { hintEl.textContent = msg; if (!msg.startsWith('Not enough') && !msg.startsWith('Rope:')) sfxPlace(); }
});
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  // Keys 1-9 pick parts 1-9, 0 picks part 10; Del deletes.
  if (k >= '1' && k <= '9') selectPart(game.tools, PART_ORDER[Number(k) - 1]);
  else if (k === '0') selectPart(game.tools, PART_ORDER[9]);
  else if (k === 't') { if (game.sim.testing) stopTest(); else startTest(); }
  else if (k === 'b') { if (game.sim.testing) stopTest(); }
  else if (k === 'r') { if (game.sim.testing) stopTest(); clearPlaced(game.sim); updateUI(); }
  else if (k === 'q') { game.sim.quakeTime = 1.5; }
  else if (k === 'delete' || k === 'backspace') {
    const msg = deleteAt(game.tools, game.tools.mouse.x, game.tools.mouse.y);
    if (msg) hintEl.textContent = msg;
  }
});

// ---- game loop ----
let last = performance.now();
function frame(now) {
  const sim = game.sim;
  game.cloudDrift = (now / 1000) % 400;
  if (!game.freezeShot && sim.testing) {
    stepSim(sim);
    // Vehicle motors: keep the wheels driving while testing. 0.01 keeps
    // the drive strong enough to cross without outrunning the axles
    // (0.02 was ~20x gravity on each wheel and dragged them off the frame).
    if (game.challenge.key === 'vehicle') {
      for (const p of sim.placed) {
        if (p.def.key === 'wheel') {
          Matter.Body.applyForce(p.body, p.body.position, { x: 0.01 * p.body.mass, y: 0 });
        }
      }
    }
    // Motor wheels spin themselves while testing: ramp up to a steady
    // 0.45 rad/step, so a motor welded to a frame drives it forward.
    for (const p of sim.placed) {
      if (p.def.key === 'motor') {
        Matter.Body.setAngularVelocity(p.body,
          Math.min(p.body.angularVelocity + 0.03, 0.45));
      }
    }
    const ch = game.challenge;
    if (ch.testSeconds > 0 && !game.scored && sim.testTime >= ch.testSeconds) {
      game.scored = true;
      const res = ch.score(sim, sim.testTime, sim.spent);
      showResult(res);
    }
  }
  drawScene(ctx, sim, game.challenge, {
    ghost: ghostFor(game.tools),
    ropeStart: game.tools.ropeStart,
    mouse: game.tools.mouse,
    cloudDrift: game.cloudDrift,
  });
  requestAnimationFrame(frame);
}

// ---- boot ----
game.startTest = startTest;
game.showResult = showResult;
newSim();
updateUI();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot && SHOTS[shot]) {
  const want = { cover: 'tower', vehicle: 'vehicle', bridge: 'bridge', domino: 'domino' }[shot];
  if (want !== game.challenge.key) switchChallenge(want);
  SHOTS[shot](game);
  updateUI();
}
requestAnimationFrame(frame);
