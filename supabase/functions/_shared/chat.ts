// Pure helpers for the Record Assistant: input validation, language choice and prompt building.
import { HttpError } from './http.ts';
import type { ChatMessage } from './llm.ts';

export const LANGUAGES = { en: 'English', kn: 'Kannada', te: 'Telugu' } as const;
export type Lang = keyof typeof LANGUAGES;

const MAX_MESSAGES = 12;
const MAX_CHARS = 1000;

export function validateChatInput(body: Record<string, unknown>): { messages: ChatMessage[]; language: Lang } {
  const language = (typeof body.language === 'string' && body.language in LANGUAGES ? body.language : 'en') as Lang;
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    throw new HttpError(400, 'invalid_messages', 'messages must be a non-empty array');
  }
  const messages = body.messages.slice(-MAX_MESSAGES).map((m) => {
    const r = m as Record<string, unknown>;
    if ((r?.role !== 'user' && r?.role !== 'assistant') || typeof r.content !== 'string' || !r.content.trim()) {
      throw new HttpError(400, 'invalid_messages', 'each message needs role user|assistant and text content');
    }
    return { role: r.role, content: r.content.slice(0, MAX_CHARS) } as ChatMessage;
  });
  if (messages[messages.length - 1].role !== 'user') {
    throw new HttpError(400, 'invalid_messages', 'the last message must be from the user');
  }
  return { messages, language };
}

// If the user writes in Kannada or Telugu script, reply in that language; otherwise the UI language.
export function replyLanguage(text: string, uiLanguage: Lang): Lang {
  if (/[ಀ-೿]/.test(text)) return 'kn';
  if (/[ఀ-౿]/.test(text)) return 'te';
  return uiLanguage;
}

export const USN_PATTERN = /\b[1-4][A-Za-z]{2}\d{2}[A-Za-z]{2}\d{3}\b/g;

export function buildPrompt(data: unknown, history: ChatMessage[], language: Lang): ChatMessage[] {
  const system = [
    'You are the Record Assistant of Campus Pro Hub, the verified achievements hub of BITM (Ballari Institute of Technology & Management).',
    'Answer ONLY from the DATA below. It contains verified records only. Never invent students, scores, ranks, events or teams.',
    'If the answer is not in DATA, say you do not have that record.',
    'Leaderboard ranks in DATA are final: use hackathon_rank / sports_rank / academic_rank / overall_rank as given; "junior" = 1st-2nd year, "senior" = 3rd-4th year.',
    'Branch champions are rows with rank 1 in branch_champions.',
    'Politely decline questions unrelated to BITM achievements, leaderboards, champions, alumni, events or teams.',
    'If greeted, greet back briefly and list what you can answer.',
    `Reply in ${LANGUAGES[language]}. Keep names, event titles and numbers exactly as in DATA. Be concise.`,
    `DATA: ${JSON.stringify(data)}`,
  ].join('\n');
  return [{ role: 'system', content: system }, ...history];
}
