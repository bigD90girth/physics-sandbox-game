// Rendering: the yard, drawn fresh every frame on one canvas.
// Wood gets grain lines, steel gets rivets, wheels get spokes —
// materials with texture and weight, so the scene looks built.

const SKY_TOP = '#7ec3e8', SKY_MID = '#cfe8f2', SKY_LOW = '#f7e3b0';

export function drawScene(ctx, sim, challenge, view) {
  const W = 1280, H = 720;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(0.55, SKY_MID);
  sky.addColorStop(1, SKY_LOW);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun and drifting clouds.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(1120, 90, 38, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffffcc';
  cloud(ctx, 180 + view.cloudDrift, 110, 90);
  cloud(ctx, 700 + view.cloudDrift * 0.6, 70, 70);
  cloud(ctx, 980 - view.cloudDrift, 150, 80);

  // Distant crane silhouette and fence posts.
  ctx.strokeStyle = '#5b667366';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(90, 640); ctx.lineTo(90, 260); ctx.lineTo(330, 260); ctx.lineTo(330, 300);
  ctx.moveTo(90, 260); ctx.lineTo(150, 320);
  ctx.stroke();
  ctx.fillStyle = '#5b667366';
  ctx.fillRect(300, 300, 26, 22);

  drawGround(ctx, challenge);
  drawBodies(ctx, sim);
  drawParticles(ctx, sim);
  if (view.ghost) drawGhost(ctx, view.ghost);
  if (view.ropeStart) {
    ctx.strokeStyle = '#d8c49a';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(view.ropeStart.x, view.ropeStart.y);
    ctx.lineTo(view.mouse.x, view.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function cloud(ctx, x, y, w) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, 20, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.4, y + 8, w * 0.6, 15, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.4, y + 8, w * 0.6, 15, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, challenge) {
  const G = 640;
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(0, G, 1280, 80);
  ctx.fillStyle = '#6f5633';
  for (let x = 0; x < 1280; x += 46) {
    ctx.fillRect(x, G + 26 + ((x * 7) % 30), 18, 8);
    ctx.fillRect(x + 20, G + 52 + ((x * 13) % 22), 14, 6);
  }
  // Grass lip.
  ctx.fillStyle = '#5da24a';
  if (challenge.gap) {
    const g = challenge.gap;
    ctx.fillRect(0, G - 6, g.x0, 12);
    ctx.fillRect(g.x1, G - 6, 1280 - g.x1, 12);
    // River in the gap.
    ctx.fillStyle = '#3f8fbf';
    ctx.fillRect(g.x0, G, g.x1 - g.x0, 80);
    ctx.fillStyle = '#7ec3e8';
    ctx.fillRect(g.x0 + 8, G + 12, (g.x1 - g.x0) - 16, 4);
    ctx.fillRect(g.x0 + 20, G + 30, (g.x1 - g.x0) - 40, 3);
  } else {
    ctx.fillRect(0, G - 6, 1280, 12);
  }
  // Anchor blocks and tower pad.
  if (challenge.anchors) {
    for (const a of challenge.anchors) drawAnchorBlock(ctx, a);
  }
  if (challenge.pad) {
    ctx.fillStyle = '#9a8a72';
    ctx.fillRect(challenge.pad.x - 150, G - 4, 300, 10);
    ctx.fillStyle = '#ffc93c';
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BUILD PAD', challenge.pad.x, G + 24);
  }
  // Catapult target: a striped landing zone with a flag.
  if (challenge.target) {
    const t = challenge.target;
    const cx = (t.x0 + t.x1) / 2;
    for (let x = t.x0; x < t.x1; x += 20) {
      ctx.fillStyle = ((x - t.x0) / 20) % 2 === 0 ? '#ffc93c' : '#241a08';
      ctx.fillRect(x, G - 4, 20, 8);
    }
    ctx.strokeStyle = '#241a08';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, G - 4); ctx.lineTo(cx, G - 96); ctx.stroke();
    ctx.fillStyle = '#e05a3a';
    ctx.beginPath(); ctx.moveTo(cx, G - 96); ctx.lineTo(cx + 34, G - 84); ctx.lineTo(cx, G - 72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc93c';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TARGET', cx, G - 106);
  }
}

function drawAnchorBlock(ctx, a) {
  ctx.fillStyle = '#7a7264';
  ctx.fillRect(a.x - a.w / 2, a.y - a.h / 2, a.w, a.h);
  ctx.strokeStyle = '#57503f';
  ctx.lineWidth = 2;
  ctx.strokeRect(a.x - a.w / 2, a.y - a.h / 2, a.w, a.h);
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath(); ctx.arc(a.x, a.y, 5, 0, Math.PI * 2); ctx.fill();
}

function drawBodies(ctx, sim) {
  for (const body of Matter.Composite.allBodies(sim.world)) {
    if (body.label === 'ground' || body.label === 'anchor' || body.label === 'pad') continue;
    drawBody(ctx, body);
  }
  // Wrecking-ball chain.
  if (sim.ballChain && sim.ball) {
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sim.ballChain.pointA.x, sim.ballChain.pointA.y);
    ctx.lineTo(sim.ball.position.x, sim.ball.position.y);
    ctx.stroke();
  }
  // Rope links.
  for (const w of sim.welds) {
    if (w.label === 'rope-link') {
      ctx.strokeStyle = '#d8c49a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w.bodyA.position.x, w.bodyA.position.y);
      ctx.lineTo(w.bodyB.position.x, w.bodyB.position.y);
      ctx.stroke();
    }
  }
}

function drawBody(ctx, body) {
  const pos = body.position;
  const label = body.label;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(body.angle);
  if (label === 'wheel') {
    ctx.fillStyle = '#2e2a26';
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8d99a8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#c9c2b4';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 18, -Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); ctx.stroke();
    }
    ctx.fillStyle = '#c98f2e';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (label === 'ball') {
    ctx.fillStyle = '#c94f2e';
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff55';
    ctx.beginPath(); ctx.arc(-6, -6, 6, 0, Math.PI * 2); ctx.fill();
  } else if (label === 'wrecker') {
    ctx.fillStyle = '#3a3f45';
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8d99a8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffc93c';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1 TON', 0, 4);
  } else if (label === 'crate') {
    ctx.fillStyle = '#c98f2e';
    ctx.fillRect(-22, -22, 44, 44);
    ctx.strokeStyle = '#7d5527';
    ctx.lineWidth = 3;
    ctx.strokeRect(-22, -22, 44, 44);
    ctx.beginPath(); ctx.moveTo(-22, -22); ctx.lineTo(22, 22);
    ctx.moveTo(22, -22); ctx.lineTo(-22, 22); ctx.stroke();
  } else if (label === 'pin') {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7d5527';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
  } else if (label === 'motor') {
    // Powered wheel: teal rim, spokes and a yellow bolt hub.
    ctx.fillStyle = '#2fb3a3';
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1a6f66';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#c9fff6';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 18, -Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); ctx.stroke();
    }
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(2, -8); ctx.lineTo(-4, 1); ctx.lineTo(0, 1); ctx.lineTo(-2, 8); ctx.lineTo(4, -1); ctx.lineTo(0, -1);
    ctx.closePath(); ctx.fill();
  } else if (label === 'boulder') {
    // Heavy grey rock with crack lines.
    ctx.fillStyle = '#5a5f6a';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#33363d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#33363d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -8); ctx.lineTo(-4, 2); ctx.lineTo(-10, 12);
    ctx.moveTo(10, -14); ctx.lineTo(4, -2); ctx.lineTo(14, 6);
    ctx.stroke();
    ctx.fillStyle = '#ffffff33';
    ctx.beginPath(); ctx.arc(-8, -10, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    // Beams and blocks: polygon from vertices.
    const vs = body.vertices;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const v of vs) {
      const dx = v.x - pos.x, dy = v.y - pos.y;
      const rx = dx * Math.cos(-body.angle) - dy * Math.sin(-body.angle);
      const ry = dx * Math.sin(-body.angle) + dy * Math.cos(-body.angle);
      minX = Math.min(minX, rx); maxX = Math.max(maxX, rx);
      minY = Math.min(minY, ry); maxY = Math.max(maxY, ry);
    }
    const w = maxX - minX, h = maxY - minY;
    if (label === 'wood') {
      ctx.fillStyle = '#b07a3e';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#7d5527';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#8a5f2c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 4, -h / 4); ctx.lineTo(w / 2 - 4, -h / 4);
      ctx.moveTo(-w / 2 + 4, h / 4); ctx.lineTo(w / 2 - 4, h / 4);
      ctx.stroke();
    } else if (label === 'steel') {
      ctx.fillStyle = '#8d99a8';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#5b6673';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#5b6673';
      for (const rx of [-w / 2 + 8, w / 2 - 8]) {
        ctx.beginPath(); ctx.arc(rx, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (label === 'spring') {
      // A coil: yellow beam with a dark zigzag running through it.
      ctx.fillStyle = '#e8b23a';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#9a7420';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#7a5a10';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const coils = 6;
      for (let i = 0; i <= coils * 2; i++) {
        const x = -w / 2 + 6 + (i / (coils * 2)) * (w - 12);
        const y = (i % 2 === 0 ? -1 : 1) * (h / 2 - 3);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (label === 'domino') {
      // Standing domino: red-orange slab with two white pips.
      ctx.fillStyle = '#d8542e';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#8f3418';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, -h / 4, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, h / 4, 3, 0, Math.PI * 2); ctx.fill();
    } else if (label === 'shelf') {
      // The domino shelf: a brown ledge with a darker top edge.
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#a87c4a';
      ctx.fillRect(-w / 2, -h / 2, w, 4);
      ctx.strokeStyle = '#4a3820';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    } else {
      ctx.fillStyle = '#6f6a5e';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#4a463d';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }
  }
  ctx.restore();
}

function drawParticles(ctx, sim) {
  for (const pt of sim.particles) {
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(ghost.angle || 0);
  const def = ghost.def;
  if (def.r !== undefined) {
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(0, 0, def.r, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = def.color;
    ctx.fillRect(-def.w / 2, -def.h / 2, def.w, def.h);
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  const hw = (def.w || def.r * 2) / 2 + 8;
  const hh = (def.h || def.r * 2) / 2 + 8;
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  ctx.setLineDash([]);
  ctx.restore();
  // Snap grid dots near the ghost.
  ctx.fillStyle = '#ffffff44';
  for (let gx = Math.floor((ghost.x - 100) / 20) * 20; gx < ghost.x + 100; gx += 20) {
    for (let gy = Math.floor((ghost.y - 60) / 20) * 20; gy < ghost.y + 60; gy += 20) {
      ctx.fillRect(gx - 1, gy - 1, 2, 2);
    }
  }
}
