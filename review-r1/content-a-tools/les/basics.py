import sys; sys.path.insert(0, "/home/claude/ca-tools")
from lib import *
d = load("basics")
d["minutes"] = 12
d["rubric"] = "Did the learner turn 'Write a letter to a client' into a request a new colleague could do without asking questions? Look for: who writes and to whom, the situation and purpose, one clear task (what the client should do after reading), format and length as a number, tone, and constraints. Penalise vague words like 'good' or 'professional' with nothing concrete behind them. In 'improved', show the same request with every missing part filled in."
uz, en = d["locales"]["uz"], d["locales"]["en"]

uz["goal"] = U("Claude qanday ishlashini tushunasiz va unga aqlli yangi hamkasbga ish tushuntirgandek topshiriq berishni o'rganasiz.")
setblock(uz, 2, text=U("Claude — Anthropic kompaniyasi yaratgan til modellari oilasi. Uni claude.ai saytida, kompyuter va telefon ilovalarida, Claude Code va API orqali ishlatish mumkin. 2026-yil dekabr holatiga ko'ra oilada to'rt yo'nalish bor: Fable — eng kuchlisi, eng qiyin texnik va tahliliy ishlar uchun (faqat pullik tariflarda; limitni tezroq sarflaydi yoki alohida foydalanish kreditlari hisobidan ishlaydi); Opus — murakkab va uzoq vazifalar uchun; Sonnet — tezlik va sifat muvozanati, kundalik ish uchun; Haiku — eng tezkori, ko'p takrorlanadigan oddiy ishlar uchun: saralash, ma'lumot ajratib olish. Kuchliroq model sekinroq va qimmatroq ishlaydi. Nomlar va versiyalar tez-tez yangilanadi, shuning uchun hozirgi ro'yxatni chatdagi model tanlagichdan ko'ring."))
setblock(en, 2, text="Claude is a family of language models made by Anthropic. You can use it on claude.ai, in the desktop and mobile apps, in Claude Code and through the API. As of December 2026 the family has four lines: Fable, the most capable, for the hardest technical and analytical work (paid plans only; it uses your limits faster or runs on separate usage credits); Opus, for complex and long tasks; Sonnet, the balance of speed and quality for everyday work; and Haiku, the fastest, for simple jobs repeated at volume such as sorting and extracting data. A more capable model is slower and costs more. Names and versions change often, so check the current list in the model picker in your chat.")
uz["blocks"][4]["items"] = U([
  "Har safar butun suhbatni boshidan o'qiydi. Suhbat cho'zilgani sari eski tafsilotlar xiralashadi. Yangi mavzu — yangi chat.",
  "Kompaniyangiz, mijozlaringiz va ichki qoidalaringizni bilmaydi — siz aytmaguningizcha yoki Project, xotira va connector orqali bermaguningizcha.",
  "Bilimi ma'lum sanagacha. Yangi narx, qonun yoki yangilik kerak bo'lsa, manbani o'zingiz bering yoki veb-qidiruvdan foydalaning (yangi interfeysda Claude kerak bo'lganda o'zi qidiradi).",
  "Ishonch bilan xato qilishi mumkin. Raqam, iqtibos va havolalarni tekshiring."])
en["blocks"][4]["items"] = [
  "It rereads the whole conversation every time. As a chat grows, older details blur. New topic, new chat.",
  "It doesn’t know your company, clients or internal rules until you tell it, or give them through a Project, memory or a connector.",
  "Its knowledge stops at a certain date. For current prices, laws or news, give it the source yourself or use web search (in the new interface Claude searches on its own when it helps).",
  "It can be wrong with confidence. Check numbers, quotes and links."]
uz["practice"] = U("Quyidagi zaif topshiriqni yangi hamkasb savolsiz bajara oladigan holga keltiring: “Mijozga xat yoz.” Kim yozayotgani, mijoz kimligi, nega yozilayotgani, mijoz o'qib nima qilishi kerakligi, uzunligi va ohangini yozing.")
en["practice"] = "Rewrite this weak request so a new colleague could do it without asking anything: “Write a letter to a client.” Say who is writing, who the client is, why you are writing, what the client should do after reading, the length and the tone."

