// Neon Ridge GP tuning and track layout. Logical field 1280x720.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 92;
export const CAR = { length: 38, width: 20, maxSpeed: 335, maxReverse: 90, accel: 260, brake: 420, drag: 0.55, grip: 3.4 };
export const CONTROL_POINTS = [
  [215, 520], [215, 250], [330, 145], [560, 125], [700, 210], [830, 120],
  [1035, 150], [1095, 330], [980, 430], [1030, 570], [760, 610], [560, 520],
  [430, 610], [300, 600],
];
export const PALETTE = {
  grass: '#1d5c33', grassAlt: '#226838', infield: '#276f3e', track: '#33373d', trackEdge: '#e8e8e8',
  kerbRed: '#d63a32', kerbWhite: '#f4f4f0', sand: '#c9a86a',
  player: '#ffb400', rival1: '#29b6f6', rival2: '#ef5350', rival3: '#ab7be8',
  text: '#ffffff', dark: '#101820', accent: '#ffd54a', muted: '#cfe3d4',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'neon-ridge-gp.best';
