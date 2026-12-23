SCORE: 7/10
FIELD: uzbek-language

## Summary (3 sentences)
The Uzbek text in all 29 lessons, the Ustoz scripts and both UI layers (content/ui/uz.json, content/ui-site/uz.json) is clearly written for Uzbek readers. Most of it reads as natural, modern Uzbek with a fitting adult-professional tone, and the local examples (bosmaxona, 1C, Telegram, QQS, so‘m) work well. What keeps it from launch quality is three things: the whole app uses non-standard apostrophe characters, the same terms are spelled several ways (sometimes inside one lesson, and the quiz then uses a different word than the lesson taught), and there are about 30 real grammar errors or calques from English. In total: 1 scripted apostrophe change (about 2,180 characters) plus about 130 single edits.

## Fixable issues (most important first)
1. [high] All uz files use U+2018 ‘ (1,761 times: o‘, g‘) and U+2019 ’ (417 times: ma’lumot, Claude’ga) instead of the standard U+02BB ʻ and U+02BC ʼ. U+2018 is a quote mark, so a double-click splits "o‘qing", search for "oʻ" or "o'" fails, and screen readers stumble. The use is consistent, and no straight ' appears in visible text. Fix with one script over content/lessons/*.json, content/ui*/uz.json, src/lib/desktop.ts and src/lib/plans.ts: ‘ after o/g → ʻ, every other ’ → ʼ. Then re-shoot one page to confirm the glyphs.
2. [high] Suffix spelling on English terms is mixed: skill’ni next to skillni, connector’ni (connect.goal) next to Connectorlar (connect.teach[2]), tool’ni next to Toollar, input’ni next to inputni. About 17 fixes. Rule to adopt: add the suffix directly to lower-case working terms (skillni, toolni); use ʼ only after names, acronyms and code (Claudeʼga, PRʼda).
3. [high] One concept, several spellings, and some quizzes test words the lesson never used:
   - connector and Konnektor (14 times in checks)
   - plugin and Plagin (extend.checks)
   - Artifact and artifakt (artifacts.checks, 9 times)
   - slash- and slesh-buyruq (t-dev)
   - "Always ask" written as “Doim so‘ra”, “har safar so‘ra” and “Always ask (har doim so‘rash)” (connect, cowork)
   - Auto/Manual next to "Avtomatik/Qo‘lda rejim" (cowork)
   - t-biz teaches “aniqlanmagan”, but checks[0–1] ask for “belgilanmagan”
   - "kuchaytiruvchi" vs “kuchaytirgich” (formula.checks[2])
   - "eng kam ruxsat" vs “huquq” (connect.checks[1])
   - /hisobot in the lesson vs /report in extend.checks[2]
   - <hisobot> vs <report> (formula.checks[2])
   
   Fix: one term per concept, with the English UI label used once plus an Uzbek gloss; add a glossary file. About 45 edits.
4. [high] k/q → g/gʻ alternation is broken in 8 places (should change to g‘ before a vowel suffix): topshiriqingizni → topshirig‘ingizni (artifacts.checks[3].steps[2], formula.checks[3].steps[2], t-mkt.checks[3].steps[2]); topshiriqida → topshirig‘ida (cowork.checks[1].q, t-mkt.checks[1].q); topshiriqini → topshirig‘ini (cowork.checks[3].q, t-mkt.checks[3].q); topshiriqimni → topshirig‘imni (iterate.checks[3].options[1]).
5. [medium] Apostrophe on a native Uzbek word: "Mahorat" is Uzbek, so the suffix attaches directly. ui-site login_t "Mahorat’ga kirish" → "Mahoratga kirish", cl_label "Mahorat’ning" → "Mahoratning", dl_s "Mahorat’ni" → "Mahoratni" (Windowsʼga keeps its ʼ, as a proper name).
6. [medium] Dates and "gacha" (screenshot desktop/account.png, Tarif card): "Pro: barcha darslar, 17-yanvar, 2027 gacha." → "Pro: barcha darslar, 2027-yil 17-yanvargacha." Fix the formatter in src/app/account/page.tsx:31 and pricing/page.tsx:27 to build "YYYY-yil D-oy" for uz, and change acc_plan_pro and pr_current to "{date}gacha". Also api.blocks[9].items[0] "low dan max gacha" → "low’dan max’gacha".
7. [medium] Grammar errors (about 12):
   - artifacts.teach[4] "haqiqiy mahsulotni esa … quriladi" → "haqiqiy mahsulot esa"
   - memory.goal "arziydi ekanini" → "arzishini"
   - api.blocks[11].items[3] "Sikl uchun chegaraga qo‘ying" → "Siklga chegara qo‘ying"
   - basics.checks[3].steps[1] "yozayapsiz" → "yozyapsiz"; same step: "Mijozga xat so‘rang" → "Claude’dan mijozga xat yozib berishni so‘rang"
   - verify.checks[1].items[3] "javobgar sizsiz" (also reads as "without you") → "javobgarlik sizda"
   - t-mkt.checks[3].steps[0] "Siz sotadigan … mijoz" → "Sizdan xarid qiladigan mijoz"
   - research.blocks[8] and teach[5] "xulosaga ehtiyot bo‘ling" → "xulosadan ehtiyot bo‘ling"
   - code.checks[1].why "qochish kerak narsalar" → "qochish kerak bo‘lgan narsalar"
   - artifacts.blocks[4].strong "kerak-kerakmasligi" → "kerakmi yoki yo‘qmi"
   - iterate.checks[3].options[1] "qayta yozki" → "qayta yoz:"
