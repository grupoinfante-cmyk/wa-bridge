// api/send.js
export default async function handler(req, res) {
  try {
    // Salud: GET debe devolver 200 si la ruta existe
    if (req.method === 'GET') {
      return res.status(200).json({ ok: true, route: '/api/send', method: 'GET' });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    // Parseo robusto: a veces llega string
    let data = req.body;
    if (!data || typeof data === 'string') {
      try { data = JSON.parse(req.body || '{}'); } catch { data = {}; }
    }

    const { to, template = 'hello_world', lang = 'en_US', params = [] } = data;
    if (!to) return res.status(400).json({ ok: false, error: 'Missing "to"' });

    // (Opcional) proteger con clave
    const wantKey = process.env.BRIDGE_KEY;
    if (wantKey) {
      const got = req.headers['x-bridge-key'];
      if (!got || got !== wantKey) {
        return res.status(401).json({ ok: false, error: 'Unauthorized (bad X-Bridge-Key)' });
      }
    }

    const token = process.env.WA_TOKEN;
    const phoneId = process.env.WA_PHONE_ID;
    if (!token || !phoneId) {
      return res.status(500).json({ ok: false, error: 'Missing envs: WA_TOKEN and/or WA_PHONE_ID' });
    }

    const url = `https://graph.facebook.com/v22.0/${phoneId}/messages`;

    const payload = {
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: { name: template, language: { code: lang } }
    };

    if (Array.isArray(params) && params.length) {
      payload.template.components = [{
        type: 'body',
        parameters: params.map(p => ({ type: 'text', text: String(p) }))
      }];
    }

    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const raw = await r.text();
    let json; try { json = JSON.parse(raw); } catch { json = { raw } };

    return res.status(r.status).json({ ok: r.ok, status: r.status, response: json });
  } catch (e) {
    // Log interno (aparece en Functions → Logs)
    console.error('send.js error:', e);
    return res.status(500).json({ ok: false, error: e.message || String(e) });
  }
}

