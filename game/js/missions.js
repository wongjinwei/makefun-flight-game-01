// missions.js — three sorties with different goals. Ring Run is a pure
// ring course; Canyon Delivery ends with a landing on the strip; Time
// Trial is a longer course against a 150-second clock.
import { coursePoints } from './rings.js';

export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    blurb: 'Thread 8 rings down the canyon. No clock, no landing — just fly clean.',
    ringCount: 8,
    timeLimit: 0, // no clock
    needLanding: false,
    seed: 1.1,
  },
  {
    id: 'delivery',
    name: 'Canyon Delivery',
    blurb: 'Thread 5 rings, then put her down on the strip. A landing finishes the sortie.',
    ringCount: 5,
    timeLimit: 0,
    needLanding: true,
    seed: 2.7,
  },
  {
    id: 'time-trial',
    name: 'Time Trial',
    blurb: 'Thread 10 rings before the 150-second clock runs out. Full throttle burns fuel fast.',
    ringCount: 10,
    timeLimit: 150,
    needLanding: false,
    seed: 4.3,
  },
];

// Where every sortie starts: airborne over the canyon, heading south down
// the course. The course is anchored to this point.
export const START_POS = { x: -150, z: 1000, heading: 0.1 };

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

export function createSortie(mission, heightAt) {
  return {
    mission,
    points: coursePoints(mission.ringCount, mission.seed, heightAt, START_POS),
    ringsPassed: 0,
    startTime: 0,
    elapsed: 0,
    score: 0,
    outcome: null, // 'landed' | 'crashed' | 'out-of-fuel' | 'time-up' | 'complete'
    outcomeNote: '',
  };
}

export function scoreFor(sortie, timeLeft) {
  // Rings are worth 100 each; a clean landing adds 250; unused time adds
  // 2 a second on the clock missions; damage costs 5 a percent.
  let s = sortie.ringsPassed * 100;
  if (sortie.outcome === 'landed') s += 250;
  if (sortie.mission.timeLimit > 0 && timeLeft > 0) s += Math.round(timeLeft) * 2;
  return Math.max(0, s);
}

export function objectiveText(sortie, ringsLeft, timeLeft) {
  const m = sortie.mission;
  if (m.id === 'delivery') {
    return ringsLeft > 0
      ? `Fly through ring ${sortie.ringsPassed + 1} of ${m.ringCount}, then land on the strip`
      : 'All rings done — land on the strip to finish';
  }
  if (m.id === 'time-trial') {
    return `Ring ${sortie.ringsPassed + 1} of ${m.ringCount} — ${Math.max(0, Math.ceil(timeLeft))}s left`;
  }
  return `Ring ${sortie.ringsPassed + 1} of ${m.ringCount}`;
}
