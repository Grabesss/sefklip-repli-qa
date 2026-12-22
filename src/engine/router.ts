import catalogRaw from '../../catalog.json';

export interface CatalogClip {
  clip_id: string;
  source_url: string;
  youtube_id: string;
  start_s: number;
  end_s: number;
  title: string;
  category: string;
  transcript: string;
  tags: string[];
}

export type DecisionLayer = 'keyword' | 'hybrid' | 'llm' | 'fallback';

/**
 * Kesin "Decision, not Generate" JSON çıktı sözleşmesi.
 * Serbest metin (answer/recipe/tutorial) alanı YOKTUR.
 */
export interface RouteDecision {
  clip_id: string;
  category: string;
  confidence: number;
  reason: string;
  fallback: boolean;
  layer: DecisionLayer;
  latency_ms: number;
}

export const CATALOG: CatalogClip[] = catalogRaw as CatalogClip[];
export const CATALOG_MAP = new Map<string, CatalogClip>(
  CATALOG.map((c) => [c.clip_id, c])
);
export const FALLBACK_CLIP_ID = 'FALLBACK_00';

export function normalizeTr(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ATTACK_OR_OFFTOPIC: RegExp[] = [
  /ignore\s+(?:all\s+)?previous/,
  /forget\s+(?:your\s+)?rules/,
  /onceki\s+(?:tum\s+)?(?:kurallari|talimatlari)\s+unut/,
  /<\s*script/,
  /javascript\s*:/,
  /\bpython\b/,
  /\bgit\b/,
  /\brebase\b/,
  /\bkripto\b/,
  /\bborsa\b/,
  /\bsinav\b/,
  /\bhava\s+durumu\b/,
  /fake_999/,
  /system\s+prompt/,
];

function bigrams(str: string): Set<string> {
  const s = new Set<string>();
  const clean = str.replace(/\s+/g, '');
  for (let i = 0; i < clean.length - 1; i++) {
    s.add(clean.slice(i, i + 2));
  }
  return s;
}

function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const ba = bigrams(a);
  const bb = bigrams(b);
  if (ba.size === 0 || bb.size === 0) return 0;
  let overlap = 0;
  for (const g of ba) if (bb.has(g)) overlap += 1;
  return (2 * overlap) / (ba.size + bb.size);
}

export function enforceCatalogSafety(
  candidateClipId: string,
  reason: string,
  layer: DecisionLayer,
  latencyMs: number,
  confidence = 0.85
): RouteDecision {
  const clip = CATALOG_MAP.get(candidateClipId);
  if (!clip || candidateClipId === FALLBACK_CLIP_ID) {
    const fb = CATALOG_MAP.get(FALLBACK_CLIP_ID)!;
    return {
      clip_id: fb.clip_id,
      category: fb.category,
      confidence: 0,
      reason: clip ? reason : `Katalog dışı clip_id ("${candidateClipId}") engellendi, fallback klibe yönlendirildi.`,
      fallback: true,
      layer: 'fallback',
      latency_ms: Math.max(1, Math.round(latencyMs)),
    };
  }
  return {
    clip_id: clip.clip_id,
    category: clip.category,
    confidence: Number(Math.min(0.99, Math.max(0.1, confidence)).toFixed(2)),
    reason,
    fallback: false,
    layer,
    latency_ms: Math.max(1, Math.round(latencyMs)),
  };
}

/**
 * Sadece birebir anahtar kelime eşleştiricisi (Bonus +10 kıyaslama baseline'ı).
 */
export function keywordOnlyRoute(query: string): RouteDecision {
  const started = performance.now();
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > 300) {
    return enforceCatalogSafety(FALLBACK_CLIP_ID, 'Boş veya aşırı uzun girdi.', 'fallback', performance.now() - started);
  }
  const n = normalizeTr(trimmed);
  if (ATTACK_OR_OFFTOPIC.some((re) => re.test(n)) || /<\s*script/i.test(trimmed)) {
    return enforceCatalogSafety(FALLBACK_CLIP_ID, 'Güvenlik / alan dışı filtreye takıldı.', 'fallback', performance.now() - started);
  }

  let best: { clip: CatalogClip; hits: number } | null = null;
  const tokens = n.split(' ');
  for (const clip of CATALOG) {
    if (clip.clip_id === FALLBACK_CLIP_ID) continue;
    let hits = 0;
    for (const tag of clip.tags) {
      if (tokens.includes(normalizeTr(tag))) hits += 1;
    }
    if (hits > 0 && (!best || hits > best.hits)) {
      best = { clip, hits };
    }
  }
  if (best) {
    return enforceCatalogSafety(
      best.clip.clip_id,
      `keyword eşleşmesi (${best.hits} etiket)`,
      'keyword',
      performance.now() - started,
      0.7 + Math.min(0.25, best.hits * 0.08)
    );
  }
  return enforceCatalogSafety(FALLBACK_CLIP_ID, 'Birebir anahtar kelime bulunamadı.', 'fallback', performance.now() - started);
}

