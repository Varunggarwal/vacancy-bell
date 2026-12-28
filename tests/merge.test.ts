import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasWord, merge, stillOpen, visible, wanted } from '../src/merge.ts';
import { sourceById, type Found, type Source } from '../src/sources.ts';
import type { State } from '../src/store.ts';

const now = new Date(2026, 11, 28, 10);
const base: State = { jobs: [], saved: {}, sources: {}, settings: { alerts: true, off: [], kinds: ['vacancy'], only: [], skip: [] } };
const sbi = sourceById('sbi') as Source;
const f = (key: string, title: string, lastDate?: string): Found => ({ key, title, url: 'https://x.in', kind: 'vacancy', lastDate });

test('first check is quiet, later checks alert only for what is new', () => {
  const a = merge(base, sbi, [f('1', 'Clerk'), f('2', 'Officer')], now);
  assert.equal(a.alerts.length, 0);
  const b = merge(a.state, sbi, [f('1', 'Clerk'), f('3', 'Manager')], now);
  assert.deepEqual(b.alerts.map((x) => x.job.key), ['3']);
  assert.equal(b.state.jobs.length, 3);
  assert.equal(merge(b.state, sbi, [f('3', 'Manager')], now).alerts.length, 0);
});

test('an extended last date alerts and updates the saved copy', () => {
  const a = merge(base, sbi, [f('1', 'Clerk', '2026-12-30')], now).state;
  a.saved = { 'sbi:1': { job: a.jobs[0], applied: false } };
  const b = merge(a, sbi, [f('1', 'Clerk', '2027-01-10')], now);
  assert.equal(b.alerts[0].reason, 'date');
  assert.equal(b.state.saved['sbi:1'].job.lastDate, '2027-01-10');
});

test('keywords, skipped words, kinds and closed jobs', () => {
  const job = (title: string, lastDate?: string) => merge({ ...base, sources: { sbi: { baselined: true } } }, sbi, [f(title, title, lastDate)], now).alerts[0];
  const with_ = (s: Partial<State['settings']>): State => ({ ...base, settings: { ...base.settings, ...s } });
  assert.equal(wanted(job('Junior Clerk'), with_({ only: ['clerk'] }), false, now), true);
  assert.equal(wanted(job('Medical Consultant'), with_({ skip: ['medical'] }), false, now), false);
  assert.equal(wanted(job('Officer'), with_({ kinds: ['result'] }), false, now), false);
  assert.equal(wanted(job('Officer', '2026-12-01'), base, false, now), false);
  assert.equal(hasWord('Subject expert', ['je']), false);
  assert.equal(hasWord('RRB JE recruitment', ['je']), true);
  assert.equal(hasWord('भर्ती सूचना', ['भर्ती']), true);
});

test('open list puts the nearest last date first and hides closed jobs', () => {
  const s = merge(base, sbi, [f('a', 'Later job', '2027-02-01'), f('b', 'Undated job'), f('c', 'Soon job', '2026-12-29'), f('d', 'Closed job', '2026-12-27')], now).state;
  assert.deepEqual(visible(s, { view: 'open', query: '' }, () => 'Banking', now).map((j) => j.key), ['c', 'a', 'b']);
  assert.deepEqual(visible(s, { view: 'all', query: 'closed' }, () => 'Banking', now).map((j) => j.key), ['d']);
  assert.equal(stillOpen({ ...s.jobs[1], posted: '2026-10-01' }, now), false);
});

test('only what appears after the first read of a site is marked new', () => {
  const a = merge(base, sbi, [f('1', 'Clerk')], now).state;
  assert.equal(a.jobs[0].fresh, undefined);
  const b = merge(a, sbi, [f('1', 'Clerk'), f('2', 'Officer')], now).state;
  assert.deepEqual(b.jobs.map((j) => j.fresh), [undefined, true]);
  assert.deepEqual(merge(b, sbi, [f('1', 'Clerk'), f('2', 'Officer')], now).state.jobs.map((j) => j.fresh), [undefined, true]);
});

test('in All notices, undated old notices go last and new ones first', () => {
  const first = merge(base, sbi, [f('old', 'Undated old'), { ...f('dated', 'Dated'), posted: '2026-12-01' }], now).state;
  const s = merge(first, sbi, [f('old', 'Undated old'), f('fresh', 'Undated new')], now).state;
  assert.deepEqual(visible(s, { view: 'all', query: '' }, () => 'Banking', now).map((j) => j.key), ['fresh', 'dated', 'old']);
});

test('new jobs come first in Open to apply for two days, then go by last date', () => {
  const first = merge(base, sbi, [f('soon', 'Soon', '2026-12-29')], now).state;
  const s = merge(first, sbi, [f('soon', 'Soon', '2026-12-29'), f('new', 'New one', '2027-02-01')], now).state;
  const keys = (at: Date) => visible(s, { view: 'open', query: '' }, () => 'Banking', at).map((j) => j.key);
  assert.deepEqual(keys(now), ['new', 'soon']);
  assert.deepEqual(keys(new Date(2026, 11, 29, 23)), ['new', 'soon']);
  assert.deepEqual(keys(new Date(2026, 11, 30, 23)), ['new']);
  const later = merge(first, sbi, [f('a', 'Later', '2027-03-01'), f('b', 'Sooner', '2027-01-05')], now).state;
  assert.deepEqual(visible(later, { view: 'open', query: '' }, () => 'Banking', new Date(2026, 11, 31, 12)).map((j) => j.key), ['b', 'a']);
});
