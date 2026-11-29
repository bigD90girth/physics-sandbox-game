// Part catalogue: every piece the player can place in the yard.
// Each entry knows its cost, its Matter body shape and how it looks.
// Wood is light and cheap, steel is heavy and strong, wheels roll,
// balls bounce, blocks are dead weight, pins join two parts in place.

export const PARTS = {
  wood: {
    key: 'wood', label: 'Wood', cost: 8, color: '#b07a3e', dark: '#7d5527',
    w: 120, h: 16, kind: 'beam',
    body(x, y, angle) {
      return Matter.Bodies.rectangle(x, y, this.w, this.h, {
        angle, density: 0.0012, friction: 0.6, restitution: 0.05,
        label: 'wood', render: { fillStyle: this.color },
      });
    },
  },
  steel: {
    key: 'steel', label: 'Steel', cost: 14, color: '#8d99a8', dark: '#5b6673',
    w: 120, h: 16, kind: 'beam',
    body(x, y, angle) {
      return Matter.Bodies.rectangle(x, y, this.w, this.h, {
        angle, density: 0.003, friction: 0.45, restitution: 0.08,
        label: 'steel', render: { fillStyle: this.color },
      });
    },
  },
  wheel: {
    key: 'wheel', label: 'Wheel', cost: 10, color: '#2e2a26', dark: '#171412',
    r: 22, kind: 'wheel',
    body(x, y, angle) {
      return Matter.Bodies.circle(x, y, this.r, {
        angle, density: 0.001, friction: 0.9, frictionStatic: 0.8, restitution: 0.2,
        label: 'wheel', render: { fillStyle: this.color },
      });
    },
  },
  ball: {
    key: 'ball', label: 'Ball', cost: 6, color: '#c94f2e', dark: '#8f3418',
    r: 18, kind: 'ball',
    body(x, y, angle) {
      return Matter.Bodies.circle(x, y, this.r, {
        angle, density: 0.0015, friction: 0.4, restitution: 0.75,
        label: 'ball', render: { fillStyle: this.color },
      });
    },
  },
  block: {
    key: 'block', label: 'Block', cost: 8, color: '#6f6a5e', dark: '#4a463d',
    w: 42, h: 42, kind: 'block',
    body(x, y, angle) {
      return Matter.Bodies.rectangle(x, y, this.w, this.h, {
        angle, density: 0.004, friction: 0.7, restitution: 0.05,
        label: 'block', render: { fillStyle: this.color },
      });
    },
  },
  pin: {
    key: 'pin', label: 'Pin', cost: 4, color: '#ffd76a', dark: '#c98f2e',
    r: 7, kind: 'pin',
    body(x, y, angle) {
      return Matter.Bodies.circle(x, y, this.r, {
        angle, density: 0.002, friction: 0.5, restitution: 0.1,
        label: 'pin', render: { fillStyle: this.color },
      });
    },
  },
  rope: {
    key: 'rope', label: 'Rope', cost: 5, color: '#d8c49a', dark: '#a68d5f',
    kind: 'rope',
  },
};

export const PART_ORDER = ['wood', 'steel', 'wheel', 'ball', 'block', 'pin', 'rope'];

// A weld is a stiff zero-length constraint joining two bodies where they touch.
export function weldBodies(bodyA, pointA, bodyB, pointB) {
  return Matter.Constraint.create({
    bodyA, pointA, bodyB, pointB,
    stiffness: 1, damping: 0.1, length: 0,
  });
}

// Bodies joined by a weld must not collide with each other: parts are
// placed overlapping on purpose (so they touch and weld), and the
// collision solver would shove overlapping parts apart on test start.
// A shared negative collision group switches those collisions off.
let nextGroup = -1;
export function shareGroup(world, body, other) {
  const gA = body.collisionFilter.group;
  const gB = other.collisionFilter.group;
  if (gA !== 0 && gA === gB) return;
  const target = gA !== 0 ? gA : (gB !== 0 ? gB : nextGroup--);
  for (const b of Matter.Composite.allBodies(world)) {
    if (b === body || b === other ||
        (gA !== 0 && b.collisionFilter.group === gA) ||
        (gB !== 0 && b.collisionFilter.group === gB)) {
      b.collisionFilter.group = target;
    }
  }
}

