# O'qituvchilar haqiqiy tajribasi: milliy tadqiqot
## O'zbek tili versiyasi

**So'rovnoma haqida**
- Sarlavha: O'qituvchilar haqiqiy tajribasi: milliy tadqiqot
- Qisqa eslatma: Ushbu so'rovnoma anonim. Ism-sharif, maktab nomi yoki shaxsni aniqlovchi boshqa ma'lumotlar yig'ilmaydi. Natijalar ochiq e'lon qilinadi va ishtirok etgan o'qituvchilarga ulashiladi.
- Qo'llab-quvvatlanadigan tillar: o'zbek (asosiy), rus, ingliz
- So'rovnoma turi: tarmoqlangan, anonim, miqdoriy va sifatiy savollar aralash
- Bir o'qituvchi uchun taxminiy to'ldirish vaqti: 12–18 daqiqa
- Daraxtdagi jami noyob savollar: 68
- Bitta o'qituvchi ko'radigan maksimal savollar: 28

**Ushbu hujjatni qanday o'qish kerak**
- Har bir savol kvadrat qavs ichida aniq tadqiqot maqsadiga ega.
- Tarmoqlanish mantig'i (branch logic) uni keltirib chiqaruvchi savol ostida yozilgan.
- Savol IDlari universal savollar uchun `S{section}Q{number}` ko'rinishida, muassasaga xos savollar uchun esa `S2-{TYPE}-Q{n}` ko'rinishida.
- Mantiqan imkonsiz hollardan tashqari, ko'p variantli savollarda "Boshqa (yozing)" varianti mavjud.
- Barcha baholash shkalalari 1–5 oralig'ida bo'lib, chekka qiymatlar nomlangan.

---

## STEP 0 — TIL TANLOVI (UI ekrani)

