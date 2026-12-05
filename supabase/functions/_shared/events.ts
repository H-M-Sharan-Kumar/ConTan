// Pure helpers for the Event Discovery Agent: parse the LLM's JSON and keep only valid, upcoming events.

export type DiscoveredEvent = {
  title: string;
  type: 'hackathon' | 'sports';
  mode: 'online' | 'offline';
  location: string | null;
  state: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
  url: string;
  description: string | null;
};

// LLMs often wrap JSON in prose or ```json fences: take the outermost array.
export function parseJsonArray(text: string): unknown[] {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end <= start) return [];
  try {
    const v = JSON.parse(text.slice(start, end + 1));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

const isoDate = (v: unknown): string | null =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
const str = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;

export function cleanEvents(items: unknown[], today: string): DiscoveredEvent[] {
  const out: DiscoveredEvent[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const title = str(r.title, 300);
    const url = str(r.url, 2000);
    const type = String(r.type ?? '').toLowerCase();
    const mode = String(r.mode ?? '').toLowerCase();
    if (!title || !url || !/^https?:\/\//i.test(url)) continue;
    if (type !== 'hackathon' && type !== 'sports') continue;
    const e: DiscoveredEvent = {
      title,
      type,
      mode: mode === 'online' ? 'online' : 'offline',
      location: str(r.location, 200),
      state: str(r.state, 100),
      start_date: isoDate(r.start_date),
      end_date: isoDate(r.end_date),
      registration_deadline: isoDate(r.registration_deadline),
      url,
      description: str(r.description, 1000),
    };
    const relevant = e.registration_deadline ?? e.end_date ?? e.start_date;
    if (relevant && relevant < today) continue; // drop past events
    if (e.start_date && e.end_date && e.end_date < e.start_date) e.end_date = null;
    out.push(e);
  }
  return out;
}
