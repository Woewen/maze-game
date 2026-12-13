// Lantern Keeper — tuning numbers, level definitions and the dusk palette.
// One place for every knob the other modules read.

export const VIEW = {
  width: 1280,
  height: 800,
  topBarHeight: 64,
  board: { x: 20, y: 76, w: 880, h: 704 },
  panel: { x: 916, y: 76, w: 344, h: 704 },
};

export const PLAYER = {
  speedTilesPerSecond: 4.4,
  radiusTiles: 0.30,
  startFuel: 72,
  maxFuel: 100,
  fireflyFuel: 20,
  wispFuelLoss: 16,
  wispKnockbackTiles: 1.1,
  invulnerableSeconds: 1.2,
  // The map inks in everything the lantern light touches, a little
  // beyond the keeper's own corridor — exploring should feel generous.
  revealRadiusTiles: 2.6,
};

export const LEVELS = [
  {
    name: 'First Dusk',
    cols: 21,
    rows: 15,
    braid: 0.14,
    fireflies: 13,
    wisps: 1,
    wispSpeed: 2.1,
    fuelDrainPerSecond: 1.05,
    parSeconds: 80,
  },
  {
    name: 'Hedge Rows',
    cols: 27,
    rows: 19,
    braid: 0.11,
    fireflies: 17,
    wisps: 2,
    wispSpeed: 2.5,
    fuelDrainPerSecond: 1.22,
    parSeconds: 115,
  },
  {
    name: 'The Long Dark',
    cols: 33,
    rows: 23,
    braid: 0.09,
    fireflies: 22,
    wisps: 3,
    wispSpeed: 2.9,
    fuelDrainPerSecond: 1.38,
    parSeconds: 155,
  },
];

export const PALETTE = {
  sky: '#0b1220',
  panel: '#111c30',
  panelEdge: '#2a3d5f',
  ink: '#e8eef7',
  inkDim: '#93a5c4',
  hedge: '#1d4d33',
  hedgeTop: '#2e7d4f',
  hedgeShade: '#123322',
  path: '#3a3f57',
  pathEdge: '#2b2f45',
  pathLit: '#5a5a72',
  gold: '#ffc94d',
  goldDeep: '#e09a1f',
  amber: '#ffb84d',
  firefly: '#ffe98a',
  wisp: '#b388ff',
  wispCore: '#e6dbff',
  danger: '#ff6b6b',
  good: '#7be495',
  mapWall: '#274a36',
  mapPath: '#c9a45c',
  mapUnknown: '#0e1729',
};

export const FONT = {
  title: '700 64px Georgia, "Times New Roman", serif',
  heading: '700 30px Georgia, "Times New Roman", serif',
  hudBig: '700 30px "Segoe UI", system-ui, sans-serif',
  hudLabel: '700 13px "Segoe UI", system-ui, sans-serif',
  body: '400 17px "Segoe UI", system-ui, sans-serif',
  bodyBold: '700 17px "Segoe UI", system-ui, sans-serif',
  small: '400 14px "Segoe UI", system-ui, sans-serif',
};
