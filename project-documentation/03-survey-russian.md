# Реальный опыт учителей: национальное исследование
## Русская версия

**Идентификация опроса**
- Название: Реальный опыт учителей: национальное исследование
- Подзаголовок: Этот опрос анонимный. Мы не собираем имена, названия школ и никакие персональные данные. Результаты будут опубликованы и переданы участвовавшим учителям.
- Поддерживаемые языки: узбекский (основной), русский, английский
- Тип опроса: ветвящийся, анонимный, смешанный — количественный и качественный
- Среднее время прохождения одним учителем: 12–18 минут
- Всего уникальных вопросов в дереве: 68
- Максимум вопросов, которые может увидеть один учитель: 28

**Как читать этот документ**
- У каждого вопроса в квадратных скобках указана исследовательская цель.
- Логика ветвления указана под каждым вопросом, который её запускает.
- Идентификаторы вопросов следуют шаблону `S{раздел}Q{номер}` для общих вопросов и `S2-{ТИП}-Q{n}` для вопросов, специфичных для типа учреждения.
- Вопросы с множественным выбором содержат вариант «Другое (укажите)», если это логически возможно.
- Все шкалы оценок — от 1 до 5 с подписанными крайними значениями.

---

## STEP 0 — ВЫБОР ЯЗЫКА (UI-экран)

**Screen ID:** `LANG_SELECT`
**Type:** ui_selection (не учитывается как вопрос опроса)
**Display:** Полноэкранный, одиночный выбор, должен быть сделан до отображения любого контента.

Приглашение: *Please choose your language. / Iltimos, tilni tanlang. / Пожалуйста, выберите язык.*

Варианты:
- O'zbek tili
- Русский язык
- English

Весь дальнейший контент отображается на выбранном языке. Учителя могут переключить язык через постоянный элемент в верхней панели, не теряя уже данных ответов.

---

## STEP 1 — ВЫБОР ТИПА УЧРЕЖДЕНИЯ

**Screen ID:** `INST_TYPE_SELECT`
**Type:** ui_selection (открывает доступ ко всему дереву ветвления)
**Display:** Полноэкранный, одиночный выбор с однострочным описанием под каждым вариантом.

Приглашение: В учреждении какого типа Вы преподаёте? Выберите вариант, который лучше всего описывает Ваше основное место работы.

| # | Тип учреждения | Описание для учителя |
|---|---|---|
| 1 | Государственная школа | Обычная школа на государственном финансировании, 1–11 классы |
| 2 | Частная школа | Частная школа с оплатой за обучение, 1–11 классы |
| 3 | Президентская школа (PIIMA) | Элитные школы-интернаты под эгидой PIIMA |
| 4 | Специализированная / Инновационная школа | Школы с предметным уклоном (математика, языки, естественные науки), включая Инновационные школы |
| 5 | Учебный центр | Частные репетиторские центры, языковые школы, центры подготовки к экзаменам |

Выбор определяет, какой блок Раздела 2 увидит учитель, и корректирует заключительный вопрос Раздела 8.

---

## SECTION 0 — АНОНИМНЫЕ ДЕМОГРАФИЧЕСКИЕ ДАННЫЕ (для всех учителей)

**Баннер о приватности — должен отображаться вверху этого раздела:**
> Ни одна из этих сведений не позволяет идентифицировать Вас лично. Мы видим только сгруппированную статистику. Мы не собираем Ваше имя, название Вашей школы или какие-либо идентификационные номера. Вы можете пропустить любой вопрос, отмеченный как необязательный.

---

**Q S0Q1** [GOAL: Map geographic distribution of respondents across all 14 regions plus the capital city, enabling regional cross-analysis.]
**Question:** В каком регионе Вы преподаёте?
**Type:** multiple_choice (single answer)
**Options:**
- Андижан
- Бухара
- Фергана
- Джизак
- Хорезм
- Наманган
- Навои
- Кашкадарья
- Каракалпакстан
- Самарканд
- Сырдарья
- Сурхандарья
- Ташкентская область
- город Ташкент
- Другое (укажите)

Branch logic: None.

---

**Q S0Q2** [GOAL: Enable gender-based cross-analysis of workload, income, and tool adoption while letting teachers opt out.]
**Question:** Ваш пол?
**Type:** multiple_choice (single answer)
**Options:** Мужской / Женский / Предпочитаю не отвечать
Branch logic: None.

---

**Q S0Q3** [GOAL: Build an age profile of the teaching workforce to test for generational differences in tool adoption.]
**Question:** К какой возрастной группе Вы относитесь?
**Type:** multiple_choice (single answer)
**Options:** До 25 лет / 25–34 / 35–44 / 45–54 / 55 и старше
Branch logic: None.

---

**Q S0Q4** [GOAL: Measure how experience level correlates with workload, autonomy, and openness to new tools.]
**Question:** Сколько лет Вы преподаёте?
**Type:** multiple_choice (single answer)
**Options:** Менее 2 лет / 2–5 лет / 6–10 лет / 11–20 лет / Более 20 лет
Branch logic: None.

---

**Q S0Q5** [GOAL: Identify subject-area distribution to support subject-specific findings and tool prioritisation.]
**Question:** Какой предмет Вы преподаёте в основном?
**Type:** multiple_choice (single answer)
**Options:**
- Точные науки (математика, физика, информатика)
- Естественные науки (биология, химия, география)
- Языки (узбекский, русский, английский, другие иностранные языки)
- Социальные науки (история, обществознание, экономика)
- Физическая культура
- Искусство и музыка
- Начальные классы (общий профиль)
- Другое (укажите)

Branch logic: None.

---

**Q S0Q6** [GOAL: Quantify teacher load by total students reached weekly, the truest measure of cognitive workload.]
**Question:** С учётом всех Ваших уроков, сколько учеников Вы лично обучаете за обычную неделю?
**Type:** multiple_choice (single answer)
**Options:** Менее 30 / 30–60 / 60–100 / 100–150 / Более 150
Branch logic: None.

---

**Q S0Q7** [GOAL: Distinguish employment models to interpret economic and time data correctly.]
**Question:** Как Вы трудоустроены?
**Type:** multiple_choice (single answer)
**Options:** Полная ставка / Частичная занятость / Самозанятый (частные занятия) / Другое (укажите)
Branch logic: None.

---