uz["teach"] = teach([
 (-1, U("Salom, men Ustozman. Bugun Claude qanday ishlashini va unga qanday topshiriq berishni ko'ramiz.")),
 (1, U("Sxema oddiy: siz yozasiz, Claude butun suhbatni o'qiydi va faqat shunga tayanib javob beradi. Boshingizdagi fikrni u ko'rmaydi.")),
 (2, U("Claude — bitta model emas, oila: Fable, Opus, Sonnet va Haiku. Kuchliroq model sekinroq va qimmatroq. Hozirgi ro'yxatni model tanlagichdan ko'ring.")),
 (4, U("To'rt odatni eslang: yangi mavzu — yangi chat; kompaniyangizni u bilmaydi; bilimi ma'lum sanagacha; ishonch bilan xato qilishi mumkin.")),
 (7, U("Endi o'ylab ko'ring. Chapdagi “Reklama matni yozib ber” topshirig'ini olgan yangi xodim sizga qanday savollar beradi? Kamida uchtasini xayolan ayting, keyin davom etamiz.")),
 (7, U("O'ngdagi variant aynan shu savollarga oldindan javob beradi: kimsiz, nechta matn, qancha so'z, qanday ohang va kim uchun.")),
 (8, U("Test oddiy: yangi xodim savol berishga majbur bo'lsa, javobni topshiriqqa yozing. Endi pastda o'zingiz sinab ko'ring.")),
])
en["teach"] = teach([
 (-1, "Hi, I'm Ustoz. Today we'll see how Claude works and how to brief it."),
 (1, "The picture is simple: you write, Claude reads the whole chat, and it answers using only that. It can't see what's in your head."),
 (2, "Claude is a family, not one model: Fable, Opus, Sonnet and Haiku. A more capable model is slower and costs more. Check the model picker for the current list."),
 (4, "Remember four habits: new topic, new chat; it doesn't know your company; its knowledge stops at a date; it can be confidently wrong."),
 (7, "Now think. A new hire gets “Write an ad” on the left. What would they ask you? Name at least three questions in your head, then we'll go on."),
 (7, "The version on the right answers exactly those questions up front: who you are, how many pieces, how many words, what tone, and for whom."),
 (8, "The test is simple: if a new hire would have to ask, put the answer in the brief. Now try it yourself below."),
])

