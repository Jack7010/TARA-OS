const GEMINI_MODELS_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_GEMINI_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-latest',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
];

function jsonResponse(body, status, cors) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

function modelPriority(name) {
  const model = name.toLowerCase();
  if (/gemini-2\.5-flash-lite(?:-latest)?$/.test(model)) return 0;
  if (model === 'gemini-2.5-flash') return 1;
  if (model === 'gemini-2.5-flash-latest') return 2;
  if (model.includes('flash-lite')) return 3;
  if (/flash(?:-[0-9][^/]*)?$/.test(model)) return 4;
  if (model.includes('flash-latest')) return 5;
  return 6;
}

async function getGeminiModels(apiKey) {
  try {
    const response = await fetch(`${GEMINI_MODELS_URL}?key=${encodeURIComponent(apiKey)}`);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.models || [])
      .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
      .map((model) => model.name?.replace(/^models\//, ''))
      .filter((name) => name && /flash/i.test(name));
  } catch (_) {
    return [];
  }
}

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return new Response('TARA Worker Ready', { headers: cors });

    let payload;
    try {
      payload = await request.json();
    } catch (_) {
      return jsonResponse({ error: 'Request body must be valid JSON' }, 400, cors);
    }
    const { prompt, workspace = 'General' } = payload || {};
    if (!prompt) {
      return jsonResponse({ error: 'Missing prompt' }, 400, cors);
    }

    const systemPrompt = `You are TARA (താര), Abi's personal AI OS assistant. Reply in warm, clear Malayalam with English technical terms inline. Active workspace: ${workspace}.`;
    const attempts = [];

    if (env.GEMINI_API_KEY) {
      const discoveredModels = await getGeminiModels(env.GEMINI_API_KEY);
      const models = [...new Set([...discoveredModels, ...DEFAULT_GEMINI_MODELS])]
        .sort((a, b) => modelPriority(a) - modelPriority(b) || a.localeCompare(b))
        .slice(0, 6);

      for (const model of models) {
        try {
          const res = await fetch(`${GEMINI_MODELS_URL}/${model}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ parts: [{ text: prompt }] }],
            }),
          });
          const body = await res.text();
          if (!res.ok) {
            attempts.push({ provider: 'gemini', model, status: res.status, body });
            continue;
          }
          let data;
          try {
            data = JSON.parse(body);
          } catch (_) {
            attempts.push({ provider: 'gemini', model, status: res.status, body: 'Invalid JSON response' });
            continue;
          }
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (text) return jsonResponse({ provider: 'gemini', model, reply: text }, 200, cors);
          attempts.push({ provider: 'gemini', model, status: res.status, body: 'No generated text in response' });
        } catch (error) {
          attempts.push({ provider: 'gemini', model, body: error.message });
        }
      }
    }

    if (env.GROQ_API_KEY) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${env.GROQ_API_KEY}` },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: prompt }],
          }),
        });
        const body = await res.text();
        if (!res.ok) {
          attempts.push({ provider: 'groq', status: res.status, body });
        } else {
          let data;
          try {
            data = JSON.parse(body);
          } catch (_) {
            attempts.push({ provider: 'groq', status: res.status, body: 'Invalid JSON response' });
          }
          const text = data?.choices?.[0]?.message?.content || '';
          if (text) return jsonResponse({ provider: 'groq', reply: text }, 200, cors);
          if (data) attempts.push({ provider: 'groq', status: res.status, body: 'No generated text in response' });
        }
      } catch (error) {
        attempts.push({ provider: 'groq', body: error.message });
      }
    }

    const error = env.GEMINI_API_KEY || env.GROQ_API_KEY
      ? 'All configured AI providers are unavailable'
      : 'No AI provider configured; set GEMINI_API_KEY and optionally GROQ_API_KEY as Worker secrets';
    return jsonResponse({ error, attempts }, 503, cors);
  },

  async scheduled(event, env, ctx) {
    // 24/7 Cloudflare Cron hook (runs in UTC)
    console.log('TARA scheduled trigger:', event.cron);
  },
};