**Q S0Q8** [GOAL: Collect anonymous income brackets in UZS to enable income-by-institution and income-by-region analysis.]
**Question:** *(Необязательно)* Какой диапазон ежемесячного дохода от преподавания ближе всего к Вашему?
**Type:** multiple_choice (single answer)
**Options:**
- Менее 1 500 000 сум
- 1 500 000 – 3 000 000 сум
- 3 000 000 – 5 000 000 сум
- 5 000 000 – 8 000 000 сум
- Более 8 000 000 сум
- Предпочитаю не отвечать

Branch logic: None.

---

## SECTION 1 — ИНФРАСТРУКТУРА И ДОСТУП (для всех учителей)

**Section intro:** Несколько коротких вопросов о технике, которая у Вас есть. Ваши ответы помогут понять, какие инструменты реально подойдут именно Вам.

---

**Q S1Q1** [GOAL: Establish device-first product constraints (phone-first vs. desktop-first design).]
**Question:** Каким устройством Вы в основном пользуетесь для работы?
**Type:** multiple_choice (single answer)
**Options:** Только смартфон / Ноутбук или ПК / И тем, и другим в равной мере / Планшет / У меня нет личного устройства для работы
Branch logic:
- If "Только смартфон" → trigger Q S1Q5.

---

**Q S1Q2** [GOAL: Measure internet reliability at the place of work to prioritise offline-capable features.]
**Question:** Насколько стабильный интернет у Вас на работе?
**Type:** multiple_choice (single answer)
**Options:** Стабильный / Нестабильный / На работе нет интернета / Использую мобильный интернет
Branch logic:
- If "На работе нет интернета" OR "Использую мобильный интернет" → trigger Q S1Q6.

---

**Q S1Q3** [GOAL: Detect device-sharing constraints that affect tool design.]
**Question:** У Вас есть свой рабочий компьютер или Вы пользуетесь общим?
**Type:** multiple_choice (single answer)
**Options:** У меня есть свой / Пользуюсь общим с коллегами / У меня нет компьютера
Branch logic: None.

---

