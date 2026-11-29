// Challenges: goals beyond free play. Each one names its yard layout
// (platforms, gap, anchors), its budget, its goal line and how a test
// is scored. The yard itself is drawn by render.js from these numbers.

export const CHALLENGES = {
  bridge: {
    key: 'bridge', tab: 'Bridge', budget: 100,
    goal: 'BRIDGE THE GAP — span the river, hold the crate for 5 seconds.',
    // Two cliffs with a river gap between them. Ground is drawn by render.js.
    gap: { x0: 520, x1: 760, y: 640 },
    anchors: [
      { x: 500, y: 620, w: 44, h: 44 },   // left cliff anchor block
      { x: 780, y: 620, w: 44, h: 44 },   // right cliff anchor block
    ],
    // The crate drops onto the middle of the deck at test start and the
    // bridge must hold its weight for 5 seconds. It does not roll in
    // from the cliff: the anchor blocks stand in its path, and a rolling
    // crate climbs onto the left one and stalls there.
    crate: { x: 600, y: 560 },           // crate spawn, drops onto the deck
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
    key: 'tower', tab: 'Tower', budget: 100,
    goal: 'TOWER VS WRECKING BALL — build tall on the pad, survive the swing. Steel joints hold; wood joints snap.',
    pad: { x: 640, y: 640, w: 300 },
    crane: { x: 640, y: 120 },           // wrecking-ball pivot
    ballR: 36,
    testSeconds: 10,
    score(world, seconds, spent) {
      // Standing means still where it was built: a tower that topples
      // as one piece has moved, even if its parts end up high. Base
      // parts count too — a squat tower that stays put is a tower that
      // held, it just scores fewer stars for its height.
      const total = world.placed.length || 1;
      const standing = world.placed.filter((p) => {
        if (!p.alive) return false;
        const dx = p.body.position.x - p.home.x;
        const dy = p.body.position.y - p.home.y;
        return Math.hypot(dx, dy) < 60;
      }).length;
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
    key: 'vehicle', tab: 'Vehicle', budget: 100,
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
  catapult: {
    key: 'catapult', tab: 'Delivery', budget: 100,
    goal: 'PUSH THE CRATE — a motor wheel is the only part that moves by itself. Put one behind the crate and let it shove the crate onto the target pad.',
    // Flat yard; the crate waits on the ground at the left, the target
    // waits on the right. The player builds the pusher.
    crate: { x: 450, y: 618 },
    crateSize: 44,
    target: { x0: 560, x1: 800, y: 640 },
    testSeconds: 12,
    score(world, seconds, spent) {
      const crate = world.crate;
      if (!crate) return { held: false, stars: 0, note: 'The crate never launched.' };
      const speed = Math.hypot(crate.velocity.x, crate.velocity.y);
      const inZone = crate.position.x > this.target.x0 && crate.position.x < this.target.x1 &&
                     crate.position.y < 665;
      if (inZone && speed < 2) {
        const left = this.budget - spent;
        return { held: true, stars: left >= 30 ? 3 : left >= 10 ? 2 : 1,
                 note: left >= 30 ? 'Bullseye — and under budget.' : 'On target! Spend less for 3 stars.' };
      }
      if (crate.position.y > 700) return { held: false, stars: 0, note: 'The crate fell off the yard.' };
      return { held: false, stars: 0, note: 'The crate missed the target.' };
    },
  },
  domino: {
    key: 'domino', tab: 'Domino', budget: 100,
    goal: 'CHAIN REACTION — build a trigger, topple every domino. A motor wheel drives into the row — or roll a boulder down a ramp into it.',
    // Six standing dominoes and a ball waiting on the ground past the
    // row, built by the yard. The player builds the trigger — a motor
    // wheel that drives into the row, a boulder rolled down a ramp, a
    // spring — and the yard's own pieces do the rest. The dominoes are
    // short (40 px) on purpose: a ground-level trigger strikes them at
    // or above their centre of mass, so they tip forward into the next
    // one instead of tipping back toward the trigger. The ball sits on
    // open ground, so the last domino has clear space to fall flat and
    // its top reaches the ball and knocks it away.
    dominoes: [
      { x: 405, y: 620 }, { x: 435, y: 620 }, { x: 465, y: 620 },
      { x: 495, y: 620 }, { x: 525, y: 620 }, { x: 555, y: 620 },
    ],
    shelfBall: { x: 600, y: 622 },
    testSeconds: 12,
    score(world, seconds, spent) {
      const fallen = world.dominoes.filter((d) => Math.abs(d.body.angle) > 0.5).length;
      // The chain is the achievement: every domino flat. The ball past
      // the row is a bonus visual — a spinning motor wheel can drag it
      // back, so the score does not depend on which way it ends up.
      if (fallen >= world.dominoes.length) {
        const left = this.budget - spent;
        return { held: true, stars: left >= 30 ? 3 : left >= 10 ? 2 : 1,
                 note: left >= 30 ? 'Every domino down — flawless chain.' : 'Chain complete! Spend less for 3 stars.' };
      }
      if (fallen === 0) return { held: false, stars: 0, note: 'Nothing toppled — build a trigger first.' };
      return { held: false, stars: 0, note: `${fallen}/${world.dominoes.length} dominoes down — the chain stalled.` };
    },
  },
  free: {
    key: 'free', tab: 'Free play', budget: 200,
    goal: 'FREE PLAY — build anything, then TEST it, QUAKE it, or swing the wrecking ball.',
    testSeconds: 0,
    score() { return { held: true, stars: 0, note: 'Sandbox — no score, just chaos.' }; },
  },
};

export const CHALLENGE_ORDER = ['bridge', 'tower', 'vehicle', 'catapult', 'domino', 'free'];
