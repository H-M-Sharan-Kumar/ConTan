// OpenRouter chat completion with model fallback (primary, then fallback on error/rate limit/empty reply).

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export async function complete(
  messages: ChatMessage[],
  opts: { apiKey: string; models: (string | undefined)[]; temperature?: number; fetchImpl?: typeof fetch },
): Promise<{ content: string; model: string }> {
  const doFetch = opts.fetchImpl ?? fetch;
  const models = opts.models.filter((m): m is string => !!m);
  if (!opts.apiKey || models.length === 0) throw new Error('OpenRouter is not configured');
  let lastError = '';
  for (const model of models) {
    try {
      const res = await doFetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, temperature: opts.temperature ?? 0.2 }),
        signal: AbortSignal.timeout(25_000),
      });
      if (!res.ok) {
        lastError = `${model}: HTTP ${res.status}`;
        continue;
      }
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === 'string' && content.trim()) return { content: content.trim(), model };
      lastError = `${model}: empty reply`;
    } catch (e) {
      lastError = `${model}: ${(e as Error).message}`;
    }
  }
  throw new Error(`All models failed (${lastError})`);
}
