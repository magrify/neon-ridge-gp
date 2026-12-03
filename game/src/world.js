// World: smoothed closed-loop track, player physics, rival AI, laps and timing.
import { CAR, CONTROL_POINTS, TOTAL_LAPS, TRACK_WIDTH } from './config.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n], p1 = CONTROL_POINTS[i], p2 = CONTROL_POINTS[(i + 1) % n], p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < 10; s++) { const [x, y] = catmull(p0, p1, p2, p3, s / 10); pts.push({ x, y }); }
  }
  // cumulative lengths
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.dist = total; total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { pts, total };
}

export function trackPointAt(track, dist) {
  const pts = track.pts;
  let d = ((dist % track.total) + track.total) % track.total;
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (pts[mid].dist <= d) lo = mid; else hi = mid - 1; }
  const a = pts[lo], b = pts[(lo + 1) % pts.length];
  const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const t = Math.min(1, (d - a.dist) / segLen);
  const nx = -(b.y - a.y) / segLen, ny = (b.x - a.x) / segLen;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x), nx, ny, index: lo };
}

export function nearestOnTrack(track, x, y) {
  let best = null, bestD2 = Infinity;
  for (let i = 0; i < track.pts.length; i++) {
    const p = track.pts[i], dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = p; }
  }
  return { point: best, distance: Math.sqrt(bestD2), distAlong: best.dist };
}

export function nearestNearIndex(track, x, y, centreIndex, back = 6, forward = 36) {
  const pts = track.pts, n = pts.length;
  let bestIdx = centreIndex, bestD2 = Infinity;
  for (let k = -back; k <= forward; k++) {
    const i = ((centreIndex + k) % n + n) % n;
    const pt = pts[i], dx = x - pt.x, dy = y - pt.y, d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
  }
  return { point: pts[bestIdx], distance: Math.sqrt(bestD2), distAlong: pts[bestIdx].dist, index: bestIdx };
}