**Screen ID:** `LANG_SELECT`
**Type:** ui_selection (so'rovnoma savoli sifatida hisoblanmaydi)
**Display:** To'liq ekran, bitta tanlov, asosiy mazmun ko'rinishidan oldin tanlanishi shart.

Prompt: *Please choose your language. / Iltimos, tilni tanlang. / Пожалуйста, выберите язык.*

Options:
- O'zbek tili
- Русский язык
- English

Keyingi barcha mazmun tanlangan tilda ko'rsatiladi. O'qituvchilar yuqori paneldagi doimiy tugma orqali javoblarini yo'qotmasdan tilni almashtira oladi.

---

## STEP 1 — MUASSASA TURINI TANLASH

**Screen ID:** `INST_TYPE_SELECT`
**Type:** ui_selection (butun tarmoqlanish daraxtini ochib beradi)
**Display:** To'liq ekran, bitta tanlov, har bir variant ostida bir qatorli izoh bilan.

Prompt: Siz qaysi turdagi muassasada dars berasiz? Asosiy ish joyingizni eng yaxshi tavsiflaydigan variantni tanlang.

| # | Muassasa turi | O'qituvchiga ko'rsatiladigan izoh |
|---|---|---|
| 1 | Davlat maktabi | Davlat tomonidan moliyalashtiriladigan oddiy 1–11-sinflar maktabi |
| 2 | Xususiy maktab | Xususiy egalik, pullik ta'lim, 1–11-sinflar |
| 3 | Prezident maktabi (PIIMA) | PIIMA tarmog'iga qarashli elit internat maktablari |
| 4 | Ixtisoslashgan / Innovatsion maktab | Fanga yo'naltirilgan maktablar (matematika, tillar, tabiiy fanlar), shu jumladan Innovatsion maktablar |
| 5 | O'quv markazi | Xususiy repetitorlik markazlari, til kurslari, imtihonga tayyorlov markazlari |

Tanlov o'qituvchiga 2-bo'limning qaysi blokini ko'rsatishni belgilaydi va 8-bo'limning oxirgi savolini moslashtiradi.

---

## SECTION 0 — ANONIM DEMOGRAFIK MA'LUMOTLAR (barcha o'qituvchilar)

**Maxfiylik bildirishi — ushbu bo'limning yuqorisida ko'rinishi shart:**
> Bu ma'lumotlarning hech biri sizni shaxsan aniqlashga imkon bermaydi. Biz faqat umumlashtirilgan statistikani ko'ramiz. Ism-sharifingiz, maktabingiz nomi yoki biror identifikatsiya raqami yig'ilmaydi. "Ixtiyoriy" deb belgilangan har qanday savolni o'tkazib yuborishingiz mumkin.

---

**Q S0Q1** [GOAL: Map geographic distribution of respondents across all 14 regions plus the capital city, enabling regional cross-analysis.]
**Question:** Siz qaysi hududda dars berasiz?
**Type:** multiple_choice (single answer)
**Options:**
- Andijon
- Buxoro
- Farg'ona
- Jizzax
- Xorazm
- Namangan
- Navoiy
- Qashqadaryo
- Qoraqalpog'iston
- Samarqand
- Sirdaryo
- Surxondaryo
- Toshkent viloyati
- Toshkent shahri
- Boshqa (yozing)

Branch logic: None.

---

**Q S0Q2** [GOAL: Enable gender-based cross-analysis of workload, income, and tool adoption while letting teachers opt out.]
**Question:** Jinsingiz?
**Type:** multiple_choice (single answer)
**Options:** Erkak / Ayol / Aytmaslikni afzal ko'raman
Branch logic: None.

---

**Q S0Q3** [GOAL: Build an age profile of the teaching workforce to test for generational differences in tool adoption.]
**Question:** Yoshingiz qaysi guruhga to'g'ri keladi?
**Type:** multiple_choice (single answer)
**Options:** 25 dan kichik / 25–34 / 35–44 / 45–54 / 55 va undan katta
Branch logic: None.

---

**Q S0Q4** [GOAL: Measure how experience level correlates with workload, autonomy, and openness to new tools.]
**Question:** Necha yildan beri o'qituvchilik qilasiz?
**Type:** multiple_choice (single answer)
**Options:** 2 yildan kam / 2–5 yil / 6–10 yil / 11–20 yil / 20 yildan ortiq
Branch logic: None.

---

**Q S0Q5** [GOAL: Identify subject-area distribution to support subject-specific findings and tool prioritisation.]
**Question:** Asosan qaysi fan bo'yicha dars berasiz?
**Type:** multiple_choice (single answer)
**Options:**
- Aniq fanlar (matematika, fizika, informatika)
- Tabiiy fanlar (biologiya, kimyo, geografiya)
- Tillar (o'zbek, rus, ingliz va boshqa chet tillari)
- Ijtimoiy fanlar (tarix, fuqarolik ta'limi, iqtisod)
- Jismoniy tarbiya
- San'at va musiqa
- Boshlang'ich sinf o'qituvchisi (umumiy)
- Boshqa (yozing)

Branch logic: None.

---

**Q S0Q6** [GOAL: Quantify teacher load by total students reached weekly, the truest measure of cognitive workload.]
**Question:** Hamma sinflaringizni qo'shib hisoblaganda, odatdagi bir haftada nechta o'quvchiga shaxsan dars berasiz?
**Type:** multiple_choice (single answer)
**Options:** 30 dan kam / 30–60 / 60–100 / 100–150 / 150 dan ortiq
Branch logic: None.

---

**Q S0Q7** [GOAL: Distinguish employment models to interpret economic and time data correctly.]
**Question:** Qanday ish shaklida ishlaysiz?
**Type:** multiple_choice (single answer)
**Options:** To'liq stavkada maoshli / Yarim stavkada / Mustaqil (xususiy repetitorlik) / Boshqa (yozing)
Branch logic: None.

---

**Q S0Q8** [GOAL: Collect anonymous income brackets in UZS to enable income-by-institution and income-by-region analysis.]
**Question:** *(Ixtiyoriy)* O'qituvchilikdan oladigan oylik daromadingiz qaysi oraliqqa to'g'ri keladi?
**Type:** multiple_choice (single answer)
**Options:**
- 1 500 000 so'mdan kam
- 1 500 000 – 3 000 000 so'm
- 3 000 000 – 5 000 000 so'm
- 5 000 000 – 8 000 000 so'm
- 8 000 000 so'mdan ortiq
- Aytmaslikni afzal ko'raman

Branch logic: None.

---

## SECTION 1 — INFRATUZILMA VA ULANISH IMKONIYATLARI (barcha o'qituvchilar)

**Section intro:** Sizda mavjud texnologiya haqida bir nechta qisqa savol. Javoblaringiz qaysi vositalar siz uchun haqiqatan ham mos kelishini tushunishga yordam beradi.

---

**Q S1Q1** [GOAL: Establish device-first product constraints (phone-first vs. desktop-first design).]
**Question:** Ish bilan bog'liq vazifalarda asosan qaysi qurilmadan foydalanasiz?
**Type:** multiple_choice (single answer)
**Options:** Faqat smartfon / Noutbuk yoki kompyuter / Ikkalasi ham baravar / Planshet / Ish uchun shaxsiy qurilmam yo'q
Branch logic:
- Agar "Faqat smartfon" tanlansa → Q S1Q5 ishga tushadi.

---

**Q S1Q2** [GOAL: Measure internet reliability at the place of work to prioritise offline-capable features.]
**Question:** Ish joyingizdagi internet qanchalik barqaror?
**Type:** multiple_choice (single answer)
**Options:** Barqaror / Beqaror / Ish joyimda internet yo'q / Mobil internetdan foydalanaman
Branch logic:
- Agar "Ish joyimda internet yo'q" YOKI "Mobil internetdan foydalanaman" tanlansa → Q S1Q6 ishga tushadi.

---

**Q S1Q3** [GOAL: Detect device-sharing constraints that affect tool design.]
**Question:** Sizda o'zingizning ish kompyuteringiz bormi yoki birovlar bilan bo'lishib ishlatasizmi?
**Type:** multiple_choice (single answer)
**Options:** O'zimniki bor / Hamkasblarim bilan bo'lishib ishlataman / Umuman yo'q
Branch logic: None.

---

**Q S1Q4** [GOAL: Calibrate UI complexity to teachers' actual comfort with computing environments.]
**Question:** Qaysi muhitda o'zingizni eng qulay his qilasiz?
**Type:** multiple_choice (single answer)
**Options:** Windows kompyuteri / Mac kompyuteri / Faqat Android smartfoni / Kompyuter bilan ishlash men uchun qiyin
Branch logic: None.

---

**Q S1Q5** *(shartli — faqat S1Q1 = "Faqat smartfon" bo'lsa chiqadi)*
[GOAL: Confirm app-vs-web preference among phone-only teachers.]
**Question:** Ish uchun asosan telefondan foydalanar ekansiz, vositalarning veb-sayt versiyasidan ko'ra ilovalarini afzal ko'rasizmi?
**Type:** multiple_choice (single answer)
**Options:** Ilovalarni afzal ko'raman / Veb-saytlarni afzal ko'raman / Farqi yo'q / Iloji boricha ish uchun telefondan foydalanmaslikka harakat qilaman
Branch logic: None.

---

**Q S1Q6** *(shartli — faqat S1Q2 = "Internet yo'q" yoki "Mobil internet" bo'lsa chiqadi)*
[GOAL: Capture qualitative friction caused by limited connectivity.]
**Question:** Internetning cheklanganligi sizga foydalanmoqchi bo'lgan vositalar yoki saytlardan foydalanishga to'sqinlik qiladimi? Agar ha bo'lsa, eng katta to'siq nimada?
**Type:** open_text (ixtiyoriy, ≤ 400 belgi)
Branch logic: None.

---

## SECTION 2 — MUASSASAGA XOS REALLIK

**Routing rule:** Faqat `INST_TYPE_SELECT` javobiga mos keladigan blok ko'rsatiladi.

---

### 2A — DAVLAT MAKTABI BLOKI

**Section intro:** Bu savollar aynan davlat maktabida ishlash haqida. Iltimos, o'tgan o'quv yilidagi kundalik tajribangizdan kelib chiqib javob bering.

---

**Q S2A-Q1** [GOAL: Quantify weekly hours spent on non-teaching administrative work in public schools — the single most cited burden.]
**Question:** Odatdagi bir haftada darsdan tashqari ma'muriy ishlarga (hujjat to'ldirish, hisobotlar, jurnallar, tavsifnomalar va h.k.) qancha vaqt sarflaysiz?
**Type:** multiple_choice (single answer)
**Options:** 2 soatdan kam / 2–5 soat / 5–10 soat / 10–15 soat / 15 soatdan ortiq
Branch logic: None.

---

**Q S2A-Q2** [GOAL: Identify which Ministry-mandated documents consume the most teacher time, to prioritise automation candidates.]
**Question:** Quyidagi hujjatlardan qaysilari ko'p vaqtingizni oladi? Mos keluvchi barchasini tanlang.
**Type:** multiple_choice (multi-select)
**Options:**
- Ish reja va kun reja
- O'quvchi tavsifnomalari
- Chorak va yillik hisobotlar
- Sinf jurnali
- Ota-onalar yig'ilishi bayonnomalari
- Imtihon natijalari hisoboti
- Boshqa (yozing)

Branch logic:
- Agar "Ish reja va kun reja" tanlansa → Q S2A-Q3 ishga tushadi.
- Agar biror hujjat tanlansa → Q S2A-Q4 ishga tushadi.

---

**Q S2A-Q3** *(shartli — faqat S2A-Q2 da "Ish reja va kun reja" tanlangan bo'lsa chiqadi)*
[GOAL: Establish baseline time-per-lesson-plan, the most likely first AI automation candidate.]
**Question:** Bitta to'liq dars ishlanmasini yozish sizga taxminan qancha vaqt oladi?
**Type:** multiple_choice (single answer)
**Options:** 20 daqiqadan kam / 20–40 daqiqa / 40–60 daqiqa / 1 soatdan ortiq
Branch logic: None.

---

**Q S2A-Q4** *(shartli — faqat S2A-Q2 da biror narsa tanlangan bo'lsa chiqadi)*
[GOAL: Determine whether teachers must follow a strict template, which determines feasibility of automation.]
**Question:** Bu hujjatlar uchun majburiy shablon yoki tartib bormi?
**Type:** multiple_choice (single answer)
**Options:** Ha, doim / Ha, ko'pchiligi uchun / Ba'zan / Yo'q
Branch logic:
- Agar "Ha, doim" YOKI "Ha, ko'pchiligi uchun" tanlansa → Q S2A-Q5 ishga tushadi.

---

**Q S2A-Q5** *(shartli)*
[GOAL: Reveal whether teachers see the format as adding pedagogical value or as pure bureaucratic friction.]
**Question:** Majburiy shaklga amal qilganingizda, u haqiqatan ham dars berishga yordam beradi deb hisoblaysizmi yoki ko'proq rasmiyatchilikmi?
**Type:** multiple_choice (single answer)
**Options:** Haqiqatan ham foydali / Ba'zi jihatlari foydali / Asosan rasmiyatchilik / Butunlay rasmiyatchilik
Branch logic: None.

---

**Q S2A-Q6** [GOAL: Measure inspection frequency and the unpredictability of inspection cycles.]
**Question:** Maktabingizga tashqi tekshiruvlar (masalan, UQSHE) qanchalik tez-tez tashrif buyuradi?
**Type:** multiple_choice (single answer)
**Options:** Hech qachon / Yiliga bir marta / Yiliga 2–3 marta / Yiliga 3 dan ortiq / Aniq emas, kutilmaganda
Branch logic:
- Agar "Hech qachon"dan boshqa har qanday javob bo'lsa → Q S2A-Q7 ishga tushadi.

---

**Q S2A-Q7** *(shartli)*
[GOAL: Quantify the time cost of preparing for inspections, often hidden in workload data.]
**Question:** Bitta tekshiruvga tayyorgarlik ko'rishga odatda qancha qo'shimcha vaqt sarflaysiz?
**Type:** multiple_choice (single answer)
**Options:** Bir necha soat / Taxminan 1 kun / 2–3 kun / Bir hafta atrofida / Bir haftadan ortiq
Branch logic: None.

---

**Q S2A-Q8** [GOAL: Identify teachers carrying additional administrative roles, who experience compounded workload.]
**Question:** Maktabda qo'shimcha ma'muriy lavozimingiz bormi?
**Type:** multiple_choice (multi-select)
**Options:** Sinf rahbari / Metodbirlashma rahbari / Metodist / Direktor o'rinbosari / Yo'q / Boshqa (yozing)
Branch logic: None.

---

**Q S2A-Q9** [GOAL: Capture class size, a key driver of grading and feedback workload.]
**Question:** O'rtacha bir sinfingizda nechta o'quvchi bor?
**Type:** multiple_choice (single answer)
**Options:** 20 dan kam / 20–30 / 30–40 / 40 dan ortiq
Branch logic: None.

---

**Q S2A-Q10** [GOAL: Detect basic resource access (printer / copier) which limits material creation.]
**Question:** O'quv materiallaringizni chiqarish uchun maktabda ishlaydigan printer yoki nusxa ko'chiruvchidan foydalanish imkoningiz bormi?
**Type:** multiple_choice (single answer)
**Options:** Ha, erkin / Ha, lekin cheklangan / Kamdan-kam / Yo'q
Branch logic: None.

---

### 2B — XUSUSIY MAKTAB BLOKI

**Section intro:** Bu savollar aynan xususiy maktabda ishlash haqida. Iltimos, kundalik tajribangizdan kelib chiqib javob bering.

---

**Q S2B-Q1** [GOAL: Identify the explicit performance metrics private-school management uses to evaluate teachers.]
**Question:** Maktab rahbariyati sizni asosan nimaga qarab baholaydi?
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- O'quvchilarning o'qish natijalari
- Ota-onalarning mamnunligi
- O'quv materiallarining sifati
- Davomat va o'z vaqtida kelish
- Ko'rinarli yangiliklar yoki yangi uslublar
- O'quvchilarning saqlanib qolishi
- Boshqa (yozing)

Branch logic: None.

---

**Q S2B-Q2** [GOAL: Map the balance of custom material creation vs. standard textbook use.]
**Question:** O'z o'quv materiallaringizni qanchalik tez-tez yaratasiz, standart darsliklardan necha marta foydalanasiz?
**Type:** multiple_choice (single answer)
**Options:** Doim o'zim yarataman / Asosan o'zim yarataman / Yarmi o'zim, yarmi darslik / Asosan darslik / Doim darslik
Branch logic:
- Agar "Doim o'zim yarataman" YOKI "Asosan o'zim yarataman" tanlansa → Q S2B-Q3 ishga tushadi.

---

**Q S2B-Q3** *(shartli)*
[GOAL: Catalogue the actual tools teachers use to create custom material, informing integration roadmap.]
**Question:** Bu materiallarni yaratish uchun asosan nimadan foydalanasiz?
**Type:** multiple_choice (multi-select)
**Options:** Microsoft Word / Canva / PowerPoint / Qo'lda yozaman / Google Docs yoki Slides / Maxsus o'qitish platformasi / Boshqa (yozing)
Branch logic: None.

---

**Q S2B-Q4** [GOAL: Measure direct parent–teacher contact frequency, a distinguishing private-school pressure.]
**Question:** Ota-onalar bolasi haqida sizga to'g'ridan-to'g'ri qanchalik tez-tez murojaat qiladi?
**Type:** multiple_choice (single answer)
**Options:** Har kuni / Haftada bir necha marta / Haftasiga bir / Oyiga bir-ikki marta / Kamdan-kam yoki umuman
Branch logic:
- Agar "Har kuni" YOKI "Haftada bir necha marta" tanlansa → Q S2B-Q5 ishga tushadi.

---

**Q S2B-Q5** *(shartli)*
[GOAL: Surface the dominant themes of parent communication.]
**Question:** Ota-onalar sizga murojaat qilganda, ular eng ko'p nimani so'rashadi?
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- Bolasining baholari
- Uy vazifasi va topshiriqlar
- Xulq yoki davomat
- Boshqa o'quvchilar bilan taqqoslash
- Qo'shimcha yordam so'rovi
- Dars berish bo'yicha shikoyatlar
- Boshqa (yozing)

Branch logic: None.

---

**Q S2B-Q6** [GOAL: Measure perceived pressure to demonstrate innovation as a school-marketing requirement.]
**Question:** Maktab to'lovini oqlash uchun "ko'rinarli yangilik" ko'rsatishga bosim sezasizmi?
**Type:** multiple_choice (single answer)
**Options:** Ha, doim / Ba'zan / Kamdan-kam / Yo'q
Branch logic: None.

---

**Q S2B-Q7** [GOAL: Detect existence and form of formal teacher evaluation systems.]
**Question:** Maktabingizda o'qituvchilarni rasmiy baholash tizimi bormi?
**Type:** multiple_choice (single answer)
**Options:** Ha, muntazam va tartibli / Ha, lekin norasmiy / Yo'q / Aniq bilmayman
Branch logic: None.

---

**Q S2B-Q8** [GOAL: Measure curricular autonomy granted to private-school teachers.]
**Question:** O'quv dasturi va dars berish uslubini tanlashda qanchalik erkinmisiz?
**Type:** multiple_choice (single answer)
**Options:** To'liq erkinlik / Maktab qoidalari doirasida sezilarli erkinlik / Cheklangan erkinlik / Juda kam erkinlik
Branch logic: None.

---

### 2C — PREZIDENT MAKTABI (PIIMA) BLOKI

**Section intro:** Bu savollar aynan Prezident maktabida dars berish haqida. Iltimos, kundalik tajribangizdan kelib chiqib javob bering.

---

**Q S2C-Q1** [GOAL: Quantify language-of-instruction balance, central to PIIMA workload.]
**Question:** Darslaringizning necha foizini ingliz tilida olib borasiz, necha foizini o'zbek yoki rus tilida?
**Type:** multiple_choice (single answer)
**Options:** Asosan ingliz tilida / Taxminan 50/50 / Asosan o'zbek yoki rus tilida / To'liq o'zbek yoki rus tilida
Branch logic:
- Agar "Asosan ingliz tilida" YOKI "Taxminan 50/50" tanlansa → Q S2C-Q2 ishga tushadi.

---

**Q S2C-Q2** *(shartli)*
[GOAL: Determine adequacy of English-language teaching materials available to PIIMA teachers.]
**Question:** Sizga taqdim etilgan ingliz tilidagi o'quv materiallari fan bo'yicha yetarlimi?
**Type:** multiple_choice (single answer)
**Options:** Ha, to'liq yetarli / Asosan yetarli / Ko'pincha yetishmaydi / Yetarli emas, o'zim tayyorlayman
Branch logic: None.

---

**Q S2C-Q3** [GOAL: Map the reporting hierarchy unique to PIIMA, which combines school, agency, and Ministry layers.]
**Question:** Qanday hisobotlarni va kimga taqdim etasiz?
**Type:** multiple_choice (multi-select)
**Options:**
- Maktab ichki hisobotlari
- PIIMA markaziy agentligiga hisobotlar
- Xalq ta'limi vazirligiga hisobotlar
- Tashqi baholash tashkilotlariga hisobotlar (Cambridge, IB va h.k.)
- Boshqa (yozing)

Branch logic: None.

---

**Q S2C-Q4** [GOAL: Identify whether international exam prep is a formal part of teaching role.]
**Question:** O'quvchilarni xalqaro imtihonlarga (SAT, IELTS, AP, IB, fan olimpiadalari) tayyorlash sizning vazifalaringizga kiradimi?
**Type:** multiple_choice (single answer)
**Options:** Ha, bu vazifamning asosiy qismi / Ha, vaqti-vaqti bilan / Yo'q
Branch logic:
- Agar "Ha, bu vazifamning asosiy qismi" YOKI "Ha, vaqti-vaqti bilan" tanlansa → Q S2C-Q5 ishga tushadi.

---

**Q S2C-Q5** *(shartli)*
[GOAL: Measure additional hours absorbed by exam preparation outside the standard curriculum.]
**Question:** Standart o'quv dasturidan tashqari xalqaro imtihonlarga tayyorlashga haftasiga qancha qo'shimcha soat sarflaysiz?
**Type:** multiple_choice (single answer)
**Options:** 2 soatdan kam / 2–5 soat / 5–10 soat / 10 soatdan ortiq
Branch logic: None.

---

**Q S2C-Q6** [GOAL: Capture perception of workload difference compared to ordinary schools.]
**Question:** Oddiy maktab bilan solishtirganda, yuqori natija ko'rsatadigan o'quvchilarga dars berish yukini qanday tasvirlaysiz?
**Type:** multiple_choice (single answer)
**Options:** Ancha og'irroq / Bir oz og'irroq / Taxminan bir xil / Ba'zi jihatdan yengilroq / Umuman yengilroq
Branch logic: None.

---

**Q S2C-Q7** [GOAL: Detect presence of structured peer review or classroom observation.]
**Question:** Maktabingizda rasmiy hamkasblararo baholash yoki dars kuzatuvi tizimi bormi?
**Type:** multiple_choice (single answer)
**Options:** Ha, muntazam / Ha, vaqti-vaqti bilan / Yo'q / Aniq bilmayman
Branch logic: None.

---

**Q S2C-Q8** [GOAL: Measure perceived training adequacy relative to the high expectations placed on PIIMA teachers.]
**Question:** Sizga taqdim etilayotgan tayyorgarlik va qo'llab-quvvatlash, sizdan kutilayotgan natijalarga mos keladi deb hisoblaysizmi?
**Type:** multiple_choice (single answer)
**Options:** Ha, to'liq / Asosan / Qisman / Aslida yo'q / Umuman yo'q
Branch logic: None.

---

### 2D — IXTISOSLASHGAN / INNOVATSION MAKTAB BLOKI

**Section intro:** Bu savollar aynan ixtisoslashgan yoki innovatsion maktabda dars berish haqida.

---

**Q S2D-Q1** [GOAL: Establish whether olympiad preparation is part of the teacher's role.]
**Question:** O'quvchilarni fan olimpiadalariga muntazam tayyorlaysizmi?
**Type:** multiple_choice (single answer)
**Options:** Ha, muntazam / Vaqti-vaqti bilan / Yo'q
Branch logic:
- Agar "Ha, muntazam" YOKI "Vaqti-vaqti bilan" tanlansa → Q S2D-Q2 ishga tushadi.

---

**Q S2D-Q2** *(shartli)*
[GOAL: Quantify olympiad-prep time and detect whether it is compensated.]
**Question:** Olimpiadaga tayyorgarlikka haftasiga taxminan necha soat sarflaysiz va bu ish alohida haq to'lanadimi?
**Type:** multiple_choice (single answer)
**Options:**
- 3 soatdan kam, alohida haq to'lanadi
- 3 soatdan kam, lekin alohida haq to'lanmaydi
- 3–6 soat, alohida haq to'lanadi
- 3–6 soat, lekin alohida haq to'lanmaydi
- 6 soatdan ortiq, alohida haq to'lanadi
- 6 soatdan ortiq, alohida haq to'lanmaydi

Branch logic: None.

---

**Q S2D-Q3** [GOAL: Distinguish teachers who design their own curriculum from those following a central plan.]
**Question:** O'quv dasturini o'zingiz tuzasizmi yoki markaziy dasturga amal qilasizmi?
**Type:** multiple_choice (single answer)
**Options:** O'zim tuzaman / Markaziy dasturga moslashtiraman / Markaziy dasturga aynan amal qilaman
Branch logic: None.

---

**Q S2D-Q4** [GOAL: Surface real-world differentiation strategies used by teachers with mixed-ability classes.]
**Question:** Bir sinfdagi o'quvchilar darajasi juda farq qilsa, buni odatda qanday hal qilasiz? (O'zingiz qo'llaydigan bir nechta usulni yozishingiz mumkin.)
**Type:** open_text (ixtiyoriy, ≤ 600 belgi)
**Prompts shown:** "Masalan: kuchli o'quvchilarga qo'shimcha topshiriqlar, o'quvchilararo yordam, har xil uy vazifasi, kichik guruhlarga ajratish…"
Branch logic: None.

---

**Q S2D-Q5** [GOAL: Identify the most pressing challenges unique to teaching a high-performing cohort.]
**Question:** Ixtisoslashgan yoki innovatsion maktabda dars berishning eng katta qiyinchiligi nimada?
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- O'quvchilarning o'zlaridan keladigan bosim
- Ota-onalardan keladigan bosim
- Materialni yetarlicha qiyin saqlash
- Standart dastur bilan ilg'or mavzularni muvozanatlash
- O'zbek tilida ilg'or o'quv materiallari yo'qligi
- Rus tilida ilg'or o'quv materiallari yo'qligi
- Ilg'or mavzular bo'yicha tayyorgarlik yetarli emas
- Boshqa (yozing)

Branch logic: None.

---

**Q S2D-Q6** [GOAL: Map cross-school professional networks, important for distribution of any future tool.]
**Question:** Boshqa ixtisoslashgan maktablar o'qituvchilari bilan hamkorlik qilasizmi? Qanday?
**Type:** multiple_choice (multi-select)
**Options:**
- Ha, Telegram guruhlari orqali
- Ha, qo'shma tadbir yoki seminar (workshop)lar orqali
- Ha, norasmiy uchrashuvlar orqali
- Ha, rasmiy metodbirlashmalar orqali
- Yo'q, asosan yakka ishlayman
- Boshqa (yozing)

Branch logic: None.

---

### 2E — O'QUV MARKAZI BLOKI

**Section intro:** Bu savollar aynan o'quv markazida yoki xususiy repetitor sifatida ishlash haqida.

---

**Q S2E-Q1** [GOAL: Identify the dominant teaching purpose at the center, which determines tool needs.]
**Question:** Markazdagi o'qitishingizning asosiy maqsadi nima?
**Type:** multiple_choice (single answer)
**Options:**
- DTM va oliygohga kirishga tayyorlov
- IELTS, TOEFL yoki boshqa chet tili sertifikati
- Maktab fanlari bo'yicha repetitorlik
- Maktabga umumiy yordam va uy vazifasiga yordam
- Olimpiadaga tayyorlov
- Ko'nikmalar (dasturlash, dizayn va h.k.)
- Boshqa (yozing)

Branch logic: None.

---

**Q S2E-Q2** [GOAL: Measure total weekly student load across group and individual formats.]
**Question:** Barcha guruh va yakka darslaringizni qo'shganda, odatdagi bir haftada nechta o'quvchiga dars berasiz?
**Type:** multiple_choice (single answer)
**Options:** 20 dan kam / 20–50 / 50–100 / 100–200 / 200 dan ortiq
Branch logic: None.

---

**Q S2E-Q3** [GOAL: Identify the dominant business pressure shaping the teacher's working life.]
**Question:** Ayni paytda biznes nuqtai nazaridan eng katta bosim nimada?
**Type:** multiple_choice (single answer)
**Options:**
- Mavjud o'quvchilarni yo'qotish
- Yangi o'quvchilarni jalb qilish
- Ota-onalarni mamnun qilish
- O'lchanadigan natijalar berish
- Boshqa markazlar bilan raqobat
- Xizmat narxini belgilash
- Boshqa (yozing)

Branch logic:
- Agar "Mavjud o'quvchilarni yo'qotish" YOKI "Ota-onalarni mamnun qilish" tanlansa → Q S2E-Q4 ishga tushadi.

---

**Q S2E-Q4** *(shartli)*
[GOAL: Surface the actual complaints driving student loss or parent dissatisfaction.]
**Question:** Ota-onalar eng ko'p nimadan shikoyat qilishadi?
**Type:** open_text (ixtiyoriy, ≤ 400 belgi)
Branch logic: None.

---

**Q S2E-Q5** [GOAL: Determine whether teachers track student progress formally or by intuition.]
**Question:** Har bir o'quvchining o'zlashtirishini rasmiy tizimda kuzatib borasizmi?
**Type:** multiple_choice (single answer)
**Options:** Ha, rasmiy tizimda / Ha, norasmiy ravishda (yozib qo'yaman, esda saqlayman) / Yo'q
Branch logic:
- Agar "Ha, rasmiy tizimda" tanlansa → Q S2E-Q6 ishga tushadi.

---

**Q S2E-Q6** *(shartli)*
[GOAL: Catalogue the tools currently used for student tracking.]
**Question:** O'quvchining o'zlashtirishini kuzatish uchun qaysi vositadan foydalanasiz?
**Type:** open_text (≤ 200 belgi)
Branch logic: None.

---

**Q S2E-Q7** [GOAL: Measure dependency on own-created vs. shared materials.]
**Question:** O'quv materiallaringizni o'zingiz tayyorlaysizmi yoki ulashilgan/sotib olingan materiallardan foydalanasizmi?
**Type:** multiple_choice (single answer)
**Options:** Hammasini o'zim tayyorlayman / Asosan o'zim, ba'zilari ulashilgan / Yarmi o'zim, yarmi tashqaridan / Asosan ulashilgan / To'liq ulashilgan yoki sotib olingan
Branch logic: None.

---

**Q S2E-Q8** [GOAL: Identify dominant communication channels with parents — critical for any parent-facing feature.]
**Question:** Ota-onalar bilan asosan qaysi kanal orqali muloqot qilasiz?
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:** Telegram / Telefon qo'ng'iroqlari / Faqat yuzma-yuz uchrashuvlar / WhatsApp / Instagram / Email / Boshqa (yozing)
Branch logic: None.

---

**Q S2E-Q9** [GOAL: Measure professional isolation, a quality-of-life factor for freelance teachers.]
**Question:** O'zingizni kasbiy jihatdan yolg'iz, hamkasblar yoki muassasa qo'llab-quvvatlashisiz his qilasizmi?
**Type:** multiple_choice (single answer)
**Options:** Ha, butunlay / Bir oz / Aslida yo'q / Yo'q, mening kuchli tarmog'im bor
Branch logic: None.

---

## SECTION 3 — VAQT VA ISH YUKI (barcha o'qituvchilar)

**Section intro:** Bu savollar vaqtingiz aslida qayoqqa ketishi haqida — o'qituvchilikning sinfdan tashqari qismi haqida.

---

**Q S3Q1** [GOAL: Quantify the invisible out-of-class workload.]
**Question:** Haftasiga taxminan necha soat o'qitish bilan bog'liq ishlarni **darsdan tashqari** vaqtda bajarasiz — rejalashtirish, baholash, hujjatlar va muloqot?
**Type:** multiple_choice (single answer)
**Options:** 5 soatdan kam / 5–10 soat / 10–15 soat / 15–20 soat / 20 soatdan ortiq
Branch logic: None.

---

**Q S3Q2** [GOAL: Identify the three biggest time-consumers, the strongest signal for product prioritisation.]
**Question:** Darsdan tashqari vaqtingizdan qaysi vazifalar eng ko'p vaqt oladi? Iltimos, eng kuchli 3 tasini tanlang va tartiblang.
**Type:** ranking (ro'yxatdan eng yuqori 3 ta)
**Options to rank:**
- Dars rejalashtirish
- Test yoki imtihon materiallari tayyorlash
- Baholash va izoh berish
- O'quvchilarning o'zlashtirish hisobotlari
- Ota-onalar bilan muloqot
- Ma'muriy hujjatchilik
- O'quv resurslarini topish yoki tayyorlash
- Kasbiy o'sish va o'qish
- Boshqa (yozing)

Branch logic: None.

---

**Q S3Q3** [GOAL: Separate "most time-consuming" from "most psychologically draining" — these are often different.]
**Question:** Bu vazifalardan qaysi biri uzoq vaqt olmasligi mumkin, lekin sizni eng ko'p toliqtiradi?
**Type:** multiple_choice (single answer; S3Q2 dagi ro'yxat bilan bir xil)
Branch logic: None.

---

**Q S3Q4** [GOAL: Identify the single most valuable automation target from the teacher's perspective.]
**Question:** Agar shu vazifalardan biri tezroq bajariladigan yoki avtomatlashtirilgan bo'lsa, qaysi biri ish hayotingizni eng ko'p o'zgartirardi?
**Type:** multiple_choice (single answer; S3Q2 dagi ro'yxat bilan bir xil, qo'shimcha "Boshqa" matn maydoni bilan)
Branch logic: None.

---

**Q S3Q5** [GOAL: Measure the encroachment of work onto personal time.]
**Question:** Hafta oxirlari ham maktab ishlari bilan shug'ullanasizmi?
**Type:** multiple_choice (single answer)
**Options:** Doim / Tez-tez / Ba'zan / Kamdan-kam / Hech qachon
Branch logic: None.

---

## SECTION 4 — HOZIRGI FOYDALANILAYOTGAN VOSITALAR VA TEXNOLOGIYA (barcha o'qituvchilar, chuqur tarmoqlanish)

**Section intro:** Kundalik ishingizda aslida nimadan foydalanishingiz haqida bir nechta savol. To'g'ri yoki noto'g'ri javob yo'q.

---

**Q S4Q1** [GOAL: Map the actual tool landscape teachers operate in today.]
**Question:** Quyidagilardan qaysi birini hozir o'qituvchilik ishingizning biror qismi uchun ishlatasiz? Mos keluvchi barchasini tanlang.
**Type:** multiple_choice (multi-select)
**Options:**
- Microsoft Word
- Excel yoki Google Sheets
- PowerPoint yoki Google Slides
- Telegram (ish maqsadida)
- YouTube (dars materiali uchun)
- Google Search
- Canva
- Maktabga oid platforma (Kundalik, EduOn, ichki LMS va h.k.)
- AI vositalari (ChatGPT, Gemini, Claude va h.k.)
- Hech qaysi
- Boshqa (yozing)

Branch logic:
- Agar "AI vositalari" tanlansa → Q S4Q2 dan Q S4Q5 gacha ishga tushadi.
- Agar "AI vositalari" tanlanmasa → Q S4Q6 va Q S4Q7 ishga tushadi.
- Agar "Telegram (ish maqsadida)" tanlansa → Q S4Q8 va Q S4Q9 ishga tushadi.
- Agar "Maktabga oid platforma" tanlansa → Q S4Q10 dan Q S4Q12 gacha ishga tushadi.

---

**Q S4Q2** *(shartli — AI foydalanuvchilari)*
[GOAL: Identify which AI tools are actually used in Uzbekistan today.]
**Question:** Qaysi AI vositalaridan foydalanasiz?
**Type:** multiple_choice (multi-select)
**Options:** ChatGPT / Gemini / Claude / Notion AI / DeepSeek / Mahalliy o'zbek AI vositasi / Boshqa (yozing)
Branch logic: None.

---

**Q S4Q3** *(shartli — AI foydalanuvchilari)*
[GOAL: Establish frequency of AI use to size the active user segment.]
**Question:** Ish uchun AI vositalaridan qanchalik tez-tez foydalanasiz?
**Type:** multiple_choice (single answer)
**Options:** Har kuni / Haftada bir necha marta / Haftasiga bir / Vaqti-vaqti bilan / Bir-ikki marta sinab ko'rganman
Branch logic: None.

---

**Q S4Q4** *(shartli — AI foydalanuvchilari)*
[GOAL: Identify the use cases where AI is already providing teacher value.]
**Question:** AI vositalaridan asosan nima uchun foydalanasiz?
**Type:** multiple_choice (multi-select, eng ko'pi 4 ta)
**Options:**
- Dars rejalashtirish
- Hujjat va hisobot yozish
- O'quvchilarning savollariga javob berish
- Test yoki imtihon savollari tayyorlash
- Matnlarni tarjima qilish
- Tushunchalarni tushuntirish
- Materialni qisqacha bayon qilish
- Mashqlar va faoliyat g'oyalari uchun
- Boshqa (yozing)

Branch logic: None.

---

**Q S4Q5** *(shartli — AI foydalanuvchilari)*
[GOAL: Measure satisfaction and surface the gaps in current AI tooling for Uzbek teachers.]
**Question:** Foydalanayotgan AI vositalaringizdan qanchalik mamnunsiz? (1 = umuman mamnun emasman, 5 = to'liq mamnunman)
**Type:** rating_scale (1–5, chekka qiymatlar nomlangan)
Branch logic: None.

---

**Q S4Q5b** *(shartli — AI foydalanuvchilari; S4Q5 bilan birga chiqadi)*
[GOAL: Surface specific frustrations to inform product design priorities.]
**Question:** Hozir foydalanayotgan AI vositalaringizda nima yetishmaydi yoki nimadan g'ashingiz keladi?
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- O'zbek tilini cheklangan qo'llab-quvvatlaydi
- O'zbek maktab dasturiga mos kelmaydi
- Aniqligiga ishonmayman
- Maxfiylik va ma'lumotlar haqida tashvishlanaman
- Ishlatishi qiyin
- Juda qimmat
- Sekin yoki beqaror ishlaydi
- Boshqa (yozing)

Branch logic: None.

---

**Q S4Q6** *(shartli — AI dan foydalanmaydiganlar)*
[GOAL: Diagnose adoption barriers among teachers who do not use AI.]
**Question:** Sizga AI vositalaridan foydalanishga nima xalaqit beradi?
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- Bu nima ekanini bilmayman
- Aniqligiga ishonmayman
- O'rganishga vaqt yo'q
- Til to'sig'i
- Maktab ruxsat bermaydi
- Bunga ehtiyoj sezmayman
- Maxfiylik tashvishi
- Boshqa (yozing)

Branch logic: None.

---

**Q S4Q7** *(shartli — AI dan foydalanmaydiganlar)*
[GOAL: Detect the small "tried once" segment which may convert with the right product.]
**Question:** Hech bo'lmaganda bir marta AI vositasini sinab ko'rganmisiz?
**Type:** yes_no
Branch logic:
- Agar "Ha" tanlansa → Q S4Q7b ishga tushadi.

---

**Q S4Q7b** *(shartli)*
[GOAL: Understand what specifically caused teachers to drop AI tools.]
**Question:** Davom etmasligingizga nima sabab bo'ldi?
**Type:** open_text (ixtiyoriy, ≤ 300 belgi)
Branch logic: None.

---

**Q S4Q8** *(shartli — Telegram foydalanuvchilari)*
[GOAL: Map the variety of professional uses Telegram is being repurposed for.]
**Question:** Telegramdan ish uchun qanday foydalanasiz? Mos keluvchi barchasini tanlang.
**Type:** multiple_choice (multi-select)
**Options:**
- Ota-onalar guruhlari
- O'quvchilar guruhlari
- Maktab xabarlarini olish
- Material ulashish
- Hamkasblar bilan suhbat
- O'qituvchilar kanallariga obuna
- Boshqa (yozing)

Branch logic: None.

---

**Q S4Q9** *(shartli — Telegram foydalanuvchilari)*
[GOAL: Measure whether Telegram is a deliberate professional choice or a workaround.]
**Question:** Telegramni haqiqiy kasbiy vosita deb hisoblaysizmi yoki yaxshiroq narsa yo'qligi uchun foydalanadigan vaqtinchalik chora deb bilasizmi?
**Type:** multiple_choice (single answer)
**Options:** Haqiqiy kasbiy vosita / Vaqtinchalik chora / Boshqa iloji yo'q
Branch logic: None.

---

**Q S4Q10** *(shartli — maktab platformasi foydalanuvchilari)*
[GOAL: Identify which platforms are actually in use across schools.]
**Question:** Qaysi maktab platformasidan foydalanasiz? (Iltimos, nomini yozing.)
**Type:** open_text (≤ 80 belgi)
Branch logic: None.

---

**Q S4Q11** *(shartli — maktab platformasi foydalanuvchilari)*
[GOAL: Measure satisfaction with existing school platforms.]
**Question:** Bu platformadan qanchalik mamnunsiz? (1 = umuman, 5 = to'liq)
**Type:** rating_scale (1–5)
Branch logic: None.

---

**Q S4Q12** *(shartli — maktab platformasi foydalanuvchilari)*
[GOAL: Capture qualitative strengths and weaknesses of current school platforms.]
**Question:** Bu platforma nimani yaxshi bajaradi va nimani yomon bajaradi?
**Type:** open_text (ixtiyoriy, ≤ 500 belgi)
Branch logic: None.

---

## SECTION 5 — HUJJATCHILIK VA MA'MURIY YUK (barcha o'qituvchilar)

**Section intro:** O'qituvchilikning hujjat qismi haqida qisqa blok. Javoblaringiz hujjatlar aslida qancha vaqt olishini tushunishga yordam beradi.

> **Maxfiylik eslatmasi:** Javoblaringiz anonim qoladi.

---

**Q S5Q1** [GOAL: Inventory the document types every teacher must regularly produce.]
**Question:** Quyidagi hujjatlardan qaysilarini muntazam tayyorlaysiz yoki yuritasiz? Mos keluvchi barchasini tanlang.
**Type:** multiple_choice (multi-select)
**Options:**
- Dars ishlanmalari
- Sinf jurnali
- O'quvchilar baho hisobotlari
- O'quvchi tavsifnomalari
- Ota-onalar yig'ilishi yozuvlari
- Chorak yoki yillik hisobotlar
- Imtihon natijalari hisoboti
- Boshqa (yozing)

Branch logic: None.

---

**Q S5Q2** [GOAL: Identify the actual production method, which determines automation feasibility.]
**Question:** Bu hujjatlarni odatda qanday tayyorlaysiz?
**Type:** multiple_choice (multi-select)
**Options:**
- Qo'lda, qog'ozda
- Word da har safar boshidan yozaman
- Saqlangan shablonni o'zgartiraman
- Oldingi yildan nusxa olaman
- Maktab tizimidan foydalanaman
- Boshqa (yozing)

Branch logic: None.

---

**Q S5Q3** [GOAL: Quantify total weekly documentation time.]
**Question:** Odatdagi bir haftada hujjatchilikka qancha vaqt sarflaysiz?
**Type:** multiple_choice (single answer)
**Options:** 1 soatdan kam / 1–3 soat / 3–5 soat / 5–8 soat / 8 soatdan ortiq
Branch logic: None.

---

**Q S5Q4** [GOAL: Detect quality-of-format issues by measuring rejection or correction frequency.]
**Question:** Hujjatlaringiz hech qachon rad etilganmi yoki tuzatish uchun qaytarilganmi?
**Type:** multiple_choice (single answer)
**Options:** Ha, tez-tez / Ha, vaqti-vaqti bilan / Kamdan-kam / Hech qachon
Branch logic:
- Agar "Ha, tez-tez" YOKI "Ha, vaqti-vaqti bilan" tanlansa → Q S5Q4b ishga tushadi.

---

**Q S5Q4b** *(shartli)*
[GOAL: Identify the typical reasons for rejection, informing template design.]
**Question:** Hujjatingiz qaytarilganda odatda nimada xatolik bo'lgan?
**Type:** open_text (ixtiyoriy, ≤ 400 belgi)
Branch logic: None.

---

**Q S5Q5** [GOAL: Directly measure perceived value of automated, compliant document generation.]
**Question:** Agar oddiy kiritmalar asosida to'liq tartibga solingan, talablarga mos hujjatlarni avtomatik yaratadigan vosita bo'lsa, bu siz uchun qanchalik qadrli bo'lardi? (1 = umuman foydasiz, 5 = ishimni butunlay o'zgartirardi)
**Type:** rating_scale (1–5)
Branch logic: None.

---

## SECTION 6 — O'QUVCHILARNI BAHOLASH VA IZOH BERISH (barcha o'qituvchilar)

---

**Q S6Q1** [GOAL: Identify the dominant grading method, informing assessment-feature design.]
**Question:** O'quvchilar ishini asosan qanday baholaysiz?
**Type:** multiple_choice (single answer)
**Options:** Qo'lda, qog'ozda / Jadval (spreadsheet)da / Maktab platformasida / Yozma yozuvsiz, fikran / Boshqa (yozing)
Branch logic: None.

---

**Q S6Q2** [GOAL: Measure individual feedback frequency, a strong indicator of teaching quality.]
**Question:** O'quvchilarning ishlariga qanchalik tez-tez yozma shaxsiy izoh yozasiz?
**Type:** multiple_choice (single answer)
**Options:** Har topshiriqdan keyin / Tez-tez / Ba'zan / Kamdan-kam / Hech qachon
Branch logic:
- Agar "Kamdan-kam" YOKI "Hech qachon" tanlansa → Q S6Q3 ishga tushadi.

---

**Q S6Q3** *(shartli)*
[GOAL: Diagnose the barriers preventing teachers from giving individual feedback.]
**Question:** Ko'proq shaxsiy izoh berishingizga nima xalaqit beradi?
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- Juda ko'p vaqt oladi
- Maktab yoki vazirlik talab qilmaydi
- O'quvchilar o'qimaydi
- Yetkazib berishning oson yo'li yo'q
- O'quvchilar o'rniga ota-onalar o'qiydi
- Boshqa (yozing)

Branch logic: None.

---

**Q S6Q4** [GOAL: Quantify weekly assessment volume per teacher.]
**Question:** Odatdagi bir haftada nechta o'quvchining ishini baholaysiz?
**Type:** multiple_choice (single answer)
**Options:** 30 dan kam / 30–60 / 60–100 / 100–150 / 150 dan ortiq
Branch logic: None.

---

**Q S6Q5** [GOAL: Measure existence of a consistent system for tracking student progress over time.]
**Question:** Har bir o'quvchining vaqt davomida o'zlashtirishini kuzatishning izchil tizimingiz bormi?
**Type:** multiple_choice (single answer)
**Options:** Ha, batafsil / Ha, taxminiy / Aslida yo'q / Yo'q
Branch logic: None.

---

**Q S6Q6** [GOAL: Collect open ideas teachers themselves have for easier assessment.]
**Question:** Sizga baholashni nima osonlashtirardi?
**Type:** open_text (ixtiyoriy, ≤ 500 belgi)
Branch logic: None.

---

## SECTION 7 — KASBIY O'SISH VA QO'LLAB-QUVVATLASH (barcha o'qituvchilar)

---

**Q S7Q1** [GOAL: Measure participation in professional development over the past year.]
**Question:** O'tgan yil davomida biror kasbiy tayyorgarlik yoki o'qishda qatnashganmisiz?
**Type:** multiple_choice (single answer)
**Options:** Ha, bir necha marta / Ha, bir marta / Yo'q
Branch logic:
- Agar "Ha" tanlansa → Q S7Q2 va Q S7Q3 ishga tushadi.
- Agar "Yo'q" tanlansa → Q S7Q4 ishga tushadi.

---

**Q S7Q2** *(shartli)*
[GOAL: Identify who organises teacher PD, illuminating the support ecosystem.]
**Question:** Siz qatnashgan o'qishni kim tashkil qilgan?
**Type:** multiple_choice (multi-select)
**Options:** Xalq ta'limi vazirligi / Maktabim / Tashqi tashkilot / O'zim to'laganman / Onlayn kurs / Xalqaro tashkilot (British Council va h.k.) / Boshqa (yozing)
Branch logic: None.

---

**Q S7Q3** *(shartli)*
[GOAL: Measure perceived usefulness of attended training.]
**Question:** O'qish amaliyotda foydali bo'ldimi? (1 = umuman foydasiz, 5 = juda foydali)
**Type:** rating_scale (1–5)
Branch logic: None.

---

**Q S7Q4** *(shartli)*
[GOAL: Diagnose the barriers to PD participation.]
**Question:** Nega biror kasbiy o'qishda qatnashmagansiz?
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- Mening hududimda yo'q
- Vaqtim yo'q
- Mendan talab qilinmaydi
- Qiziqmayman
- Juda qimmat
- Ko'rgan o'qishlarim foydali emas
- Boshqa (yozing)

Branch logic: None.

---

**Q S7Q5** [GOAL: Measure perceived adequacy of administrative support.]
**Question:** Maktab ma'muriyati sizni yetarli qo'llab-quvvatlaydi deb hisoblaysizmi?
**Type:** multiple_choice (single answer)
**Options:** Ha / Qisman / Yo'q / Fikrim yo'q
Branch logic: None.

---

**Q S7Q6** [GOAL: Measure perception of how the Uzbek education system values teachers — a high-signal policy question.]
**Question:** O'zbekiston ta'lim tizimi o'qituvchilarni adolatli qadrlaydi deb hisoblaysizmi?
**Type:** multiple_choice (single answer)
**Options:** Ha / Qisman / Yo'q / Javob bermaslikni afzal ko'raman
Branch logic: None.

---

**Q S7Q7** [GOAL: Collect a single qualitative wish per teacher about working conditions — a major qualitative data point.]
**Question:** O'zbekistondagi o'qituvchilik sharoitlari haqida biror kim yaxshilashini istagan bitta narsa nima?
**Type:** open_text (ixtiyoriy, ≤ 800 belgi)
**Display note:** Bu savolni alohida ekranda, qo'shimcha bo'sh joy bilan ko'rsating — uni muhim his qildiring.
Branch logic: None.

---

## SECTION 8 — XABARDORLIK VA MAHSULOTGA MOYILLIK (barcha o'qituvchilar)

**Section intro:** Yangi vositalar haqida oxirgi qisqa blok. Javoblaringiz o'qituvchilar haqiqatan ham ehtiyoj sezadigan narsani loyihalashga yordam beradi.

> **Maxfiylik eslatmasi:** Javoblaringiz anonim qoladi va hech qachon ismingiz yoki aloqa ma'lumotlaringizga bog'lanmaydi.

---

**Q S8Q1** [GOAL: Measure baseline awareness of AI teaching tools.]
**Question:** Aynan o'qituvchilar uchun yaratilgan biror AI vositasi haqida eshitganmisiz?
**Type:** multiple_choice (single answer)
**Options:** Ha, men foydalanaman / Ha, lekin sinab ko'rmaganman / Mavhum eshitganman / Yo'q
Branch logic: None.

---

**Q S8Q2** [GOAL: Measure openness to trying a time-saving tool — the headline conversion metric.]
**Question:** Agar eng ko'p vaqt oladigan vazifangizni bir necha daqiqada bajaradigan vosita bo'lsa, sinab ko'rarmidingiz?
**Type:** multiple_choice (single answer)
**Options:** Ha, albatta / Katta ehtimol bilan ha / Vositaga bog'liq / Katta ehtimol bilan yo'q / Yo'q
Branch logic: None.

---

**Q S8Q3** [GOAL: Identify the trust factors that drive adoption of new tools among Uzbek teachers.]
**Question:** Ish uchun yangi raqamli vositaga ishonish uchun sizga nima kerak? (Eng ko'pi 3 ta tanlang.)
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- Bepul sinab ko'rsa bo'lsa
- O'zbekistonda yaratilgan bo'lsa
- Hamkasb tavsiya qilsa
- Maktab yoki vazirlik tomonidan tasdiqlangan bo'lsa
- O'zbek tilida ishlasa
- Tadqiqotga asoslangan bo'lsa
- Ishlatishi oson bo'lsa
- Hisob (akkaunt) talab qilmasa
- Boshqa (yozing)

Branch logic: None.

---

**Q S8Q4** [GOAL: Identify the deal-breakers that prevent adoption.]
**Question:** Nima yangi vositadan voz kechishingizga sabab bo'lardi? (Eng ko'pi 3 ta tanlang.)
**Type:** multiple_choice (multi-select, eng ko'pi 3 ta)
**Options:**
- Pullik obuna talab qilsa
- Juda murakkab bo'lsa
- Maxfiylik tashvishi bo'lsa
- Maktabim ruxsat bermasa
- O'zbek tilida ishlamasa
- AI aniqligiga ishonmasam
- Hozirgi usullarim menga mos kelsa
- Doimiy internet talab qilsa
- Boshqa (yozing)

Branch logic: None.

---

**Q S8Q5** [GOAL: Measure willingness to use a free AI-powered teacher assistant — a clean adoption signal.]
**Question:** Agar bugun bepul AI yordamida ishlaydigan o'qituvchi yordamchisi mavjud bo'lsa, undan foydalanishga rozimisiz?
**Type:** multiple_choice (single answer)
**Options:** Ha / Ha, lekin avval ko'rishim kerak / Ishonchim komil emas / Katta ehtimol bilan yo'q / Yo'q
Branch logic:
- Agar "Ha" YOKI "Ha, lekin avval ko'rishim kerak" tanlansa → Q S8Q6 ishga tushadi.

---

**Q S8Q6** *(shartli)*
[GOAL: Establish willingness-to-pay thresholds segmented by anonymous bracket.]
**Question:** Agar bunday vosita haqiqatan ham haftasiga 5 soat yoki undan ko'p vaqtingizni tejasa, uning uchun pul to'larmidingiz?
**Type:** multiple_choice (single answer)
**Options:**
- Ha, agar arzon bo'lsa
- Ha, oyiga 50 000 so'mdan kam bo'lsa
- Ha, oyiga 100 000 so'mdan kam bo'lsa
- Ha, agar a'lo darajada bo'lsa, oyiga 100 000 so'mdan ortiq ham to'layman
- Yo'q, faqat bepul foydalanaman
- Buni maktab to'lashi kerak
- Boshqa (yozing)

Branch logic: None.

---

**Q S8Q7** *(shartli — faqat `INST_TYPE_SELECT` = Xususiy / Prezident / O'quv markazi bo'lsa)*
[GOAL: Measure institutional willingness-to-pay, a B2B signal.]
**Question:** Sizning maktab yoki markazingiz o'qituvchi vaqtini tejaydigan va o'quvchi natijalarini yaxshilaydigan vosita uchun pul to'laydi deb o'ylaysizmi?
**Type:** multiple_choice (single answer)
**Options:** Katta ehtimol bilan ha / Bo'lishi mumkin / Katta ehtimol bilan yo'q / Bilmayman / Aniq yo'q
Branch logic: None.

---

## SECTION 9 — YAKUNIY OCHIQ SAVOLLAR (barcha o'qituvchilar)

---

**Q S9Q1** [GOAL: Capture the single most important qualitative change teachers wish for in their daily work.]
**Question:** Agar o'qituvchi sifatida kundalik ishingizda bitta narsani o'zgartira olsangiz — faqat bittasini — bu nima bo'lardi?
**Type:** open_text (belgi cheklovi yo'q)
**Display note:** To'liq ekran, keng bo'sh joylar, ekranda boshqa elementlar bo'lmasin.
Branch logic: None.

---

**Q S9Q2** [GOAL: Surface blind spots that researchers and product builders consistently miss.]
**Question:** *(Ixtiyoriy)* O'zbekistonda o'qituvchi sifatidagi tajribangizda tadqiqotchilar va mahsulot ishlab chiquvchilar tushunmaydigan biror narsa bormi?
**Type:** open_text (ixtiyoriy, belgi cheklovi yo'q)
**Display note:** Ixtiyoriy ekanligi aniq ko'rsatilsin. To'liq ekran, keng bo'sh joylar.
Branch logic: None.

---

## YAKUNIY EKRAN

**Display:** Minnatdorchilik xabari, keyingi qadamlar bo'yicha qisqacha ma'lumot, ixtiyoriy email maydoni.

**Xabar:**
> Vaqtingiz va haqiqiy tajribangiz bilan o'rtoqlashganingiz uchun rahmat. Javoblaringiz ham milliy darajadagi tadqiqot uchun, ham O'zbekiston o'qituvchilariga chinakam yordam beradigan vositalarni loyihalashda asos bo'ladi.
>
> To'liq umumlashtirilgan natijalar ochiq e'lon qilinadi. Agar hisobot tayyor bo'lganda olishni istasangiz, quyida email manzilingizni qoldirishingiz mumkin. Emailingiz javoblaringizdan alohida saqlanadi va shu yerda yozganlaringizga hech qachon bog'lanmaydi.

**Ixtiyoriy kiritma:**
- Maydon: "Email (ixtiyoriy)"
- Tekshiruv: standart email formati
- Saqlash: alohida jadval, so'rovnoma javoblariga foreign key bilan bog'lanmaydi.

---

## SO'ROVNOMA YAKUNI