8. [medium] Calques from English (about 20):
   - "yiqilsa / jim yiqilish / yiqilsa qayta turadi", 10 times in automate, capstone and ship → "ishdan chiqsa", "jimgina ishdan chiqish"
   - cowork.checks[2].why "Auto’ni sozlamaga ishonganingizda" (meaning is lost) → "Auto rejimini vazifaga ishonganingizda"
   - verify.checks[3].why "birinchi chat himoya qiladigan xatolar" → "birinchi chatda e’tibordan chetda qolgan xatolar"
   - control.checks[1].why "qo‘lingizdan chiqadigan amal sizni kutadi" → "… tasdig‘ingizsiz bajarilmaydi"
   - control "qaytariladigan ishlar" (3 times) → "orqaga qaytarsa bo‘ladigan ishlar"
   - cowork.blocks[2] "bilim ishi" → "ofis va tahliliy ish"
   - api.blocks[9].items[1] "vaqt chegarasiga uriladi" → "vaqt chegarasidan oshib uziladi"
   - extend.checks[2].q "bitta o‘rnatishda xohlaysiz" → "bitta paket qilib o‘rnatmoqchisiz"
   - extend.checks[3].q "Qachon narsani skill qilish kerak?" → "Ishni qachon skillga aylantirish kerak?"
   - t-mkt.checks[0].why "nima og‘ritadi" → "muammosi nima"
9. [medium] Punctuation in the Ustoz subtitles. A comma is used in place of the dash (copula): artifacts.teach[1] "Artifact, chat yonida…", projects.teach[1], code.teach[7], extend.teach[4]; the dash is also missing in extend.checks[0–1].why. Use "—", which TTS also pauses on (8 edits). There are also 8 English-style commas before "va" (agents.teach[0], agents.teach[5], t-dev.teach[1], t-mkt.teach[1], ship.blocks[8].items[6] and 3 practice texts); delete them.
10. [medium] English left without an Uzbek gloss: lesson titles "Claude API va tool use" and "eval bilan ishlash"; t-dev "review", "release notes"; t-biz "onboarding"; automate "scheduled deployments", "klient tomonda"; agents.blocks[6].items[1] "agent, environment, session… haq"; connect.blocks[8] "custom connector"; "hostlaydi" (3). Add a gloss on first use, for example "kod tekshiruvi (review)".
11. [low] Numbers: use a decimal comma ("$0.10" → "$0,10" in api.blocks[1]; "0.8 dan 0.6 sentga" → "0,8 sentdan 0,6 sentga" in reliable.blocks[9]). Ranges should use an en dash ("2-3", "20-50" → "2–3", "20–50"). "1 va 2-daraja" (4 UI keys) → "1- va 2-daraja".
12. [low] UI copy:
    - how1_s "Qadamma-qadam" → "Qadam-baqadam"
    - upd_s → "ilovani qayta ishga tushirganingizda o‘rnatiladi"
    - In desktop mode, lock_s says "Pro’ga o‘ting" above a "Litsenziya kalitini kiritish" button (free-user/agents.png) → "litsenziya kalitini kiriting"
    - pr_s "barcha 6 darajani" → "qolgan 6 darajani (3–8)"
    - ui/uz.json hero_s still says "6 daraja" (hidden by ui-site, but stale)
    - The meta chip "7-daraja: Claude bilan qurish: API…" has two colons
13. [low] Content mismatches:
    - examples.blocks[1] "2–5 xil namuna" vs text "3–5"
    - files.teach[3] says the result is a table, but the example has none
    - connect.teach[3]: the 4th question differs from blocks[4]
    - t-biz.checks[3].q "6 oyda" vs blocks "6 oydan keyin"
    - basics.goal says "topshiriq … topshiriq" twice
14. [low] src/lib/speech.ts sentences() splits on every ".". So "Opus 5.5", "claude.ai’dagi" and "CLAUDE.md" (7 scripts) break into broken subtitle chunks. Skip dots between word characters.

Most common patterns: apostrophe characters (1), suffix and term inconsistency (2–3, about 60), calques (8, about 20), punctuation in the scripts (9, 16), q→g‘ (4, 8).

## Blocked here (cannot be checked or fixed in this environment)
- How a real Uzbek voice reads the scripts: browsers seldom ship uz-UZ, so Ustoz runs muted with subtitles only. A paid voice would need a pronunciation check.
- Quality of the uz text in live Claude answers (Ustoz Q&A, grading feedback): there is no API key here, so I could not judge it.
- These items do not cap the score. The 7 comes from the fixable items alone; fixing 1–8 would bring this field to 9, and fixing all of them to 10.

## What is already good (short)
- The tone is natural and respectful (siz-form for the learner, sen-form inside prompt examples, used consistently).
- The local examples are real and specific.
- Sentences are short and work for non-programmers.
- Typography is consistent: “ ” quotes, —, –, ….
- Quiz grading already ignores the type of apostrophe the learner uses.
- No machine-translated passages; only a few gaps in the UI.
