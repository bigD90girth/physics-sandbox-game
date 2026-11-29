// Tools: the build toolbar — picking a part, snapping it to the grid,
// welding it to what it touches, ropes in two clicks, and deleting.
// Placement only runs in build mode; the budget caps what can be placed.

import { PARTS, PART_ORDER, weldTo, touchingBodies } from './parts.js';

export const GRID = 20;

export function snap(v) {
  return Math.round(v / GRID) * GRID;
}

export function createTools(sim, onChange) {
  return {
    sim,
    selected: 'wood',
    ropeStart: null,      // { body, x, y } after the first rope click
    mouse: { x: 640, y: 300 },
    onChange,
  };
}

export function selectPart(tools, key) {
  tools.selected = key;
  tools.ropeStart = null;
  tools.onChange();
}

// Place the selected part at a canvas point. Returns a message for the hint line.
export function placeAt(tools, x, y) {
  const sim = tools.sim;
  if (sim.testing) return 'Stop the test to build.';
  const key = tools.selected;
  const def = PARTS[key];
  if (key === 'rope') return placeRope(tools, x, y);
  if (key === 'pin') return placePin(tools, x, y);
  if (sim.spent + def.cost > tools.budget) return 'Not enough budget — delete something first.';
  const px = snap(x), py = snap(y);
  const body = def.body(px, py, 0);
  Matter.Composite.add(sim.world, body);
  Matter.Body.setStatic(body, true);
  const rec = { body, def, home: { x: px, y: py, angle: 0 }, alive: true };
  sim.placed.push(rec);
  sim.spent += def.cost;
  // Weld to anything it touches, so structures hold together.
  for (const other of touchingBodies(sim.world, body)) {
    weldTo(sim.world, sim.welds, body, other);
  }
  tools.onChange();
  return `${def.label} placed — ${def.cost} budget.`;
}

// Pin: no body of its own — one revolute joint between the two parts
// under the click point, so they can swing around the pin. A pin
// replaces a rigid weld: if the two parts were welded where they touch,
// those welds are removed, or the joint could never turn — a beam pinned
// to a fulcrum becomes a lever, not a rigid cross.
export function placePin(tools, x, y) {
  const sim = tools.sim;
  if (sim.spent + PARTS.pin.cost > tools.budget) return 'Not enough budget — delete something first.';
  const hits = Matter.Query.point(Matter.Composite.allBodies(sim.world), { x, y })
    .filter((b) => sim.placed.some((p) => p.body === b));
  if (hits.length < 2) return 'Pin: click where two parts overlap.';
  const [a, b] = hits;
  const joint = Matter.Constraint.create({
    bodyA: a, pointA: { x: x - a.position.x, y: y - a.position.y },
    bodyB: b, pointB: { x: x - b.position.x, y: y - b.position.y },
    stiffness: 1, length: 0,
  });
  joint.label = 'pin';
  Matter.Composite.add(sim.world, joint);
  sim.welds.push(joint);
  for (let i = sim.welds.length - 1; i >= 0; i--) {
    const w = sim.welds[i];
    if (w.label !== 'weld') continue;
    if ((w.bodyA === a && w.bodyB === b) || (w.bodyA === b && w.bodyB === a)) {
      Matter.Composite.remove(sim.world, w);
      sim.welds.splice(i, 1);
    }
  }
  // Freed from the weld, the two parts collide again.
  a.collisionFilter.group = 0;
  b.collisionFilter.group = 0;
  sim.spent += PARTS.pin.cost;
  tools.onChange();
  return 'Hinge pin placed — those two parts now swing together.';
}

// Rope: first click picks an anchor body, second click spans a chain of
// small links between the two anchor points.
export function placeRope(tools, x, y) {
  const sim = tools.sim;
  if (sim.spent + PARTS.rope.cost > tools.budget) return 'Not enough budget — delete something first.';
  const hit = bodyAt(sim, x, y);
  if (!tools.ropeStart) {
    if (!hit) return 'Rope: click a part to anchor the first end.';
    tools.ropeStart = { body: hit, x, y };
    tools.onChange();
    return 'Rope anchored — click a second part for the other end.';
  }
  const start = tools.ropeStart;
  tools.ropeStart = null;
  if (!hit || hit === start.body) return 'Rope cancelled — click two different parts.';
  const links = 5;
  let prev = start.body;
  let prevPoint = { x: start.x - start.body.position.x, y: start.y - start.body.position.y };
  for (let i = 1; i <= links; i++) {
    const t = i / (links + 1);
    const lx = start.x + (x - start.x) * t;
    const ly = start.y + (y - start.y) * t;
    const link = Matter.Bodies.circle(lx, ly, 4, {
      density: 0.0005, friction: 0.3, label: 'rope-link', collisionFilter: { group: -1 },
    });
    Matter.Composite.add(sim.world, link);
    Matter.Body.setStatic(link, true);
    const c = Matter.Constraint.create({
      bodyA: prev, pointA: prevPoint, bodyB: link, pointB: { x: 0, y: 0 },
      stiffness: 1, length: 0,
    });
    c.label = 'rope-link';
    Matter.Composite.add(sim.world, c);
    sim.welds.push(c);
    prev = link;
    prevPoint = { x: 0, y: 0 };
  }
  const end = Matter.Constraint.create({
    bodyA: prev, pointA: { x: 0, y: 0 }, bodyB: hit,
    pointB: { x: x - hit.position.x, y: y - hit.position.y },
    stiffness: 1, length: 0,
  });
  end.label = 'rope-link';
  Matter.Composite.add(sim.world, end);
  sim.welds.push(end);
  sim.spent += PARTS.rope.cost;
  tools.onChange();
  return 'Rope strung.';
}

// Delete the topmost placed part under a canvas point, refunding its cost.
export function deleteAt(tools, x, y) {
  const sim = tools.sim;
  if (sim.testing) return 'Stop the test to delete.';
  const hit = bodyAt(sim, x, y);
  if (!hit) return '';
  const idx = sim.placed.findIndex((p) => p.body === hit);
  if (idx < 0) return '';
  const rec = sim.placed[idx];
  Matter.Composite.remove(sim.world, rec.body);
  // Drop every joint that held this part, or it would pull ghosts.
  for (let i = sim.welds.length - 1; i >= 0; i--) {
    const w = sim.welds[i];
    if (w.bodyA === rec.body || w.bodyB === rec.body) {
      Matter.Composite.remove(sim.world, w);
      sim.welds.splice(i, 1);
    }
  }
  sim.placed.splice(idx, 1);
  sim.spent = Math.max(0, sim.spent - rec.def.cost);
  tools.onChange();
  return `${rec.def.label} removed — refunded ${rec.def.cost}.`;
}

export function bodyAt(sim, x, y) {
  const bodies = Matter.Query.point(Matter.Composite.allBodies(sim.world), { x, y });
  const placed = bodies.filter((b) => sim.placed.some((p) => p.body === b));
  return placed.length ? placed[placed.length - 1] : null;
}

export function ghostFor(tools) {
  if (tools.sim.testing) return null;
  const def = PARTS[tools.selected];
  if (!def || def.kind === 'rope') return null;
  return { def, x: snap(tools.mouse.x), y: snap(tools.mouse.y), angle: 0 };
}

export { PART_ORDER };
