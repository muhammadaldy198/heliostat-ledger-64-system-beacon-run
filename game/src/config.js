// HELIOSTAT LEDGER — 64-System Beacon Run
// config.js — the whole expedition in numbers. Every count below is generated
// procedurally at load (world.js), not painted on: 64 systems in 12 sectors,
// 4 worlds per system (256 worlds), 4 landing sites per world (1,024 sites),
// 160 discovery kinds, 48 contracts, 36 refits, 12 beacons, 90 days.

export const TITLE = 'HELIOSTAT LEDGER';
export const SUBTITLE = '64-System Beacon Run · 12 beacons · 90 days';

export const COUNTS = {
  sectors: 12,
  systems: 64,
  worldsPerSystem: 4,        // 64 x 4   = 256 worlds
  sitesPerWorld: 4,          // 256 x 4  = 1,024 sites
  discoveryKinds: 160,       // 16 signatures x 10 forms
  contracts: 48,
  refitLines: 9,
  refitTiers: 4,             // 9 x 4    = 36 refits
  beacons: 12,               // one dark beacon per sector
  days: 90,
};

export const VIEW = { width: 1280, height: 800 };

// Palette: deep ink space, brass instruments, signal teal, beacon amber.
// One original look across chart, flight, surface and dock.
export const COLORS = {
  ink: '#070d1a',
  panel: '#0d1730',
  panelEdge: '#2b4470',
  panelSoft: '#12203f',
  text: '#eef3ff',
  muted: '#9db2d8',
  faint: '#63779e',
  brass: '#e8b44a',
  amber: '#ffb02e',
  teal: '#2ee6c8',
  cyan: '#53c7ff',
  rose: '#ff6b81',
  green: '#7ee787',
  violet: '#b79cff',
};

export const STAR_TYPES = [
  { kind: 'G2 amber dwarf', color: '#ffd27a', wind: 1.0 },
  { kind: 'K1 orange dwarf', color: '#ffab5e', wind: 0.7 },
  { kind: 'M4 red dwarf', color: '#ff7a5c', wind: 0.45 },
  { kind: 'F0 pale sun', color: '#fff3c4', wind: 1.35 },
  { kind: 'A7 white sun', color: '#eaf2ff', wind: 1.7 },
  { kind: 'binary pair', color: '#ffe9a8', wind: 1.15 },
];

export const WORLD_TYPES = [
  'ocean world', 'glass desert', 'tundra steppe', 'jungle canopy',
  'basalt highlands', 'methane shore', 'coral shallows', 'ash plains',
  'crystal badlands', 'fungal lowlands', 'salt flats', 'storm giant moon',
];

// 16 signatures x 10 forms = 160 discovery kinds. Each kind carries a
// consequence that changes the next move (see discoveryEffect in world.js).
export const DISCOVERY_SIGNATURES = [
  'ion', 'amber', 'velvet', 'hollow', 'singing', 'frozen', 'luminous', 'buried',
  'tidal', 'magnetic', 'crystal', 'ember', 'silent', 'spiral', 'ancient', 'living',
];
export const DISCOVERY_FORMS = [
  'vent', 'reef', 'archive', 'garden', 'engine', 'choir', 'vault', 'harbor',
  'observatory', 'seed bank',
];

export const SECTOR_NAMES = [
  'Cinder Reach', 'The Long Shallows', 'Vesper Drift', 'Tallyman Belt',
  'Saffron Expanse', 'Quiet Meridian', 'Glasshouse Rim', 'The Ninth Ledger',
  'Heliostat Deep', 'Widow’s Crossing', 'Pale Cartography', 'Beaconfall',
];

export const CONTRACT_KINDS = [
  'Survey', 'Sample run', 'Beacon audit', 'Rescue beacon', 'Cargo relay',
  'Chart the gap', 'Relic recovery', 'Weather watch',
];

export const REFIT_LINES = [
  { id: 'tank', name: 'Long Tank', effect: '+25 max fuel' },
  { id: 'scoop', name: 'Solar Scoop', effect: 'scan refills fuel' },
  { id: 'hull', name: 'Brass Plating', effect: '+25 max hull' },
  { id: 'drive', name: 'Ledger Drive', effect: 'jumps cost less fuel' },
  { id: 'array', name: 'Wide Array', effect: 'scan reveals farther' },
  { id: 'rover', name: 'Rover Treads', effect: 'rover faster, samples richer' },
  { id: 'shield', name: 'Wind Shield', effect: 'solar wind pushes less' },
  { id: 'lab', name: 'Field Lab', effect: 'discoveries pay more data' },
  { id: 'sail', name: 'Drift Sail', effect: 'thrust stronger, drift steadier' },
];

export const START = {
  fuel: 100, maxFuel: 100,
  hull: 100, maxHull: 100,
  credits: 160, day: 1, samples: 0, data: 0,
};
