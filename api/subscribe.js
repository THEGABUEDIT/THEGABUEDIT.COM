// Adds a Daily Edit subscriber to GABU's Resend contacts.
// Needs RESEND_API_KEY in Vercel. RESEND_SEGMENT_ID is optional: set it to put subscribers in a Daily Edit segment.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const email = String((body && body.email) || '').trim().toLowerCase();
  if ((body && body.website) || !EMAIL.test(email) || email.length > 254) return res.status(400).json({ ok: false, error: 'email' });

  const key = process.env.RESEND_API_KEY;
  if (!key) return res.status(503).json({ ok: false, error: 'not_configured' });

  const payload = { email, unsubscribed: false };
  if (process.env.RESEND_SEGMENT_ID) payload.segments = [{ id: process.env.RESEND_SEGMENT_ID }];

  try {
    const r = await fetch('https://api.resend.com/contacts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (r.ok) return res.status(200).json({ ok: true });
    const text = await r.text();
    // Someone already on the list counts as subscribed.
    if (r.status === 409 || /already exists/i.test(text)) return res.status(200).json({ ok: true });
    console.error('Resend error', r.status, text.slice(0, 300));
    return res.status(502).json({ ok: false, error: 'provider' });
  } catch (e) {
    console.error('Resend request failed', e && e.message);
    return res.status(502).json({ ok: false, error: 'network' });
  }
};
