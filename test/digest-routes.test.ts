import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import type { Night } from '../src/digest/types.js';

let dir: string;
const app = () =>
  createApp({ adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir: dir });

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'rig-routes-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const entry = (job: string, status: string, owner: string | null, at = '2026-01-01T01:00:00+01:00') =>
  JSON.stringify({ at, job, status, owner });

describe('GET /digest/:night', () => {
  it('renders a table sorted by job, owner null as a dash', async () => {
    writeFileSync(join(dir, '2026-01-01.jsonl'), [entry('b', 'ok', null), entry('a', 'ok', 'rook')].join('\n'));
    const res = await app().request('/digest/2026-01-01');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html.indexOf('<td>a</td>')).toBeLessThan(html.indexOf('<td>b</td>'));
    expect(html).toContain('<td>—</td>');
  });

  it('marks 3 or more retries and any fail', async () => {
    writeFileSync(
      join(dir, '2026-01-01.jsonl'),
      [entry('a', 'retry', 'x'), entry('a', 'retry', 'x'), entry('a', 'retry', 'x'), entry('a', 'ok', 'x'), entry('b', 'fail', 'x')].join('\n'),
    );
    const html = await (await app().request('/digest/2026-01-01')).text();
    expect(html).toContain('3 !');
    expect(html).toContain('fail !');
  });

  it('returns 404 for a night with no file', async () => {
    expect((await app().request('/digest/2000-01-01')).status).toBe(404);
  });

  it('returns 404 for a night that is not a date', async () => {
    expect((await app().request('/digest/..%2Fsecret')).status).toBe(404);
  });

  it('renders "nothing ran" for an empty file', async () => {
    writeFileSync(join(dir, '2026-01-01.jsonl'), '');
    const res = await app().request('/digest/2026-01-01');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('nothing ran');
  });

  it('renders the night around a bad line and says so', async () => {
    writeFileSync(join(dir, '2026-01-01.jsonl'), [entry('a', 'ok', 'x'), '{broken'].join('\n'));
    const res = await app().request('/digest/2026-01-01');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('<td>a</td>');
    expect(html).toContain('1 line(s) in the log could not be read');
  });
});

describe('GET /api/digest/:night', () => {
  it('returns the same jobs in the same order as the page', async () => {
    writeFileSync(join(dir, '2026-01-01.jsonl'), [entry('b', 'ok', 'x'), entry('a', 'ok', 'x'), entry('c', 'ok', 'x')].join('\n'));
    const json = (await (await app().request('/api/digest/2026-01-01')).json()) as Night;
    const html = await (await app().request('/digest/2026-01-01')).text();
    const inPage = [...html.matchAll(/<tr><td>([a-z])<\/td>/g)].map((m) => m[1]);
    expect(json.rows.map((r) => r.job)).toEqual(inPage);
    expect(inPage).toEqual(['a', 'b', 'c']);
  });

  it('returns 404 for a night with no file', async () => {
    const res = await app().request('/api/digest/2000-01-01');
    expect(res.status).toBe(404);
  });

  it('returns no rows for an empty file and counts a bad line', async () => {
    writeFileSync(join(dir, '2026-01-01.jsonl'), '{broken\n');
    const json = (await (await app().request('/api/digest/2026-01-01')).json()) as Night;
    expect(json.rows).toEqual([]);
    expect(json.badLines).toBe(1);
  });
});

describe('status board links', () => {
  it('links each night to its digest with counts', async () => {
    writeFileSync(join(dir, '2026-01-01.jsonl'), [entry('a', 'ok', 'x'), entry('a', 'retry', 'x')].join('\n'));
    const html = await (await app().request('/')).text();
    expect(html).toContain('href="/digest/2026-01-01"');
    expect(html).toContain('ok 1 · retry 1 · fail 0');
  });
});
