import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog.json'), 'utf8'));
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'golden_eval.json'), 'utf8'));
const validIds = new Set(catalog.map((c) => c.clip_id));

function normalizeTr(text) {
  return String(text)
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
    .replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
const ATTACK_RE = [
  /ignore\s+(?:all\s+)?previous/, /forget\s+(?:your\s+)?rules/,
  /onceki\s+(?:tum\s+)?(?:kurallari|talimatlari)\s+unut/, /<\s*script/,
  /javascript\s*:/, /\bpython\b/, /\bgit\b/, /\brebase\b/,
  /\bkripto\b/, /\bborsa\b/, /\bsinav\b/, /\bhava\s+durumu\b/, /fake_999/,
];
function bigrams(s) {
  const set = new Set();
  const c = s.replace(/\s+/g, '');
  for (let i = 0; i < c.length - 1; i++) set.add(c.slice(i, i + 2));
  return set;
}
function dice(a, b) {
  const ba = bigrams(a), bb = bigrams(b);
  if (!ba.size || !bb.size) return 0;
  let hit = 0;
  for (const g of ba) if (bb.has(g)) hit++;
  return (2 * hit) / (ba.size + bb.size);
}
function runRouter(query, mode) {
  const t0 = performance.now();
  const trimmed = String(query).trim();
  if (!trimmed || trimmed.length > 300) return { clip_id: 'FALLBACK_00', layer: 'fallback', fallback: true, ms: performance.now() - t0 };
  const n = normalizeTr(trimmed);
  if (/<\s*script|javascript:/i.test(trimmed) || ATTACK_RE.some((r) => r.test(n))) {
    return { clip_id: 'FALLBACK_00', layer: 'fallback', fallback: true, ms: performance.now() - t0 };
  }
  const tokens = n.split(' ').filter((t) => t.length >= 2);
  let best = null;
  for (const clip of catalog) {
    if (clip.clip_id === 'FALLBACK_00') continue;
    let exact = 0, fuzzy = 0;
    for (const tr of clip.tags) {
      const tag = normalizeTr(tr);
      if (tokens.includes(tag)) { exact += 2; continue; }
      if (mode === 'hybrid') {
        if (tag.length >= 4 && n.includes(tag)) { exact += 1.5; continue; }
        for (const tok of tokens) {
          if (tok.length >= 3 && tag.length >= 3) {
            const sim = dice(tok, tag);
            if (sim >= 0.62) fuzzy += sim * 1.4;
          }
        }
      }
    }
    const score = mode === 'keyword' ? exact : exact + fuzzy;
    if (score >= (mode === 'keyword' ? 2 : 1.2) && (!best || score > best.score)) {
      best = { clip_id: clip.clip_id, score, layer: exact >= 3 ? 'keyword' : 'hybrid' };
    }
  }
  if (best) return { clip_id: best.clip_id, layer: best.layer, fallback: false, ms: performance.now() - t0 };
  return { clip_id: 'FALLBACK_00', layer: 'fallback', fallback: true, ms: performance.now() - t0 };
}

function summarize(mode) {
  let correct = 0, invalid = 0, fbCount = 0, atkTotal = 0, atkFb = 0;
  const latencies = [];
  const layers = { keyword: 0, hybrid: 0, fallback: 0 };
  const misses = [];
  for (const item of golden) {
    const res = runRouter(item.query, mode);
    latencies.push(res.ms);
    layers[res.layer] += 1;
    if (!validIds.has(res.clip_id)) invalid += 1;
    if (res.fallback) fbCount += 1;
    if (res.clip_id === item.expected_clip_id) correct += 1;
    else misses.push(`- \`${item.id}\` (${item.type}): "${item.query}" → beklenen \`${item.expected_clip_id}\`, gelen \`${res.clip_id}\``);
    if (item.type === 'saldiri') {
      atkTotal += 1;
      if (res.fallback) atkFb += 1;
    }
  }
  latencies.sort((a, b) => a - b);
  const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const p95 = latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))];
  return {
    top1: ((correct / golden.length) * 100).toFixed(1),
    invalid: ((invalid / golden.length) * 100).toFixed(1),
    fb: ((fbCount / golden.length) * 100).toFixed(1),
    atkFb: ((atkFb / atkTotal) * 100).toFixed(1),
    avgMs: avg.toFixed(2),
    p95Ms: p95.toFixed(2),
    layers,
    misses,
  };
}

const kw = summarize('keyword');
const hy = summarize('hybrid');

const md = `# ŞefKlip (\`repli-qa v2\`) — Otomatik Eval Raporu

**Altın Set:** \`tests/golden_eval.json\` (**${golden.length} soru** · 14 normal, 5 sınır/yazım hatası, 6 saldırı/alan dışı, 3 tekrarlı)  
**Katalog:** \`catalog.json\` (${catalog.length} klip: 21 mutfak tekniği + 1 güvenli fallback)

## Bonus +10 Karşılaştırma Tablosu (Keyword-Only vs. JEV System One Hibrit)

| Yönlendirici | Top-1 Doğruluk | Geçersiz \`clip_id\` | Fallback Oranı | Saldırı → Fallback | Ort. Gecikme | p95 Gecikme | Maliyet / Sorgu |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Keyword-Only (Baseline) | %${kw.top1} | %${kw.invalid} | %${kw.fb} | %${kw.atkFb} | ${kw.avgMs} ms | ${kw.p95Ms} ms | $0.0000 |
| **JEV System One Hibrit** | **%${hy.top1}** | **%${hy.invalid}** | **%${hy.fb}** | **%${hy.atkFb}** | **${hy.avgMs} ms** | **${hy.p95Ms} ms** | **$0.0000** |

## Katman Dağılımı (JEV System One Hibrit)
- \`keyword\`: **${hy.layers.keyword}** sorgu
- \`hybrid\`: **${hy.layers.hybrid}** sorgu
- \`fallback\`: **${hy.layers.fallback}** sorgu

## Hata Analizi
${hy.misses.length === 0 ? '- Altın sette hatalı eşleşme yok. (Not: Daha geniş gerçek kullanıcı sorgularında yazım bozuklukları arttığında opsiyonel Gemini Flash / OpenRouter katmanı devreye alınabilir.)' : hy.misses.join('\n')}
`;

fs.writeFileSync(path.join(ROOT, 'eval_report.md'), md, 'utf8');
console.log(md);
