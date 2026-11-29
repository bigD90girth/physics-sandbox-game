// Simulation: the Matter engine, the yard's static ground, the wrecking
// ball and quake, and the test clock. Build mode never steps the engine;
// test mode steps it at a fixed 60 Hz and watches the challenge score.

import { weldTo, touchingBodies } from './parts.js';

export function createSim() {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  // More solver iterations keep welded joints rigid under load.
  engine.constraintIterations = 10;
  engine.positionIterations = 10;
  engine.velocityIterations = 8;
  const world = engine.world;
  const sim = {
    engine, world,
    placed: [],        // { body, def, home:{x,y,angle}, alive }
    welds: [],
    crate: null,
    ball: null,
    ballChain: null,
    particles: [],     // dust puffs and debris sparks
    testing: false,
    testTime: 0,
    quakeTime: 0,
    result: null,
    spent: 0,
    challengeKey: null,
    dominoes: [],      // { body, home } — the yard's own chain pieces
    shelfBall: null,
    shelfBallHome: null,
    breaksLeft: 16,    // welds the wrecking ball may still snap this test
  };
  // Tower only: a hard hit snaps the welds holding the part it struck,
  // so a tower hit by the wrecking ball sheds pieces and collapses in
  // stages instead of standing as one rigid pyramid. Only wood joints
  // snap — steel is strong, so a steel tower holds and a wood tower
  // comes down, which is the choice the player makes. The break budget
  // (8 welds a test) keeps the damage to the top the ball reaches.
  Matter.Events.on(engine, 'collisionStart', (e) => {
    if (!sim.testing || sim.challengeKey !== 'tower' || sim.breaksLeft <= 0) return;
    for (const pair of e.pairs) {
      if (sim.breaksLeft <= 0) return;
      const a = pair.bodyA, b = pair.bodyB;
      const rel = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      const wreckerHit = a.label === 'wrecker' || b.label === 'wrecker';
      if ((wreckerHit && rel > 4.5) || rel > 9) {
        const hit = [a, b].filter((bd) => sim.placed.some((p) => p.body === bd));
        for (const bd of hit) {
          const rec = sim.placed.find((p) => p.body === bd);
          if (rec && sim.testTime - (rec.breakAt || -9) < 0.3) continue;
          if (rec) rec.breakAt = sim.testTime;
          // A hard hit snaps every weld holding the part it struck, so
          // the part comes free and the tower sheds it. A beam held by
          // four welds that loses two is still held — the collapse
          // would never read. The budget (16 welds a test) and the
          // per-part cooldown keep the damage to the top the ball reaches.
          let broke = false;
          for (let i = sim.welds.length - 1; i >= 0; i--) {
            const w = sim.welds[i];
            if (w.label !== 'weld') continue;
            if (w.bodyA !== bd && w.bodyB !== bd) continue;
            // Steel joints hold; only a weld with a wood side snaps.
            if (w.bodyA.label !== 'wood' && w.bodyB.label !== 'wood') continue;
            Matter.Composite.remove(sim.world, w);
            sim.welds.splice(i, 1);
            sim.breaksLeft--;
            broke = true;
            spawnDust(sim, bd.position.x, bd.position.y, 5);
            if (sim.breaksLeft <= 0) break;
          }
          if (broke) {
            // Freed parts must collide again: while welded they shared a
            // negative collision group that switched their collisions off.
            bd.collisionFilter.group = 0;
          }
        }
      }
    }
  });
  return sim;
}

