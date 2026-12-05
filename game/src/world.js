// world.js — procedural generation of the full expedition:
// 12 sectors, 64 systems, 256 worlds, 1,024 sites, 160 discovery kinds,
// 48 contracts, 36 refits and 12 dark beacons. Farther sectors pay more:
// the map itself rewards pushing further from home.

import {
  COUNTS, STAR_TYPES, WORLD_TYPES, SECTOR_NAMES, CONTRACT_KINDS, REFIT_LINES,
  DISCOVERY_SIGNATURES, DISCOVERY_FORMS,
} from './config.js';
import { makeRng, forgeName, dist } from './random.js';

// The 160 discovery kinds, each with a consequence that changes the next move.
export function buildDiscoveryKinds() {
  const kinds = [];
  const effects = [
    { id: 'fuel-cache', text: 'fuel cache: +18 fuel now' },
    { id: 'cheap-jump', text: 'tailwind charted: next jump −40% fuel' },
    { id: 'beacon-hint', text: 'beacon bearing logged on the chart' },
    { id: 'hull-patch', text: 'salvage plate: +14 hull now' },
    { id: 'rich-sample', text: 'rich seam: samples here pay double' },
    { id: 'data-surge', text: 'archive decoded: +30 data' },
    { id: 'contract-lead', text: 'a patron pays +60 credits for this log' },
    { id: 'calm-wind', text: 'calm lane: solar wind halved here' },
    { id: 'day-saved', text: 'shortcut surveyed: +1 day of slack' },
    { id: 'deep-scan', text: 'resonance: every site here revealed' },
  ];
  for (const sig of DISCOVERY_SIGNATURES) {
    for (let f = 0; f < DISCOVERY_FORMS.length; f++) {
      kinds.push({
        id: kinds.length,
        name: `${sig} ${DISCOVERY_FORMS[f]}`,
        effect: effects[(kinds.length + f) % effects.length],
      });
    }
  }
  return kinds; // exactly 160
}

export function buildRefits() {
  const refits = [];
  for (const line of REFIT_LINES) {
    for (let tier = 1; tier <= COUNTS.refitTiers; tier++) {
      refits.push({
        id: `${line.id}-${tier}`, line: line.id, tier,
        name: `${line.name} ${['I', 'II', 'III', 'IV'][tier - 1]}`,
        effect: line.effect,
        cost: 90 * tier + (line.id.length * 7),
      });
    }
  }
  return refits; // exactly 36
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const usedNames = new Set();
  const discoveryKinds = buildDiscoveryKinds();
  const refits = buildRefits();

  // 12 sectors in a 4x3 lattice; sector depth drives reward multiplier.
  const sectors = SECTOR_NAMES.map((name, i) => ({
    id: i, name,
    col: i % 4, row: Math.floor(i / 4),
    depth: 1 + (i % 4) * 0.45 + Math.floor(i / 4) * 0.3,
  }));

  // 64 systems scattered with minimum spacing inside the chart field.
  const systems = [];
  let guard = 0;
  while (systems.length < COUNTS.systems && guard++ < 20000) {
    const sector = sectors[systems.length % COUNTS.sectors];
    const x = sector.col * 245 + rng.range(30, 215);
    const y = sector.row * 175 + rng.range(38, 148);
    if (systems.some((s) => dist(s.x, s.y, x, y) < 52)) continue;
    const star = STAR_TYPES[rng.int(0, STAR_TYPES.length - 1)];
    systems.push({
      id: systems.length,
      name: forgeName(rng, usedNames),
      sector: sector.id, x, y, star,
      visited: false, scanned: false,
      hasDock: false, beacon: false, beaconLit: false,
      worlds: [],
    });
  }
  // Home is the westernmost system; beacons hide one per sector, far side.
  systems.sort((a, b) => a.x - b.x);
  systems.forEach((s, i) => { s.id = i; });
  const home = systems[0];
  home.visited = true; home.scanned = true; home.hasDock = true; home.name = 'Heliostat Home';
  for (const sector of sectors) {
    const inSector = systems.filter((s) => s.sector === sector.id && s !== home);
    if (inSector.length) {
      const far = inSector.reduce((a, b) => (dist(b.x, b.y, home.x, home.y) > dist(a.x, a.y, home.x, home.y) ? b : a));
      far.beacon = true;
    }
    const dockPick = inSector[rng.int(0, Math.max(0, inSector.length - 1))];
    if (dockPick) dockPick.hasDock = true;
  }

  // 4 worlds per system (256), 4 sites per world (1,024).
  let siteTotal = 0;
  for (const system of systems) {
    for (let w = 0; w < COUNTS.worldsPerSystem; w++) {
      const world = {
        id: system.id * 4 + w,
        name: `${system.name} ${['I', 'II', 'III', 'IV'][w]}`,
        type: WORLD_TYPES[rng.int(0, WORLD_TYPES.length - 1)],
        orbit: 90 + w * 78,
        phase: rng.range(0, Math.PI * 2),
        radius: rng.range(17, 30),
        hue: rng.int(0, 360),
        gravity: rng.range(0.5, 1.5),
        sites: [],
      };
      for (let s = 0; s < COUNTS.sitesPerWorld; s++) {
        const kind = discoveryKinds[rng.int(0, discoveryKinds.length - 1)];
        world.sites.push({
          id: siteTotal++,
          name: `${kind.name} site`,
          kind,
          value: Math.round(rng.range(18, 64) * sectors[system.sector].depth),
          revealed: false, harvested: false,
          sx: rng.range(90, 1120), sy: rng.range(170, 640),
        });
      }
      system.worlds.push(world);
    }
  }

  // 48 contracts: a job, a destination, a deadline, a purse scaled by depth.
  const contracts = [];
  for (let i = 0; i < COUNTS.contracts; i++) {
    const target = systems[rng.int(4, systems.length - 1)];
    const kind = CONTRACT_KINDS[i % CONTRACT_KINDS.length];
    contracts.push({
      id: i, kind,
      title: `${kind}: ${target.name}`,
      target: target.id,
      reward: Math.round(rng.range(120, 340) * sectors[target.sector].depth),
      dueIn: rng.int(9, 30),
      status: 'open', // open -> active -> done
      detail: `${kind} at ${target.name} (${sectors[target.sector].name}). `
        + `Pays on arrival with the log to prove it.`,
    });
  }

  return {
    seed, sectors, systems, home: home.id, contracts, refits, discoveryKinds,
    totals: {
      systems: systems.length,
      worlds: systems.reduce((n, s) => n + s.worlds.length, 0),
      sites: siteTotal,
      discoveryKinds: discoveryKinds.length,
      contracts: contracts.length,
      refits: refits.length,
      beacons: systems.filter((s) => s.beacon).length,
    },
  };
}

// Route economics: distance becomes fuel and days; discoveries bend both.
export function routeCost(from, to, state) {
  const d = dist(from.x, from.y, to.x, to.y);
  let fuel = Math.max(4, Math.round(d / 14));
  const driveTier = state.refitsOwned.filter((r) => r.startsWith('drive-')).length;
  fuel = Math.round(fuel * (1 - driveTier * 0.09));
  if (state.buffs.cheapJump) fuel = Math.round(fuel * 0.6);
  const days = Math.max(1, Math.round(d / 320));
  return { distance: Math.round(d), fuel, days };
}
