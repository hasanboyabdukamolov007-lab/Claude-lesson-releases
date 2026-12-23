import sys; sys.path.insert(0, "/home/claude/ca-tools")
from lib import *
d = load("artifacts")
d["minutes"] = 12
d["rubric"] = "Did the learner specify an artifact precisely enough to be built in one go? Look for: who uses it and for what, the exact inputs and outputs, the formula or prices, the sections or screens, the look (simple, language, mobile), at least one test case worked out by hand, and who it will be shared with (artifacts start private). Penalise 'make me an app' with no users, inputs or behaviour described."
uz, en = d["locales"]["uz"], d["locales"]["en"]
uz["title"] = U("Artifactlar: hujjat, jadval va kichik ilovalar")
en["title"] = "Artifacts: docs, sheets and small apps"
uz["blocks"][1]["items"][0]["note"] = U("reja, shartnoma, taqdimot, jadval")
en["blocks"][1]["items"][0]["note"] = "plan, contract, slides, sheet"
setblock(uz, 2, text=U("Artifact — chat yonidagi alohida oynada ochiladigan tayyor ish: hujjat, taqdimot, jadval, kod, diagramma yoki ishlaydigan kichik ilova. Uni tahrirlash va yangi versiyasini so'rash mumkin, artifact ma'lumotlarni o'zida saqlay ham oladi. Har bir artifact avval faqat sizga ko'rinadi: kim ochishini Share orqali o'zingiz tanlaysiz. Ba'zi artifactlar ichida Claude ishlaydi; ulashganingizda bu qismlar ochgan odamning o'z tarif limiti hisobidan ishlaydi, sizniki emas."))
setblock(en, 2, text="An artifact is finished work that opens in a panel beside the chat: a document, slides, a sheet, code, a diagram or a small working app. You can edit it and ask for a new version, and an artifact can store data too. Every artifact starts private to you: you choose who can open it with Share. Some artifacts have Claude built in; when you share one, those parts run on the viewer’s own plan limits, not yours.")
setblock(uz, 4, strong=U("Bannerlar narxini hisoblaydigan kalkulyator yasa. Kim ishlatadi: sotuv menejeri, telefonda. Kiritiladi: eni va bo'yi (metr), material (oddiy banner 45 000 so'm/m², setka 52 000 so'm/m²), lyuvers kerakmi yoki yo'qmi (+5%). Chiqadi: maydon, jami narx, QQS bilan narx. Dizayn oddiy, oq fon, katta raqamlar, o'zbek tilida. Tekshiruv: 2 × 3 m oddiy banner, lyuverssiz = 270 000 so'm."))
setblock(en, 4, strong="Build a calculator for banner prices. Used by a sales manager, on a phone. Inputs: width and height (metres), material (standard banner $4/m², mesh $4.60/m²), eyelets yes or no (+5%). Outputs: area, total price, price with VAT. Simple design, white background, large numbers. Test: a 2 × 3 m standard banner without eyelets = $24.")
uz["blocks"][6]["items"] = U([
  "Avval eng oddiy ishlaydigan versiyani so'rang.",
  "Sinab ko'ring va bitta-bitta o'zgartirish so'rang: “maydon 1 m²dan kam bo'lsa, ogohlantirish chiqarsin”.",
  "Haqiqiy ma'lumot bilan tekshiring: bitta natijani qo'lda hisoblab, kalkulyator bilan solishtiring.",
  "Ishlasa, Share orqali kim ochishini tanlang: havola, taklif yoki tashkilot ichida."])
en["blocks"][6]["items"] = [
  "Ask for the simplest working version first.",
  "Try it, then ask for one change at a time: “show a warning if the area is under 1 m²”.",
  "Test with real data: work out one result by hand and compare it with the calculator.",
  "Once it works, choose who can open it with Share: a link, an invitation or your organisation."]
