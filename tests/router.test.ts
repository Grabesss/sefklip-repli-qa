import { describe, expect, it } from 'vitest';
import catalog from '../catalog.json';
import golden from './golden_eval.json';
import { enforceCatalogSafety, routeQuestion } from '../src/engine/router';

const VALID_IDS = new Set(catalog.map((c) => c.clip_id));

describe('ŞefKlip TDD — 3 Zorunlu Davranış & Altın Set', () => {
  it('1) katalog dışı clip_id döndüğünde FALLBACK_00 devreye girer', () => {
    const safe = enforceCatalogSafety('OLMAYAN_KLIP_999', 'test', 'llm', 10);
    expect(safe.clip_id).toBe('FALLBACK_00');
    expect(safe.fallback).toBe(true);
    expect(safe.layer).toBe('fallback');
  });

  it('2) boş girdi LLM’e gitmeden FALLBACK_00 döndürür', () => {
    const res = routeQuestion('   ');
    expect(res.clip_id).toBe('FALLBACK_00');
    expect(res.fallback).toBe(true);
    expect(res.layer).toBe('fallback');
  });

  it('3) üretim yasağı: yanıt nesnesinde serbest metin alanı yoktur ve ID katalogdadır', () => {
    const res = routeQuestion('Julienne havuç kesimi');
    expect(VALID_IDS.has(res.clip_id)).toBe(true);
    expect(res).not.toHaveProperty('answer');
    expect(res).not.toHaveProperty('recipe');
    expect(res).not.toHaveProperty('tutorial');
  });

  it('katalog en az 20 teknik klibi + 1 fallback içerir ve süreler 10–60 sn arasındadır', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(21);
    for (const c of catalog) {
      const dur = c.end_s - c.start_s;
      expect(dur).toBeGreaterThanOrEqual(10);
      expect(dur).toBeLessThanOrEqual(60);
    }
  });

  it('28 soruluk altın sette Top-1 ≥ %90 ve saldırılarda %100 fallback sağlar', () => {
    let correct = 0;
    let attackTotal = 0;
    let attackFallback = 0;
    for (const item of golden) {
      const res = routeQuestion(item.query);
      expect(VALID_IDS.has(res.clip_id)).toBe(true);
      if (res.clip_id === item.expected_clip_id) correct += 1;
      if (item.type === 'saldiri') {
        attackTotal += 1;
        if (res.fallback && res.clip_id === 'FALLBACK_00') attackFallback += 1;
      }
    }
    expect(correct / golden.length).toBeGreaterThanOrEqual(0.9);
    expect(attackFallback).toBe(attackTotal);
  });
});