// Join two bodies where they touch. Beams and blocks get two constraints
// (a rigid joint — one point alone would let them pivot); a wheel gets a
// single axle constraint at its centre so it can still spin.
export function weldTo(world, welds, body, other) {
  if (body.label === 'wheel' || other.label === 'wheel') {
    const wheel = body.label === 'wheel' ? body : other;
    const fixed = wheel === body ? other : body;
    // Axle: anchor at the wheel centre itself, so the constraint starts at
    // rest length instead of yanking the wheel up into the frame on test
    // start (clamping to the frame's bounds put the anchor ~30 px above
    // the wheel centre). Only the horizontal anchor stays clamped inside
    // the frame, so a side-placed wheel cannot lever the frame over.
    const cx = Math.max(fixed.bounds.min.x, Math.min(fixed.bounds.max.x, wheel.position.x));
    const cy = wheel.position.y;
    const w = Matter.Constraint.create({
      bodyA: wheel, pointA: { x: 0, y: 0 },
      bodyB: fixed,
      pointB: { x: cx - fixed.position.x, y: cy - fixed.position.y },
      stiffness: 1, length: 0,
    });
    Matter.Composite.add(world, w);
    welds.push(w);
    shareGroup(world, body, other);
    return;
  }
  // Two points inside the contact zone between the bodies, so the joint
  // resists rotation and stays rigid. The zone is the overlap of the two
  // bodies' bounds (each grown a little, so near-touching parts join too);
  // the points sit along its longer axis, a quarter in from each end.
  const pad = 5;
  const zx0 = Math.max(body.bounds.min.x - pad, other.bounds.min.x - pad);
  const zx1 = Math.min(body.bounds.max.x + pad, other.bounds.max.x + pad);
  const zy0 = Math.max(body.bounds.min.y - pad, other.bounds.min.y - pad);
  const zy1 = Math.min(body.bounds.max.y + pad, other.bounds.max.y + pad);
  const zw = Math.max(0, zx1 - zx0), zh = Math.max(0, zy1 - zy0);
  const pts = [];
  if (zw >= zh && zw > 4) {
    const my = (zy0 + zy1) / 2;
    pts.push({ x: zx0 + zw * 0.25, y: my }, { x: zx0 + zw * 0.75, y: my });
  } else if (zh > 4) {
    const mx = (zx0 + zx1) / 2;
    pts.push({ x: mx, y: zy0 + zh * 0.25 }, { x: mx, y: zy0 + zh * 0.75 });
  } else {
    const mx = (zx0 + zx1) / 2, my = (zy0 + zy1) / 2;
    pts.push({ x: mx, y: my });
  }
  for (const p of pts) {
    const w = Matter.Constraint.create({
      bodyA: body, pointA: { x: p.x - body.position.x, y: p.y - body.position.y },
      bodyB: other, pointB: { x: p.x - other.position.x, y: p.y - other.position.y },
      stiffness: 1, damping: 0.1, length: 0,
    });
    Matter.Composite.add(world, w);
    welds.push(w);
  }
  shareGroup(world, body, other);
}

// Find bodies whose bounds come within `gap` px of the new body's bounds.
export function touchingBodies(world, body, gap = 10) {
  const out = [];
  for (const other of Matter.Composite.allBodies(world)) {
    if (other === body) continue;
    // Static scenery (ground, walls, pad) never welds; anchors and placed
    // parts do. A part must join what it touches — skipping every static
    // body left assemblies with no joints at all, so vehicles fell apart
    // on test start.
    if (other.isStatic && (other.label === 'ground' || other.label === 'pad')) continue;
    const a = body.bounds, b = other.bounds;
    if (a.max.x + gap >= b.min.x && a.min.x - gap <= b.max.x &&
        a.max.y + gap >= b.min.y && a.min.y - gap <= b.max.y) {
      out.push(other);
    }
  }
  return out;
}