setblock(uz, 8, text=U("Artifact katta tizim emas. To'lov qabul qilish, o'z qoidalari bo'lgan ko'p foydalanuvchili server yoki tashqi tizimlar bilan murakkab bog'lanish kerak bo'lsa, artifact prototip bo'lib xizmat qiladi, haqiqiy mahsulot esa Claude Code bilan quriladi."))
setblock(en, 8, text="An artifact isn’t a large system. If you need to take payments, run a multi-user back end with your own rules, or integrate deeply with outside systems, the artifact serves as a prototype, and the real product is built with Claude Code.")
setblock(uz, 9, text=U("Ichki narx yoki mijoz ma'lumotini qo'yishdan oldin ulashish sozlamasini tekshiring: kim ochishi mumkin?"))
setblock(en, 9, text="Before putting internal prices or client data in an artifact, check its sharing setting: who can open it?")
uz["teach"] = teach([
 (-1, U("Bu darsda Claude'dan alohida oynada ochiladigan hujjat, kalkulyator yoki kichik ilova yasashni o'rganamiz. Dasturchi bo'lish shart emas.")),
 (2, U("Artifact — chat yonida ochiladigan tayyor ish. U avval faqat sizga ko'rinadi; kim ochishini Share orqali siz tanlaysiz.")),
 (4, U("Misolga qarashdan oldin o'ylang: “kalkulyator qil” desangiz, Claude nimalarni taxmin qilishga majbur bo'ladi? Kamida uchtasini ayting.")),
 (4, U("Kim ishlatishi, qaysi qurilmada, nima kiritilishi, narxlar va natija — hammasini taxmin qiladi. Kuchli variant buni aytadi va hatto bitta tekshiruv misolini beradi.")),
 (6, U("Eng oddiy versiyadan boshlang, bittadan o'zgartiring va bir natijani qo'lda hisoblab solishtiring.")),
 (8, U("To'lov yoki o'z qoidalari bo'lgan ko'p foydalanuvchili tizim kerak bo'lsa, artifact prototip bo'ladi, haqiqiy mahsulot esa Claude Code bilan quriladi.")),
 (9, U("Maxfiy ma'lumot qo'yishdan oldin kim ochishini tekshiring. Endi mashqda o'z vositangizni tavsiflang.")),
])
en["teach"] = teach([
 (-1, "In this lesson we'll have Claude build a document, a calculator or a small app that opens in its own panel. No coding background needed."),
 (2, "An artifact is finished work that opens next to the chat. It starts private to you; you choose who opens it with Share."),
 (4, "Before you look at the example, think: if you say “make a calculator”, what does Claude have to guess? Name at least three things."),
 (4, "Who uses it, on what device, the inputs, the prices and the output; it guesses all of them. The strong version states them and even gives one test case."),
 (6, "Start with the simplest version, change one thing at a time, and check one result you worked out by hand."),
 (8, "If you need payments or a multi-user system with your own rules, the artifact is a prototype, and the real product gets built with Claude Code."),
 (9, "Before adding private data, check who can open it. Now describe your own tool in the practice."),
])
TEST = r"\d+(?:[.,]\d+)?\s*(?:m|metr|см|sm)?\s*[x×*]\s*\d"
RES = r"(?:=|→|->)\s*[\d$]"
uz["checks"] = [
 ch(U("Ichida Claude ishlaydigan artifactni hamkasblaringizga ulashdingiz. Ular undagi Claude qismidan foydalanganda kimning limiti sarflanadi?"),
    U(["Sizning limitingiz: artifact sizniki", "Hech kimniki: bu qism bepul va cheksiz", "Ularning o'z tarif limiti", "Ular hech qachon Claude qismidan foydalana olmaydi"]), 2,
    U("Ichida Claude bor artifact ochgan odamning o'z tarifi hisobidan ishlaydi, shuning uchun ulashish sizning limitingizni sarflamaydi. Tizimga kirmagan odamlarda bu qismlar ishlamasligi mumkin."),
    U(["Artifactni yaratgan odam ulashgani uchun pul to'lamaydi; foydalanish ochgan odam hisobidan.",
       "Claude qismi limitdan tashqari emas: foydalanuvchining o'z tarifi sarflanadi.",
       "To'g'ri: har kim o'z tarif limitidan foydalanadi.",
       "Tizimga kirgan va ruxsati bor foydalanuvchilar odatda bu qismdan foydalana oladi."])),
 order(U("Artifact qurish qadamlarini tartib bilan joylashtiring."),
    U(["Eng oddiy ishlaydigan versiyani so'rash", "Bir vaqtda bitta narsani o'zgartirish", "Qo'lda hisoblangan natija bilan solishtirish", "Share orqali kim ochishini tanlab ulashish"]),
    U("Kichikdan boshlang, bittadan o'zgartiring, o'zingiz hisoblagan natija bilan solishtiring va shundan keyingina ulashing.")),
 ch(U("Ichki narxlar bilan kalkulyator yasadingiz, lekin hali Share'ni bosmadingiz. Hamkasbingiz uni ko'ra oladimi?"),
    U(["Ha, hamma artifactlar avtomatik ochiq", "Yo'q: artifact siz ulashmaguningizcha faqat sizga ko'rinadi", "Tashkilotingizdagi hamma ko'radi", "U internet qidiruvida chiqadi"]), 1,
    U("Artifactlar avval faqat sizga ko'rinadi. Share orqali havola, taklif yoki tashkilot ichida ulashganingizdan keyingina boshqalar ochadi."),
    U(["Artifact o'zi ochiq bo'lmaydi; ulashishni siz yoqasiz.",
       "To'g'ri: Share bosilmaguncha artifact faqat sizniki.",
       "Tashkilot ichida ulashish ham faqat siz tanlaganingizda bo'ladi.",
       "Ulashilmagan artifact qidiruvda chiqmaydi."])),
 ch(U("Sizga onlayn to'lov qabul qiladigan va har bir mijoz o'z hisobiga kiradigan tizim kerak. Artifactning roli qanday?"),
    U(["Prototip: g'oyani tez ko'rsatadi, haqiqiy tizim esa Claude Code bilan quriladi", "U tayyor mahsulot, boshqa hech narsa kerak emas", "Hech qanday: artifact bu yerda foydasiz", "U to'lov tizimining o'rnini bosadi"]), 0,
    U("Artifact prototip uchun juda yaxshi. To'lov va o'z qoidalari bo'lgan ko'p foydalanuvchili tizim Claude Code bilan quriladi."),
    U(["To'g'ri: tez prototip, keyin haqiqiy mahsulot.",
       "Artifactda to'lov qabul qilish va mijoz hisoblari tizimi yo'q.",
       "Prototip sifatida u g'oyani sinash va ko'rsatish uchun foydali.",
       "Artifact to'lov qabul qilmaydi."])),
 lab(U("Aniq topshiriq bilan kichik kalkulyator artifacti yasang."),
    U(["Ishingizdagi hisob-kitobni tanlang (narx, maydon, chegirma).",
       "Topshiriqda yozing: kim ishlatadi, nimalar kiritiladi, formula yoki narxlar (raqamlar bilan), nima chiqadi.",
       "Qo'lda hisoblangan bitta tekshiruv misolini qo'shing, masalan: “Tekshiruv: 2 × 3 m oddiy banner = 270 000 so'm”.",
       "Claude'ga yuboring, natijani tekshiruv misoli bilan solishtiring, keyin topshirig'ingizni shu yerga joylang."]),
    [ex(U("kim ishlatadi"), U(["menejer", "kassir", "buxgalter", "xodim", "mijoz", "foydalanadi", "ishlatadi", "manager", "used by", "staff", "accountant", "cashier"])),
     ex(U("kiritiladigan qiymatlar"), U(["kirit", "eni", "bo'yi", "miqdor", "soni", "input", "width", "height", "quantity", "enter"])),
     ex(U("natija"), U(["chiq", "natija", "jami", "ko'rsat", "output", "total", "result", "show"]))],
    U("Foydalanuvchi, kirish, chiqish va narxlar yozilgan topshiriq birinchi urinishdayoq ishlaydigan vosita beradi. Qo'lda hisoblangan misol esa kalkulyator to'g'ri ishlashini tekshirishga imkon beradi."),
    patterns=[pat(U("tekshiruv misoli: o'lcham yoki ko'paytma (masalan, 2 × 3)"), TEST),
              pat(U("tekshiruvning kutilgan natijasi (= raqam)"), RES)],
    minWords=40, minChars=180),
]
en["checks"] = [
 ch("You shared an artifact with Claude built in with your colleagues. When they use its Claude part, whose limits are used?",
    ["Yours: it’s your artifact", "Nobody’s: that part is free and unlimited", "Their own plan limits", "They can never use the Claude part"], 2,
    "An artifact with Claude built in runs on the plan of whoever opens it, so sharing doesn’t spend your limits. For people who aren’t signed in, those parts may not work.",
    ["The creator pays nothing to share; usage counts against the person who opens it.",
     "The Claude part isn’t outside the limits: the viewer’s own plan is used.",
     "Right: each person uses their own plan limits.",
     "Signed-in viewers with access can usually use that part."]),
 order("Put the artifact build steps in order.",
    ["Ask for the simplest working version", "Change one thing at a time", "Compare with a result you worked out by hand", "Choose who can open it with Share, then share"],
    "Start small, change one thing at a time, compare with a result you worked out yourself, and only then share."),
 ch("You built a calculator with internal prices but haven’t pressed Share yet. Can your colleague see it?",
    ["Yes, all artifacts are public automatically", "No: an artifact is visible only to you until you share it", "Everyone in your organisation sees it", "It shows up in internet search"], 1,
    "Artifacts start private to you. Others can open one only after you share it with a link, an invitation or within your organisation.",
    ["An artifact isn’t public by itself; you turn sharing on.",
     "Right: until you press Share, the artifact is yours alone.",
     "Sharing within your organisation also happens only when you choose it.",
     "An unshared artifact doesn’t appear in search."]),
 ch("You need a system that takes online payments and where every client logs into their own account. What is the artifact’s role?",
    ["A prototype: it shows the idea fast, and the real system is built with Claude Code", "It is the finished product; nothing else is needed", "None: artifacts are useless here", "It replaces the payment system"], 0,
    "An artifact is great for a prototype. Payments and a multi-user system with your own rules are built with Claude Code.",
    ["Right: a quick prototype first, then the real product.",
     "Artifacts have no payment processing or client account system.",
     "As a prototype it is useful for testing and showing the idea.",
     "An artifact doesn’t take payments."]),
 lab("Build a small calculator artifact from a precise brief.",
    ["Pick a calculation you do at work (price, area, discount).",
     "Write a brief that names: who uses it, the inputs, the formula or prices (with numbers), and the outputs.",
     "Add one test case you worked out by hand, for example: “Test: a 2 × 3 m standard banner = $24”.",
     "Send it to Claude, compare the result with your test case, then paste your brief here."],
    [ex("who uses it", ["manager", "used by", "staff", "accountant", "cashier", "client", "menejer", "xodim", "ishlatadi"]),
     ex("the inputs", ["input", "width", "height", "quantity", "enter", "kirit", "eni", "miqdor"]),
     ex("the outputs", ["output", "total", "result", "show", "natija", "jami", "chiq"])],
    "A brief with users, inputs, outputs and prices gets a working tool on the first try. A test case worked out by hand lets you check the calculator is right.",
    patterns=[pat("a test case: a size or multiplication (e.g. 2 × 3)", TEST),
              pat("the test’s expected result (= a number)", RES)],
    minWords=40, minChars=180),
]
save(d); print("artifacts ok")
