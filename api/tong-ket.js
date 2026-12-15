const { list } = require('@vercel/blob');

var cache = { t: 0, rows: null };

async function readAll() {
  if (cache.rows && Date.now() - cache.t < 8000) return cache.rows;
  var rows = [];
  var cursor = undefined;
  for (var guard = 0; guard < 20; guard++) {
    var r = await list({ prefix: 'w2027/v1_', limit: 1000, cursor: cursor });
    for (var i = 0; i < r.blobs.length; i++) {
      var p = r.blobs[i].pathname;
      var base = p.indexOf('/') >= 0 ? p.slice(p.indexOf('/') + 1) : p;
      var seg = base.replace(/\.json$/, '').split('_');
      if (seg.length < 8) continue;
      var aStr = seg[4], wStr = seg[5];
      if (!/^[0-3]{10}$/.test(aStr) || !/^[0-2]{5}$/.test(wStr)) continue;
      var own = seg[6];
      rows.push({
        ts: parseInt(seg[1], 10) || 0,
        id: seg[2],
        index: parseInt(seg[3], 10) || 0,
        a: aStr.split('').map(Number),
        wf: wStr.split('').map(Number),
        owner: own.charAt(0) === 'x' ? null : parseInt(own, 10),
        size: parseInt(seg[7], 10) || 0
      });
    }
    if (!r.hasMore) break;
    cursor = r.cursor;
  }
  cache = { t: Date.now(), rows: rows };
  return rows;
}

module.exports = async (req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('cache-control', 'no-store');
  try {
    var all = await readAll();
    var since = parseInt((req.query && req.query.since) || '0', 10) || 0;

    var byId = {};
    for (var i = 0; i < all.length; i++) {
      var r = all[i];
      if (r.ts < since) continue;
      if (!byId[r.id] || byId[r.id].ts < r.ts) byId[r.id] = r;
    }
    var rows = Object.keys(byId).map(function (k) { return byId[k]; });
    rows.sort(function (x, y) { return x.ts - y.ts; });

    if (req.query && req.query.format === 'csv') {
      var head = 'thoi_diem,chi_so,' +
        [0,1,2,3,4,5,6,7,8,9].map(function (n) { return 'kn' + (n + 1); }).join(',') +
        ',' + [0,1,2,3,4].map(function (n) { return 'hd' + (n + 1); }).join(',') +
        ',diem_hoach_dinh,bac,ai_so_huu,quy_mo';
      var lines = rows.map(function (r) {
        var pts = r.wf.reduce(function (s, v) { return s + v; }, 0);
        var stage = pts <= 3 ? 1 : (pts <= 7 ? 2 : 3);
        return [new Date(r.ts).toISOString(), r.index].concat(r.a, r.wf,
          [pts, stage, r.owner === null ? '' : r.owner + 1, r.size]).join(',');
      });
      res.setHeader('content-type', 'text/csv; charset=utf-8');
      res.setHeader('content-disposition', 'attachment; filename="khoang-trong-nang-luc-2027.csv"');
      return res.status(200).send('﻿' + head + '\n' + lines.join('\n'));
    }

    var n = rows.length;
    var bands = [0, 0, 0, 0];
    var skillSum = [0,0,0,0,0,0,0,0,0,0];
    var stages = [0, 0, 0];
    var owners = [0, 0, 0, 0];
    var sizes = [0, 0, 0, 0, 0, 0];
    var sum = 0, pts = 0;

    rows.forEach(function (r) {
      sum += r.index;
      bands[r.index < 40 ? 0 : r.index < 60 ? 1 : r.index < 80 ? 2 : 3]++;
      r.a.forEach(function (v, i) { skillSum[i] += v; });
      var p = r.wf.reduce(function (s, v) { return s + v; }, 0);
      pts += p;
      stages[p <= 3 ? 0 : p <= 7 ? 1 : 2]++;
      if (r.owner !== null && r.owner >= 0 && r.owner <= 3) owners[r.owner]++;
      if (r.size >= 0 && r.size <= 5) sizes[r.size]++;
    });

    return res.status(200).json({
      n: n,
      avgIndex: n ? Math.round(sum / n) : 0,
      avgPts: n ? Math.round(pts / n * 10) / 10 : 0,
      bands: bands,
      skillAvg: skillSum.map(function (s) { return n ? Math.round(s / n * 100) / 100 : 0; }),
      stages: stages,
      owners: owners,
      sizes: sizes,
      updatedAt: Date.now()
    });
  } catch (e) {
    return res.status(500).json({ error: 'read' });
  }
};
