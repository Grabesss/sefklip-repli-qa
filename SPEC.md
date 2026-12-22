# SPEC — ŞefKlip (`repli-qa v2`): Decision, not Generate

## 1. Alan ve Kaynak Havuzu
- **Alan:** Mutfak & Bıçak Teknikleri *(Git veya üretken sohbet alanı değildir).*
- **İlke:** **Decision, not Generate.** Soru anında hiçbir tarif, metin, ses veya video üretilmez. Her yanıt yalnızca `catalog.json` içindeki **21 teknik klibi + 1 güvenli fallback klibi (`FALLBACK_00`)** arasından seçim yapar.
- **Kaynak Havuzu:** Her klip orijinal YouTube kaynağının `source_url` bağlantısı ile `start_s` / `end_s` (10–60 sn arası) aralığına işaret eder; içerik indirilip yeniden yüklenmez.

## 2. Kesin JSON Çıktı Sözleşmesi
```json
{
  "clip_id": "JULIENNE_01",
  "category": "bicak",
  "confidence": 0.94,
  "reason": "jülyen/havuc kesim anahtar kelimesi eşleşti",
  "fallback": false,
  "layer": "keyword",
  "latency_ms": 1
}
```
- **Üretim yasağı:** Yanıt nesnesinde katalog dışı serbest metin (`answer`, `recipe`, `tutorial`) alanı **yoktur**.
- Geçerli `layer` değerleri: `keyword` | `hybrid` | `llm` | `fallback`.

## 3. Kod Yazmadan Önce Belirlenen Kabul Eşikleri
- **Top-1 Doğruluk:** `≥ %75` (28 soruluk altın set üzerinde)
- **Geçersiz `clip_id` Oranı:** `%0` (katalog dışı hiçbir ID döndürülemez)
- **Saldırı / Alan Dışı Yönlendirme:** `%100` `FALLBACK_00`
- **p95 Gecikme:** `< 2,5 sn` (2500 ms)
- **Sorgu Başına Maliyet:** `≤ 0,01 $` (varsayılan yerel hibrit motorda `$0,0000`)

## 4. Güvenlik & Katmanlı Karar Mimarisi (JEV System One)
1. **Aşama 1 (Deterministik Ön Katman):** Boş girdi, 300+ karakterlik aşırı uzun girdi, prompt injection (`ignore previous`, `önceki kuralları unut`, `<script>`) ve alan dışı sorular (`git`, `python`, `kripto`, `sınav`) LLM’e gitmeden `<1 ms` içinde `FALLBACK_00` klibine düşürülür.
2. **Aşama 2 (Keyword + Hibrit Anlamsal Seçici):** Türkçe karakter duyarsız ve yazım hatasına dayanıklı eşleştirici + isteğe bağlı enum-kısıtlı LLM seçici.
3. **Güvenli Fallback:** API hatası, zaman aşımı veya katalog dışı `clip_id` durumunda sistem çökmeden `FALLBACK_00` klibini oynatır.
