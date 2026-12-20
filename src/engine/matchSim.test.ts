import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuickDemoCareer } from '../data/database';
import { BALL_RADIUS, MatchSimulation, PITCH_LENGTH } from './matchSim';

test('match simulation spawns 22 players and kicks off cleanly', () => {
  const career = createQuickDemoCareer(0);
  const home = career.clubs['epl_arsenal'];
  const away = career.clubs['epl_bournemouth'];
  const sim = new MatchSimulation({ homeClub: home, awayClub: away, allPlayers: career.players, userSide: 'home', seed: 42 });

  assert.equal(sim.players.length, 22);
  assert.equal(sim.phase, 'prematch');
  sim.startMatch();
  assert.equal(sim.phase, 'kickoff');
  assert.ok(sim.ball.ownerId !== null);

  for (let i = 0; i < 40; i++) sim.step(0.05);
  assert.equal(sim.phase, 'playing');
  assert.ok(sim.matchMinute > 0);
  assert.ok(sim.ball.y >= BALL_RADIUS);
  assert.ok(Math.abs(sim.ball.x) <= PITCH_LENGTH / 2 + 3);
});

test('ball physics obeys gravity and ground bounce without tunneling', () => {
  const career = createQuickDemoCareer(0);
  const sim = new MatchSimulation({
    homeClub: career.clubs['epl_arsenal'],
    awayClub: career.clubs['epl_bournemouth'],
    allPlayers: career.players,
    userSide: 'home',
    seed: 99,
  });
  sim.startMatch();
  for (let i = 0; i < 20; i++) sim.step(0.05);
  sim.ball.ownerId = null;
  sim.ball.x = 0;
  sim.ball.z = 0;
  sim.ball.y = 4.5;
  sim.ball.vy = 0;
  sim.ball.vx = 10;
  for (let i = 0; i < 12; i++) sim.step(0.05);
  assert.ok(sim.ball.y < 4.5, 'ball should fall under gravity');
  for (let i = 0; i < 60; i++) sim.step(0.05);
  assert.ok(sim.ball.y >= BALL_RADIUS, 'ball must never tunnel below pitch');
});

test('substitutions replace active player and increment sub counter', () => {
  const career = createQuickDemoCareer(0);
  const sim = new MatchSimulation({
    homeClub: career.clubs['epl_arsenal'],
    awayClub: career.clubs['epl_bournemouth'],
    allPlayers: career.players,
    userSide: 'home',
    seed: 7,
  });
  sim.startMatch();
  const out = sim.players.find((p) => p.side === 'home' && !p.isGK)!;
  const sub = sim.homeBench[0];
  const ok = sim.makeSubstitution('home', out.id, sub.id);
  assert.equal(ok, true);
  assert.equal(sim.homeSubsUsed, 1);
  assert.ok(sim.players.some((p) => p.id === sub.id));
  assert.ok(!sim.players.some((p) => p.id === out.id));
});

test('instantSimulateRemaining completes 90 minutes with valid stats and ratings', () => {
  const career = createQuickDemoCareer(0);
  const sim = new MatchSimulation({
    homeClub: career.clubs['epl_arsenal'],
    awayClub: career.clubs['epl_bournemouth'],
    allPlayers: career.players,
    userSide: 'home',
    seed: 2026,
  });
  const result = sim.instantSimulateRemaining();
  assert.equal(sim.phase, 'fulltime');
  assert.equal(result.homeStats.possessionPct + result.awayStats.possessionPct, 100);
  assert.ok(result.homeStats.passesAttempted + result.awayStats.passesAttempted > 15, 'match must generate passes');
  assert.ok(result.ratings.length >= 22);
  assert.ok(result.motmName && result.motmName.length > 0);
  assert.equal(result.homeGoals, result.homeStats.goals);
  assert.equal(result.awayGoals, result.awayStats.goals);
});
