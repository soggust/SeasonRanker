// One of the NHL stats API's reports (api.nhle.com/stats/rest), every row of a season, read page by page.
// Since 2026-12-17 the API answers only the shape its own stats page asks in ("400 Unsupported request" to
// anything else, limit=-1 included): the season as a range, a sort, and at most 100 rows a page. Sorted by
// the row's id, so a page never skips or repeats a row; a report that comes back short is an error, not a
// smaller league.
export const PAGE = 100;

export function reportUrl(base, kind, seasonId, type, start) {
  const query = {
    isAggregate: 'false',
    isGame: 'false',
    sort: JSON.stringify([{ property: idOf(kind), direction: 'ASC' }]),
    start,
    limit: PAGE,
    cayenneExp: `gameTypeId=${type} and seasonId<=${seasonId} and seasonId>=${seasonId}`,
  };
  return `${base}/${kind}?${Object.entries(query).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

// get(url) answers the parsed body (null for a 404). The rows; null when the API has no such report
export async function readReport(get, base, kind, seasonId, type = 2) {
  const id = idOf(kind);
  const rows = new Map();
  let total = 0;
  let start = 0;
  do {
    const body = await get(reportUrl(base, kind, seasonId, type, start));
    if (!Array.isArray(body?.data)) {
      if (start === 0) return null;
      throw new Error(`${kind} ${seasonId} (type ${type}): no rows at ${start} of ${total}`);
    }
    total = body.total ?? body.data.length;
    for (const row of body.data) rows.set(row[id], row);
    start += PAGE;
  } while (start < total);
  if (rows.size !== total) throw new Error(`${kind} ${seasonId} (type ${type}): ${rows.size} rows of ${total}`);
  return [...rows.values()];
}

const idOf = (kind) => (kind.startsWith('team/') ? 'teamId' : 'playerId');