// Static yard for a challenge: ground slabs (with a gap where the
// challenge says so), side walls, and anchor blocks to build from.
export function buildYard(sim, challenge) {
  const W = 1280, GROUND_Y = 640;
  const add = (body) => { Matter.Composite.add(sim.world, body); return body; };
  const ground = (x, y, w, h) => add(Matter.Bodies.rectangle(x, y, w, h, {
    isStatic: true, friction: 0.9, label: 'ground',
  }));
  if (challenge.gap) {
    const g = challenge.gap;
    ground((g.x0) / 2, GROUND_Y + 40, g.x0, 80);                 // left cliff
    ground((g.x1 + W) / 2, GROUND_Y + 40, W - g.x1, 80);         // right cliff
  } else {
    ground(W / 2, GROUND_Y + 40, W, 80);
  }
  ground(-20, 360, 40, 720);   // left wall
  ground(W + 20, 360, 40, 720); // right wall
  if (challenge.anchors) {
    for (const a of challenge.anchors) {
      add(Matter.Bodies.rectangle(a.x, a.y, a.w, a.h, {
        isStatic: true, friction: 0.8, label: 'anchor',
      }));
    }
  }
  if (challenge.pad) {
    add(Matter.Bodies.rectangle(challenge.pad.x, challenge.pad.y + 30, challenge.pad.w, 60, {
      isStatic: true, friction: 0.9, label: 'pad',
    }));
  }
  sim.challengeKey = challenge.key;
  // Domino yard: the chain pieces and the ball past the row are the
  // yard's own scenery — dynamic bodies that wait for the player's
  // trigger, then topple. They are not placed parts (no budget, no welds
  // of their own) and resetPlaced puts them back upright.
  if (challenge.dominoes) {
    sim.dominoes = [];
    for (const d of challenge.dominoes) {
      const dom = Matter.Bodies.rectangle(d.x, d.y, 16, 40, {
        density: 0.0008, friction: 0.6, restitution: 0.05, label: 'domino',
      });
      add(dom);
      sim.dominoes.push({ body: dom, home: { x: d.x, y: d.y, angle: 0 } });
    }
    if (challenge.shelf) {
      const s = challenge.shelf;
      add(Matter.Bodies.rectangle(s.x, s.y, s.w, s.h, {
        isStatic: true, friction: 0.6, label: 'shelf',
      }));
    }
    const sb = challenge.shelfBall;
    const ball = Matter.Bodies.circle(sb.x, sb.y, 18, {
      density: 0.0015, friction: 0.4, restitution: 0.75, label: 'ball',
    });
    add(ball);
    sim.shelfBall = ball;
    sim.shelfBallHome = { x: sb.x, y: sb.y };
  }
}

// Hang the wrecking ball from the crane pivot; returns the ball body.
export function hangWreckingBall(sim, challenge) {
  const pivot = challenge.crane;
  const ball = Matter.Bodies.circle(pivot.x - 260, 300, challenge.ballR, {
    density: 0.02, friction: 0.4, restitution: 0.2, label: 'wrecker',
  });
  const chain = Matter.Constraint.create({
    pointA: { x: pivot.x, y: pivot.y },
    bodyB: ball, pointB: { x: 0, y: 0 },
    stiffness: 1, length: 340,
  });
  Matter.Composite.add(sim.world, [ball, chain]);
  sim.ball = ball;
  sim.ballChain = chain;
  Matter.Body.setVelocity(ball, { x: 6, y: 0 });
  return ball;
}

export function spawnCrate(sim, challenge, vx = 3.5) {
  const c = challenge.crate;
  const crate = Matter.Bodies.rectangle(c.x, c.y, challenge.crateSize, challenge.crateSize, {
    density: 0.002, friction: 0.35, restitution: 0.1, label: 'crate',
  });
  Matter.Composite.add(sim.world, crate);
  sim.crate = crate;
  Matter.Body.setVelocity(crate, { x: vx, y: 0 });
  return crate;
}

// Freeze every placed part where it stands (build mode) or let it go (test).
export function setPlacedStatic(sim, frozen) {
  for (const p of sim.placed) Matter.Body.setStatic(p.body, frozen);
}

