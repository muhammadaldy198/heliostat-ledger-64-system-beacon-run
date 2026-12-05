// shots.js — deterministic screenshot poses: ?shot=chart|flight|surface|dock
// with &seed=2245. Each pose is a real mid-expedition state (day 37, five
// beacons lit) rendered by the game's own code, frozen for the camera.

export function applyShot(state, shot) {
  const { world } = state;
  state.day = 37;
  state.fuel = 68; state.hull = 82; state.credits = 940;
  state.data = 412; state.samples = 7; state.contractsDone = 9;
  state.beaconsLit = 5;
  state.tick = 40;
  state.frozen = true;

  // A mid-map home port and a plotted route to a dark-beacon system.
  const mid = world.systems.reduce((best, s) =>
    (Math.hypot(s.x - 430, s.y - 270) < Math.hypot(best.x - 430, best.y - 270) ? s : best));
  mid.hasDock = true; mid.visited = true; mid.scanned = true;
  state.current = mid.id;
  const beaconSystems = world.systems.filter((s) => s.beacon);
  beaconSystems.slice(0, 5).forEach((s) => { s.beaconLit = true; s.visited = true; });
  const target = beaconSystems.find((s) => !s.beaconLit && s.id !== mid.id)
    || world.systems[(mid.id + 9) % world.systems.length];
  state.selected = target.id;
  world.systems.slice(0, 14).forEach((s) => { s.visited = true; });
  target.worlds.forEach((w, i) => w.sites.forEach((site, j) => {
    site.revealed = j <= (i % 3);
  }));
  mid.worlds.forEach((w) => w.sites.forEach((site, j) => { site.revealed = j < 3; }));

  state.log = [
    'Day 34 — ion vent harvested: fuel cache +18, route replotted east.',
    'Day 35 — singing archive decoded: +30 data, beacon bearing logged.',
    `Day 36 — contract paid at ${mid.name}: +286 credits, hull patched.`,
    `Day 37 — dark beacon sighted at ${target.name}. Plotting the jump.`,
  ];
  state.buffs.beaconHint = true;

  if (shot === 'flight') {
    state.mode = 'flight';
    state.selected = mid.id;
    state.ship.x = 905; state.ship.y = 318;
    state.ship.vx = -46; state.ship.vy = 18; state.ship.angle = Math.PI - 0.35;
  } else if (shot === 'surface') {
    state.mode = 'surface';
    state.selected = mid.id;
  } else if (shot === 'dock') {
    state.mode = 'dock';
    state.selected = mid.id;
    world.contracts[0].status = 'active';
    world.contracts[1].status = 'active';
    state.refitsOwned = ['tank-1', 'array-1', 'drive-1', 'rover-1', 'lab-1'];
    state.maxFuel = 125; state.fuel = 84;
  } else {
    state.mode = 'chart';
  }
  return state;
}
