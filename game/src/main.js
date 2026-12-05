// main.js — HELIOSTAT LEDGER, a 64-system beacon run.
// Chart a route across 12 sectors, jump on fuel and days, fly the system
// on thrust and drift, scan-pulse its worlds, land the rover, harvest
// discoveries that bend the next move, dock for contracts and refits —
// and light all 12 dark beacons before day 90 closes the ledger.

import { COUNTS, START, VIEW } from './config.js';
import { generateWorld, routeCost } from './world.js';
import { createInput } from './input.js';
import { draw, chartPoint } from './render.js';
import { applyShot } from './shots.js';
import { makeRng, clamp, dist } from './random.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 2245;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas, VIEW);

function newState() {
  const world = generateWorld(seed);
  return {
    world, mode: 'chart', tick: 0, frozen: false, over: false, won: false,
    endReason: '', buttons: [],
    current: world.home, selected: world.home,
    fuel: START.fuel, maxFuel: START.maxFuel,
    hull: START.hull, maxHull: START.maxHull,
    credits: START.credits, day: START.day,
    samples: START.samples, data: START.data,
    beaconsLit: 0, contractsDone: 0,
    refitsOwned: [], buffs: { cheapJump: false, beaconHint: false, calmWind: false },
    ship: { x: 905, y: 318, vx: 0, vy: 0, angle: Math.PI },
    flight: null, surface: null,
    log: [
      'Day 1 — Ledger Runner undocked at Heliostat Home.',
      '12 dark beacons wait across 64 systems. 90 days on the clock.',
      'Click a star to plot a route. Farther sectors pay richer.',
    ],
  };
}

let state = newState();
const tierOf = (line) => state.refitsOwned.filter((id) => id.startsWith(`${line}-`)).length;