uz["checks"] = [
 ch(U("Suhbat juda uzayib ketdi va Claude boshidagi tafsilotlarni chalkashtira boshladi. Eng to'g'ri yo'l qaysi?"),
    U(["Boshidagi tafsilotlarni katta harflar bilan qayta yozish", "Eng tezkor modelga o'tish", "Claude'dan yaxshiroq harakat qilishni so'rash", "Yangi chat ochib, asosiy kontekstni bitta toza xabarda berish"]), 3,
    U("Claude har safar butun suhbatni boshidan o'qiydi va suhbat uzaygan sari eski tafsilotlar xiralashadi. Asosiy kontekst bitta toza xabarda berilgan yangi chat yaxshiroq ishlaydi."),
    U(["Katta harf muammoni hal qilmaydi: tafsilot baribir uzun suhbat ichida qoladi va xiralashadi.",
       "Tezroq model uzun suhbatni yaxshiroq eslamaydi; muammo modelda emas, suhbat uzunligida.",
       "“Yaxshiroq harakat qil” degan gap Claude'ga hech qanday yangi ma'lumot bermaydi.",
       "To'g'ri: toza chat va bitta aniq xabar eski, chalkash tafsilotlarni olib tashlaydi."])),
 mu(U("Qaysilarini Claude siz bermaguningizcha bilmaydi?"),
    U(["Umumiy grammatika qoidalarini", "Kompaniyangiz narxlarini", "Muloyim xat yozishni", "Mijozingiz ismi va u bilan oldingi ishlaringizni", "Bugungi valyuta kursini (veb-qidiruvsiz)"]), [1, 3, 4],
    U("Claude ma'lum sanagacha bo'lgan umumiy bilimni biladi. Kompaniyangiz ma'lumotlari, mijozlaringiz va yangi ma'lumotlarni faqat siz aytsangiz, ulasangiz yoki veb-qidiruv ishlatilsa biladi."),
    U(["Grammatika — umumiy bilim, Claude uni o'qitilgan matnlardan biladi.",
       "Narxlaringiz ichki ma'lumot: ularni siz bermaguningizcha Claude bilmaydi va taxmin qilib yozishi mumkin.",
       "Muloyim xat yozish — umumiy ko'nikma, buni Claude allaqachon biladi.",
       "Mijozingiz haqidagi ma'lumot faqat sizda: uni topshiriqqa yozing yoki Project'ga qo'ying.",
       "Bugungi kurs bilim sanasidan keyin paydo bo'lgan; manba yoki veb-qidiruv kerak."])),
 ch(U("API orqali kuniga 50 000 ta qisqa murojaatni mavzusi bo'yicha saralash kerak. Javob tez va arzon bo'lishi muhim. Qaysi yo'nalish mos?"),
    ["Haiku", "Sonnet", "Opus", "Fable"], 0,
    U("Haiku — eng tezkor va eng arzon yo'nalish, ko'p takrorlanadigan oddiy ishlar (saralash, ma'lumot ajratish) uchun. Kuchliroq model bu yerda faqat sekinroq va qimmatroq bo'ladi."),
    U(["To'g'ri: oddiy, ko'p takrorlanadigan va tezlik muhim ish — Haiku'ning vazifasi.",
       "Sonnet ham ishlaydi, lekin 50 000 ta oddiy saralashda Haiku'dan sekinroq va qimmatroq.",
       "Opus murakkab va uzoq vazifalar uchun; oddiy saralashga uning kuchi ortiqcha va narxi yuqori.",
       "Fable eng kuchli va eng qimmati; uni eng qiyin muammolar uchun saqlang."])),
 ch(U("Pullik tarifdasiz va oddiy xatni qisqartirish uchun model tanlagichda Fable'ni tanlamoqchisiz. Nimani hisobga olish kerak?"),
    U(["Fable hamma tariflarda bepul va cheksiz", "Fable faqat rasm chiza oladi", "Fable eng kuchli, lekin limitni tezroq sarflaydi yoki alohida kredit hisobidan ishlaydi, shuning uchun oddiy ishga kerak emas", "Fable bilan yozilgan matnni tekshirish shart emas"]), 2,
    U("Fable eng qiyin ishlar uchun. U tarifingizga qarab limitni tezroq sarflaydi yoki alohida foydalanish kreditlari hisobidan ishlaydi. Oddiy ishga Sonnet yetarli."),
    U(["Bepul tarifda Fable yo'q, pullik tariflarda esa limitni tezroq sarflaydi.",
       "Fable matn, kod va tahlil bilan ishlaydi; u faqat rasm modeli emas.",
       "To'g'ri: ishga mos modelni tanlang, eng kuchlisini eng qiyin ish uchun saqlang.",
       "Har qanday model ishonch bilan xato qilishi mumkin; muhim faktlarni baribir tekshiring."])),
 ch(U("Qaysi topshiriqni yangi hamkasb savol bermasdan bajara oladi?"),
    U(["Mijozga chiroyli xat yoz.", "Professional xat kerak, tezroq.", "Biz bosmaxonamiz. “Oqtepa” restoraniga buyurtmasi 2 kunga kechikishini aytib, 120 so'zli rasmiy xat yoz: uzr so'ra, yangi sanani (15-mart) ayt va 10% chegirma taklif qil.", "Xat yoz, qolganini o'zing bilasan."]), 2,
    U("Kuchli topshiriqda kim yozayotgani, kimga, nega, nima demoqchiligi, uzunligi va ohangi bor. Yangi xodim aniqlashtiruvchi savol bermaydi."),
    U(["“Chiroyli” noaniq so'z: kimga, nima haqida va qancha hajmda — hammasi noma'lum.",
       "“Professional” va “tezroq” hech qanday aniq ma'lumot bermaydi.",
       "To'g'ri: kim, kimga, sabab, mazmun, uzunlik va ohang — hammasi aytilgan.",
       "Bu topshiriq butun ishni Claude'ning taxminiga qoldiradi."])),
 lab(U("Zaif topshiriqni kuchli qilib, Claude'da sinab ko'ring."),
    U(["claude.ai saytini (yoki ilovani) oching.",
       "Claude'dan mijozga xat yozib berishni so'rang: kim ekansiz, mijoz kim, nega yozyapsiz, mijoz o'qib nima qilishi kerak, xat necha so'z yoki gapdan iborat bo'lsin va ohangi qanday bo'lsin — hammasini yozing.",
       "Yuboring va Claude yozgan xatni o'qing: biror narsa yetishmasa, uni topshiriqqa qo'shing.",
       "Shu yerga Claude'ning xatini emas, o'zingiz yozgan topshiriqni joylang."]),
    [ex(U("kim yozayotgani"), U(["biz ", "men ", "kompaniya", "firma", "bosmaxona", "we ", "i am", "i'm", "our ", "company"])),
     ex(U("yozish sababi"), U(["sabab", "maqsad", "uchun", "haqida", "to'g'risida", "yuzasidan", "because", "about", "regarding", "purpose", "so that"])),
     ex(U("ohang"), U(["ohang", "rasmiy", "samimiy", "do'stona", "muloyim", "tone", "formal", "friendly", "polite", "warm"]))],
    U("Kim yozayotgani, kimga, nega, uzunligi va ohangi yozilgan topshiriq yuborsa bo'ladigan xat beradi. Tekshiruv yetishmagan qismni ko'rsatsa, uni Claude javobiga emas, topshiriqqa qo'shing."),
    patterns=[pat(U("uzunlik raqam bilan (masalan, 120 so'z yoki 5 gap)"), r"\d+\s*(?:ta\s*)?(?:so[ʻʼ‘’'`]?z|gap|jumla|qator|xatboshi|abzats|words?|sentences?|lines?|paragraphs?)")],
    minWords=35, minChars=150),
]
en["checks"] = [
 ch("A chat has grown very long and Claude starts mixing up early details. What is the best move?",
    ["Repeat the early details in capital letters", "Switch to the fastest model", "Ask Claude to try harder", "Start a new chat and give the key context in one clean message"], 3,
    "Claude rereads the whole conversation every time, so older details blur as the chat grows. A fresh chat with the key context in one clean message works better.",
    ["Capitals don’t fix it: the detail is still buried in a long chat and still blurs.",
     "A faster model doesn’t remember a long chat better; the problem is the chat’s length, not the model.",
     "“Try harder” gives Claude no new information.",
     "Right: a clean chat and one clear message remove the old, tangled details."]),
 mu("Which of these does Claude NOT know unless you give it?",
    ["General grammar rules", "Your company’s prices", "How to write a polite email", "Your client’s name and your history with them", "Today’s exchange rate (without web search)"], [1, 3, 4],
    "Claude knows general knowledge up to a cut-off date. Your company’s data, your clients and anything newer it only knows if you tell it, connect it, or web search is used.",
    ["Grammar is general knowledge; Claude learned it in training.",
     "Your prices are internal: Claude doesn’t know them until you give them, and may guess if you don’t.",
     "Writing a polite email is a general skill Claude already has.",
     "Only you know your client: put it in the brief or in a Project.",
     "Today’s rate came after its knowledge cut-off; it needs a source or web search."]),
 ch("Through the API you need to sort 50,000 short messages a day by topic. Speed and low cost matter. Which line fits?",
    ["Haiku", "Sonnet", "Opus", "Fable"], 0,
    "Haiku is the fastest and cheapest line, made for simple jobs repeated at volume (sorting, extracting data). A more capable model would only be slower and cost more here.",
    ["Right: a simple, repeated, speed-sensitive job is what Haiku is for.",
     "Sonnet would work, but on 50,000 simple sorts it is slower and costs more than Haiku.",
     "Opus is for complex, long tasks; its power is wasted and its price is high for simple sorting.",
     "Fable is the most capable and the most expensive; keep it for the hardest problems."]),
 ch("You are on a paid plan and want to pick Fable in the model picker to shorten a simple email. What should you keep in mind?",
    ["Fable is free and unlimited on every plan", "Fable can only draw pictures", "Fable is the most capable, but it uses your limits faster or runs on separate credits, so a simple job doesn’t need it", "Text written by Fable doesn’t need checking"], 2,
    "Fable is for the hardest work. Depending on your plan it uses your limits faster or runs on separate usage credits. Sonnet is enough for a simple job.",
    ["Fable isn’t on the Free plan, and on paid plans it uses limits faster.",
     "Fable works with text, code and analysis; it is not an image model.",
     "Right: match the model to the job and keep the most capable one for the hardest work.",
     "Any model can be confidently wrong; still check the facts that matter."]),
 ch("Which brief could a new colleague carry out without asking questions?",
    ["Write a nice letter to the client.", "I need a professional letter, quickly.", "We’re a print shop. Write a 120-word formal letter to the Oqtepa restaurant saying their order is 2 days late: apologise, give the new date (15 March) and offer a 10% discount.", "Write a letter, you know the rest."], 2,
    "The strong brief says who is writing, to whom, why, what to say, how long and in what tone. A new hire would have nothing to ask.",
    ["“Nice” is vague: to whom, about what and how long are all unknown.",
     "“Professional” and “quickly” give no concrete information.",
     "Right: who, to whom, why, what to say, length and tone are all there.",
     "This leaves the whole job to Claude’s guesswork."]),
 lab("Turn a weak request into a strong one and test it in Claude.",
    ["Open claude.ai (or the app).",
     "Ask Claude to write a letter to a client: say who you are, who the client is, why you’re writing, what the client should do after reading, how many words or sentences, and the tone.",
     "Send it and read Claude’s letter: if something is missing, add it to your request.",
     "Paste your own request here, not Claude’s letter."],
    [ex("who is writing", ["we ", "i am", "i'm", "our ", "company", "biz ", "men ", "kompaniya", "firma"]),
     ex("why you are writing", ["because", "about", "regarding", "purpose", "so that", "sabab", "maqsad", "uchun", "haqida"]),
     ex("the tone", ["tone", "formal", "friendly", "polite", "warm", "ohang", "rasmiy", "samimiy"])],
    "A request that says who writes, to whom, why, how long and in what tone gets a letter you can send. If the check shows a missing part, add it to your request, not to Claude’s answer.",
    patterns=[pat("length as a number (e.g. 120 words or 5 sentences)", r"\d+\s*(?:ta\s*)?(?:so[ʻʼ‘’'`]?z|gap|jumla|qator|xatboshi|abzats|words?|sentences?|lines?|paragraphs?)")],
    minWords=35, minChars=150),
]
save(d)
print("basics ok")
