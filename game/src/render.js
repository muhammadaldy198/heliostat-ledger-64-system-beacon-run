// render.js — every screen of the ledger drawn on one canvas:
// the star chart (cover), in-system flight, rover surface, and the dock.
// Brass instruments on ink space; big type so the cover reads as a thumbnail.

import { COLORS as C, TITLE, SUBTITLE, COUNTS } from './config.js';
import { routeCost } from './world.js';
import { clamp } from './random.js';

export const CHART = { x: 16, y: 76, w: 800, h: 560, sx: 0.76, sy: 0.92 };
export const chartPoint = (sys) => ({
  x: CHART.x + 14 + sys.x * CHART.sx,
  y: CHART.y + 16 + sys.y * CHART.sy,
});

function panel(ctx, x, y, w, h, fill = C.panel) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = C.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}
function text(ctx, str, x, y, size = 15, color = C.text, weight = 400, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function button(state, ctx, id, label, x, y, w, h, enabled = true, accent = C.brass) {
  ctx.fillStyle = enabled ? '#1a2c52' : '#101a30';
  ctx.strokeStyle = enabled ? accent : C.faint;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, 16, enabled ? C.text : C.faint, 700, 'center');
  if (enabled) state.buttons.push({ id, x, y, w, h });
}
function stars(ctx, seed, w, h, n = 150) {
  let s = seed * 7919 + 13;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(210,226,255,${0.25 + rnd() * 0.65})`;
    const r = rnd() < 0.08 ? 2 : 1.2;
    ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, r, 0, Math.PI * 2); ctx.fill();
  }
}
function shipIcon(ctx, x, y, angle, scale = 1, flame = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  if (flame > 0) {
    ctx.fillStyle = 'rgba(255,176,46,0.85)';
    ctx.beginPath(); ctx.moveTo(-14, -5); ctx.lineTo(-14 - flame, 0); ctx.lineTo(-14, 5); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#f2e7c9'; ctx.strokeStyle = C.brass; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(4, -7); ctx.lineTo(-12, -13); ctx.lineTo(-8, 0);
  ctx.lineTo(-12, 13); ctx.lineTo(4, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.cyan;
  ctx.beginPath(); ctx.arc(7, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function header(state, ctx) {
  panel(ctx, 16, 12, 1248, 52, '#0a1428');
  text(ctx, TITLE, 32, 38, 27, C.brass, 700);
  text(ctx, SUBTITLE, 32, 57, 13, C.muted);
  const pills = [
    ['FUEL', `${Math.round(state.fuel)}/${state.maxFuel}`, state.fuel < 22 ? C.rose : C.teal],
    ['HULL', `${Math.round(state.hull)}/${state.maxHull}`, state.hull < 30 ? C.rose : C.green],
    ['CREDITS', `${state.credits}`, C.brass],
    ['DAY', `${state.day}/${COUNTS.days}`, C.cyan],
    ['BEACONS', `${state.beaconsLit}/${COUNTS.beacons}`, C.amber],
    ['DATA', `${state.data}`, C.violet],
  ];
  let x = 560;
  for (const [label, value, color] of pills) {
    panel(ctx, x, 20, 112, 36, C.panelSoft);
    text(ctx, label, x + 10, 36, 11, C.muted, 700);
    text(ctx, value, x + 10, 54, 17, color, 700);
    x += 118;
  }
}

function logPanel(state, ctx, x, y, w, h, lines = 4) {
  panel(ctx, x, y, w, h);
  text(ctx, 'DISCOVERY LOG', x + 16, y + 26, 14, C.brass, 700);
  const shown = state.log.slice(-lines);
  shown.forEach((entry, i) => {
    text(ctx, `› ${entry}`, x + 16, y + 52 + i * 21, 14.5, i === shown.length - 1 ? C.text : C.muted);
  });
}

// ---- STAR CHART: ship, map, planets, resources, log — the cover ----
function drawChart(state, ctx) {
  const { world } = state;
  panel(ctx, CHART.x, CHART.y, CHART.w, CHART.h, '#081226');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(CHART.x, CHART.y, CHART.w, CHART.h, 10); ctx.clip();
  stars(ctx, world.seed, 1280, 800, 170);
  // Sector lattice with names; deeper sectors glow warmer (richer rewards).
  for (const sector of world.sectors) {
    const x = CHART.x + 14 + sector.col * 245 * CHART.sx;
    const y = CHART.y + 16 + sector.row * 175 * CHART.sy;
    const w = 245 * CHART.sx, h = 175 * CHART.sy;
    ctx.fillStyle = `rgba(232,180,74,${0.02 + (sector.depth - 1) * 0.035})`;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(90,120,180,0.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    text(ctx, sector.name.toUpperCase(), x + 8, y + 18, 10.5, 'rgba(157,178,216,0.9)', 700);
    text(ctx, `×${sector.depth.toFixed(1)} rewards`, x + w - 8, y + h - 8, 11, 'rgba(232,180,74,0.85)', 400, 'right');
  }
  const current = world.systems[state.current];
  const selected = world.systems[state.selected];
  // Beacon bearings earned from discoveries.
  if (state.buffs.beaconHint) {
    const target = world.systems.find((s) => s.beacon && !s.beaconLit);
    if (target) {
      const a = chartPoint(current), b = chartPoint(target);
      ctx.strokeStyle = 'rgba(255,176,46,0.55)'; ctx.setLineDash([2, 7]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // Plotted route with fuel/time price on the line.
  if (selected.id !== current.id) {
    const a = chartPoint(current), b = chartPoint(selected);
    const cost = routeCost(current, selected, state);
    ctx.strokeStyle = C.teal; ctx.setLineDash([9, 6]); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    panel(ctx, mx - 182, my - 16, 172, 30, '#0a1a2e');
    text(ctx, `route ${cost.fuel} fuel · ${cost.days} day${cost.days > 1 ? 's' : ''}`,
      mx - 96, my + 5, 14, C.teal, 700, 'center');
  }
  for (const sys of world.systems) {
    const p = chartPoint(sys);
    const isSel = sys.id === state.selected;
    const isCur = sys.id === state.current;
    if (isSel) {
      ctx.strokeStyle = C.teal; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = sys.star.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, isCur ? 7 : 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    if (sys.beacon) {
      ctx.fillStyle = sys.beaconLit ? C.amber : 'rgba(255,176,46,0.35)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 16); ctx.lineTo(p.x + 6, p.y - 6); ctx.lineTo(p.x - 6, p.y - 6);
      ctx.closePath(); ctx.fill();
    }
    if (sys.hasDock) text(ctx, '⚓', p.x + 9, p.y + 14, 12, C.cyan);
    if (isSel || isCur || sys.beacon) {
      const labelY = p.y < CHART.y + 46 ? p.y + 24 : p.y - 8;
      if (p.x > 690) text(ctx, sys.name, p.x - 11, labelY, 13.5, isCur ? C.brass : C.text, 700, 'right');
      else text(ctx, sys.name, p.x + 11, labelY, 13.5, isCur ? C.brass : C.text, 700);
    }
  }
  const cp = chartPoint(current);
  shipIcon(ctx, cp.x, cp.y - 26, -0.5, 0.95, 0);
  panel(ctx, cp.x + 48, cp.y - 66, 158, 26, '#0a1a2e');
  text(ctx, 'YOU · Ledger Runner', cp.x + 58, cp.y - 48, 13, C.brass, 700);
  text(ctx, '64 systems · 12 sectors · click a star to plot a route',
    CHART.x + 16, CHART.y + CHART.h - 14, 14, C.muted, 700);
  ctx.restore();

  // Right ledger page: the selected system and its four worlds.
  const rx = 832, ry = 76, rw = 432;
  panel(ctx, rx, ry, rw, 560);
  text(ctx, selected.name, rx + 20, ry + 38, 27, C.text, 700);
  text(ctx, `${world.sectors[selected.sector].name} · ${selected.star.kind}`,
    rx + 20, ry + 62, 15, C.muted);
  const badges = [
    selected.id === state.current ? 'YOU ARE HERE' : selected.visited ? 'VISITED' : 'UNCHARTED',
    selected.hasDock ? 'DOCK ⚓' : 'NO DOCK',
    selected.beacon ? (selected.beaconLit ? 'BEACON LIT ◆' : 'DARK BEACON ◆') : 'NO BEACON',
  ];
  badges.forEach((badge, i) => {
    panel(ctx, rx + 20 + i * 136, ry + 74, 128, 28, C.panelSoft);
    text(ctx, badge, rx + 84 + i * 136, ry + 93, 12.5, C.brass, 700, 'center');
  });
  text(ctx, 'WORLDS — 4 of 256 · 16 sites here of 1,024', rx + 20, ry + 128, 14, C.brass, 700);
  selected.worlds.forEach((worldDef, i) => {
    const y = ry + 140 + i * 62;
    panel(ctx, rx + 20, y, rw - 40, 54, C.panelSoft);
    ctx.fillStyle = `hsl(${worldDef.hue} 65% 58%)`;
    ctx.beginPath(); ctx.arc(rx + 48, y + 27, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(rx + 42, y + 20, 6, 0, Math.PI * 2); ctx.fill();
    const revealed = worldDef.sites.filter((s) => s.revealed).length;
    const harvested = worldDef.sites.filter((s) => s.harvested).length;
    text(ctx, worldDef.name, rx + 76, y + 24, 17, C.text, 700);
    text(ctx, `${worldDef.type} · sites ${revealed}/4 revealed · ${harvested} harvested`,
      rx + 76, y + 44, 13.5, C.muted);
    const best = Math.max(...worldDef.sites.map((s) => s.value));
    text(ctx, `up to ${best}◈`, rx + rw - 34, y + 32, 15, C.teal, 700, 'right');
  });
  const cost = routeCost(current, selected, state);
  const routeY = ry + 398;
  panel(ctx, rx + 20, routeY, rw - 40, 58, '#0a1a2e');
  if (selected.id === state.current) {
    text(ctx, 'In system: fly it, scan it, land on it.', rx + 36, routeY + 36, 16, C.teal, 700);
  } else {
    text(ctx, `Jump: ${cost.fuel} fuel · ${cost.days} days · ${cost.distance} ly`,
      rx + 36, routeY + 26, 16.5, C.teal, 700);
    text(ctx, state.fuel >= cost.fuel ? 'Fuel is enough. The ledger approves.'
      : 'Not enough fuel — dock, scoop, or plot shorter.',
      rx + 36, routeY + 47, 13.5, state.fuel >= cost.fuel ? C.muted : C.rose);
  }
  const by = ry + 470;
  button(state, ctx, 'jump', 'JUMP  [J]', rx + 20, by, 128, 46,
    selected.id !== state.current && state.fuel >= cost.fuel);
  button(state, ctx, 'fly', 'FLY SYSTEM  [F]', rx + 156, by, 140, 46, selected.id === state.current);
  button(state, ctx, 'dock', 'DOCK  [D]', rx + 304, by, 108, 46,
    selected.id === state.current && selected.hasDock);
  text(ctx, 'Discoveries bend the next move: caches, tailwinds, bearings.',
    rx + 20, by + 72, 13.5, C.faint);

  logPanel(state, ctx, 16, 648, 800, 136);
  panel(ctx, 832, 648, 432, 136);
  text(ctx, 'EXPEDITION', 848, 674, 14, C.brass, 700);
  for (let i = 0; i < COUNTS.beacons; i++) {
    ctx.fillStyle = i < state.beaconsLit ? C.amber : '#24365e';
    ctx.beginPath(); ctx.arc(860 + i * 32, 700, 10, 0, Math.PI * 2); ctx.fill();
    text(ctx, '◆', 860 + i * 32, 705, 12, i < state.beaconsLit ? '#231600' : C.faint, 700, 'center');
  }
  text(ctx, `Light 12 beacons before day 90 · samples ${state.samples} · contracts done ${state.contractsDone}/48`,
    848, 734, 14.5, C.text);
  text(ctx, '256 worlds · 1,024 sites · 160 discovery kinds · 36 refits',
    848, 758, 13.5, C.muted);
}

// ---- FLIGHT: thrust, drift, gravity, solar wind, scan pulse ----
function drawFlight(state, ctx) {
  const f = state.flight;
  const system = state.world.systems[state.current];
  panel(ctx, 16, 76, 1248, 612, '#050b18');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(16, 76, 1248, 612, 10); ctx.clip();
  stars(ctx, state.world.seed + system.id, 1280, 800, 190);
  // Solar wind streaks blowing outward from the star.
  ctx.strokeStyle = 'rgba(255,210,122,0.28)'; ctx.lineWidth = 1.5;
  for (const streak of f.wind) {
    ctx.beginPath(); ctx.moveTo(streak.x, streak.y);
    ctx.lineTo(streak.x + streak.vx * 0.35, streak.y + streak.vy * 0.35); ctx.stroke();
  }
  // The star and its gravity well.
  const glow = ctx.createRadialGradient(f.starX, f.starY, 4, f.starX, f.starY, 120);
  glow.addColorStop(0, system.star.color); glow.addColorStop(0.25, 'rgba(255,190,90,0.35)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(f.starX, f.starY, 120, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = system.star.color;
  ctx.beginPath(); ctx.arc(f.starX, f.starY, 30, 0, Math.PI * 2); ctx.fill();
  text(ctx, system.name, f.starX, f.starY + 52, 15, C.brass, 700, 'center');
  text(ctx, `${system.star.kind} · wind ×${system.star.wind}`, f.starX, f.starY + 72, 12.5, C.muted, 400, 'center');
  // Orbit rings and the four worlds.
  for (const planet of f.planets) {
    ctx.strokeStyle = 'rgba(90,120,180,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(f.starX, f.starY, planet.orbitPx, planet.orbitPx * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
  }
  for (const planet of f.planets) {
    const near = planet.world.id === f.nearWorld;
    if (near) {
      ctx.strokeStyle = C.teal; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.arc(planet.x, planet.y, planet.r + 14, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = `hsl(${planet.world.hue} 65% 56%)`;
    ctx.beginPath(); ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.arc(planet.x + planet.r * 0.45, planet.y, planet.r * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(planet.x - planet.r * 0.35, planet.y - planet.r * 0.35, planet.r * 0.22, 0, Math.PI * 2); ctx.fill();
    const revealed = planet.world.sites.filter((s) => s.revealed).length;
    text(ctx, planet.world.name, planet.x, planet.y - planet.r - 10, 14.5, C.text, 700, 'center');
    text(ctx, `${planet.world.type} · sites ${revealed}/4`, planet.x, planet.y + planet.r + 20, 12, C.muted, 400, 'center');
    planet.world.sites.forEach((site, i) => {
      if (!site.revealed || site.harvested) return;
      const a = i * (Math.PI / 2) + 0.6;
      ctx.fillStyle = C.teal;
      ctx.beginPath();
      ctx.arc(planet.x + Math.cos(a) * (planet.r + 8), planet.y + Math.sin(a) * (planet.r + 8), 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // Asteroids and fuel pods.
  for (const rock of f.rocks) {
    ctx.fillStyle = '#5a6478'; ctx.strokeStyle = '#8b96ad'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = rock.spin + i * (Math.PI * 2 / 7);
      const rr = rock.r * (0.75 + ((i * 37) % 10) / 28);
      const px = rock.x + Math.cos(a) * rr, py = rock.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (const pod of f.pods) {
    if (pod.taken) continue;
    ctx.fillStyle = C.teal;
    ctx.beginPath(); ctx.roundRect(pod.x - 7, pod.y - 10, 14, 20, 4); ctx.fill();
    text(ctx, 'F', pod.x, pod.y + 5, 12, '#04231c', 700, 'center');
  }
  // Scan pulse expanding from the ship.
  if (f.scanRadius > 0) {
    ctx.strokeStyle = `rgba(46,230,200,${clamp(1 - f.scanRadius / f.scanMax, 0, 1)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(state.ship.x, state.ship.y, f.scanRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(46,230,200,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(state.ship.x, state.ship.y, f.scanRadius * 0.7, 0, Math.PI * 2); ctx.stroke();
  }
  // Drift trail, velocity vector, the ship itself.
  ctx.strokeStyle = 'rgba(83,199,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath();
  f.trail.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.stroke();
  shipIcon(ctx, state.ship.x, state.ship.y, state.ship.angle, 1.25, f.thrusting ? 26 : 0);
  text(ctx, 'Ledger Runner', state.ship.x, state.ship.y - 30, 13.5, C.brass, 700, 'center');
  ctx.restore();

  panel(ctx, 16, 696, 1248, 88);
  text(ctx, 'FLIGHT — WASD thrust & drift · gravity pulls, wind pushes · SPACE scan pulse reveals sites · L land on the ringed world · C chart',
    32, 724, 15, C.text, 700);
  const last = state.log[state.log.length - 1] || '';
  text(ctx, `› ${last}`, 32, 750, 14.5, C.muted);
  const speed = Math.hypot(state.ship.vx, state.ship.vy).toFixed(0);
  text(ctx, `drift ${speed} m/s · scan ${f.scanCooldown > 0 ? 'charging' : 'READY'}`,
    1248, 750, 14.5, C.teal, 700, 'right');
}

// ---- SURFACE: the rover, four sites, one lander ----
function drawSurface(state, ctx) {
  const s = state.surface;
  const worldDef = s.world;
  panel(ctx, 16, 76, 1248, 612, `hsl(${worldDef.hue} 34% 20%)`);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(16, 76, 1248, 612, 10); ctx.clip();
  // Sky band, distant ridge, ground.
  ctx.fillStyle = `hsl(${worldDef.hue} 48% 30%)`;
  ctx.fillRect(16, 76, 1248, 120);
  ctx.fillStyle = `hsl(${worldDef.hue} 40% 24%)`;
  ctx.beginPath(); ctx.moveTo(16, 230);
  for (let x = 16; x <= 1264; x += 64) ctx.lineTo(x, 205 + Math.sin(x * 0.021 + worldDef.id) * 26);
  ctx.lineTo(1264, 688); ctx.lineTo(16, 688); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `hsl(${worldDef.hue} 34% 17%)`;
  ctx.fillRect(16, 560, 1248, 128);
  stars(ctx, worldDef.id + 7, 1280, 210, 60);
  for (let i = 0; i < 260; i++) {
    const gx = 30 + ((i * 173 + worldDef.id * 41) % 1220);
    const gy = 250 + ((i * 97 + worldDef.id * 67) % 420);
    ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.arc(gx, gy, 1.6 + (i % 4), 0, Math.PI * 2); ctx.fill();
  }
  for (const crater of s.craters) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(crater.x, crater.y, crater.r, crater.r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  text(ctx, `${worldDef.name} — ${worldDef.type}`, 36, 118, 26, C.text, 700);
  text(ctx, `gravity ×${worldDef.gravity.toFixed(1)} · 4 sites on this world · harvest, then board the lander`,
    36, 144, 15, C.muted);
  // Sites: glowing markers with names and values.
  for (const site of worldDef.sites) {
    if (site.harvested) {
      text(ctx, '✓ harvested', site.sx, site.sy - 16, 12.5, C.faint, 700, 'center');
      continue;
    }
    const pulse = 10 + Math.sin(state.tick * 0.08 + site.id) * 2.5;
    ctx.fillStyle = site.revealed ? C.teal : 'rgba(157,178,216,0.7)';
    ctx.beginPath(); ctx.arc(site.sx, site.sy, pulse * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = site.revealed ? C.teal : C.faint; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(site.sx, site.sy, pulse + 6, 0, Math.PI * 2); ctx.stroke();
    text(ctx, site.revealed ? site.name : 'unscanned signal', site.sx, site.sy - 24, 13.5, C.text, 700, 'center');
    if (site.revealed) text(ctx, `${site.value}◈ · ${site.kind.effect.text}`, site.sx, site.sy + 34, 12, C.teal, 400, 'center');
  }
  // Lander.
  ctx.fillStyle = '#f2e7c9'; ctx.strokeStyle = C.brass; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.landerX, s.landerY - 42); ctx.lineTo(s.landerX + 24, s.landerY);
  ctx.lineTo(s.landerX - 24, s.landerY); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = C.brass;
  ctx.beginPath();
  ctx.moveTo(s.landerX - 16, s.landerY); ctx.lineTo(s.landerX - 30, s.landerY + 20);
  ctx.moveTo(s.landerX + 16, s.landerY); ctx.lineTo(s.landerX + 30, s.landerY + 20); ctx.stroke();
  text(ctx, 'LANDER — board [E]', s.landerX, s.landerY + 42, 13, C.brass, 700, 'center');
  // Rover with mast, wheels and sample bin.
  const r = s.rover;
  ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle);
  ctx.fillStyle = '#1a2c52'; ctx.strokeStyle = C.brass; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-26, -14, 52, 28, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = C.cyan; ctx.fillRect(8, -10, 14, 20);
  ctx.strokeStyle = C.text; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-8, -34); ctx.stroke();
  ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc(-8, -38, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0a1428';
  for (const wx of [-18, 0, 18]) for (const wy of [-17, 17]) {
    ctx.beginPath(); ctx.arc(wx, wy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C.muted; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.restore();
  text(ctx, `rover · samples aboard ${state.samples}`, r.x, r.y - 52, 13.5, C.text, 700, 'center');
  ctx.restore();

  panel(ctx, 16, 696, 1248, 88);
  text(ctx, 'SURFACE — WASD drive the rover · E collect a site / board the lander · discoveries change the next move',
    32, 724, 15, C.text, 700);
  text(ctx, `› ${state.log[state.log.length - 1] || ''}`, 32, 750, 14.5, C.muted);
}

// ---- DOCK: 48 contracts and 36 refits on two ledger pages ----
function drawDock(state, ctx) {
  const system = state.world.systems[state.current];
  panel(ctx, 16, 76, 612, 560);
  text(ctx, `DOCK — ${system.name}`, 36, 114, 25, C.text, 700);
  text(ctx, 'CONTRACTS — 48 on the board · click to accept', 36, 140, 14, C.brass, 700);
  const shown = [...state.world.contracts]
    .filter((c) => c.status !== 'done')
    .sort((a, b) => (a.status === 'active' ? -1 : 0) - (b.status === 'active' ? -1 : 0))
    .slice(0, 6);
  shown.forEach((contract, i) => {
    const y = 154 + i * 66;
    panel(ctx, 36, y, 572, 58, contract.status === 'active' ? '#14301f' : C.panelSoft);
    text(ctx, contract.title, 52, y + 24, 16.5, C.text, 700);
    text(ctx, `${contract.reward} credits · due in ${contract.dueIn} days · ${contract.status.toUpperCase()}`,
      52, y + 45, 13.5, contract.status === 'active' ? C.green : C.muted);
    if (contract.status === 'open') {
      button(state, ctx, `contract:${contract.id}`, 'ACCEPT', 496, y + 10, 96, 38);
    } else {
      text(ctx, 'ACTIVE', 544, y + 36, 14, C.green, 700, 'center');
    }
  });
  button(state, ctx, 'refuel', 'REFUEL 40◈', 36, 560, 176, 48, state.credits >= 40);
  button(state, ctx, 'repair', 'REPAIR 50◈', 224, 560, 176, 48, state.credits >= 50);
  button(state, ctx, 'chart', 'CHART  [C]', 412, 560, 196, 48);

  panel(ctx, 652, 76, 612, 560);
  text(ctx, 'REFITS — 36 in the yard', 672, 114, 25, C.text, 700);
  text(ctx, '9 lines × 4 tiers · click to buy the next tier', 672, 140, 14, C.brass, 700);
  const lines = [...new Set(state.world.refits.map((r) => r.line))];
  lines.forEach((line, i) => {
    const owned = state.refitsOwned.filter((id) => id.startsWith(`${line}-`)).length;
    const next = state.world.refits.find((r) => r.line === line && r.tier === owned + 1);
    const y = 154 + i * 50;
    panel(ctx, 672, y, 572, 42, C.panelSoft);
    const label = next ? next.name : `${line} — MAXED`;
    text(ctx, label, 688, y + 27, 16, C.text, 700);
    text(ctx, next ? next.effect : 'every tier fitted', 868, y + 27, 13, C.muted);
    for (let t = 0; t < 4; t++) {
      ctx.fillStyle = t < owned ? C.brass : '#24365e';
      ctx.beginPath(); ctx.arc(1084 + t * 20, y + 21, 6, 0, Math.PI * 2); ctx.fill();
    }
    if (next) {
      // Wide invisible-ish buy target kept inside the row, price at its right.
      state.buttons.push({ id: `refit:${next.id}`, x: 672, y, w: 572, h: 42 });
      text(ctx, `${next.cost}◈`, 1232, y + 27, 15, state.credits >= next.cost ? C.brass : C.rose, 700, 'right');
    }
  });
  text(ctx, `Owned refits: ${state.refitsOwned.length}/36 · credits ${state.credits}`,
    672, 622, 15, C.muted);

  logPanel(state, ctx, 16, 648, 1248, 136, 4);
}

function drawEnd(state, ctx) {
  ctx.fillStyle = 'rgba(4,7,15,0.78)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 340, 230, 600, 330, '#0d1730');
  text(ctx, state.won ? 'ALL 12 BEACONS LIT' : 'THE LEDGER CLOSES', 640, 310, 34,
    state.won ? C.amber : C.rose, 700, 'center');
  text(ctx, state.endReason, 640, 348, 17, C.text, 400, 'center');
  text(ctx, `Day ${state.day}/90 · beacons ${state.beaconsLit}/12 · data ${state.data} · samples ${state.samples}`,
    640, 392, 16, C.muted, 400, 'center');
  text(ctx, `Contracts done ${state.contractsDone}/48 · refits ${state.refitsOwned.length}/36 · credits ${state.credits}`,
    640, 420, 16, C.muted, 400, 'center');
  button(state, ctx, 'restart', 'NEW EXPEDITION  [R]', 490, 460, 300, 54);
}

export function draw(state, ctx) {
  state.buttons = [];
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, 1280, 800);
  header(state, ctx);
  if (state.mode === 'chart') drawChart(state, ctx);
  else if (state.mode === 'flight') drawFlight(state, ctx);
  else if (state.mode === 'surface') drawSurface(state, ctx);
  else if (state.mode === 'dock') drawDock(state, ctx);
  if (state.over) drawEnd(state, ctx);
}
