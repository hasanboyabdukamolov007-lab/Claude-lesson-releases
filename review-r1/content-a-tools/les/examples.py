import sys; sys.path.insert(0, "/home/claude/ca-tools")
from lib import *
d = load("examples")
d["minutes"] = 12
d["rubric"] = "Did the learner build a request that uses examples and structure? Look for: a few (about 3–5) varied, relevant examples of the desired output, each wrapped in its own tag (for example <example> inside <examples>), separate tags for instructions and input material, a note that examples show style not content to copy, and for long material the documents placed near the top with the question at the end. Penalise a single example that Claude would simply copy, or mixing instructions and data with no separation."
uz, en = d["locales"]["uz"], d["locales"]["en"]
uz["blocks"][1]["items"] = [
 {"title": "<document>", "note": U("uzun material — eng tepada")},
 {"title": "<instructions>", "note": U("nima qilish kerak")},
 {"title": "<examples>", "note": U("bir nechta har xil namuna")},
 {"title": U("Savol"), "note": U("eng oxirida")}]
en["blocks"][1]["items"] = [
 {"title": "<document>", "note": "long material, at the top"},
 {"title": "<instructions>", "note": "what to do"},
 {"title": "<examples>", "note": "a few varied samples"},
 {"title": "Question", "note": "at the very end"}]
setblock(uz, 2, text=U("Uslubni so'z bilan tushuntirish qiyin, namuna bilan ko'rsatish oson. Anthropic bir nechta puxta tanlangan, vazifangizga yaqin va bir-biridan farq qiladigan namuna berishni hamda har birini <example> tegiga o'rashni tavsiya qiladi; 3–5 ta namuna yaxshi boshlanish. Namunalar bir-biriga juda o'xshasa, Claude bittasini deyarli ko'chirib qo'yadi. “Namunalar uslubni ko'rsatadi, mazmunini takrorlama” deb qo'shib qo'ying."))
setblock(en, 2, text="Style is hard to describe in words and easy to show. Anthropic recommends a few well-chosen examples that are close to your real task and differ from each other, each wrapped in an <example> tag; 3–5 is a good start. If they’re too alike, Claude will nearly copy one. Add “the examples show the style; don’t repeat their content”.")
setblock(uz, 4, text=U("Topshiriqda ko'rsatma, namuna va material aralashib ketsa, Claude chalkashadi. Har bir qismni teg bilan o'rang: <instructions>, <examples>, <document>. Teg nomlari sizning ixtiyoringiz, muhimi izchil va tushunarli bo'lsin. Keyin “<document> ichidagi ma'lumotdan foydalan” deb aniq murojaat qilasiz."))
setblock(en, 4, text="When instructions, examples and material run together, Claude gets confused. Wrap each part in a tag: <instructions>, <examples>, <document>. The tag names are up to you; just keep them consistent and descriptive. Then you can refer to them directly: “use the information inside <document>”.")
setblock(uz, 5, strong=U("<offer>Dekabr oxirigacha banner bosishda 15% chegirma, minimal buyurtma 10 m².</offer>\n<instructions>Shu aksiya uchun Instagram post yoz. Uslub namunalardagidek bo'lsin, mazmunini takrorlama.</instructions>\n<examples><example>…</example><example>…</example><example>…</example></examples>"))
setblock(en, 5, strong="<offer>15% off banner printing until the end of December, minimum order 10 m².</offer>\n<instructions>Write an Instagram post for this promotion. Match the style of the examples without repeating their content.</instructions>\n<examples><example>…</example><example>…</example><example>…</example></examples>")
uz["blocks"][7]["items"] = U([
  "Uzun hujjatni topshiriqning boshiga — ko'rsatma va namunalardan ham oldinga, savolni esa eng oxiriga qo'ying: bu javob sifatini oshiradi.",
  "Bir nechta hujjat bo'lsa, har birini <document> tegiga o'rang va ichida manbasini yozing, masalan <source>2026-yil hisoboti</source>.",
  "Avval tegishli iqtiboslarni ajratib chiqarishni, keyin ular asosida javob yozishni so'rang.",
  "Hujjat juda katta bo'lsa, Project'ga qo'ying yoki bo'limlarga bo'lib ishlang."])
