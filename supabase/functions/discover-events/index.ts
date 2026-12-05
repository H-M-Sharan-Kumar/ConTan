// Event Discovery Agent: Tavily search -> LLM extraction -> validated, deduped pending_review events.
// Auth: header x-cron-secret = CRON_SECRET (pg_cron), or a logged-in admin ("Scan now").
// POST {} -> 200 { found, inserted, hackathons, sports }
import { handler, HttpError, json } from '../_shared/http.ts';
import { complete } from '../_shared/llm.ts';
import { cleanEvents, parseJsonArray } from '../_shared/events.ts';
import { requireRole, serviceClient } from '../_shared/supabase.ts';

const QUERIES = [
  'upcoming hackathon India registration open',
  'hackathon Karnataka college students upcoming',
  'inter college sports tournament Karnataka upcoming',
  'national level student sports tournament India upcoming',
];

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function tavily(query: string, apiKey: string) {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, max_results: 6, search_depth: 'basic' }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Tavily HTTP ${res.status}`);
  const data = await res.json();
  return (data.results ?? []).map((r: Record<string, string>) => ({
    title: r.title, url: r.url, content: String(r.content ?? '').slice(0, 600),
  }));
}

Deno.serve(handler(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST');
  const db = serviceClient();
  const cronSecret = Deno.env.get('CRON_SECRET');
  const sent = req.headers.get('x-cron-secret');
  if (!(cronSecret && sent && timingSafeEqual(sent, cronSecret))) {
    await requireRole(req, db, ['admin', 'super_admin']);
  }

  const tavilyKey = Deno.env.get('TAVILY_API_KEY');
  if (!tavilyKey) throw new HttpError(503, 'not_configured', 'TAVILY_API_KEY is not set');

  try {
    const searches = await Promise.allSettled(QUERIES.map((q) => tavily(q, tavilyKey)));
    const results = searches.flatMap((s) => (s.status === 'fulfilled' ? s.value : []));
    if (results.length === 0) return json({ found: 0, inserted: 0, hackathons: 0, sports: 0 });

    const today = new Date().toISOString().slice(0, 10);
    const { content } = await complete([
      {
        role: 'system',
        content: 'Extract real upcoming student hackathons and sports tournaments in India from search results. ' +
          'Return ONLY a JSON array, no prose. Each item: {"title","type":"hackathon"|"sports","mode":"online"|"offline",' +
          '"location","state","start_date":"YYYY-MM-DD","end_date":"YYYY-MM-DD","registration_deadline":"YYYY-MM-DD","url","description"}. ' +
          `Today is ${today}. Skip past events, generic listing pages and anything you cannot tie to a URL from the results. Use null for unknown fields.`,
      },
      { role: 'user', content: JSON.stringify(results) },
    ], {
      apiKey: Deno.env.get('OPENROUTER_API_KEY') ?? '',
      models: [Deno.env.get('OPENROUTER_MODEL'), Deno.env.get('OPENROUTER_FALLBACK_MODEL')],
      temperature: 0,
    });

    const events = cleanEvents(parseJsonArray(content), today);
    if (events.length === 0) return json({ found: 0, inserted: 0, hackathons: 0, sports: 0 });

    // dedupe_key is computed by a DB trigger; the unique index makes repeats a no-op
    const { data: inserted, error } = await db.from('events')
      .upsert(events.map((e) => ({ ...e, source: 'agent', status: 'pending_review', dedupe_key: '' })),
        { onConflict: 'dedupe_key', ignoreDuplicates: true })
      .select('id, type');
    if (error) throw error;

    const rows = inserted ?? [];
    const hackathons = rows.filter((r) => r.type === 'hackathon').length;
    const sports = rows.length - hackathons;
    if (rows.length > 0) {
      const { data: admins } = await db.from('profiles').select('id').in('role', ['admin', 'super_admin']);
      await db.from('notifications').insert((admins ?? []).map((a) => ({
        user_id: a.id, type: 'events_found', link: '/admin/events',
        title: `Found ${rows.length} new events (${hackathons} hackathons, ${sports} sports)`,
      })));
    }
    return json({ found: events.length, inserted: rows.length, hackathons, sports });
  } catch (e) {
    // agent failures must never break the app: log and report a clean error
    console.error('discover-events failed', e);
    throw new HttpError(502, 'agent_failed', 'Event discovery failed, try again later');
  }
}));
