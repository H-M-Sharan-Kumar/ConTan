// Record Assistant chatbot: read-only answers from verified data. Open to visitors.
// POST { messages: [{role:'user'|'assistant', content}], language: 'en'|'kn'|'te' } -> 200 { reply, language }
import { handler, HttpError, json, readJson } from '../_shared/http.ts';
import { complete } from '../_shared/llm.ts';
import { buildPrompt, replyLanguage, USN_PATTERN, validateChatInput } from '../_shared/chat.ts';
import { getCaller, serviceClient } from '../_shared/supabase.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Compact read-only snapshot of verified data (service role, fixed queries — never LLM-written SQL).
async function snapshot(db: SupabaseClient, question: string) {
  const usns = [...new Set((question.match(USN_PATTERN) ?? []).map((u) => u.toUpperCase()))].slice(0, 3);
  const [leaderboard, champions, recent, alumni, events, teams, students] = await Promise.all([
    db.from('leaderboard_scores')
      .select('full_name,usn,branch_code,group,academic_cgpa,hackathon_points,sports_points,overall_score,academic_rank,hackathon_rank,sports_rank,overall_rank')
      .or('academic_rank.lte.10,hackathon_rank.lte.10,sports_rank.lte.10,overall_rank.lte.10'),
    db.from('branch_champions').select('branch_name,pillar,group,rank,full_name,score'),
    db.from('achievements')
      .select('pillar,event_name,event_date,level,result,points,student:profiles!student_id(full_name,branch_code)')
      .eq('status', 'verified').order('verified_at', { ascending: false }).limit(15),
    db.from('alumni_hall_of_fame').select('full_name,branch_name,batch,current_job,current_company,top_achievements').limit(20),
    db.from('events_feed').select('title,type,mode,location,state,start_date,registration_deadline,url')
      .eq('status', 'approved').eq('is_past', false).order('registration_deadline').limit(15),
    db.from('teams').select('title,skills_needed,max_members,custom_event_name,event:events(title)')
      .eq('status', 'open').limit(15),
    usns.length
      ? db.from('profiles_view').select('id,full_name,usn,branch_name,current_year,is_alumni').in('usn', usns)
      : Promise.resolve({ data: [] }),
  ]);
  const studentRecords = [];
  for (const s of students.data ?? []) {
    const { data } = await db.from('achievements').select('pillar,event_name,event_date,level,result,cgpa,points')
      .eq('student_id', s.id).eq('status', 'verified');
    studentRecords.push({ ...s, id: undefined, verified_achievements: data ?? [] });
  }
  return {
    leaderboard: leaderboard.data, branch_champions: champions.data, recent_verified_achievements: recent.data,
    alumni: alumni.data, upcoming_events: events.data, open_teams: teams.data,
    ...(usns.length ? { requested_students: studentRecords, requested_usns: usns } : {}),
  };
}

Deno.serve(handler(async (req) => {
  if (req.method !== 'POST') throw new HttpError(405, 'method_not_allowed', 'Use POST');
  const { messages, language } = validateChatInput(await readJson(req));
  const db = serviceClient();

  const caller = await getCaller(req, db);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  const key = caller ? `user:${caller.id}` : `ip:${await sha256(ip)}`;
  const { data: allowed, error } = await db.rpc('chat_rate_limit_hit', { p_key: key, p_limit: 20 });
  if (error) throw error;
  if (!allowed) throw new HttpError(429, 'rate_limited', 'Message limit reached (20 per hour). Try again later.');

  const question = messages[messages.length - 1].content;
  const lang = replyLanguage(question, language);
  try {
    const data = await snapshot(db, question);
    const { content } = await complete(buildPrompt(data, messages, lang), {
      apiKey: Deno.env.get('OPENROUTER_API_KEY') ?? '',
      models: [Deno.env.get('OPENROUTER_MODEL'), Deno.env.get('OPENROUTER_FALLBACK_MODEL')],
    });
    return json({ reply: content, language: lang });
  } catch (e) {
    console.error('chat failed', e);
    throw new HttpError(503, 'assistant_unavailable', 'The assistant is busy right now, please try again.');
  }
}));
