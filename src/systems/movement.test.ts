import { describe, expect, it } from 'vitest';
import { TUNING } from '../config';
import { mulberry32 } from '../utils/random';
import { MILO_ZONES, overlaps, stepContact } from './contacts';
import { OBSTACLES, OBSTACLE_TYPES, isObstacleType } from './obstacleCatalog';
import { ObstaclePlanner, type PlannedObstacle } from './ObstaclePlanner';
import { speedAt } from './speedCurve';
import { WaveSchedule, runSpeedAt } from './waves';
import { ENVIRONMENTS, ROUTE_LOOP_M, envAt } from './environments';

describe('speedAt', () => {
  it('starts at the start speed', () => {
    expect(speedAt(0)).toBeCloseTo(TUNING.speedStart, 5);
  });

  it('rises with distance and never passes the cap', () => {
    let prev = speedAt(0);
    for (let d = 50; d <= 20000; d += 50) {
      const v = speedAt(d);
      expect(v).toBeGreaterThan(prev);
      expect(v).toBeLessThanOrEqual(TUNING.speedMax);
      prev = v;
    }
  });

  it('is gentle early so a new player survives the first 15 s', () => {
    // At 100 m the run is still close to the start speed.
    expect(speedAt(100)).toBeLessThan(6.2);
  });

  it('treats negative distance as zero', () => {
    expect(speedAt(-10)).toBe(speedAt(0));
  });
});

describe('obstacle catalog', () => {
  it('has the 8 designed obstacle types', () => {
    expect(OBSTACLE_TYPES).toHaveLength(8);
  });

  it('lists types in unlock order', () => {
    const unlocks = OBSTACLE_TYPES.map((t) => OBSTACLES[t].unlockM);
    expect([...unlocks].sort((a, b) => a - b)).toEqual(unlocks);
  });

  it('only manhole and car door are major', () => {
    const majors = OBSTACLE_TYPES.filter((t) => OBSTACLES[t].major).sort();
    expect(majors).toEqual(['carDoor', 'manhole']);
  });

  it('every type has at least one zone with from < to', () => {
    for (const t of OBSTACLE_TYPES) {
      const zones = OBSTACLES[t].zones;
      expect(zones.length).toBeGreaterThan(0);
      for (const z of zones) expect(z.from).toBeLessThan(z.to);
    }
  });

  it('recognises valid type names', () => {
    expect(isObstacleType('carDoor')).toBe(true);
    expect(isObstacleType('spaceship')).toBe(false);
    expect(isObstacleType(null)).toBe(false);
  });
});

function plan(seed: number, untilM: number): PlannedObstacle[] {
  return new ObstaclePlanner(mulberry32(seed)).planUntil(untilM);
}

function obstaclesOnly(route: PlannedObstacle[]): PlannedObstacle[] {
  return route.filter((o) => !OBSTACLES[o.type].pickup);
}