function log(message) {
  state.log.push(message);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

function checkEnd() {
  if (state.over) return;
  if (state.beaconsLit >= COUNTS.beacons) {
    state.over = true; state.won = true;
    state.endReason = 'Every sector answers. The ledger balances.';
  } else if (state.hull <= 0) {
    state.over = true; state.endReason = 'Hull gone. The Runner drifts, unlogged.';
  } else if (state.day > COUNTS.days) {
    state.over = true; state.endReason = 'Day 90 passed with beacons still dark.';
  } else if (state.fuel <= 0 && !state.world.systems[state.current].hasDock) {
    state.over = true; state.endReason = 'Tanks dry between stars. No dock, no rescue.';
  }
}

// A discovery is never just points: each kind bends the next decision.
function applyDiscovery(site, worldDef) {
  const labBonus = 1 + tierOf('lab') * 0.25;
  const value = Math.round(site.value * labBonus);
  state.data += value;
  const effect = site.kind.effect;
  if (effect.id === 'fuel-cache') state.fuel = clamp(state.fuel + 18, 0, state.maxFuel);
  if (effect.id === 'cheap-jump') state.buffs.cheapJump = true;
  if (effect.id === 'beacon-hint') state.buffs.beaconHint = true;
  if (effect.id === 'hull-patch') state.hull = clamp(state.hull + 14, 0, state.maxHull);
  if (effect.id === 'data-surge') state.data += 30;
  if (effect.id === 'contract-lead') state.credits += 60;
  if (effect.id === 'calm-wind') state.buffs.calmWind = true;
  if (effect.id === 'day-saved') state.day = Math.max(1, state.day - 1);
  if (effect.id === 'deep-scan') worldDef.sites.forEach((s) => { s.revealed = true; });
  if (effect.id === 'rich-sample') state.samples += 2;
  log(`Discovery: ${site.name} on ${worldDef.name} (+${value} data) — ${effect.text}.`);
}

function arrive(system) {
  system.visited = true;
  if (system.beacon && !system.beaconLit) {
    system.beaconLit = true;
    state.beaconsLit += 1;
    state.buffs.beaconHint = false;
    log(`◆ BEACON LIT at ${system.name} — ${state.beaconsLit}/12 sectors answering.`);
  }
  for (const contract of state.world.contracts) {
    if (contract.status === 'active' && contract.target === system.id) {
      contract.status = 'done';
      state.contractsDone += 1;
      state.credits += contract.reward;
      log(`Contract paid: ${contract.title} (+${contract.reward} credits).`);
    }
  }
  checkEnd();
}

function jump() {
  const from = state.world.systems[state.current];
  const to = state.world.systems[state.selected];
  if (to.id === from.id) return;
  const cost = routeCost(from, to, state);
  if (state.fuel < cost.fuel) {
    log(`Jump refused: need ${cost.fuel} fuel, have ${Math.round(state.fuel)}. Dock or scoop.`);
    return;
  }
  state.fuel -= cost.fuel;
  state.day += cost.days;
  state.buffs.cheapJump = false;
  state.current = to.id;
  log(`Jumped ${from.name} → ${to.name}: −${cost.fuel} fuel, ${cost.days} day${cost.days > 1 ? 's' : ''}.`);
  arrive(to);
  state.mode = 'chart';
}

// ---- Flight: thrust, drift, gravity, solar wind, scan pulse ----
function enterFlight() {
  const system = state.world.systems[state.current];
  const rng = makeRng(seed * 31 + system.id * 101);
  const starX = 400, starY = 392;
  const planets = system.worlds.map((worldDef, i) => {
    const orbitPx = 112 + i * 74;
    const angle = worldDef.phase;
    return {
      world: worldDef, orbitPx, angle, r: worldDef.radius,
      x: starX + Math.cos(angle) * orbitPx,
      y: starY + Math.sin(angle) * orbitPx * 0.72,
    };
  });
  state.flight = {
    starX, starY, planets, nearWorld: -1,
    scanRadius: 0, scanMax: 330 + tierOf('array') * 70, scanCooldown: 0,
    thrusting: false, hurtCooldown: 0, trail: [],
    rocks: Array.from({ length: 14 }, () => ({
      x: rng.range(90, 1200), y: rng.range(110, 650),
      vx: rng.range(-14, 14), vy: rng.range(-10, 10),
      r: rng.range(11, 24), spin: rng.range(0, 6),
    })),
    pods: Array.from({ length: 3 }, () => ({
      x: rng.range(700, 1180), y: rng.range(140, 620), taken: false,
    })),
    wind: Array.from({ length: 36 }, () => {
      const a = rng.range(0, Math.PI * 2), d = rng.range(50, 560);
      return {
        x: starX + Math.cos(a) * d, y: starY + Math.sin(a) * d * 0.72,
        vx: Math.cos(a) * 90, vy: Math.sin(a) * 64,
      };
    }),
  };
  if (!state.frozen) {
    state.ship = { x: 1080, y: 300, vx: -30, vy: 8, angle: Math.PI };
  }
  state.mode = 'flight';
  log(`Flying ${system.name}: scan [Space] to reveal sites, land [L] on a ringed world.`);
}

function scanPulse() {
  const f = state.flight;
  if (!f || f.scanCooldown > 0) return;
  f.scanRadius = 12;
  f.scanCooldown = 2.2;
  const system = state.world.systems[state.current];
  system.scanned = true;
  let revealed = 0;
  const nearest = f.planets.reduce((a, b) =>
    (dist(state.ship.x, state.ship.y, b.x, b.y) < dist(state.ship.x, state.ship.y, a.x, a.y) ? b : a));
  for (const planet of f.planets) {
    if (planet === nearest
      || dist(state.ship.x, state.ship.y, planet.x, planet.y) <= f.scanMax) {
      for (const site of planet.world.sites) {
        if (!site.revealed) { site.revealed = true; revealed += 1; }
      }
    }
  }
  if (tierOf('scoop') > 0) {
    const scooped = 3 * tierOf('scoop');
    state.fuel = clamp(state.fuel + scooped, 0, state.maxFuel);
    log(`Scan pulse: ${revealed} sites revealed. Solar scoop +${scooped} fuel.`);
  } else {
    log(`Scan pulse: ${revealed} sites revealed across ${system.name}.`);
  }
}

function updateFlight(dt) {
  const f = state.flight;
  const system = state.world.systems[state.current];
  const axis = input.axis();
  const thrust = 210 + tierOf('sail') * 42;
  f.thrusting = axis.x !== 0 || axis.y !== 0;
  if (f.thrusting) {
    state.ship.vx += axis.x * thrust * dt;
    state.ship.vy += axis.y * thrust * dt;
    state.ship.angle = Math.atan2(axis.y, axis.x);
    state.fuel = Math.max(0, state.fuel - dt * 0.55);
  }
  // Gravity: the star pulls hardest, worlds tug as you pass.
  const pull = (x, y, strength) => {
    const d = Math.max(46, dist(state.ship.x, state.ship.y, x, y));
    state.ship.vx += ((x - state.ship.x) / d) * (strength / d) * dt * 60;
    state.ship.vy += ((y - state.ship.y) / d) * (strength / d) * dt * 60;
  };
  pull(f.starX, f.starY, 260);
  for (const planet of f.planets) pull(planet.x, planet.y, 46 * planet.world.gravity);
  // Solar wind pushes outward; a wind shield and calm lanes soften it.
  const windStrength = system.star.wind * (state.buffs.calmWind ? 0.5 : 1)
    * (1 - tierOf('shield') * 0.18);
  const wd = Math.max(60, dist(state.ship.x, state.ship.y, f.starX, f.starY));
  state.ship.vx += ((state.ship.x - f.starX) / wd) * windStrength * 13 * dt;
  state.ship.vy += ((state.ship.y - f.starY) / wd) * windStrength * 13 * dt;
  // Drift: almost no friction. Momentum is the game.
  const damping = Math.pow(0.35, dt * (0.16 + tierOf('sail') * 0.02));
  state.ship.vx *= damping; state.ship.vy *= damping;
  state.ship.x = clamp(state.ship.x + state.ship.vx * dt, 36, 1244);
  state.ship.y = clamp(state.ship.y + state.ship.vy * dt, 96, 668);
  f.trail.push({ x: state.ship.x, y: state.ship.y });
  if (f.trail.length > 42) f.trail.shift();

  for (const planet of f.planets) {
    planet.angle += dt * 0.016 / (1 + planet.orbitPx / 220);
    planet.x = f.starX + Math.cos(planet.angle) * planet.orbitPx;
    planet.y = f.starY + Math.sin(planet.angle) * planet.orbitPx * 0.72;
  }
  const near = f.planets.reduce((best, p) =>
    (dist(state.ship.x, state.ship.y, p.x, p.y) < dist(state.ship.x, state.ship.y, best.x, best.y) ? p : best));
  f.nearWorld = dist(state.ship.x, state.ship.y, near.x, near.y) < near.r + 78
    ? near.world.id : -1;

  if (f.scanRadius > 0) {
    f.scanRadius += dt * 460;
    if (f.scanRadius > f.scanMax) f.scanRadius = 0;
  }
  f.scanCooldown = Math.max(0, f.scanCooldown - dt);
  f.hurtCooldown = Math.max(0, f.hurtCooldown - dt);
  for (const rock of f.rocks) {
    rock.x += rock.vx * dt; rock.y += rock.vy * dt; rock.spin += dt * 0.4;
    if (rock.x < 30 || rock.x > 1250) rock.vx *= -1;
    if (rock.y < 96 || rock.y > 672) rock.vy *= -1;
    if (f.hurtCooldown === 0
      && dist(state.ship.x, state.ship.y, rock.x, rock.y) < rock.r + 16) {
      state.hull -= 7; f.hurtCooldown = 1.1;
      state.ship.vx += (state.ship.x - rock.x) * 2.4;
      state.ship.vy += (state.ship.y - rock.y) * 2.4;
      log(`Asteroid strike: hull −7 (now ${Math.round(state.hull)}). Drift carefully.`);
      checkEnd();
    }
  }
  for (const pod of f.pods) {
    if (!pod.taken && dist(state.ship.x, state.ship.y, pod.x, pod.y) < 30) {
      pod.taken = true;
      state.fuel = clamp(state.fuel + 14, 0, state.maxFuel);
      log('Fuel pod scooped: +14 fuel. The ledger breathes again.');
    }
  }
  for (const streak of f.wind) {
    streak.x += streak.vx * dt; streak.y += streak.vy * dt;
    if (dist(streak.x, streak.y, f.starX, f.starY) > 640) {
      const a = Math.atan2(streak.y - f.starY, streak.x - f.starX);
      streak.x = f.starX + Math.cos(a) * 46;
      streak.y = f.starY + Math.sin(a) * 34;
    }
  }
  if (input.takePressed('space')) scanPulse();
  if (input.takePressed('l') && f.nearWorld >= 0) land(near.world);
  if (input.takePressed('c')) state.mode = 'chart';
  if (input.takePressed('d') && system.hasDock) state.mode = 'dock';
}

// ---- Surface: drive the rover, harvest sites, board the lander ----
function land(worldDef) {
  const rng = makeRng(seed * 17 + worldDef.id * 57);
  const spots = [[320, 310], [575, 480], [835, 300], [1075, 495]];
  worldDef.sites.forEach((site, i) => {
    const spot = spots[(i + worldDef.id) % spots.length];
    site.sx = spot[0]; site.sy = spot[1];
  });
  state.surface = {
    world: worldDef, landerX: 150, landerY: 565,
    rover: { x: 245, y: 520, angle: -0.4 },
    craters: Array.from({ length: 16 }, () => ({
      x: rng.range(60, 1220), y: rng.range(260, 650), r: rng.range(22, 64),
    })),
  };
  state.mode = 'surface';
  log(`Landed on ${worldDef.name} (${worldDef.type}). Drive to a site, collect [E].`);
}

function updateSurface(dt) {
  const s = state.surface;
  const axis = input.axis();
  const speed = 235 + tierOf('rover') * 45;
  if (axis.x !== 0 || axis.y !== 0) {
    s.rover.x = clamp(s.rover.x + axis.x * speed * dt, 44, 1236);
    s.rover.y = clamp(s.rover.y + axis.y * speed * dt, 215, 655);
    s.rover.angle = Math.atan2(axis.y, axis.x);
  }
  if (input.takePressed('e')) {
    const site = s.world.sites.find((candidate) => !candidate.harvested
      && dist(s.rover.x, s.rover.y, candidate.sx, candidate.sy) < 58);
    if (site) {
      site.revealed = true;
      site.harvested = true;
      state.samples += 1 + (tierOf('rover') > 1 ? 1 : 0);
      applyDiscovery(site, s.world);
    } else if (dist(s.rover.x, s.rover.y, s.landerX, s.landerY) < 86) {
      log(`Boarded the lander with ${state.samples} samples. Back to the chart.`);
      state.mode = 'chart';
      checkEnd();
    } else {
      log('Nothing in reach: drive onto a glowing site, or back to the lander.');
    }
  }
  if (input.takePressed('c')) state.mode = 'chart';
}

// ---- Dock: contracts, refits, fuel, repairs ----
function dockAction(id) {
  if (id.startsWith('contract:')) {
    const contract = state.world.contracts[Number(id.split(':')[1])];
    if (contract && contract.status === 'open') {
      contract.status = 'active';
      state.selected = contract.target;
      log(`Contract accepted: ${contract.title} — ${contract.reward} credits. Route plotted.`);
    }
  } else if (id.startsWith('refit:')) {
    const refit = state.world.refits.find((r) => r.id === id.split(':')[1]);
    if (refit && state.credits >= refit.cost && !state.refitsOwned.includes(refit.id)) {
      state.credits -= refit.cost;
      state.refitsOwned.push(refit.id);
      if (refit.line === 'tank') { state.maxFuel += 25; state.fuel += 25; }
      if (refit.line === 'hull') { state.maxHull += 25; state.hull += 25; }
      log(`Refit fitted: ${refit.name} — ${refit.effect}. (${state.refitsOwned.length}/36)`);
    } else if (refit) {
      log(`Cannot fit ${refit.name}: need ${refit.cost} credits, have ${state.credits}.`);
    }
  } else if (id === 'refuel' && state.credits >= 40) {
    state.credits -= 40;
    state.fuel = clamp(state.fuel + 45, 0, state.maxFuel);
    log(`Refuelled +45 (now ${Math.round(state.fuel)}/${state.maxFuel}) for 40 credits.`);
  } else if (id === 'repair' && state.credits >= 50) {
    state.credits -= 50;
    state.hull = clamp(state.hull + 45, 0, state.maxHull);
    log(`Hull repaired +45 (now ${Math.round(state.hull)}/${state.maxHull}) for 50 credits.`);
  } else if (id === 'chart') {
    state.mode = 'chart';
  }
}

function handleClick(click) {
  const button = [...state.buttons].reverse()
    .find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
  if (button) {
    if (button.id === 'restart') { state = newState(); return; }
    if (button.id === 'jump') jump();
    else if (button.id === 'fly') enterFlight();
    else if (button.id === 'dock') state.mode = 'dock';
    else dockAction(button.id);
    return;
  }
  if (state.mode === 'chart') {
    let best = null; let bestDist = 30;
    for (const sys of state.world.systems) {
      const p = chartPoint(sys);
      const d = dist(click.x, click.y, p.x, p.y);
      if (d < bestDist) { bestDist = d; best = sys; }
    }
    if (best) {
      state.selected = best.id;
      const cost = routeCost(state.world.systems[state.current], best, state);
      log(best.id === state.current
        ? `${best.name}: you are here. Fly it [F]${best.hasDock ? ', dock [D]' : ''}.`
        : `Route plotted to ${best.name}: ${cost.fuel} fuel, ${cost.days} days. Jump [J].`);
    }
  } else if (state.mode === 'flight') {
    scanPulse();
  }
}

function update(dt) {
  state.tick += 1;
  const click = input.takeClick();
  if (click) handleClick(click);
  if (state.over) {
    if (input.takePressed('r')) state = newState();
    return;
  }
  if (state.mode === 'chart') {
    if (input.takePressed('j')) jump();
    if (input.takePressed('f') && state.selected === state.current) enterFlight();
    if (input.takePressed('d') && state.world.systems[state.current].hasDock) state.mode = 'dock';
    if (input.takePressed('b')) {
      // Beacon compass: B plots the nearest dark beacon and prices the leg,
      // so a discovery bearing always turns into a concrete next move.
      const here = state.world.systems[state.current];
      const dark = state.world.systems.filter((s) => s.beacon && !s.beaconLit);
      if (dark.length) {
        const nearest = dark.reduce((a, b) =>
          (dist(here.x, here.y, b.x, b.y) < dist(here.x, here.y, a.x, a.y) ? b : a));
        state.selected = nearest.id;
        const cost = routeCost(here, nearest, state);
        log(`Beacon compass: ${nearest.name} is nearest dark beacon — ${cost.fuel} fuel, ${cost.days} days. Jump [J].`);
      }
    }
  } else if (state.mode === 'flight') {
    updateFlight(dt);
  } else if (state.mode === 'surface') {
    updateSurface(dt);
  } else if (state.mode === 'dock') {
    if (input.takePressed('c')) state.mode = 'chart';
  }
  checkEnd();
}

// Screenshot poses enter through the same doors a player uses.
if (shot) {
  applyShot(state, shot);
  if (shot === 'flight') {
    state.ship.x = 845; state.ship.y = 305;
    enterFlight();
    const f = state.flight;
    const angles = [3.6, -0.45, 1.15, -2.15];
    f.planets.forEach((planet, i) => {
      planet.angle = angles[i];
      planet.x = f.starX + Math.cos(planet.angle) * planet.orbitPx;
      planet.y = f.starY + Math.sin(planet.angle) * planet.orbitPx * 0.72;
    });
    f.rocks = f.rocks.filter((rock) =>
      dist(rock.x, rock.y, state.ship.x, state.ship.y) > 120
      && dist(rock.x, rock.y, f.starX, f.starY) > 110
      && f.planets.every((p) => dist(rock.x, rock.y, p.x, p.y) > 118));
    f.scanRadius = 150;
    f.thrusting = true;
    f.trail = Array.from({ length: 15 }, (_, i) => ({
      x: state.ship.x + i * 4.2, y: state.ship.y - i * 1.7,
    }));
  }
  if (shot === 'surface') {
    const worldDef = state.world.systems[state.current].worlds[1];
    worldDef.sites.forEach((site) => { site.revealed = true; });
    land(worldDef);
    state.surface.rover.x = 600; state.surface.rover.y = 432;
    state.surface.rover.angle = -0.35;
  }
}

window.__game = state;
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!state.frozen) update(dt);
  draw(state, ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