**Q S1Q4** [GOAL: Calibrate UI complexity to teachers' actual comfort with computing environments.]
**Question:** В какой среде Вам комфортнее всего работать?
**Type:** multiple_choice (single answer)
**Options:** Компьютер на Windows / Компьютер Mac / Только смартфон на Android / Я не уверенно чувствую себя с компьютерами
Branch logic: None.

---

**Q S1Q5** *(conditional — appears only if S1Q1 = "Только смартфон")*
[GOAL: Confirm app-vs-web preference among phone-only teachers.]
**Question:** Раз Вы работаете в основном с телефона — что Вы предпочитаете для рабочих задач: приложения или сайты?
**Type:** multiple_choice (single answer)
**Options:** Предпочитаю приложения / Предпочитаю сайты / Без предпочтений / По возможности стараюсь не использовать телефон для работы
Branch logic: None.

---

**Q S1Q6** *(conditional — appears only if S1Q2 = "Нет интернета" or "Мобильный интернет")*
[GOAL: Capture qualitative friction caused by limited connectivity.]
**Question:** Ограничивает ли слабый интернет использование инструментов или сайтов, которыми Вы хотели бы пользоваться? Если да, то что является главным препятствием?
**Type:** open_text (optional, ≤ 400 characters)
Branch logic: None.

---

## SECTION 2 — РЕАЛЬНОСТЬ ПО ТИПУ УЧРЕЖДЕНИЯ

**Routing rule:** Show only the block matching the answer to `INST_TYPE_SELECT`.

---

### 2A — БЛОК ГОСУДАРСТВЕННОЙ ШКОЛЫ

**Section intro:** Эти вопросы касаются именно работы в государственной школе. Пожалуйста, отвечайте, опираясь на повседневный опыт прошедшего учебного года.

---

**Q S2A-Q1** [GOAL: Quantify weekly hours spent on non-teaching administrative work in public schools — the single most cited burden.]
**Question:** За обычную неделю сколько часов у Вас уходит на непреподавательскую административную работу (заполнение форм, отчётов, журналов, характеристик и т. п.)?
**Type:** multiple_choice (single answer)
**Options:** Менее 2 часов / 2–5 часов / 5–10 часов / 10–15 часов / Более 15 часов
Branch logic: None.

---

**Q S2A-Q2** [GOAL: Identify which Ministry-mandated documents consume the most teacher time, to prioritise automation candidates.]
**Question:** Какие из этих документов отнимают у Вас больше всего времени? Выберите всё подходящее.
**Type:** multiple_choice (multi-select)
**Options:**
- Поурочные планы (ish reja, kun reja)
- Характеристики на учеников (tavsifnoma)
- Четвертные и годовые отчёты
- Классный журнал (sinf jurnali)
- Протоколы родительских собраний
- Сводки по результатам экзаменов
- Другое (укажите)

Branch logic:
- If "Поурочные планы" is selected → trigger Q S2A-Q3.
- If any document is selected → trigger Q S2A-Q4.

---

**Q S2A-Q3** *(conditional — appears only if S2A-Q2 includes "Поурочные планы")*
[GOAL: Establish baseline time-per-lesson-plan, the most likely first AI automation candidate.]
**Question:** Сколько примерно времени у Вас уходит на один полный поурочный план?
**Type:** multiple_choice (single answer)
**Options:** Менее 20 минут / 20–40 минут / 40–60 минут / Более 1 часа
Branch logic: None.

---

**Q S2A-Q4** *(conditional — appears only if S2A-Q2 has any selection)*
[GOAL: Determine whether teachers must follow a strict template, which determines feasibility of automation.]
**Question:** Есть ли обязательный шаблон или формат, которому Вы должны следовать при составлении этих документов?
**Type:** multiple_choice (single answer)
**Options:** Да, всегда / Да, для большинства / Иногда / Нет
Branch logic:
- If "Да, всегда" OR "Да, для большинства" → trigger Q S2A-Q5.

---

**Q S2A-Q5** *(conditional)*
[GOAL: Reveal whether teachers see the format as adding pedagogical value or as pure bureaucratic friction.]
**Question:** Когда Вы следуете этому формату — он действительно помогает Вам учить, или это больше формальность?
**Type:** multiple_choice (single answer)
**Options:** Действительно помогает / В чём-то помогает / В основном формальность / Полностью формальность
Branch logic: None.

---

**Q S2A-Q6** [GOAL: Measure inspection frequency and the unpredictability of inspection cycles.]
**Question:** Как часто Вашу школу посещают внешние проверки (например, UQSHE)?
**Type:** multiple_choice (single answer)
**Options:** Никогда / Раз в год / 2–3 раза в год / Более 3 раз в год / Непредсказуемо
Branch logic:
- If anything other than "Никогда" → trigger Q S2A-Q7.

---

**Q S2A-Q7** *(conditional)*
[GOAL: Quantify the time cost of preparing for inspections, often hidden in workload data.]
**Question:** Сколько дополнительного времени у Вас обычно уходит на подготовку к одной проверке?
**Type:** multiple_choice (single answer)
**Options:** Несколько часов / Около 1 дня / 2–3 дня / Около недели / Больше недели
Branch logic: None.

---

**Q S2A-Q8** [GOAL: Identify teachers carrying additional administrative roles, who experience compounded workload.]
**Question:** Занимаете ли Вы дополнительную административную должность в школе?
**Type:** multiple_choice (multi-select)
**Options:** Классный руководитель (sinf rahbari) / Заведующий кафедрой / Методист / Заместитель директора / Нет / Другое (укажите)
Branch logic: None.

---

**Q S2A-Q9** [GOAL: Capture class size, a key driver of grading and feedback workload.]
**Question:** В среднем сколько учеников в одном Вашем классе?
**Type:** multiple_choice (single answer)
**Options:** Менее 20 / 20–30 / 30–40 / Более 40
Branch logic: None.

---

**Q S2A-Q10** [GOAL: Detect basic resource access (printer / copier) which limits material creation.]
**Question:** Есть ли в школе рабочий принтер или копир, которым Вы можете пользоваться для своих учебных материалов?
**Type:** multiple_choice (single answer)
**Options:** Да, свободно / Да, но с ограничениями / Редко / Нет
Branch logic: None.

---

### 2B — БЛОК ЧАСТНОЙ ШКОЛЫ

**Section intro:** Эти вопросы касаются именно работы в частной школе. Пожалуйста, отвечайте, опираясь на свой повседневный опыт.

---

**Q S2B-Q1** [GOAL: Identify the explicit performance metrics private-school management uses to evaluate teachers.]
**Question:** По каким показателям руководство школы чаще всего оценивает Вашу работу?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Академические результаты учеников
- Удовлетворённость родителей
- Качество учебных материалов
- Посещаемость и пунктуальность
- Видимые инновации или новые методы
- Удержание учеников
- Другое (укажите)

Branch logic: None.

---

**Q S2B-Q2** [GOAL: Map the balance of custom material creation vs. standard textbook use.]
**Question:** Как часто Вы создаёте собственные учебные материалы вместо использования стандартных учебников?
**Type:** multiple_choice (single answer)
**Options:** Всегда свои / В основном свои / Примерно поровну / В основном учебники / Всегда учебники
Branch logic:
- If "Всегда свои" OR "В основном свои" → trigger Q S2B-Q3.

---

**Q S2B-Q3** *(conditional)*
[GOAL: Catalogue the actual tools teachers use to create custom material, informing integration roadmap.]
**Question:** Чем Вы чаще всего пользуетесь для создания этих материалов?
**Type:** multiple_choice (multi-select)
**Options:** Microsoft Word / Canva / PowerPoint / От руки / Google Docs или Slides / Специализированная учебная платформа / Другое (укажите)
Branch logic: None.

---

**Q S2B-Q4** [GOAL: Measure direct parent–teacher contact frequency, a distinguishing private-school pressure.]
**Question:** Как часто родители связываются с Вами напрямую по поводу своего ребёнка?
**Type:** multiple_choice (single answer)
**Options:** Каждый день / Несколько раз в неделю / Раз в неделю / Несколько раз в месяц / Редко или никогда
Branch logic:
- If "Каждый день" OR "Несколько раз в неделю" → trigger Q S2B-Q5.

---

**Q S2B-Q5** *(conditional)*
[GOAL: Surface the dominant themes of parent communication.]
**Question:** Когда родители обращаются к Вам, о чём они спрашивают чаще всего?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Оценки ребёнка
- Домашние задания и работы
- Поведение или посещаемость
- Сравнение с другими учениками
- Просьбы о дополнительной помощи
- Жалобы на преподавание
- Другое (укажите)

Branch logic: None.

---

**Q S2B-Q6** [GOAL: Measure perceived pressure to demonstrate innovation as a school-marketing requirement.]
**Question:** Чувствуете ли Вы давление демонстрировать «видимые инновации», чтобы оправдать стоимость обучения?
**Type:** multiple_choice (single answer)
**Options:** Да, постоянно / Иногда / Редко / Нет
Branch logic: None.

---

**Q S2B-Q7** [GOAL: Detect existence and form of formal teacher evaluation systems.]
**Question:** Есть ли у Вас в школе формальная процедура оценки работы учителей?
**Type:** multiple_choice (single answer)
**Options:** Да, регулярная и структурированная / Да, но неформальная / Нет / Не уверен
Branch logic: None.

---

**Q S2B-Q8** [GOAL: Measure curricular autonomy granted to private-school teachers.]
**Question:** Насколько Вы свободны в выборе содержания курса и стиля преподавания?
**Type:** multiple_choice (single answer)
**Options:** Полная свобода / Значительная свобода в рамках школьных рекомендаций / Ограниченная свобода / Очень мало свободы
Branch logic: None.

---

### 2C — БЛОК ПРЕЗИДЕНТСКОЙ ШКОЛЫ (PIIMA)

**Section intro:** Эти вопросы касаются именно работы в Президентской школе. Пожалуйста, отвечайте, опираясь на свой повседневный опыт.

---

**Q S2C-Q1** [GOAL: Quantify language-of-instruction balance, central to PIIMA workload.]
**Question:** Какая доля Ваших уроков проходит на английском языке по сравнению с узбекским или русским?
**Type:** multiple_choice (single answer)
**Options:** В основном на английском / Примерно 50 на 50 / В основном на узбекском или русском / Полностью на узбекском или русском
Branch logic:
- If "В основном на английском" OR "Примерно 50 на 50" → trigger Q S2C-Q2.

---

**Q S2C-Q2** *(conditional)*
[GOAL: Determine adequacy of English-language teaching materials available to PIIMA teachers.]
**Question:** Достаточно ли доступных Вам англоязычных учебных материалов по Вашему предмету?
**Type:** multiple_choice (single answer)
**Options:** Да, полностью достаточно / В основном достаточно / Часто не хватает / Недостаточно — приходится делать самому
Branch logic: None.

---

**Q S2C-Q3** [GOAL: Map the reporting hierarchy unique to PIIMA, which combines school, agency, and Ministry layers.]
**Question:** Какую отчётность Вы сдаёте и кому?
**Type:** multiple_choice (multi-select)
**Options:**
- Внутренние школьные отчёты
- Отчёты в центральное агентство PIIMA
- Отчёты в Министерство народного образования
- Отчёты во внешние оценочные организации (Cambridge, IB и т. д.)
- Другое (укажите)

Branch logic: None.

---

**Q S2C-Q4** [GOAL: Identify whether international exam prep is a formal part of teaching role.]
**Question:** Готовите ли Вы учеников к международным экзаменам (SAT, IELTS, AP, IB, предметные олимпиады) в рамках своих обязанностей?
**Type:** multiple_choice (single answer)
**Options:** Да, это основная часть моей работы / Да, время от времени / Нет
Branch logic:
- If "Да, это основная часть моей работы" OR "Да, время от времени" → trigger Q S2C-Q5.

---

**Q S2C-Q5** *(conditional)*
[GOAL: Measure additional hours absorbed by exam preparation outside the standard curriculum.]
**Question:** Сколько дополнительных часов в неделю Вы тратите на подготовку к международным экзаменам сверх обычной программы?
**Type:** multiple_choice (single answer)
**Options:** Менее 2 часов / 2–5 часов / 5–10 часов / Более 10 часов
Branch logic: None.

---

**Q S2C-Q6** [GOAL: Capture perception of workload difference compared to ordinary schools.]
**Question:** Если сравнивать с обычной школой, как бы Вы описали нагрузку при работе с сильными учениками?
**Type:** multiple_choice (single answer)
**Options:** Намного тяжелее / Немного тяжелее / Примерно так же / В чём-то легче / В целом легче
Branch logic: None.

---

**Q S2C-Q7** [GOAL: Detect presence of structured peer review or classroom observation.]
**Question:** Есть ли у Вас в школе формальная система взаимного посещения уроков или наблюдения за работой коллег?
**Type:** multiple_choice (single answer)
**Options:** Да, регулярная / Да, эпизодическая / Нет / Не уверен
Branch logic: None.

---

**Q S2C-Q8** [GOAL: Measure perceived training adequacy relative to the high expectations placed on PIIMA teachers.]
**Question:** Чувствуете ли Вы, что обучение и поддержка, которые Вы получаете, соответствуют ожиданиям, предъявляемым к Вам?
**Type:** multiple_choice (single answer)
**Options:** Да, полностью / В основном да / Частично / Не совсем / Совсем нет
Branch logic: None.

---

### 2D — БЛОК СПЕЦИАЛИЗИРОВАННОЙ / ИННОВАЦИОННОЙ ШКОЛЫ

**Section intro:** Эти вопросы касаются именно работы в специализированной или инновационной школе.

---

**Q S2D-Q1** [GOAL: Establish whether olympiad preparation is part of the teacher's role.]
**Question:** Готовите ли Вы регулярно учеников к предметным олимпиадам?
**Type:** multiple_choice (single answer)
**Options:** Да, регулярно / Время от времени / Нет
Branch logic:
- If "Да, регулярно" OR "Время от времени" → trigger Q S2D-Q2.

---

**Q S2D-Q2** *(conditional)*
[GOAL: Quantify olympiad-prep time and detect whether it is compensated.]
**Question:** Сколько примерно часов в неделю Вы тратите на подготовку к олимпиадам, и оплачивается ли эта работа отдельно?
**Type:** multiple_choice (single answer)
**Options:**
- Менее 3 часов, оплачивается отдельно
- Менее 3 часов, отдельно не оплачивается
- 3–6 часов, оплачивается отдельно
- 3–6 часов, отдельно не оплачивается
- Более 6 часов, оплачивается отдельно
- Более 6 часов, отдельно не оплачивается

Branch logic: None.

---

**Q S2D-Q3** [GOAL: Distinguish teachers who design their own curriculum from those following a central plan.]
**Question:** Вы разрабатываете программу сами или работаете по центральной программе?
**Type:** multiple_choice (single answer)
**Options:** Разрабатываю свою / Адаптирую центральную / Точно следую центральной
Branch logic: None.

---

**Q S2D-Q4** [GOAL: Surface real-world differentiation strategies used by teachers with mixed-ability classes.]
**Question:** Когда в одном классе ученики очень разного уровня, как Вы обычно с этим работаете? (Можно описать несколько Ваших приёмов.)
**Type:** open_text (optional, ≤ 600 characters)
**Prompts shown:** «Например: дополнительные задания для сильных учеников, взаимное обучение, разные комплекты домашних заданий, отдельные мини-группы…»
Branch logic: None.

---

**Q S2D-Q5** [GOAL: Identify the most pressing challenges unique to teaching a high-performing cohort.]
**Question:** В чём, по Вашему мнению, главная сложность работы в специализированной или инновационной школе?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Давление со стороны самих учеников
- Давление со стороны родителей
- Удерживать материал на достаточно сложном уровне
- Совмещать стандартную программу с углублённым содержанием
- Нехватка продвинутых учебных материалов на узбекском
- Нехватка продвинутых учебных материалов на русском
- Недостаточная подготовка по продвинутым темам
- Другое (укажите)

Branch logic: None.

---

**Q S2D-Q6** [GOAL: Map cross-school professional networks, important for distribution of any future tool.]
**Question:** Сотрудничаете ли Вы с учителями из других специализированных школ? Каким образом?
**Type:** multiple_choice (multi-select)
**Options:**
- Да, через группы в Telegram
- Да, через совместные мероприятия и семинары
- Да, через неформальные встречи
- Да, через официальные методические объединения
- Нет, я работаю в основном в одиночку
- Другое (укажите)

Branch logic: None.

---

### 2E — БЛОК УЧЕБНОГО ЦЕНТРА

**Section intro:** Эти вопросы касаются именно работы в учебном центре или в качестве частного репетитора.

---

**Q S2E-Q1** [GOAL: Identify the dominant teaching purpose at the center, which determines tool needs.]
**Question:** В чём главная цель Вашего преподавания в центре?
**Type:** multiple_choice (single answer)
**Options:**
- Подготовка к DTM и поступлению в вуз
- IELTS, TOEFL или другая иноязычная сертификация
- Репетиторство по школьным предметам
- Общая поддержка по школьной программе и помощь с домашним заданием
- Подготовка к олимпиадам
- Навыки (программирование, дизайн и т. п.)
- Другое (укажите)

Branch logic: None.

---

**Q S2E-Q2** [GOAL: Measure total weekly student load across group and individual formats.]
**Question:** С учётом всех групповых и индивидуальных занятий, скольких учеников Вы обучаете за обычную неделю?
**Type:** multiple_choice (single answer)
**Options:** Менее 20 / 20–50 / 50–100 / 100–200 / Более 200
Branch logic: None.

---

**Q S2E-Q3** [GOAL: Identify the dominant business pressure shaping the teacher's working life.]
**Question:** Какое сейчас Ваше главное «бизнес-давление»?
**Type:** multiple_choice (single answer)
**Options:**
- Удержать существующих учеников
- Привлекать новых учеников
- Поддерживать удовлетворённость родителей
- Показывать измеримые результаты
- Конкуренция с другими центрами
- Ценообразование на свои услуги
- Другое (укажите)

Branch logic:
- If "Удержать существующих учеников" OR "Поддерживать удовлетворённость родителей" → trigger Q S2E-Q4.

---

**Q S2E-Q4** *(conditional)*
[GOAL: Surface the actual complaints driving student loss or parent dissatisfaction.]
**Question:** На что чаще всего жалуются родители?
**Type:** open_text (optional, ≤ 400 characters)
Branch logic: None.

---

**Q S2E-Q5** [GOAL: Determine whether teachers track student progress formally or by intuition.]
**Question:** Ведёте ли Вы учёт прогресса каждого ученика в какой-то формальной системе?
**Type:** multiple_choice (single answer)
**Options:** Да, в формальной системе / Да, но неформально (заметки, держу в голове) / Нет
Branch logic:
- If "Да, в формальной системе" → trigger Q S2E-Q6.

---

**Q S2E-Q6** *(conditional)*
[GOAL: Catalogue the tools currently used for student tracking.]
**Question:** Какой инструмент Вы используете для учёта прогресса учеников?
**Type:** open_text (≤ 200 characters)
Branch logic: None.

---

**Q S2E-Q7** [GOAL: Measure dependency on own-created vs. shared materials.]
**Question:** Вы создаёте свои учебные материалы или используете готовые (общие или купленные)?
**Type:** multiple_choice (single answer)
**Options:** Делаю всё сам / В основном своё, частично готовое / Примерно поровну / В основном готовое / Полностью готовое или купленное
Branch logic: None.

---

**Q S2E-Q8** [GOAL: Identify dominant communication channels with parents — critical for any parent-facing feature.]
**Question:** Как Вы в основном общаетесь с родителями?
**Type:** multiple_choice (multi-select, up to 3)
**Options:** Telegram / Звонки / Только личные встречи / WhatsApp / Instagram / Электронная почта / Другое (укажите)
Branch logic: None.

---

**Q S2E-Q9** [GOAL: Measure professional isolation, a quality-of-life factor for freelance teachers.]
**Question:** Чувствуете ли Вы профессиональную изоляцию — отсутствие коллег и поддержки со стороны учреждения?
**Type:** multiple_choice (single answer)
**Options:** Да, полностью / Отчасти / Не особенно / Нет, у меня сильное окружение
Branch logic: None.

---

## SECTION 3 — ВРЕМЯ И НАГРУЗКА (для всех учителей)

**Section intro:** Эти вопросы — о том, куда на самом деле уходит Ваше время: о той части работы, что происходит вне класса.

---

**Q S3Q1** [GOAL: Quantify the invisible out-of-class workload.]
**Question:** Сколько примерно часов в неделю у Вас уходит на работу, связанную с преподаванием, **вне** самих уроков — планирование, проверка, бумаги, переписка?
**Type:** multiple_choice (single answer)
**Options:** Менее 5 часов / 5–10 часов / 10–15 часов / 15–20 часов / Более 20 часов
Branch logic: None.

---

**Q S3Q2** [GOAL: Identify the three biggest time-consumers, the strongest signal for product prioritisation.]
**Question:** Из времени, которое уходит вне уроков, какие задачи отнимают больше всего? Выберите 3 главные и расставьте по порядку.
**Type:** ranking (top 3 from list)
**Options to rank:**
- Планирование уроков
- Составление тестов или экзаменационных материалов
- Проверка работ и обратная связь
- Отчёты по успеваемости учеников
- Общение с родителями
- Административная бумажная работа
- Поиск или подготовка учебных материалов
- Профессиональное развитие и обучение
- Другое (укажите)

Branch logic: None.

---

**Q S3Q3** [GOAL: Separate "most time-consuming" from "most psychologically draining" — these are often different.]
**Question:** Какая из этих задач выматывает Вас больше всего — даже если она не самая долгая?
**Type:** multiple_choice (single answer; same list as S3Q2)
Branch logic: None.

---

**Q S3Q4** [GOAL: Identify the single most valuable automation target from the teacher's perspective.]
**Question:** Если бы одну из этих задач можно было ускорить или автоматизировать, какая изменила бы Вашу рабочую жизнь сильнее всего?
**Type:** multiple_choice (single answer; same list as S3Q2 plus open-text "Другое")
Branch logic: None.

---

**Q S3Q5** [GOAL: Measure the encroachment of work onto personal time.]
**Question:** Работаете ли Вы по выходным над школьными задачами?
**Type:** multiple_choice (single answer)
**Options:** Всегда / Часто / Иногда / Редко / Никогда
Branch logic: None.

---

## SECTION 4 — ИНСТРУМЕНТЫ И ТЕХНОЛОГИИ, КОТОРЫЕ ВЫ ИСПОЛЬЗУЕТЕ СЕГОДНЯ (для всех учителей, глубокое ветвление)

**Section intro:** Несколько вопросов о том, чем Вы реально пользуетесь в повседневной работе. Здесь нет правильных и неправильных ответов.

---

**Q S4Q1** [GOAL: Map the actual tool landscape teachers operate in today.]
**Question:** Что из перечисленного Вы сейчас используете в работе хоть для чего-нибудь? Выберите всё подходящее.
**Type:** multiple_choice (multi-select)
**Options:**
- Microsoft Word
- Excel или Google Sheets
- PowerPoint или Google Slides
- Telegram (для работы)
- YouTube (для учебных материалов)
- Поиск Google
- Canva
- Школьная платформа (Kundalik, EduOn, внутренний LMS и т. п.)
- AI-инструменты (ChatGPT, Gemini, Claude и т. п.)
- Ничего из перечисленного
- Другое (укажите)

Branch logic:
- If "AI-инструменты" is selected → trigger Q S4Q2 through Q S4Q5.
- If "AI-инструменты" is NOT selected → trigger Q S4Q6 and Q S4Q7.
- If "Telegram (для работы)" is selected → trigger Q S4Q8 and Q S4Q9.
- If "Школьная платформа" is selected → trigger Q S4Q10 through Q S4Q12.

---

**Q S4Q2** *(conditional — AI users)*
[GOAL: Identify which AI tools are actually used in Uzbekistan today.]
**Question:** Какими AI-инструментами Вы пользуетесь?
**Type:** multiple_choice (multi-select)
**Options:** ChatGPT / Gemini / Claude / Notion AI / DeepSeek / Локальный узбекский AI-инструмент / Другое (укажите)
Branch logic: None.

---

**Q S4Q3** *(conditional — AI users)*
[GOAL: Establish frequency of AI use to size the active user segment.]
**Question:** Как часто Вы используете AI-инструменты для работы?
**Type:** multiple_choice (single answer)
**Options:** Каждый день / Несколько раз в неделю / Раз в неделю / Время от времени / Пробовал один-два раза
Branch logic: None.

---

**Q S4Q4** *(conditional — AI users)*
[GOAL: Identify the use cases where AI is already providing teacher value.]
**Question:** Для чего Вы в основном используете AI-инструменты?
**Type:** multiple_choice (multi-select, up to 4)
**Options:**
- Планирование уроков
- Написание документов и отчётов
- Ответы на вопросы учеников
- Составление тестов или экзаменационных вопросов
- Перевод текстов
- Объяснение понятий
- Краткое изложение материала
- Подбор активностей и упражнений
- Другое (укажите)

Branch logic: None.

---

**Q S4Q5** *(conditional — AI users)*
[GOAL: Measure satisfaction and surface the gaps in current AI tooling for Uzbek teachers.]
**Question:** Насколько Вы довольны AI-инструментами, которыми пользуетесь? (1 = совсем не доволен, 5 = полностью доволен)
**Type:** rating_scale (1–5, endpoints labeled)
Branch logic: None.

---

**Q S4Q5b** *(conditional — AI users; appears together with S4Q5)*
[GOAL: Surface specific frustrations to inform product design priorities.]
**Question:** Чего Вам не хватает или что раздражает в AI-инструментах, которыми Вы сейчас пользуетесь?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Слабая поддержка узбекского языка
- Не соответствует узбекской школьной программе
- Не доверяю точности
- Опасения за приватность и данные
- Слишком сложно использовать
- Слишком дорого
- Медленно или нестабильно
- Другое (укажите)

Branch logic: None.

---

**Q S4Q6** *(conditional — non-AI users)*
[GOAL: Diagnose adoption barriers among teachers who do not use AI.]
**Question:** Что мешает Вам пользоваться AI-инструментами?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Не знаю, что это такое
- Не доверяю точности
- Нет времени разбираться
- Языковой барьер
- Школа не разрешает
- Не вижу необходимости
- Опасения за приватность
- Другое (укажите)

Branch logic: None.

---

**Q S4Q7** *(conditional — non-AI users)*
[GOAL: Detect the small "tried once" segment which may convert with the right product.]
**Question:** Вы когда-нибудь пробовали AI-инструмент, хотя бы раз?
**Type:** yes_no
Branch logic:
- If "Да" → trigger Q S4Q7b.

---

**Q S4Q7b** *(conditional)*
[GOAL: Understand what specifically caused teachers to drop AI tools.]
**Question:** Что помешало Вам пользоваться им дальше?
**Type:** open_text (optional, ≤ 300 characters)
Branch logic: None.

---

**Q S4Q8** *(conditional — Telegram users)*
[GOAL: Map the variety of professional uses Telegram is being repurposed for.]
**Question:** Как Вы используете Telegram для работы? Выберите всё подходящее.
**Type:** multiple_choice (multi-select)
**Options:**
- Чаты с родителями
- Чаты с учениками
- Получение школьных объявлений
- Обмен материалами
- Общение с коллегами
- Подписка на учительские каналы
- Другое (укажите)

Branch logic: None.

---

**Q S4Q9** *(conditional — Telegram users)*
[GOAL: Measure whether Telegram is a deliberate professional choice or a workaround.]
**Question:** Telegram для Вас — это полноценный профессиональный инструмент или вынужденный обходной путь, потому что ничего лучше нет?
**Type:** multiple_choice (single answer)
**Options:** Полноценный профессиональный инструмент / Обходной путь / У меня нет другого выбора
Branch logic: None.

---

**Q S4Q10** *(conditional — school platform users)*
[GOAL: Identify which platforms are actually in use across schools.]
**Question:** Какой школьной платформой Вы пользуетесь? (Напишите её название.)
**Type:** open_text (≤ 80 characters)
Branch logic: None.

---

**Q S4Q11** *(conditional — school platform users)*
[GOAL: Measure satisfaction with existing school platforms.]
**Question:** Насколько Вы довольны этой платформой? (1 = совсем нет, 5 = полностью)
**Type:** rating_scale (1–5)
Branch logic: None.

---

**Q S4Q12** *(conditional — school platform users)*
[GOAL: Capture qualitative strengths and weaknesses of current school platforms.]
**Question:** Что эта платформа делает хорошо, а что — плохо?
**Type:** open_text (optional, ≤ 500 characters)
Branch logic: None.

---

## SECTION 5 — ДОКУМЕНТАЦИЯ И АДМИНИСТРАТИВНАЯ НАГРУЗКА (для всех учителей)

**Section intro:** Короткий блок о бумажной стороне работы учителя. Ваши ответы помогут точно понять, сколько времени уходит на документы.

> **Напоминание о приватности:** Ваши ответы остаются анонимными.

---

**Q S5Q1** [GOAL: Inventory the document types every teacher must regularly produce.]
**Question:** Какие из этих документов Вы регулярно готовите или ведёте? Выберите всё подходящее.
**Type:** multiple_choice (multi-select)
**Options:**
- Поурочные планы
- Классный журнал
- Отчёты по оценкам учеников
- Характеристики на учеников (tavsifnoma)
- Протоколы родительских собраний
- Четвертные или годовые отчёты
- Сводки по результатам экзаменов
- Другое (укажите)

Branch logic: None.

---

**Q S5Q2** [GOAL: Identify the actual production method, which determines automation feasibility.]
**Question:** Как Вы обычно готовите эти документы?
**Type:** multiple_choice (multi-select)
**Options:**
- От руки на бумаге
- Каждый раз набираю в Word с нуля
- Меняю сохранённый шаблон
- Копирую с прошлого года
- Через школьную систему
- Другое (укажите)

Branch logic: None.

---

**Q S5Q3** [GOAL: Quantify total weekly documentation time.]
**Question:** Сколько времени у Вас уходит на документацию за обычную неделю?
**Type:** multiple_choice (single answer)
**Options:** Менее 1 часа / 1–3 часа / 3–5 часов / 5–8 часов / Более 8 часов
Branch logic: None.

---

**Q S5Q4** [GOAL: Detect quality-of-format issues by measuring rejection or correction frequency.]
**Question:** Возвращали ли Вам когда-нибудь документы на доработку или отклоняли их?
**Type:** multiple_choice (single answer)
**Options:** Да, часто / Да, иногда / Редко / Никогда
Branch logic:
- If "Да, часто" OR "Да, иногда" → trigger Q S5Q4b.

---

**Q S5Q4b** *(conditional)*
[GOAL: Identify the typical reasons for rejection, informing template design.]
**Question:** Что обычно было не так, когда Вам возвращали документы?
**Type:** open_text (optional, ≤ 400 characters)
Branch logic: None.

---

**Q S5Q5** [GOAL: Directly measure perceived value of automated, compliant document generation.]
**Question:** Если бы инструмент мог автоматически собирать полностью оформленные документы по требованиям из простых вводных, насколько это было бы Вам полезно? (1 = совсем не полезно, 5 = полностью изменило бы мою работу)
**Type:** rating_scale (1–5)
Branch logic: None.

---

## SECTION 6 — ОЦЕНИВАНИЕ И ОБРАТНАЯ СВЯЗЬ УЧЕНИКАМ (для всех учителей)

---

**Q S6Q1** [GOAL: Identify the dominant grading method, informing assessment-feature design.]
**Question:** Каким способом Вы в основном выставляете оценки за работы учеников?
**Type:** multiple_choice (single answer)
**Options:** От руки на бумаге / В таблице (например, Excel) / В школьной платформе / В уме, без записи / Другое (укажите)
Branch logic: None.

---

**Q S6Q2** [GOAL: Measure individual feedback frequency, a strong indicator of teaching quality.]
**Question:** Как часто Вы даёте письменную индивидуальную обратную связь по работам учеников?
**Type:** multiple_choice (single answer)
**Options:** После каждой работы / Часто / Иногда / Редко / Никогда
Branch logic:
- If "Редко" OR "Никогда" → trigger Q S6Q3.

---

**Q S6Q3** *(conditional)*
[GOAL: Diagnose the barriers preventing teachers from giving individual feedback.]
**Question:** Что мешает Вам давать больше индивидуальной обратной связи?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Это занимает слишком много времени
- Этого не требует ни школа, ни Министерство
- Ученики её не читают
- Нет удобной системы, чтобы её донести
- Её читают родители, а не ученики
- Другое (укажите)

Branch logic: None.

---

**Q S6Q4** [GOAL: Quantify weekly assessment volume per teacher.]
**Question:** Сколько работ учеников Вы проверяете за обычную неделю?
**Type:** multiple_choice (single answer)
**Options:** Менее 30 / 30–60 / 60–100 / 100–150 / Более 150
Branch logic: None.

---

**Q S6Q5** [GOAL: Measure existence of a consistent system for tracking student progress over time.]
**Question:** Есть ли у Вас постоянная система, в которой Вы отслеживаете прогресс каждого ученика во времени?
**Type:** multiple_choice (single answer)
**Options:** Да, подробная / Да, приблизительная / Не совсем / Нет
Branch logic: None.

---

**Q S6Q6** [GOAL: Collect open ideas teachers themselves have for easier assessment.]
**Question:** Что упростило бы оценивание именно для Вас?
**Type:** open_text (optional, ≤ 500 characters)
Branch logic: None.

---

## SECTION 7 — ПРОФЕССИОНАЛЬНОЕ РАЗВИТИЕ И ПОДДЕРЖКА (для всех учителей)

---

**Q S7Q1** [GOAL: Measure participation in professional development over the past year.]
**Question:** За последний год участвовали ли Вы в каком-либо профессиональном обучении или повышении квалификации?
**Type:** multiple_choice (single answer)
**Options:** Да, несколько раз / Да, один раз / Нет
Branch logic:
- If "Да" → trigger Q S7Q2 and Q S7Q3.
- If "Нет" → trigger Q S7Q4.

---

**Q S7Q2** *(conditional)*
[GOAL: Identify who organises teacher PD, illuminating the support ecosystem.]
**Question:** Кто организовал обучение, в котором Вы участвовали?
**Type:** multiple_choice (multi-select)
**Options:** Министерство народного образования / Моя школа / Внешняя организация / Я оплатил сам / Онлайн-курс / Международная организация (British Council и т. п.) / Другое (укажите)
Branch logic: None.

---

**Q S7Q3** *(conditional)*
[GOAL: Measure perceived usefulness of attended training.]
**Question:** Оказалось ли это обучение полезным на практике? (1 = совсем не полезно, 5 = крайне полезно)
**Type:** rating_scale (1–5)
Branch logic: None.

---

**Q S7Q4** *(conditional)*
[GOAL: Diagnose the barriers to PD participation.]
**Question:** Почему Вы не участвовали в обучении?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- В моём районе такого нет
- Нет времени
- От меня этого не требуют
- Мне это неинтересно
- Слишком дорого
- То обучение, что я видел, бесполезно
- Другое (укажите)

Branch logic: None.

---

**Q S7Q5** [GOAL: Measure perceived adequacy of administrative support.]
**Question:** Чувствуете ли Вы, что администрация школы Вас достаточно поддерживает?
**Type:** multiple_choice (single answer)
**Options:** Да / Отчасти / Нет / Не имею мнения
Branch logic: None.

---

**Q S7Q6** [GOAL: Measure perception of how the Uzbek education system values teachers — a high-signal policy question.]
**Question:** Считаете ли Вы, что узбекская система образования справедливо ценит учителей?
**Type:** multiple_choice (single answer)
**Options:** Да / Отчасти / Нет / Предпочитаю не отвечать
Branch logic: None.

---

**Q S7Q7** [GOAL: Collect a single qualitative wish per teacher about working conditions — a major qualitative data point.]
**Question:** Что одно, по-Вашему, стоит улучшить в условиях работы учителей в Узбекистане?
**Type:** open_text (optional, ≤ 800 characters)
**Display note:** Present this question on its own screen with extra spacing — make it feel important.
Branch logic: None.

---

## SECTION 8 — ОСВЕДОМЛЁННОСТЬ И ГОТОВНОСТЬ ПОЛЬЗОВАТЬСЯ НОВЫМ (для всех учителей)

**Section intro:** Финальный короткий блок о новых инструментах. Ваши ответы помогут нам разработать то, что учителям действительно нужно.

> **Напоминание о приватности:** Ваши ответы остаются анонимными и никогда не связываются с Вашим именем или контактами.

---

**Q S8Q1** [GOAL: Measure baseline awareness of AI teaching tools.]
**Question:** Слышали ли Вы об AI-инструментах, специально созданных для учителей?
**Type:** multiple_choice (single answer)
**Options:** Да, пользуюсь одним / Да, но не пробовал / Слышал что-то общее / Нет
Branch logic: None.

---

**Q S8Q2** [GOAL: Measure openness to trying a time-saving tool — the headline conversion metric.]
**Question:** Если бы существовал инструмент, который за минуты выполнял бы Вашу самую трудоёмкую задачу — Вы бы попробовали?
**Type:** multiple_choice (single answer)
**Options:** Да, обязательно / Скорее да / Зависит от инструмента / Скорее нет / Нет
Branch logic: None.

---

**Q S8Q3** [GOAL: Identify the trust factors that drive adoption of new tools among Uzbek teachers.]
**Question:** Что заставило бы Вас доверять новому цифровому инструменту для работы? (Выберите до 3 вариантов.)
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Можно попробовать бесплатно
- Сделан в Узбекистане
- Рекомендует коллега
- Одобрен школой или Министерством
- Работает на узбекском языке
- Подкреплён исследованиями
- Прост в использовании
- Не требует регистрации
- Другое (укажите)

Branch logic: None.

---

**Q S8Q4** [GOAL: Identify the deal-breakers that prevent adoption.]
**Question:** Что заставило бы Вас отказаться от нового инструмента? (Выберите до 3 вариантов.)
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Требует платной подписки
- Слишком сложный
- Опасения за приватность
- Школа не разрешает
- Не работает на узбекском
- Не доверяю точности AI
- Мне привычнее мои нынешние способы
- Требует постоянного интернета
- Другое (укажите)

Branch logic: None.

---

**Q S8Q5** [GOAL: Measure willingness to use a free AI-powered teacher assistant — a clean adoption signal.]
**Question:** Готовы ли Вы пользоваться бесплатным AI-помощником для учителей, если он будет доступен уже сегодня?
**Type:** multiple_choice (single answer)
**Options:** Да / Да, но сначала хочу посмотреть / Не уверен / Скорее нет / Нет
Branch logic:
- If "Да" OR "Да, но сначала хочу посмотреть" → trigger Q S8Q6.

---

**Q S8Q6** *(conditional)*
[GOAL: Establish willingness-to-pay thresholds segmented by anonymous bracket.]
**Question:** Готовы ли Вы платить за такой инструмент, если он реально экономит 5 или более часов в неделю?
**Type:** multiple_choice (single answer)
**Options:**
- Да, если цена доступная
- Да, до 50 000 сум в месяц
- Да, до 100 000 сум в месяц
- Да, более 100 000 сум в месяц, если он действительно хорош
- Нет, готов пользоваться только бесплатно
- Должна платить школа
- Другое (укажите)

Branch logic: None.

---

**Q S8Q7** *(conditional — only if `INST_TYPE_SELECT` = Private / Presidential / Learning Center)*
[GOAL: Measure institutional willingness-to-pay, a B2B signal.]
**Question:** Как Вы думаете, Ваша школа или центр заплатили бы за инструмент, который экономит время учителей и улучшает результаты учеников?
**Type:** multiple_choice (single answer)
**Options:** Очень вероятно / Возможно / Маловероятно / Не знаю / Точно нет
Branch logic: None.

---

## SECTION 9 — ЗАКЛЮЧИТЕЛЬНЫЕ ОТКРЫТЫЕ ВОПРОСЫ (для всех учителей)

---

**Q S9Q1** [GOAL: Capture the single most important qualitative change teachers wish for in their daily work.]
**Question:** Если бы Вы могли изменить одну вещь в своей повседневной работе учителя — только одну — что бы это было?
**Type:** open_text (no character limit)
**Display note:** Full-screen, generous spacing, no other elements on screen.
Branch logic: None.

---

**Q S9Q2** [GOAL: Surface blind spots that researchers and product builders consistently miss.]
**Question:** *(Необязательно)* Есть ли что-то в Вашем опыте работы учителем в Узбекистане, что, как Вам кажется, исследователи и разработчики продуктов попросту не понимают?
**Type:** open_text (optional, no character limit)
**Display note:** Clearly labelled optional. Full-screen, generous spacing.
Branch logic: None.

---

## ФИНАЛЬНЫЙ ЭКРАН

**Display:** Сообщение с благодарностью, описание дальнейших шагов, необязательное поле для электронной почты.

**Message:**
> Спасибо, что поделились временем и своим настоящим опытом. Ваши ответы лягут в основу национального исследования и помогут разработать инструменты, которые действительно нужны учителям в Узбекистане.
>
> Полные обобщённые результаты будут опубликованы открыто. Если Вы хотите получить отчёт, когда он будет готов, оставьте свой email ниже. Email хранится отдельно от Ваших ответов и никогда не будет связан ни с чем, что Вы здесь написали.

**Optional input:**
- Field: «Email (необязательно)»
- Validation: стандартный формат электронной почты
- Storage: отдельная таблица, без внешнего ключа к ответам опроса.

---

## END OF SURVEY
