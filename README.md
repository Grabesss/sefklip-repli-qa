# ŞefKlip (`repli-qa v2`) — Decision, not Generate

YZM301 — Yazılım Mühendisliği Gerçekleme ve Test **Ödev 8 & 9 (`repli-qa v2`)** kapsamında geliştirilmiş, **mutfak ve bıçak teknikleri** alanında çalışan, **soru anında sıfır metin/video üretimi** yapan katmanlı klip yönlendiricisi.

- **Canlı Uygulama (GitHub Pages):** `https://grabesss.github.io/sefklip-repli-qa/`
- **GitHub Repo:** `https://github.com/Grabesss/sefklip-repli-qa`
- **Resmi Ödev 9 PR:** https://github.com/19ceng/repli-qa-v2/pull/55
- **Eval Raporu:** [eval_report.md](eval_report.md)
- **Demo Video:** https://youtu.be/Vgu9c6bnYDc

## Katalog Damıtma (Distillation)
`catalog.json` içindeki **21 teknik klibi + 1 güvenli fallback klibi (`FALLBACK_00`)** yalnızca gerçek mutfak tekniklerini (`start_s` / `end_s`, 10–60 sn) ve kısa transkriptlerini içerecek şekilde manuel olarak yapılandırıldı ve etiketlendi. Orijinal videolar indirilmeden YouTube `start`/`end` gömme oynatıcısıyla sunulur.

## Kurulum ve Çalıştırma (3 Komut)
```bash
npm install
npm run eval
npm test
```

## Ekran Görüntüleri
| 1. Klip Seçici & Oynatıcı | 2. Prompt Injection → Güvenli Fallback |
| :---: | :---: |
| ![Oynatıcı](docs/screenshots/01-player.png) | ![Fallback](docs/screenshots/02-eval-fallback.png) |

## AI Ajan Beyanı
- **Antigravity** proje iskeleti, 22 kliplik `catalog.json` şeması, JEV System One hibrit yönlendiricisi, 28 soruluk `golden_eval.json` ve testleri oluşturmada kullanıldı.
- Tüm 3 zorunlu TDD davranışı (katalog dışı ID fallback, boş girdi koruması, üretim yasağı sözleşmesi) ve `19ceng/repli-qa-v2` değerlendirme betiği (`evaluate_pr.py`) doğrulandı.
- Her commit öncesi `npm test` ve `npm run build` yeşil olacak şekilde regresyon kontrolü sağlandı.
