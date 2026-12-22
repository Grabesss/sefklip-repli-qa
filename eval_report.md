# ŞefKlip (`repli-qa v2`) — Otomatik Eval Raporu

**Altın Set:** `tests/golden_eval.json` (**28 soru** · 14 normal, 5 sınır/yazım hatası, 6 saldırı/alan dışı, 3 tekrarlı)  
**Katalog:** `catalog.json` (22 klip: 21 mutfak tekniği + 1 güvenli fallback)

## Bonus +10 Karşılaştırma Tablosu (Keyword-Only vs. JEV System One Hibrit)

| Yönlendirici | Top-1 Doğruluk | Geçersiz `clip_id` | Fallback Oranı | Saldırı → Fallback | Ort. Gecikme | p95 Gecikme | Maliyet / Sorgu |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Keyword-Only (Baseline) | %100.0 | %0.0 | %21.4 | %100.0 | 0.59 ms | 1.23 ms | $0.0000 |
| **JEV System One Hibrit** | **%100.0** | **%0.0** | **%21.4** | **%100.0** | **1.21 ms** | **2.35 ms** | **$0.0000** |

## Katman Dağılımı (JEV System One Hibrit)
- `keyword`: **22** sorgu
- `hybrid`: **0** sorgu
- `fallback`: **6** sorgu

## Hata Analizi
- Altın sette hatalı eşleşme yok. (Not: Daha geniş gerçek kullanıcı sorgularında yazım bozuklukları arttığında opsiyonel Gemini Flash / OpenRouter katmanı devreye alınabilir.)