describe('ObstaclePlanner', () => {
  it('is deterministic for the same seed', () => {
    expect(plan(123, 3000)).toEqual(plan(123, 3000));
  });

  it('differs between seeds', () => {
    const a = plan(1, 3000).map((o) => o.type);
    const b = plan(2, 3000).map((o) => o.type);
    expect(a).not.toEqual(b);
  });

  it('gives the same route whether planned in one go or in small steps', () => {
    const planner = new ObstaclePlanner(mulberry32(9));
    const stepped: PlannedObstacle[] = [];
    for (let d = 0; d <= 2000; d += 7) stepped.push(...planner.planUntil(d));
    stepped.push(...planner.planUntil(2000));
    expect(stepped).toEqual(plan(9, 2000));
  });

  it('places the first obstacle at the configured distance', () => {
    expect(plan(5, 500)[0].atM).toBe(TUNING.firstObstacleM);
  });

  it('never places a type before it unlocks', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      for (const o of obstaclesOnly(plan(seed, 4000))) {
        expect(o.atM).toBeGreaterThanOrEqual(OBSTACLES[o.type].unlockM);
      }
    }
  });

  it('introduces every type right after it unlocks', () => {
    const route = obstaclesOnly(plan(77, 4000));
    for (const t of OBSTACLE_TYPES) {
      const first = route.find((o) => o.type === t);
      expect(first, t).toBeDefined();
      const between = route.filter((o) => o.atM >= OBSTACLES[t].unlockM && o.atM < first!.atM);
      // Only other first-time introductions (types unlocking at the same distance) may come first.
      for (const o of between) {
        const isIntro = route.find((x) => x.type === o.type) === o;
        expect(isIntro, `${t} waited behind a repeat ${o.type}`).toBe(true);
      }
    }
  });

  it('keeps at least 1.2 s between obstacles, even in late hard waves and quick pairs', () => {
    for (const seed of [11, 12, 13]) {
      const planner = new ObstaclePlanner(mulberry32(seed));
      const route = obstaclesOnly(planner.planUntil(6000));
      for (let i = 1; i < route.length; i++) {
        const prev = route[i - 1];
        const endPrev = prev.atM + OBSTACLES[prev.type].lengthM;
        const gapM = route[i].atM - endPrev;
        expect(gapM).toBeGreaterThanOrEqual(1.2 * runSpeedAt(endPrev, planner.waves) - 1e-6);
      }
    }
  });

  it('places no obstacles during recovery phases', () => {
    const planner = new ObstaclePlanner(mulberry32(31));
    for (const o of obstaclesOnly(planner.planUntil(5000))) {
      expect(planner.waves.at(o.atM).def.phase).not.toBe('recovery');
    }
  });

  it('places coffee refills only in recovery, at most one per cycle', () => {
    const planner = new ObstaclePlanner(mulberry32(32));
    const refills = planner.planUntil(8000).filter((o) => o.type === 'refill');
    expect(refills.length).toBeGreaterThan(3);
    const cycles = refills.map((o) => planner.waves.at(o.atM).cycle);
    expect(new Set(cycles).size).toBe(cycles.length);
    for (const o of refills) expect(planner.waves.at(o.atM).def.phase).toBe('recovery');
  });

  it('can be limited to refills only for debugging', () => {
    const route = new ObstaclePlanner(mulberry32(3), { onlyType: 'refill' }).planUntil(2000);
    expect(route.length).toBeGreaterThan(2);
    expect(new Set(route.map((o) => o.type))).toEqual(new Set(['refill']));
  });

  it('never repeats a type three times in a row', () => {
    for (const seed of [21, 22, 23, 24]) {
      const types = obstaclesOnly(plan(seed, 8000)).map((o) => o.type);
      for (let i = 2; i < types.length; i++) {
        const three = types[i] === types[i - 1] && types[i] === types[i - 2];
        expect(three).toBe(false);
      }
    }
  });

  it('can be limited to one type for debugging', () => {
    const route = new ObstaclePlanner(mulberry32(3), { onlyType: 'carDoor' }).planUntil(600);
    expect(route.length).toBeGreaterThan(3);
    expect(new Set(route.map((o) => o.type))).toEqual(new Set(['carDoor']));
  });

  it('numbers obstacles in order', () => {
    expect(plan(8, 800).map((o) => o.index)).toEqual(plan(8, 800).map((_, i) => i));
  });
});

