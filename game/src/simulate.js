// Simulation: the Matter engine, the yard's static ground, the wrecking
// ball and quake, and the test clock. Build mode never steps the engine;
// test mode steps it at a fixed 60 Hz and watches the challenge score.

export function createSim() {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  // More solver iterations keep welded joints rigid under load.
  engine.constraintIterations = 10;
  engine.positionIterations = 10;
  engine.velocityIterations = 8;
  const world = engine.world;
  return {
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
  };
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

export function spawnCrate(sim, challenge) {
  const c = challenge.crate;
  const crate = Matter.Bodies.rectangle(c.x, c.y, challenge.crateSize, challenge.crateSize, {
    density: 0.002, friction: 0.35, restitution: 0.1, label: 'crate',
  });
  Matter.Composite.add(sim.world, crate);
  sim.crate = crate;
  Matter.Body.setVelocity(crate, { x: 3.5, y: 0 });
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
  }
  if (sim.crate) { Matter.Composite.remove(sim.world, sim.crate); sim.crate = null; }
  if (sim.ball) { Matter.Composite.remove(sim.world, sim.ball); sim.ball = null; }
  if (sim.ballChain) { Matter.Composite.remove(sim.world, sim.ballChain); sim.ballChain = null; }
  sim.particles.length = 0;
  sim.result = null;
  sim.testTime = 0;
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
      r: 2 + Math.random() * 4, life: 0.5 + Math.random() * 0.5,
      color: Math.random() < 0.5 ? '#c9a06a' : '#d8c49a',
    });
  }
}
