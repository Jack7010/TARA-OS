export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return new Response('TARA Worker Ready', { headers: cors });

    const { prompt, workspace = 'General' } = await request.json().catch(() => ({}));
    if (!prompt) {
      return new Response(JSON.stringify({ error: 'Missing prompt' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
    }

    const systemPrompt = `You are TARA (താര), Abi's personal AI OS assistant. Reply in warm, clear Malayalam with English technical terms inline. Active workspace: ${workspace}.`;

    // 1. Primary: Google AI Studio (Gemini)
    if (env.GEMINI_API_KEY) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env.GEMINI_API_KEY}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [{ parts: [{ text: prompt }] }],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (text) return new Response(JSON.stringify({ provider: 'gemini', reply: text }), { headers: { ...cors, 'Content-Type': 'application/json' } });
        }
      } catch (_) {}
    }

    // 2. Speed Backup: Groq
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
        if (res.ok) {
          const data = await res.json();
          const text = data?.choices?.[0]?.message?.content || '';
          if (text) return new Response(JSON.stringify({ provider: 'groq', reply: text }), { headers: { ...cors, 'Content-Type': 'application/json' } });
        }
      } catch (_) {}
    }

    return new Response(JSON.stringify({ error: 'No AI provider configured or available' }), { status: 503, headers: { ...cors, 'Content-Type': 'application/json' } });
  },

  async scheduled(event, env, ctx) {
    // 24/7 Cloudflare Cron hook (runs in UTC)
    console.log('TARA scheduled trigger:', event.cron);
  },
};
