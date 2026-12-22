# LinkedIn Paylaşım Taslağı — Ödev 8 & 9: ŞefKlip (`repli-qa v2`)

**"Generate değil, Decision."**

Dr. Nurettin Şenyer hocamızın **YZM301** dersinde vurguladığı bu ilkeyi **ŞefKlip** ile mutfak ve bıçak teknikleri alanına uyguladım. Soru geldiğinde uzun bir LLM tarifi üretmek yerine, önceden damıtılmış **21 teknik klibi + 1 güvenli fallback klibinden** en doğru `10–60` saniyelik kesiti seçen bir **JEV System One** hibrit yönlendiricisi geliştirdim.

- **Sıfır halüsinasyon, sıfır maliyet:** Katalog dışı `clip_id` engelleniyor, sorgu başı maliyet `$0.0000`, p95 gecikme `< 2 ms`.
- **28 Soruluk Altın Eval (Bonus +10 kıyaslama):** Keyword-only baseline vs. JEV System One hibrit yönlendirici (`eval_report.md`).
- **TDD & CI Kapısı:** 3 zorunlu davranış testi + saldırı/prompt injection testlerinde `%100` güvenli fallback.

Bağlantılar:
- 🎬 Demo Video: https://youtu.be/Vgu9c6bnYDc
- 🌐 Canlı Uygulama: `https://grabesss.github.io/sefklip-repli-qa/`
- 💻 Kaynak Kod: `https://github.com/Grabesss/sefklip-repli-qa`
- 🔀 Resmi PR: https://github.com/19ceng/repli-qa-v2/pull/55

#YZM301 #DecisionNotGenerate #SoftwareTesting #TDD #Eval #TypeScript #React
