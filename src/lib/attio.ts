// Server-side Attio CRM client.
// Reads the bearer token from env (ATTIO_API_TOKEN) — never import this in a client component.
// Attio v2 REST API docs: https://docs.attio.com/rest-api

const ATTIO_BASE = 'https://api.attio.com/v2';
const PAGE_LIMIT = 500; // Attio max page size
const MAX_PAGES = 10; // safety cap (up to 5,000 records counted exactly, then "N+")

export interface AttioSummary {
  connected: boolean;
  contacts: number | null;
  companies: number | null;
  deals: number | null;
  capped: boolean; // true if any count hit the MAX_PAGES safety cap
  error?: string;
}

function token(): string | null {
  const t = process.env.ATTIO_API_TOKEN;
  return t && t.trim() ? t.trim() : null;
}

/**
 * Count records of a standard object by paging the query endpoint.
 * Returns { count, capped } — capped=true means we stopped at the safety cap.
 * Returns null count if the object doesn't exist (404) or the request fails.
 */
async function countObject(
  object: string,
  bearer: string,
): Promise<{ count: number | null; capped: boolean }> {
  let total = 0;
  let capped = false;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetch(`${ATTIO_BASE}/objects/${object}/records/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ limit: PAGE_LIMIT, offset: page * PAGE_LIMIT }),
      cache: 'no-store',
    });
    if (!res.ok) {
      // 404 = object not enabled in this workspace; treat as "not present".
      if (res.status === 404) return { count: null, capped: false };
      throw new Error(`Attio ${object} query ${res.status}`);
    }
    const body = (await res.json()) as { data?: unknown[] };
    const rows = Array.isArray(body.data) ? body.data.length : 0;
    total += rows;
    if (rows < PAGE_LIMIT) return { count: total, capped: false };
    if (page === MAX_PAGES - 1) capped = true;
  }
  return { count: total, capped };
}

/** Fetch a live summary of the Attio workspace for the dashboard tile. */
export async function getAttioSummary(): Promise<AttioSummary> {
  const bearer = token();
  if (!bearer) {
    return { connected: false, contacts: null, companies: null, deals: null, capped: false };
  }
  try {
    const [people, companies, deals] = await Promise.all([
      countObject('people', bearer),
      countObject('companies', bearer),
      countObject('deals', bearer),
    ]);
    return {
      connected: true,
      contacts: people.count,
      companies: companies.count,
      deals: deals.count,
      capped: people.capped || companies.capped || deals.capped,
    };
  } catch (err) {
    return {
      connected: false,
      contacts: null,
      companies: null,
      deals: null,
      capped: false,
      error: err instanceof Error ? err.message : 'Attio request failed',
    };
  }
}
