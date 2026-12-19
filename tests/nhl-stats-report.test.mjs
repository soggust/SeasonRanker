// The NHL stats API's reports, read page by page (apps/nhl/scripts/stats-report.mjs)
import assert from 'node:assert/strict';
import test from 'node:test';
import { readReport, reportUrl } from '../apps/nhl/scripts/stats-report.mjs';

// The API as it answers since 2026-12-17: a 400 to any other shape
function api(count, drop = null) {
  const asked = [];
  const get = async (url) => {
    const q = new URL(url).searchParams;
    asked.push(url);
    const range = /^gameTypeId=\d and seasonId<=(\d{8}) and seasonId>=\1$/.test(q.get('cayenneExp'));
    const limit = Number(q.get('limit'));
    if (!range || !q.get('sort') || q.get('start') === null || q.get('isAggregate') === null || q.get('isGame') === null || limit < 1 || limit > 100) throw new Error('400');
    const start = Number(q.get('start'));
    const data = Array.from({ length: count }, (_, i) => ({ playerId: i + 1 })).slice(start, start + limit);
    return { data: data.filter((r) => r.playerId !== drop), total: count };
  };
  return { get, asked };
}

test('every page of a report is read, each row once', async () => {
  for (const [count, pages] of [[829, 9], [200, 2], [100, 1], [81, 1], [0, 1]]) {
    const { get, asked } = api(count);
    const rows = await readReport(get, 'https://x.test/en', 'skater/summary', '20262027');
    assert.equal(rows.length, count);
    assert.equal(asked.length, pages);
  }
});

test('a report that comes back short is an error', async () => {
  await assert.rejects(readReport(api(250, 120).get, 'https://x.test/en', 'skater/summary', '20262027'), /249 rows of 250/);
});

test('no such report: null; a later page missing: an error', async () => {
  assert.equal(await readReport(async () => null, 'https://x.test/en', 'skater/summary', '20262027'), null);
  const { get } = api(250);
  await assert.rejects(readReport(async (u) => (u.includes('start=100') ? null : get(u)), 'https://x.test/en', 'skater/summary', '20262027'), /no rows at 100/);
});

test("a team report is sorted by the team's id", () => {
  assert.match(decodeURIComponent(reportUrl('https://x.test/en', 'team/summary', '20262027', 2, 0)), /"property":"teamId"/);
});