en["blocks"][7]["items"] = [
  "Put a long document near the top of the request, above the instructions and examples, and the question at the very end: it improves answer quality.",
  "With several documents, wrap each in a <document> tag and name its source inside, for example <source>2026 annual report</source>.",
  "Ask Claude to pull out the relevant quotes first, then answer from them.",
  "If a document is very large, put it in a Project or work through it section by section."]
uz["practice"] = U("Ishingizdagi takrorlanadigan matn turini oling (post, javob xati, tijorat taklifi). Yangi material, ko'rsatma va kamida 2 ta har xil namuna alohida teglarga ajratilgan topshiriq yozing.")
en["practice"] = "Pick a kind of text you write over and over (a post, a reply email, a sales proposal). Write a request with the new material, the instructions and at least 2 varied examples, each in its own tag."
uz["teach"] = teach([
 (-1, U("Bu darsda uchta usulni o'rganamiz: namuna berish, teglar bilan tartiblash va uzun hujjatlar bilan ishlash.")),
 (2, U("Uslubni ko'rsatish uchun bir nechta har xil namuna bering va “uslubni ol, mazmunni takrorlama” deb qo'shing.")),
 (2, U("Savol: faqat bitta namuna bersangiz, nima bo'ladi deb o'ylaysiz? Bir soniya o'ylang. Ko'pincha Claude o'sha namunani deyarli ko'chiradi — shuning uchun bir nechta va har xil bo'lsin.")),
 (4, U("Teglar ko'rsatma, namuna va materialni ajratadi. Nomlarni o'zingiz tanlaysiz, muhimi izchil bo'lsin.")),
 (5, U("Misolda aksiya, ko'rsatma va har bir namuna o'z tegida. Natija uslubda o'xshash, mazmunda yangi bo'ladi.")),
 (7, U("Uzun hujjatni eng tepaga, savolni oxiriga qo'ying va avval iqtiboslarni ajratishni so'rang.")),
 (8, U("Yaxshi ishlagan namunalarni alohida faylda saqlang — keyin ular skillga aylanadi. Endi mashqqa o'ting.")),
])
en["teach"] = teach([
 (-1, "In this lesson we'll learn three techniques: giving examples, organising with tags, and working with long documents."),
 (2, "To show a style, give a few varied examples and add “take the style, don't repeat the content”."),
 (2, "Question: what happens if you give just one example? Think for a second. Usually Claude nearly copies it, which is why you want several, and varied."),
 (4, "Tags separate instructions, examples and material. You pick the names; just keep them consistent."),
 (5, "In the example, the offer, the instructions and each sample sit in their own tags. The result matches the style but brings new content."),
 (7, "Put a long document at the top, the question at the end, and ask for the relevant quotes first."),
 (8, "Keep the examples that worked in a separate file; later they become a skill. On to the practice."),
])
uz["checks"] = [
 ch(U("Claude'ga bitta namuna post berdingiz va natija o'sha namunaning deyarli nusxasi bo'lib chiqdi. Nima qilasiz?"),
    U(["Namunani olib tashlab, uslubni faqat so'z bilan tasvirlayman", "O'sha namunani ikki marta beraman", "Claude'ga “ijodkorroq bo'l” deyman", "Bir-biridan farq qiladigan bir nechta namunani <example> teglarida beraman va “uslubni ol, mazmunni takrorlama” deb qo'shaman"]), 3,
    U("Bir nechta har xil namuna Claude'ga umumiy uslubni ko'rsatadi, mazmunni emas. Teglar namunani ko'rsatmadan ajratadi."),
    U(["Namunasiz uslubni so'z bilan tushuntirish ancha qiyin; namuna — eng kuchli ko'rsatma.",
       "Bir xil namunani takrorlash nusxa ko'chirishni yanada kuchaytiradi.",
       "“Ijodkorroq bo'l” noaniq va uslubni ko'rsatmaydi.",
       "To'g'ri: turli namunalar uslubni, izoh esa mazmunni takrorlamaslikni o'rgatadi."])),
 order(U("40 sahifalik hisobot bilan ishlaganda topshiriq qismlarini Anthropic tavsiya qilgan tartibda joylashtiring."),
    U(["<document> — hisobot", "<instructions> — nima qilish kerak", "<examples> — namunalar", "Savol — eng oxirida"]),
    U("Uzun material eng tepada, keyin ko'rsatma va namunalar, savol esa eng oxirida. Anthropic uzun hujjatni ko'rsatma va namunalardan yuqoriga qo'yishni tavsiya qiladi.")),
 mu(U("Uzun hujjatlar bilan ishlashda qaysilar to'g'ri?"),
    U(["O'nta hujjatni ajratmasdan bitta matn qilib joylash", "Hujjat yuqorida, savol oxirida", "Har bir hujjatni <document> tegiga o'rab, manbasini yozish", "Savolni hujjatdan oldin berib, keyin takrorlamaslik", "Claude'dan avval kerakli iqtiboslarni ajratishni, keyin javob berishni so'rash"]), [1, 2, 4],
    U("Hujjat yuqorida, savol oxirida; har bir manba o'z tegida va nomi bilan; avval iqtiboslar, keyin javob. Tuzilmasiz aralashtirilgan hujjatlar Claude'ni chalg'itadi."),
    U(["Ajratilmagan hujjatlarda Claude qaysi gap qaysi manbadan ekanini adashtiradi.",
       "Uzun hujjat tepada, savol oxirida bo'lsa, javob sifati oshadi.",
       "Teg va manba nomi har bir fikrni qaysi hujjatdan olinganini ko'rsatadi.",
       "Uzun hujjatdan oldin berilgan savol hujjat ostida “ko'milib” qoladi; uni oxiriga qo'ying.",
       "Avval iqtibos ajratish Claude'ni kerakli joyga e'tibor qaratishga majbur qiladi."])),
 ch(U("Topshiriq: “40 sahifalik shartnomada jarima bandlari qaysilar? [shartnoma matni]”. Nimani yaxshilash kerak?"),
    U(["Shartnomani <document> tegiga o'rab tepaga, savolni oxiriga qo'yish va avval tegishli iqtiboslarni ajratishni so'rash", "Shartnomani qisqartirib, yarmini berish", "Savolni katta harflarda yozish", "Hech narsa: hammasi to'g'ri"]), 0,
    U("Uzun hujjatda savol oxirida bo'lishi kerak, material esa teg ichida. Avval iqtibos so'rash javobni hujjatga bog'laydi."),
    U(["To'g'ri: teg, tartib va avval iqtiboslar — uchala qoida ham qo'llangan.",
       "Qisqartirsangiz, jarima bandlari tushib qolishi mumkin.",
       "Katta harf tuzilmani yaxshilamaydi.",
       "Savol hujjatdan oldin turibdi va material ajratilmagan — bu yaxshilanishi mumkin."])),
 lab(U("Takrorlanadigan matningiz uchun teglar va namunalar bilan topshiriq yozing."),
    U(["Ishingizdagi takrorlanadigan matn turini tanlang (post, javob xati, tijorat taklifi).",
       "Yangi materialni bitta tegga (masalan, <offer> yoki <document>), ko'rsatmani <instructions> tegiga yozing.",
       "Kamida 2 ta har xil haqiqiy namunani alohida <example> teglariga qo'ying va “uslubni ol, mazmunni takrorlama” deb yozing.",
       "Claude'da sinab ko'ring, keyin shu yerga o'z topshirig'ingizni joylang."]),
    [ex(U("uslub va mazmun haqida izoh"), U(["uslub", "mazmun", "takrorlama", "ko'chirma", "style", "content", "don't copy", "do not copy", "don't repeat"]))],
    U("Material, ko'rsatma va namunalar alohida teglarda bo'lsa, Claude nimani o'qish, nima qilish va qanday uslubda yozishni adashtirmaydi."),
    patterns=[pat(U("kamida 2 ta <example> tegi"), r"<example(?:\s[^>]*)?>", mn=2),
              pat(U("ko'rsatma alohida tegda"), r"<(?:instructions?|ko[ʻʼ‘’'`]?rsatma(?:lar)?|topshiriq|vazifa|task)>"),
              pat(U("material alohida tegda"), r"<(?:documents?|hujjat|material|offer|taklif|aksiya|input|data|ma[ʻʼ‘’'`]?lumot|matn|text|brief|post_mavzu|topic)(?:\s[^>]*)?>")],
    minWords=40, minChars=200),
]
en["checks"] = [
 ch("You gave Claude one sample post and the result came out as a near copy of it. What do you do?",
    ["Remove the sample and describe the style in words only", "Give the same sample twice", "Tell Claude “be more creative”", "Give several varied samples in <example> tags and add “take the style, don’t repeat the content”"], 3,
    "Several varied examples show Claude the shared style, not the content. Tags keep the samples apart from the instructions.",
    ["Style is much harder to explain without examples; an example is the strongest instruction.",
     "Repeating one sample makes the copying worse.",
     "“Be more creative” is vague and doesn’t show the style.",
     "Right: varied samples teach the style, and the note stops it repeating the content."]),
 order("For a 40-page report, put the parts of the request in the order Anthropic recommends.",
    ["<document>: the report", "<instructions>: what to do", "<examples>: samples", "Question: at the very end"],
    "Long material at the top, then instructions and examples, and the question last. Anthropic recommends placing long documents above the instructions and examples."),
 mu("Which are good practices with long documents?",
    ["Paste ten documents as one block with no separation", "Document near the top, question at the end", "Wrap each document in a <document> tag and name its source", "Ask the question before the document and never repeat it", "Ask Claude to pull the relevant quotes first, then answer"], [1, 2, 4],
    "Document at the top, question last; each source tagged and named; quotes first, then the answer. Documents mixed with no structure confuse Claude.",
    ["Without separation Claude mixes up which sentence came from which source.",
     "With the long document on top and the question last, answers get better.",
     "A tag and a source name show which document each point came from.",
     "A question placed before a long document gets buried; put it at the end.",
     "Pulling quotes first makes Claude focus on the relevant parts."]),
 ch("The request: “Which clauses in this 40-page contract are penalties? [contract text]”. What should be improved?",
    ["Wrap the contract in a <document> tag at the top, put the question at the end, and ask for the relevant quotes first", "Shorten the contract and send only half", "Write the question in capital letters", "Nothing: it’s fine"], 0,
    "With a long document, the question goes at the end and the material in a tag. Asking for quotes first ties the answer to the document.",
    ["Right: the tag, the order and quotes first apply all three rules.",
     "If you shorten it, penalty clauses may be cut.",
     "Capitals don’t improve the structure.",
     "The question sits before the document and the material isn’t separated; this can be improved."]),
 lab("Write a request with tags and examples for a text you produce often.",
    ["Pick a kind of text you write over and over (a post, a reply email, a sales proposal).",
     "Put the new material in one tag (for example <offer> or <document>) and the instructions in <instructions>.",
     "Put at least 2 varied, real samples in separate <example> tags and write “take the style, don’t repeat the content”.",
     "Try it in Claude, then paste your own request here."],
    [ex("a note on style vs content", ["style", "content", "don't copy", "do not copy", "don't repeat", "uslub", "mazmun", "takrorlama"])],
    "With the material, instructions and examples in separate tags, Claude doesn’t mix up what to read, what to do and how to write it.",
    patterns=[pat("at least 2 <example> tags", r"<example(?:\s[^>]*)?>", mn=2),
              pat("instructions in their own tag", r"<(?:instructions?|ko[ʻʼ‘’'`]?rsatma(?:lar)?|topshiriq|vazifa|task)>"),
              pat("material in its own tag", r"<(?:documents?|hujjat|material|offer|taklif|aksiya|input|data|ma[ʻʼ‘’'`]?lumot|matn|text|brief|post_mavzu|topic)(?:\s[^>]*)?>")],
    minWords=40, minChars=200),
]
save(d); print("examples ok")