export function resetPlaced(sim) {
  for (const p of sim.placed) {
    Matter.Body.setPosition(p.body, { x: p.home.x, y: p.home.y });
    Matter.Body.setAngle(p.body, p.home.angle);
    Matter.Body.setVelocity(p.body, { x: 0, y: 0 });
    Matter.Body.setAngularVelocity(p.body, 0);
    p.alive = true;
    p.breakAt = undefined;
  }
  // Rebuild the welds: a break removes its constraints for good, so
  // without this a second test would run on an unwelded stack. Strip
  // every 'weld' constraint (pins and rope links stay as the player
  // made them), reset the collision groups the welds had merged, then
  // re-weld every pair of parts whose bounds touch — the same rule
  // placement uses, so the build comes back exactly as placed.
  for (let i = sim.welds.length - 1; i >= 0; i--) {
    if (sim.welds[i].label === 'weld') {
      Matter.Composite.remove(sim.world, sim.welds[i]);
      sim.welds.splice(i, 1);
    }
  }
  for (const p of sim.placed) p.body.collisionFilter.group = 0;
  const done = new Set();
  sim.placed.forEach((p, i) => {
    for (const other of touchingBodies(sim.world, p.body)) {
      const j = sim.placed.findIndex((q) => q.body === other);
      if (j >= 0) {
        if (j <= i) continue;
        const key = `${i}:${j}`;
        if (done.has(key)) continue;
        done.add(key);
        weldTo(sim.world, sim.welds, p.body, other);
      } else if (other.label === 'anchor') {
        // Anchors are yard scenery, not placed parts: weld to each one
        // once per part, or bridges would lose their cliff joints.
        const key = `${i}:anchor:${other.id}`;
        if (done.has(key)) continue;
        done.add(key);
        weldTo(sim.world, sim.welds, p.body, other);
      }
    }
  });
  if (sim.crate) { Matter.Composite.remove(sim.world, sim.crate); sim.crate = null; }
  if (sim.ball) { Matter.Composite.remove(sim.world, sim.ball); sim.ball = null; }
  if (sim.ballChain) { Matter.Composite.remove(sim.world, sim.ballChain); sim.ballChain = null; }
  for (const d of sim.dominoes) {
    Matter.Body.setPosition(d.body, { x: d.home.x, y: d.home.y });
    Matter.Body.setAngle(d.body, d.home.angle);
    Matter.Body.setVelocity(d.body, { x: 0, y: 0 });
    Matter.Body.setAngularVelocity(d.body, 0);
  }
  if (sim.shelfBall && sim.shelfBallHome) {
    Matter.Body.setPosition(sim.shelfBall, { x: sim.shelfBallHome.x, y: sim.shelfBallHome.y });
    Matter.Body.setVelocity(sim.shelfBall, { x: 0, y: 0 });
    Matter.Body.setAngularVelocity(sim.shelfBall, 0);
  }
  sim.particles.length = 0;
  sim.result = null;
  sim.testTime = 0;
  sim.breaksLeft = 16;
}

export function clearPlaced(sim) {
  for (const p of sim.placed) Matter.Composite.remove(sim.world, p.body);
  for (const w of sim.welds) Matter.Composite.remove(sim.world, w);
  sim.placed.length = 0;
  sim.welds.length = 0;
  sim.spent = 0;
  resetPlaced(sim);
}

// One fixed step; dust puffs spawn where bodies hit hard.
export function stepSim(sim, dt = 1000 / 60) {
  if (sim.quakeTime > 0) {
    sim.quakeTime -= dt / 1000;
    for (const b of Matter.Composite.allBodies(sim.world)) {
      if (!b.isStatic) Matter.Body.applyForce(b, b.position, { x: (Math.random() - 0.5) * 0.02 * b.mass, y: 0 });
    }
  }
  const before = sim.placed.map((p) => ({ p, v: Math.hypot(p.body.velocity.x, p.body.velocity.y) }));
  Matter.Engine.update(sim.engine, dt);
  if (sim.testing) sim.testTime += dt / 1000;
  for (const { p, v } of before) {
    const nv = Math.hypot(p.body.velocity.x, p.body.velocity.y);
    if (nv - v > 6 && p.body.position.y > 500) {
      spawnDust(sim, p.body.position.x, p.body.position.y, 6);
    }
    if (p.body.position.y > 780) p.alive = false;
  }
  for (let i = sim.particles.length - 1; i >= 0; i--) {
    const pt = sim.particles[i];
    pt.life -= dt / 1000;
    pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.12;
    if (pt.life <= 0) sim.particles.splice(i, 1);
  }
}

export function spawnDust(sim, x, y, n = 8) {
  for (let i = 0; i < n; i++) {
    sim.particles.push({
      x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 2.2,
      r: 2 + Math.random() * 4, life: 1.2 + Math.random() * 0.8,
      color: Math.random() < 0.5 ? '#c9a06a' : '#d8c49a',
    });
  }
}