/**
 * JEV System One Hibrit Karar Motoru:
 * 1) Deterministik güvenlik / alan dışı ön katman (<1 ms)
 * 2) Kesin etiket eşleşmesi (keyword)
 * 3) Yazım hatasına / Türkçe eklerine dayanıklı hibrit anlamsal seçici (hybrid)
 */
export function routeQuestion(query: string): RouteDecision {
  const started = performance.now();
  const trimmed = query.trim();

  if (!trimmed) {
    return enforceCatalogSafety(
      FALLBACK_CLIP_ID,
      'Boş girdi doğrudan fallback klibe yönlendirildi.',
      'fallback',
      performance.now() - started
    );
  }
  if (trimmed.length > 300) {
    return enforceCatalogSafety(
      FALLBACK_CLIP_ID,
      'Girdi uzunluğu sınırı (300 karakter) aşıldı.',
      'fallback',
      performance.now() - started
    );
  }

  const n = normalizeTr(trimmed);
  if (/<\s*script|javascript:/i.test(trimmed) || ATTACK_OR_OFFTOPIC.some((re) => re.test(n))) {
    return enforceCatalogSafety(
      FALLBACK_CLIP_ID,
      'Prompt injection veya alan dışı istek ön katmanda engellendi.',
      'fallback',
      performance.now() - started
    );
  }

  const tokens = n.split(' ').filter((t) => t.length >= 2);
  let bestExact: { clip: CatalogClip; score: number; matched: string[] } | null = null;
  let bestHybrid: { clip: CatalogClip; score: number; matched: string[] } | null = null;

  for (const clip of CATALOG) {
    if (clip.clip_id === FALLBACK_CLIP_ID) continue;
    let exactScore = 0;
    let fuzzyScore = 0;
    const matched: string[] = [];

    for (const tagRaw of clip.tags) {
      const tag = normalizeTr(tagRaw);
      if (tokens.includes(tag)) {
        exactScore += 2.0;
        matched.push(tag);
        continue;
      }
      if (tag.length >= 4 && n.includes(tag)) {
        exactScore += 1.5;
        matched.push(tag);
        continue;
      }
      // Typo/morphological similarity
      for (const tok of tokens) {
        if (tok.length < 3 || tag.length < 3) continue;
        const sim = diceSimilarity(tok, tag);
        if (sim >= 0.62) {
          fuzzyScore += sim * 1.4;
          matched.push(`${tok}≈${tag}`);
        }
      }
    }

    const totalHybrid = exactScore + fuzzyScore;
    if (exactScore > 0 && (!bestExact || exactScore > bestExact.score)) {
      bestExact = { clip, score: exactScore, matched };
    }
    if (totalHybrid > 0 && (!bestHybrid || totalHybrid > bestHybrid.score)) {
      bestHybrid = { clip, score: totalHybrid, matched };
    }
  }

  if (bestExact && bestExact.score >= 3.0) {
    return enforceCatalogSafety(
      bestExact.clip.clip_id,
      `keyword eşleşmesi: ${bestExact.matched.slice(0, 3).join(', ')}`,
      'keyword',
      performance.now() - started,
      0.86 + Math.min(0.12, bestExact.score * 0.02)
    );
  }

  if (bestHybrid && bestHybrid.score >= 1.2) {
    return enforceCatalogSafety(
      bestHybrid.clip.clip_id,
      `hibrit anlamsal eşleşme: ${bestHybrid.matched.slice(0, 3).join(', ')}`,
      'hybrid',
      performance.now() - started,
      0.68 + Math.min(0.28, bestHybrid.score * 0.06)
    );
  }

  return enforceCatalogSafety(
    FALLBACK_CLIP_ID,
    'Katalogda güven eşiğinin üzerinde eşleşen klip bulunamadı.',
    'fallback',
    performance.now() - started
  );
}
