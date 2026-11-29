// Challenges: goals beyond free play. Each one names its yard layout
// (platforms, gap, anchors), its budget, its goal line and how a test
// is scored. The yard itself is drawn by render.js from these numbers.

export const CHALLENGES = {
  bridge: {
    key: 'bridge', tab: '1 Bridge', budget: 100,
    goal: 'BRIDGE THE GAP — span the river, hold the crate for 5 seconds.',
    // Two cliffs with a river gap between them. Ground is drawn by render.js.
    gap: { x0: 520, x1: 760, y: 640 },
    anchors: [
      { x: 500, y: 620, w: 44, h: 44 },   // left cliff anchor block
      { x: 780, y: 620, w: 44, h: 44 },   // right cliff anchor block
    ],
    crate: { x: 450, y: 560 },           // crate spawn, rolls onto the bridge
    crateSize: 44,
    testSeconds: 8,
    score(world, seconds, spent) {
      const crate = world.crate;
      if (!crate) return { held: false, stars: 0, note: 'The crate never made it.' };
      const onBridge = crate.position.x > 500 && crate.position.x < 780 && crate.position.y < 665;
      const fell = crate.position.y > 700;
      if (fell) return { held: false, stars: 0, note: 'The crate fell in the river.' };
      if (onBridge && seconds >= 5) {
        const left = this.budget - spent;
        return { held: true, stars: left >= 30 ? 3 : left >= 10 ? 2 : 1,
                 note: left >= 30 ? 'Rock solid — and under budget.' : 'It held. Spend less for 3 stars.' };
      }
      return { held: false, stars: 0, note: 'The bridge gave way.' };
    },
  },
  tower: {
    key: 'tower', tab: '2 Tower', budget: 100,
    goal: 'TOWER VS WRECKING BALL — build tall on the pad, survive the swing.',
    pad: { x: 640, y: 640, w: 300 },
    crane: { x: 640, y: 120 },           // wrecking-ball pivot
    ballR: 36,
    testSeconds: 10,
    score(world, seconds, spent) {
      const parts = world.placed.filter((p) => p.alive);
      const total = world.placed.length || 1;
      const standing = parts.filter((p) => p.body.position.y < 560).length;
      const ratio = standing / total;
      if (ratio >= 0.6 && seconds >= 6) {
        const left = this.budget - spent;
        return { held: true, stars: left >= 30 ? 3 : left >= 10 ? 2 : 1,
                 note: left >= 30 ? 'Barely a wobble. Master builder.' : 'It stood. Tighter budget for 3 stars.' };
      }
      return { held: false, stars: 0, note: 'The tower came down.' };
    },
  },
  vehicle: {
    key: 'vehicle', tab: '3 Vehicle', budget: 100,
    goal: 'CROSS THE GAP — build a vehicle, drive it over the pit to the far side.',
    gap: { x0: 560, x1: 760, y: 640 },
    start: { x: 400, y: 600 },
    finishX: 800,
    testSeconds: 12,
    score(world, seconds, spent) {
      const far = world.placed.some((p) => p.alive && p.body.position.x > this.finishX && p.body.position.y < 640);
      if (far) {
        const left = this.budget - spent;
        return { held: true, stars: left >= 30 ? 3 : left >= 10 ? 2 : 1,
                 note: left >= 30 ? 'Clean crossing — and cheap.' : 'Across! Spend less for 3 stars.' };
      }
      return { held: false, stars: 0, note: 'Nobody made it across.' };
    },
  },
  free: {
    key: 'free', tab: 'Free play', budget: 200,
    goal: 'FREE PLAY — build anything, then TEST it, QUAKE it, or swing the wrecking ball.',
    testSeconds: 0,
    score() { return { held: true, stars: 0, note: 'Sandbox — no score, just chaos.' }; },
  },
};

export const CHALLENGE_ORDER = ['bridge', 'tower', 'vehicle', 'free'];