describe('contacts', () => {
  const zone = { from: 10, to: 11 };
  const body = MILO_ZONES.body;

  it('detects plain overlap', () => {
    expect(overlaps({ from: 0, to: 1 }, { from: 1, to: 2 })).toBe(true);
    expect(overlaps({ from: 0, to: 1 }, { from: 1.01, to: 2 })).toBe(false);
  });

  it('reports enter, stay, exit across frames', () => {
    let touching = false;
    const seen: string[] = [];
    for (let d = 8; d <= 13; d += 0.1) {
      const r = stepContact(touching, zone, body, d - 0.1, d);
      touching = r.touching;
      seen.push(...r.phases);
    }
    expect(seen[0]).toBe('enter');
    expect(seen[seen.length - 1]).toBe('exit');
    expect(seen.filter((p) => p === 'enter')).toHaveLength(1);
    expect(seen.filter((p) => p === 'exit')).toHaveLength(1);
    expect(seen.filter((p) => p === 'stay').length).toBeGreaterThan(5);
  });

  it('does not tunnel through a zone on a huge frame', () => {
    const r = stepContact(false, zone, body, 5, 20);
    expect(r.phases).toEqual(['enter', 'exit']);
    expect(r.touching).toBe(false);
  });

  it('reports nothing when far away', () => {
    expect(stepContact(false, zone, body, 0, 1).phases).toEqual([]);
  });

  it('tests the cup ahead of the body', () => {
    // At distance 8.5 the body (8.2..8.8) is clear but the cup (9.6..10.6) reaches the zone.
    expect(stepContact(false, zone, MILO_ZONES.body, 8.4, 8.5).touching).toBe(false);
    expect(stepContact(false, zone, MILO_ZONES.cup, 8.4, 8.5).touching).toBe(true);
  });
});

describe('waves', () => {
  it('cycles easy, moderate, recovery, hard', () => {
    const w = new WaveSchedule();
    const phases: string[] = [];
    let d = 0;
    for (let i = 0; i < 8; i++) {
      const seg = w.at(d);
      phases.push(seg.def.phase);
      d = seg.toM + 0.01;
    }
    expect(phases).toEqual(['easy', 'moderate', 'recovery', 'hard', 'easy', 'moderate', 'recovery', 'hard']);
  });

  it('lasts about 40 s per cycle at the start', () => {
    const w = new WaveSchedule();
    const end = w.at(0.01);
    let d = 0;
    for (let i = 0; i < 4; i++) d = w.at(d).toM + 0.001;
    expect(end.cycle).toBe(0);
    // 40 s at roughly 5.5 to 7 m/s.
    expect(d).toBeGreaterThan(40 * 5.5);
    expect(d).toBeLessThan(40 * 7.5);
  });

  it('speeds up in hard phases with smooth transitions', () => {
    const w = new WaveSchedule();
    let d = 0;
    while (w.at(d).def.phase !== 'hard') d = w.at(d).toM + 0.01;
    const hard = w.at(d);
    const mid = (hard.fromM + hard.toM) / 2;
    expect(runSpeedAt(mid, w)).toBeCloseTo(speedAt(mid) * 1.15, 6);
    // No jump at the boundary.
    expect(Math.abs(runSpeedAt(hard.fromM + 0.01, w) - runSpeedAt(hard.fromM - 0.01, w))).toBeLessThan(0.05);
  });

  it('shrinks gaps in later cycles down to a floor', () => {
    const w = new WaveSchedule();
    expect(w.gapScale(1)).toBe(1);
    expect(w.gapScale(100000)).toBeCloseTo(0.6, 6);
  });
});

describe('environments', () => {
  it('has the 6 designed environments', () => {
    expect(ENVIRONMENTS.map((e) => e.id)).toEqual(['morning', 'busy', 'construction', 'rainy', 'night', 'dream']);
  });

  it('starts in the morning and changes at the planned distances', () => {
    expect(envAt(0).env.id).toBe('morning');
    expect(envAt(299).env.id).toBe('morning');
    expect(envAt(300).env.id).toBe('busy');
    expect(envAt(650).env.id).toBe('construction');
    expect(envAt(1000).env.id).toBe('rainy');
    expect(envAt(1400).env.id).toBe('night');
    expect(envAt(1850).env.id).toBe('dream');
  });

  it('loops after the last one', () => {
    expect(envAt(ROUTE_LOOP_M + 10).env.id).toBe('morning');
    expect(envAt(ROUTE_LOOP_M + 10).lap).toBe(1);
  });

  it('lasts 40 to 60 s each at typical speeds', () => {
    for (const e of ENVIRONMENTS) {
      expect(e.lengthM / 6.5).toBeGreaterThan(40);
      expect(e.lengthM / 9).toBeLessThan(60);
    }
  });
});
