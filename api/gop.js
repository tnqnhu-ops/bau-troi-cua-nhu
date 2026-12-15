const { put } = require('@vercel/blob');

module.exports = async (req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-allow-methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  try {
    var b = req.body;
    if (typeof b === 'string') b = JSON.parse(b);
    if (!b || typeof b !== 'object') return res.status(400).json({ error: 'body' });

    var d3 = function (n) { n = parseInt(n, 10); return isNaN(n) ? 0 : Math.max(0, Math.min(3, n)); };
    var d2 = function (n) { n = parseInt(n, 10); return isNaN(n) ? 0 : Math.max(0, Math.min(2, n)); };

    if (!Array.isArray(b.a) || b.a.length !== 10) return res.status(400).json({ error: 'a' });
    if (!Array.isArray(b.wf) || b.wf.length !== 5) return res.status(400).json({ error: 'wf' });

    var a = b.a.map(d3).join('');
    var wf = b.wf.map(d2).join('');
    var idx = Math.max(0, Math.min(100, parseInt(b.index, 10) || 0));
    var owner = (b.owner === null || b.owner === undefined || b.owner === '') ? 'x' : String(d3(b.owner));
    var size = Math.max(0, Math.min(5, parseInt(b.size, 10) || 0));
    var id = String(b.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
    if (!id) id = Math.random().toString(36).slice(2, 10);
    var ts = Date.now();

    var name = ['w2027/v1', ts, id, idx, a, wf, owner, size].join('_') + '.json';
    await put(name, JSON.stringify({ ts: ts, id: id, index: idx, a: a, wf: wf, owner: owner, size: size }), {
      access: 'public', contentType: 'application/json', addRandomSuffix: true
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('gop failed:', e && e.message, e && e.name);
    return res.status(500).json({ error: 'save', why: String((e && e.message) || e).slice(0, 200) });
  }
};
