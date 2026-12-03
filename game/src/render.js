// Rendering: track, kerbs, start line, cars, HUD and screens.
import { FIELD, FONT, PALETTE, TOTAL_LAPS, TRACK_WIDTH } from './config.js';
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COUNT = 'countdown';

export function formatTime(sec) {
  if (!sec || sec <= 0) return '0:00.0';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
export function formatBest(sec) { return sec && sec > 0 ? formatTime(sec) : '--:--.-'; }
export function speedKmh(speed) { return Math.round(Math.abs(speed) * 0.62); }

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }
  function text(v, x, y, size, color, align = 'left', bold = false) {
    ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'top';
    ctx.fillText(v, x, y);
  }
  function panel(x, y, w, h, alpha = 0.88) {
    ctx.fillStyle = `rgba(13,22,17,${alpha})`;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,213,74,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  }
  function drawTrack(state) {
    const pts = state.track.pts;
    // grass with mowing stripes
    ctx.fillStyle = PALETTE.grass; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.grassAlt;
    for (let i = 0; i < 8; i++) if (i % 2 === 0) ctx.fillRect(i * 160, 0, 80, FIELD.height);
    // sand border then asphalt
    for (const [width, color] of [[TRACK_WIDTH + 26, PALETTE.sand], [TRACK_WIDTH + 14, '#f0f0ea'], [TRACK_WIDTH, PALETTE.track]]) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.closePath(); ctx.stroke();
    }
    // kerbs: red/white dashes along both edges using sampled points
    for (let i = 0; i < pts.length; i += 4) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      ctx.fillStyle = (i / 4) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      for (const side of [-1, 1]) {
        const ox = nx * side * (TRACK_WIDTH / 2 + 3), oy = ny * side * (TRACK_WIDTH / 2 + 3);
        ctx.fillRect(p.x + ox - 4, p.y + oy - 4, 8, 8);
      }
    }
    // centre dashes
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([22, 26]);
    ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.setLineDash([]);
    // start / finish checkered line at dist 0
    const s = pts[0], q = pts[1];
    const ang = Math.atan2(q.y - s.y, q.x - s.x), nx = -Math.sin(ang), ny = Math.cos(ang);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      const along = -TRACK_WIDTH / 2 + r * (TRACK_WIDTH / 8);
      const across = (c - 1) * 9;
      ctx.save(); ctx.translate(s.x + nx * along + Math.cos(ang) * across, s.y + ny * along + Math.sin(ang) * across);
      ctx.rotate(ang); ctx.fillRect(-4, -TRACK_WIDTH / 16, 9, TRACK_WIDTH / 8); ctx.restore();
    }
    text('START / FINISH', s.x + nx * (TRACK_WIDTH / 2 + 22), s.y + ny * (TRACK_WIDTH / 2 + 22) - 10, 15, '#ffffff', 'center', true);
    // infield label
    text('NEON RIDGE', 640, 330, 34, 'rgba(255,255,255,0.28)', 'center', true);
    text('GRAND PRIX CIRCUIT', 640, 368, 16, 'rgba(255,255,255,0.28)', 'center', true);
  }
  function drawCar(car, label) {
    ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(-17, -8, 40, 20, 6); ctx.fill();
    ctx.fillStyle = car.color; ctx.beginPath(); ctx.roundRect(-19, -10, 38, 20, 7); ctx.fill();
    ctx.fillStyle = '#17202a'; ctx.beginPath(); ctx.roundRect(2, -7, 13, 14, 4); ctx.fill();
    ctx.fillStyle = '#0c0c0c';
    for (const [wx, wy] of [[-13, -11], [11, -11], [-13, 7], [11, 7]]) ctx.fillRect(wx, wy, 9, 5);
    ctx.fillStyle = '#fff'; ctx.fillRect(17, -8, 3, 5); ctx.fillRect(17, 3, 3, 5);
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.roundRect(car.x - 22, car.y - 30, 44, 15, 4); ctx.fill();
    text(label, car.x, car.y - 29, 11, '#fff', 'center', true);
  }
  function drawHud(state) {
    panel(16, 14, 252, 104);
    text(`LAP ${Math.min(state.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 32, 24, 30, PALETTE.accent, 'left', true);
    text(`TIME  ${formatTime(state.time)}`, 32, 62, 19, PALETTE.text);
    text(`BEST  ${formatBest(state.bestLap)}`, 32, 88, 19, PALETTE.muted);
    panel(1012, 14, 252, 104);
    text(`${speedKmh(state.player.speed)} km/h`, 1248, 24, 34, PALETTE.text, 'right', true);
    text('SPEED', 1248, 64, 15, PALETTE.muted, 'right', true);
    text(`POS  ${state.position} / 4`, 1248, 86, 20, PALETTE.accent, 'right', true);
    panel(492, 14, 296, 44, 0.72);
    text(state.finished ? 'FINISH!' : state.offTrack ? 'OFF TRACK - SLOW!' : 'NEON RIDGE GP - 3 LAPS', 640, 24, 19, state.offTrack && !state.finished ? '#ff8a80' : PALETTE.text, 'center', true);
  }
  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1a12'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawTrack(state);
    for (const r of state.rivals) drawCar(r, r.name.toUpperCase());
    drawCar(state.player, 'YOU');
    drawHud(state);
    if (screen === SCREEN_TITLE) {
      panel(340, 196, 600, 300);
      text('NEON RIDGE GP', 640, 224, 52, PALETTE.accent, 'center', true);
      text('Top-down grand prix racing', 640, 292, 24, PALETTE.text, 'center');
      text('Arrows / WASD drive - Space starts - P pauses - R restarts', 640, 336, 19, PALETTE.muted, 'center');
      text('Beat Azure, Ember and Violet over 3 laps.', 640, 368, 19, PALETTE.muted, 'center');
      text(`Best race  ${formatBest(best)}`, 640, 402, 19, PALETTE.text, 'center');
      text('PRESS SPACE OR CLICK TO RACE', 640, 440, 24, '#7CFC9A', 'center', true);
    } else if (screen === SCREEN_COUNT) {
      const n = Math.ceil(state.countdown);
      text(state.countdown > 0.4 ? String(n) : 'GO!', 640, 280, 110, PALETTE.accent, 'center', true);
      text('Get ready...', 640, 410, 26, '#fff', 'center', true);
    } else if (screen === SCREEN_PAUSED) {
      panel(440, 260, 400, 160);
      text('PAUSED', 640, 292, 42, PALETTE.text, 'center', true);
      text('Press P to resume', 640, 356, 21, PALETTE.muted, 'center');
    } else if (screen === SCREEN_OVER) {
      panel(340, 180, 600, 330);
      text('FINISH!', 640, 204, 52, PALETTE.accent, 'center', true);
      text(`You finished P${state.position} of 4`, 640, 276, 27, PALETTE.text, 'center', true);
      text(`Race time  ${formatTime(state.finishTime || state.time)}`, 640, 322, 22, PALETTE.text, 'center');
      text(`Best lap  ${formatBest(state.bestLap)}    Last lap  ${formatTime(state.lastLap)}`, 640, 356, 20, PALETTE.muted, 'center');
      text(`Final speed  ${speedKmh(state.player.speed)} km/h - Lap ${TOTAL_LAPS} / ${TOTAL_LAPS} complete`, 640, 390, 19, PALETTE.muted, 'center');
      text('PRESS SPACE OR CLICK TO RACE AGAIN', 640, 438, 22, '#7CFC9A', 'center', true);
    }
  }
  resize(); window.addEventListener('resize', resize);
  return { draw };
}
