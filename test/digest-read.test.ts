import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readNight } from '../src/digest/read.js';

describe('readNight on the real night', () => {
  it('reads 2026-10-28: 5 jobs, 1 bad line', () => {
    const night = readNight('runs', '2026-10-28');
    expect(night).not.toBeNull();
    expect(night?.badLines).toBe(1);
    expect(night?.rows.map((r) => r.job)).toEqual([
      'digest/render',
      'fixtures/refresh',
      'lane/sync',
      'notes/backup',
      'rig/rotate-logs',
    ]);
  });

  it('counts runs, retries, last status and last error per job', () => {
    const rows = readNight('runs', '2026-10-28')?.rows ?? [];
    const fixtures = rows.find((r) => r.job === 'fixtures/refresh');
    expect(fixtures).toMatchObject({ runs: 4, retries: 3, lastStatus: 'ok', lastError: 'upstream 503', owner: 'rook' });
    expect(fixtures?.firstAt).toBe('2026-10-29T01:30:00+01:00');
    expect(fixtures?.lastAt).toBe('2026-10-29T01:37:00+01:00');
    expect(rows.find((r) => r.job === 'notes/backup')).toMatchObject({ lastStatus: 'fail', lastError: 'quota exceeded' });
  });

  it('counts log lines per status', () => {
    expect(readNight('runs', '2026-10-28')?.counts).toEqual({ ok: 10, retry: 4, fail: 1 });
  });

  it('keeps a row whose owner is null', () => {
    const row = readNight('runs', '2026-10-28')?.rows.find((r) => r.job === 'digest/render');
    expect(row).toMatchObject({ owner: null, runs: 1, retries: 0 });
  });
});

describe('readNight on temp files', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'rig-runs-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('returns null for a night that is not a plain date', () => {
    expect(readNight(dir, '../etc/passwd')).toBeNull();
    expect(readNight(dir, '2026-1-1')).toBeNull();
  });

  it('returns null for a night with no file', () => {
    expect(readNight(dir, '2000-01-01')).toBeNull();
  });

  it('returns no rows for an empty file', () => {
    writeFileSync(join(dir, '2026-01-01.jsonl'), '');
    expect(readNight(dir, '2026-01-01')).toEqual({ night: '2026-01-01', rows: [], counts: { ok: 0, retry: 0, fail: 0 }, badLines: 0 });
  });

  it('counts lines that are not valid entries instead of throwing', () => {
    writeFileSync(
      join(dir, '2026-01-02.jsonl'),
      [
        'not json',
        '[1,2]',
        '{"at":"2026-01-02T01:00:00+01:00","job":"a","status":"weird","owner":"x"}',
        '{"job":"a","status":"ok"}',
        '{"at":"2026-01-02T01:00:00+01:00","job":"a","status":"ok","owner":"x"}',
        '',
      ].join('\r\n'),
    );
    const night = readNight(dir, '2026-01-02');
    expect(night?.badLines).toBe(4);
    expect(night?.rows).toHaveLength(1);
  });
});
