import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashToTabIndex,
  pickSnapTarget,
  stepSpring,
  solveDistanceConstraint,
  findActiveScheduleIndex,
  type VerletNode,
  type ScheduleItem,
} from './portfolioLogic';

test('hashToTabIndex maps valid hashes and falls back to 0', () => {
  assert.equal(hashToTabIndex('#beranda'), 0);
  assert.equal(hashToTabIndex('#karya'), 2);
  assert.equal(hashToTabIndex('SERTIFIKAT'), 3);
  assert.equal(hashToTabIndex('#keseharian'), 4);
  assert.equal(hashToTabIndex('#unknown'), 0);
  assert.equal(hashToTabIndex(''), 0);
});

test('pickSnapTarget snaps to nearest tab and respects flick velocity', () => {
  assert.equal(pickSnapTarget(1.2, 0, 4), 1);
  assert.equal(pickSnapTarget(1.6, 0, 4), 2);
  assert.equal(pickSnapTarget(1.25, 0.8, 4), 2);
  assert.equal(pickSnapTarget(1.75, -0.8, 4), 1);
  assert.equal(pickSnapTarget(-0.5, -1.0, 4), 0);
  assert.equal(pickSnapTarget(4.5, 1.0, 4), 4);
});

test('stepSpring converges smoothly to target', () => {
  let state = { position: 0, velocity: 0 };
  for (let i = 0; i < 120; i++) {
    state = stepSpring(state, 3, 1 / 60);
  }
  assert.ok(Math.abs(state.position - 3) < 0.01);
  assert.ok(Math.abs(state.velocity) < 0.05);
});

test('solveDistanceConstraint preserves pinned anchor and restores rest length', () => {
  const a: VerletNode = { x: 100, y: 10, oldX: 100, oldY: 10, pinned: true };
  const b: VerletNode = { x: 100, y: 50, oldX: 100, oldY: 50 };
  solveDistanceConstraint(a, b, 20, 1);
  assert.equal(a.x, 100);
  assert.equal(a.y, 10);
  assert.ok(Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - 20) < 0.001);
});

test('findActiveScheduleIndex detects active and upcoming activities', () => {
  const schedule: ScheduleItem[] = [
    { jamMulai: 8 * 60, jamSelesai: 13 * 60, judul: 'Kuliah' },
    { jamMulai: 13 * 60 + 30, jamSelesai: 16 * 60, judul: 'Ngoding' },
    { jamMulai: 16 * 60 + 15, jamSelesai: 18 * 60, judul: 'Main Bola' },
  ];
  assert.deepEqual(findActiveScheduleIndex(schedule, 10 * 60), { index: 0, status: 'active' });
  assert.deepEqual(findActiveScheduleIndex(schedule, 13 * 60 + 15), { index: 1, status: 'next' });
  assert.deepEqual(findActiveScheduleIndex(schedule, 22 * 60), { index: 0, status: 'next' });
});