export function createWorld(random) {
  const track = buildTrack();
  const start = trackPointAt(track, 0);
  function makeCar(dist, lateral, color, isPlayer) {
    const p = trackPointAt(track, dist);
    return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: p.angle, speed: 0, dist, lateral, color, isPlayer, lapDist: dist, lastDist: dist, totalDist: 0 };
  }
  const player = makeCar(-12, -16, '#ffb400', true);
  const rivals = [
    { ...makeCar(-12, 16, '#29b6f6', false), pace: 0.86 + random() * 0.04, name: 'Azure' },
    { ...makeCar(-46, -16, '#ef5350', false), pace: 0.82 + random() * 0.04, name: 'Ember' },
    { ...makeCar(-46, 16, '#ab7be8', false), pace: 0.78 + random() * 0.04, name: 'Violet' },
  ];
  const state = {
    track, player, rivals, lap: 1, totalLaps: TOTAL_LAPS, time: 0, lapStart: 0,
    lastLap: 0, bestLap: 0, finished: false, finishTime: 0, countdown: 0, offTrack: false, position: 4,
  };
  function reset() {
    const fresh = createWorldFresh(random);
    Object.assign(state.player, fresh.player);
    state.rivals.splice(0, state.rivals.length, ...fresh.rivals);
    state.lap = 1; state.time = 0; state.lapStart = 0; state.lastLap = 0; state.bestLap = 0;
    state.finished = false; state.finishTime = 0; state.countdown = 3.2; state.offTrack = false; state.position = 4;
    const rn = nearestOnTrack(track, state.player.x, state.player.y);
    state.player._lastAlong = rn.distAlong; state.player.trackIdx = track.pts.indexOf(rn.point); state.player.totalDist = 0;
  }
  function createWorldFresh(rng) {
    const mk = (dist, lateral, color, isPlayer) => {
      const p = trackPointAt(track, dist);
      return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: p.angle, speed: 0, dist, lateral, color, isPlayer, totalDist: 0 };
    };
    return {
      player: mk(-12, -16, '#ffb400', true),
      rivals: [
        { ...mk(-12, 16, '#29b6f6', false), pace: 0.86, name: 'Azure' },
        { ...mk(-46, -16, '#ef5350', false), pace: 0.82, name: 'Ember' },
        { ...mk(-46, 16, '#ab7be8', false), pace: 0.79, name: 'Violet' },
      ],
    };
  }
  function step(dt, drive) {
    let events = 0;
    if (state.countdown > 0) { state.countdown -= dt; return events; }
    if (state.finished) { // cars roll to a stop
      state.player.speed *= Math.max(0, 1 - 2 * dt);
      return events;
    }
    state.time += dt;
    const p = state.player;
    const near = p.trackIdx !== undefined ? nearestNearIndex(track, p.x, p.y, p.trackIdx) : nearestOnTrack(track, p.x, p.y);
    state.offTrack = near.distance > TRACK_WIDTH / 2 - 6;
    const maxF = state.offTrack ? CAR.maxSpeed * 0.45 : CAR.maxSpeed;
    if (drive.throttle > 0) p.speed += CAR.accel * dt;
    else if (drive.throttle < 0) p.speed -= (p.speed > 0 ? CAR.brake : CAR.accel * 0.6) * dt;
    p.speed -= p.speed * CAR.drag * dt * (state.offTrack ? 2.2 : 1);
    p.speed = Math.max(-CAR.maxReverse, Math.min(maxF + 20, p.speed));
    if (Math.abs(p.speed) < 2 && drive.throttle === 0) p.speed = 0;
    const steerAmount = drive.steer * CAR.grip * dt * Math.min(1, Math.abs(p.speed) / 90) * (p.speed < 0 ? -1 : 1);
    p.angle += steerAmount * (0.55 + 0.45 * Math.min(1, Math.abs(p.speed) / CAR.maxSpeed));
    const prevDist = p.totalDist;
    p.x += Math.cos(p.angle) * p.speed * dt;
    p.y += Math.sin(p.angle) * p.speed * dt;
    p.x = Math.max(24, Math.min(1256, p.x)); p.y = Math.max(24, Math.min(696, p.y));
    // progress: project movement onto track distance, unwrapped by nearest sample continuity
    const near2 = p.trackIdx !== undefined ? nearestNearIndex(track, p.x, p.y, p.trackIdx) : nearestOnTrack(track, p.x, p.y);
    let delta = near2.distAlong - (p._lastAlong ?? near2.distAlong);
    if (delta < -track.total / 2) delta += track.total;
    if (delta > track.total / 2) delta -= track.total;
    if (Math.abs(delta) < 60) p.totalDist += delta;
    p._lastAlong = near2.distAlong; p.trackIdx = near2.index;
    if (prevDist < (state.lap) * track.total && p.totalDist >= state.lap * track.total) {
      const lapTime = state.time - state.lapStart;
      state.lastLap = lapTime; if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
      state.lapStart = state.time; events |= EVENT_LAP;
      if (state.lap >= TOTAL_LAPS) { state.finished = true; state.finishTime = state.time; events |= EVENT_FINISH; }
      else state.lap += 1;
    }
    // rivals follow the centreline
    for (const r of state.rivals) {
      const targetSpeed = CAR.maxSpeed * r.pace * (state.time < 2 ? state.time / 2 : 1);
      r.speed += Math.sign(targetSpeed - r.speed) * Math.min(Math.abs(targetSpeed - r.speed), CAR.accel * dt);
      r.dist += r.speed * dt; r.totalDist = r.dist + 60;
      const wobble = Math.sin(r.dist * 0.004 + r.pace * 20) * 14;
      const pt = trackPointAt(track, r.dist);
      r.x = pt.x + pt.nx * wobble; r.y = pt.y + pt.ny * wobble; r.angle = pt.angle;
      // simple collision: slow player if overlapping a rival
      const dx = p.x - r.x, dy = p.y - r.y;
      if (dx * dx + dy * dy < 34 * 34 && Math.abs(p.speed) > Math.abs(r.speed)) p.speed = r.speed * 0.92;
    }
    // position by total progress
    const all = [p.totalDist, ...state.rivals.map(r => r.totalDist)].sort((a, b) => b - a);
    state.position = all.indexOf(p.totalDist) + 1;
    return events;
  }
  // initialise _lastAlong
  const initNear = nearestOnTrack(track, state.player.x, state.player.y);
  state.player._lastAlong = initNear.distAlong;
  state.player.trackIdx = track.pts.indexOf(initNear.point);
  state.countdown = 3.2;
  return { state, reset, step, track };
}

/** Autopilot drive toward a point ahead on the track: used by screenshot staging. */
export function autopilotDrive(state) {
  const p = state.player;
  const base = p.trackIdx !== undefined ? state.track.pts[p.trackIdx].dist : nearestOnTrack(state.track, p.x, p.y).distAlong;
  const ahead = trackPointAt(state.track, base + 90);
  let want = Math.atan2(ahead.y - p.y, ahead.x - p.x);
  let diff = want - p.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = diff > 0.06 ? 1 : diff < -0.06 ? -1 : 0;
  const throttle = Math.abs(diff) > 0.55 && p.speed > 170 ? 0 : 1;
  return { throttle, steer, brake: false };
}
