# The Real Teacher Experience: National Survey
## English Master Version

**Survey identity**
- Title: The Real Teacher Experience: National Survey
- Tagline: This survey is anonymous. No names, no school names, no personal identifiers are collected. Results will be published and shared with participating teachers.
- Languages supported: Uzbek (primary), Russian, English
- Survey type: branching, anonymous, mixed quantitative & qualitative
- Estimated completion time per teacher: 12–18 minutes
- Total unique questions in tree: 68
- Maximum questions seen by any single teacher: 28

**How to read this document**
- Every question carries an explicit research goal in square brackets.
- Branch logic is written below each question that triggers it.
- Question IDs follow the pattern `S{section}Q{number}` for universal questions and `S2-{TYPE}-Q{n}` for institution-specific questions.
- Multiple-choice questions include "Other (specify)" unless logically impossible.
- All rating scales are 1–5 with labeled endpoints.

---

## STEP 0 — LANGUAGE SELECTION (UI screen)

**Screen ID:** `LANG_SELECT`
**Type:** ui_selection (not counted as a survey question)
**Display:** Full-screen, single-choice, must be selected before any content renders.

Prompt: *Please choose your language. / Iltimos, tilni tanlang. / Пожалуйста, выберите язык.*

Options:
- O'zbek tili
- Русский язык
- English

All subsequent content renders in the chosen language. Teachers can switch language from a persistent top-bar control without losing answered questions.

---

## STEP 1 — INSTITUTION TYPE SELECTION

**Screen ID:** `INST_TYPE_SELECT`
**Type:** ui_selection (gates the entire branching tree)
**Display:** Full-screen, single-choice with one-line description under each option.

Prompt: Which kind of institution do you teach at? Please choose the one that best describes your main workplace.

| # | Institution type | Description shown to teacher |
|---|---|---|
| 1 | Public school | Standard state-funded school, grades 1–11 |
| 2 | Private school | Privately owned, fee-paying, grades 1–11 |
| 3 | Presidential school (PIIMA) | Elite boarding schools under the PIIMA umbrella |
| 4 | Specialized / Innovation school | Subject-focused schools (mathematics, languages, sciences), including Innovation schools |
| 5 | Learning center | Private tutoring centers, language schools, exam-preparation centers |

The selection determines which Section 2 block the teacher sees, and adjusts the final question of Section 8.

---

## SECTION 0 — ANONYMOUS DEMOGRAPHICS (all teachers)

**Privacy banner — must appear at the top of this section:**
> None of this information can identify you. We only see grouped statistics. We do not collect your name, your school's name, or any identification number. You may skip any question marked optional.

---

**Q S0Q1** [GOAL: Map geographic distribution of respondents across all 14 regions plus the capital city, enabling regional cross-analysis.]
**Question:** Which region do you teach in?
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
- Other (specify)

Branch logic: None.

---

**Q S0Q2** [GOAL: Enable gender-based cross-analysis of workload, income, and tool adoption while letting teachers opt out.]
**Question:** What is your gender?
**Type:** multiple_choice (single answer)
**Options:** Male / Female / Prefer not to say
Branch logic: None.

---

**Q S0Q3** [GOAL: Build an age profile of the teaching workforce to test for generational differences in tool adoption.]
**Question:** Which age range do you fall into?
**Type:** multiple_choice (single answer)
**Options:** Under 25 / 25–34 / 35–44 / 45–54 / 55 or older
Branch logic: None.

---

**Q S0Q4** [GOAL: Measure how experience level correlates with workload, autonomy, and openness to new tools.]
**Question:** How many years have you been teaching?
**Type:** multiple_choice (single answer)
**Options:** Under 2 years / 2–5 years / 6–10 years / 11–20 years / More than 20 years
Branch logic: None.

---

**Q S0Q5** [GOAL: Identify subject-area distribution to support subject-specific findings and tool prioritisation.]
**Question:** What subject area do you primarily teach?
**Type:** multiple_choice (single answer)
**Options:**
- Exact sciences (mathematics, physics, computer science)
- Natural sciences (biology, chemistry, geography)
- Languages (Uzbek, Russian, English, other foreign languages)
- Social sciences (history, civic education, economics)
- Physical education
- Arts and music
- Primary school generalist
- Other (specify)

Branch logic: None.

---

**Q S0Q6** [GOAL: Quantify teacher load by total students reached weekly, the truest measure of cognitive workload.]
**Question:** Including every class you teach, how many students do you personally teach in a typical week?
**Type:** multiple_choice (single answer)
**Options:** Under 30 / 30–60 / 60–100 / 100–150 / More than 150
Branch logic: None.

---

**Q S0Q7** [GOAL: Distinguish employment models to interpret economic and time data correctly.]
**Question:** How are you employed?
**Type:** multiple_choice (single answer)
**Options:** Full-time salaried / Part-time / Freelance (private tutoring) / Other (specify)
Branch logic: None.

---

**Q S0Q8** [GOAL: Collect anonymous income brackets in UZS to enable income-by-institution and income-by-region analysis.]
**Question:** *(Optional)* Which monthly income range best describes your earnings from teaching?
**Type:** multiple_choice (single answer)
**Options:**
- Under 1,500,000 UZS
- 1,500,000 – 3,000,000 UZS
- 3,000,000 – 5,000,000 UZS
- 5,000,000 – 8,000,000 UZS
- More than 8,000,000 UZS
- Prefer not to say

Branch logic: None.

---

## SECTION 1 — INFRASTRUCTURE & ACCESS (all teachers)

**Section intro:** A few quick questions about the technology you have available. Your answers help us understand what tools can realistically work for you.

---

**Q S1Q1** [GOAL: Establish device-first product constraints (phone-first vs. desktop-first design).]
**Question:** Which device do you mainly use for work-related tasks?
**Type:** multiple_choice (single answer)
**Options:** Smartphone only / Laptop or PC / Both equally / Tablet / I do not have a personal device for work
Branch logic:
- If "Smartphone only" → trigger Q S1Q5.

---

**Q S1Q2** [GOAL: Measure internet reliability at the place of work to prioritise offline-capable features.]
**Question:** How reliable is the internet at your workplace?
**Type:** multiple_choice (single answer)
**Options:** Stable / Unstable / There is no internet at my workplace / I use mobile data
Branch logic:
- If "There is no internet at my workplace" OR "I use mobile data" → trigger Q S1Q6.

---

**Q S1Q3** [GOAL: Detect device-sharing constraints that affect tool design.]
**Question:** Do you have your own work computer, or do you share one?
**Type:** multiple_choice (single answer)
**Options:** I have my own / I share with colleagues / I have none
Branch logic: None.

---

**Q S1Q4** [GOAL: Calibrate UI complexity to teachers' actual comfort with computing environments.]
**Question:** Which environment do you feel most comfortable using?
**Type:** multiple_choice (single answer)
**Options:** Windows computer / Mac computer / Android smartphone only / I am not comfortable with computers
Branch logic: None.

---

**Q S1Q5** *(conditional — appears only if S1Q1 = "Smartphone only")*
[GOAL: Confirm app-vs-web preference among phone-only teachers.]
**Question:** Since you mainly use your phone for work, do you prefer apps over websites for work tools?
**Type:** multiple_choice (single answer)
**Options:** I prefer apps / I prefer websites / I don't have a preference / I avoid using my phone for work whenever possible
Branch logic: None.

---

**Q S1Q6** *(conditional — appears only if S1Q2 = "No internet" or "Mobile data")*
[GOAL: Capture qualitative friction caused by limited connectivity.]
**Question:** Does limited internet stop you from using tools or websites you would otherwise want to use? If yes, what is the biggest obstacle?
**Type:** open_text (optional, ≤ 400 characters)
Branch logic: None.

---

## SECTION 2 — INSTITUTION-SPECIFIC REALITY

**Routing rule:** Show only the block matching the answer to `INST_TYPE_SELECT`.

---

### 2A — PUBLIC SCHOOL BLOCK

**Section intro:** These questions are specifically about working in a state school. Please answer based on your everyday experience over the last academic year.

---

**Q S2A-Q1** [GOAL: Quantify weekly hours spent on non-teaching administrative work in public schools — the single most cited burden.]
**Question:** In a typical week, how many hours do you spend on non-teaching administrative work (filling forms, reports, journals, characteristic letters, etc.)?
**Type:** multiple_choice (single answer)
**Options:** Under 2 hours / 2–5 hours / 5–10 hours / 10–15 hours / More than 15 hours
Branch logic: None.

---

**Q S2A-Q2** [GOAL: Identify which Ministry-mandated documents consume the most teacher time, to prioritise automation candidates.]
**Question:** Which of the following documents take the most of your time? Select all that apply.
**Type:** multiple_choice (multi-select)
**Options:**
- Lesson plans (ish reja, kun reja)
- Student characteristic letters (tavsifnoma)
- Quarterly and annual reports
- Class journal (sinf jurnali)
- Parent meeting minutes
- Exam result summaries
- Other (specify)

Branch logic:
- If "Lesson plans" is selected → trigger Q S2A-Q3.
- If any document is selected → trigger Q S2A-Q4.

---

**Q S2A-Q3** *(conditional — appears only if S2A-Q2 includes "Lesson plans")*
[GOAL: Establish baseline time-per-lesson-plan, the most likely first AI automation candidate.]
**Question:** Roughly how long does it take you to write one complete lesson plan?
**Type:** multiple_choice (single answer)
**Options:** Under 20 minutes / 20–40 minutes / 40–60 minutes / More than 1 hour
Branch logic: None.

---

**Q S2A-Q4** *(conditional — appears only if S2A-Q2 has any selection)*
[GOAL: Determine whether teachers must follow a strict template, which determines feasibility of automation.]
**Question:** Is there a required template or format you must follow for these documents?
**Type:** multiple_choice (single answer)
**Options:** Yes, always / Yes, for most / Sometimes / No
Branch logic:
- If "Yes, always" OR "Yes, for most" → trigger Q S2A-Q5.

---

**Q S2A-Q5** *(conditional)*
[GOAL: Reveal whether teachers see the format as adding pedagogical value or as pure bureaucratic friction.]
**Question:** When you follow the required format, do you find it genuinely helpful for teaching, or mostly a formality?
**Type:** multiple_choice (single answer)
**Options:** Genuinely helpful / Helpful in some ways / Mostly a formality / Entirely a formality
Branch logic: None.

---

**Q S2A-Q6** [GOAL: Measure inspection frequency and the unpredictability of inspection cycles.]
**Question:** How often is your school visited by external inspections (for example UQSHE)?
**Type:** multiple_choice (single answer)
**Options:** Never / Once a year / 2–3 times a year / More than 3 times a year / Unpredictable
Branch logic:
- If anything other than "Never" → trigger Q S2A-Q7.

---

**Q S2A-Q7** *(conditional)*
[GOAL: Quantify the time cost of preparing for inspections, often hidden in workload data.]
**Question:** How much extra time do you usually spend preparing for one inspection?
**Type:** multiple_choice (single answer)
**Options:** A few hours / About 1 day / 2–3 days / About a week / More than a week
Branch logic: None.

---

**Q S2A-Q8** [GOAL: Identify teachers carrying additional administrative roles, who experience compounded workload.]
**Question:** Do you hold any additional administrative role at the school?
**Type:** multiple_choice (multi-select)
**Options:** Class supervisor (sinf rahbari) / Department head / Methodologist / Vice-principal / None / Other (specify)
Branch logic: None.

---

**Q S2A-Q9** [GOAL: Capture class size, a key driver of grading and feedback workload.]
**Question:** On average, how many students are in one of your classes?
**Type:** multiple_choice (single answer)
**Options:** Under 20 / 20–30 / 30–40 / More than 40
Branch logic: None.

---

**Q S2A-Q10** [GOAL: Detect basic resource access (printer / copier) which limits material creation.]
**Question:** Do you have access to a working printer or copier at school for your teaching materials?
**Type:** multiple_choice (single answer)
**Options:** Yes, freely / Yes, but limited / Rarely / No
Branch logic: None.

---

### 2B — PRIVATE SCHOOL BLOCK

**Section intro:** These questions are specifically about working in a private school. Please answer based on your day-to-day experience.

---

**Q S2B-Q1** [GOAL: Identify the explicit performance metrics private-school management uses to evaluate teachers.]
**Question:** What does your school's management most measure you on?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Student academic results
- Parent satisfaction
- Quality of teaching materials
- Attendance and punctuality
- Visible innovation or new methods
- Student retention
- Other (specify)

Branch logic: None.

---

**Q S2B-Q2** [GOAL: Map the balance of custom material creation vs. standard textbook use.]
**Question:** How often do you create your own teaching materials versus using standard textbooks?
**Type:** multiple_choice (single answer)
**Options:** Always custom / Mostly custom / About half and half / Mostly textbook / Always textbook
Branch logic:
- If "Always custom" OR "Mostly custom" → trigger Q S2B-Q3.

---

**Q S2B-Q3** *(conditional)*
[GOAL: Catalogue the actual tools teachers use to create custom material, informing integration roadmap.]
**Question:** What do you use most often to create those materials?
**Type:** multiple_choice (multi-select)
**Options:** Microsoft Word / Canva / PowerPoint / Hand-written / Google Docs or Slides / A specialised teaching platform / Other (specify)
Branch logic: None.

---

**Q S2B-Q4** [GOAL: Measure direct parent–teacher contact frequency, a distinguishing private-school pressure.]
**Question:** How often do parents contact you directly about their child?
**Type:** multiple_choice (single answer)
**Options:** Daily / Several times a week / Weekly / A few times a month / Rarely or never
Branch logic:
- If "Daily" OR "Several times a week" → trigger Q S2B-Q5.

---

**Q S2B-Q5** *(conditional)*
[GOAL: Surface the dominant themes of parent communication.]
**Question:** When parents contact you, what do they most often ask about?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Their child's grades
- Homework and assignments
- Behaviour or attendance
- Comparison with other students
- Requests for extra help
- Complaints about teaching
- Other (specify)

Branch logic: None.

---

**Q S2B-Q6** [GOAL: Measure perceived pressure to demonstrate innovation as a school-marketing requirement.]
**Question:** Do you feel pressure to show "visible innovation" to justify the school fees?
**Type:** multiple_choice (single answer)
**Options:** Yes, constantly / Sometimes / Rarely / No
Branch logic: None.

---

**Q S2B-Q7** [GOAL: Detect existence and form of formal teacher evaluation systems.]
**Question:** Is there a formal performance review process for teachers at your school?
**Type:** multiple_choice (single answer)
**Options:** Yes, regular and structured / Yes, but informal / No / I am not sure
Branch logic: None.

---

**Q S2B-Q8** [GOAL: Measure curricular autonomy granted to private-school teachers.]
**Question:** How much freedom do you have to choose curriculum content and teaching style?
**Type:** multiple_choice (single answer)
**Options:** Full freedom / Significant freedom within school guidelines / Limited freedom / Very little freedom
Branch logic: None.

---

### 2C — PRESIDENTIAL SCHOOL (PIIMA) BLOCK

**Section intro:** These questions are specifically about teaching at a Presidential School. Please answer based on your day-to-day experience.

---

**Q S2C-Q1** [GOAL: Quantify language-of-instruction balance, central to PIIMA workload.]
**Question:** What percentage of your teaching is delivered in English versus Uzbek or Russian?
**Type:** multiple_choice (single answer)
**Options:** Mostly English / About 50–50 / Mostly Uzbek or Russian / Entirely Uzbek or Russian
Branch logic:
- If "Mostly English" OR "About 50–50" → trigger Q S2C-Q2.

---

**Q S2C-Q2** *(conditional)*
[GOAL: Determine adequacy of English-language teaching materials available to PIIMA teachers.]
**Question:** Are the English-language teaching materials available to you adequate for your subject?
**Type:** multiple_choice (single answer)
**Options:** Yes, fully adequate / Mostly adequate / Often insufficient / Inadequate, I create my own
Branch logic: None.

---

**Q S2C-Q3** [GOAL: Map the reporting hierarchy unique to PIIMA, which combines school, agency, and Ministry layers.]
**Question:** What kind of reporting do you submit, and to whom?
**Type:** multiple_choice (multi-select)
**Options:**
- Internal school reports
- Reports to PIIMA central agency
- Reports to the Ministry of Public Education
- Reports to external assessment bodies (Cambridge, IB, etc.)
- Other (specify)

Branch logic: None.

---

**Q S2C-Q4** [GOAL: Identify whether international exam prep is a formal part of teaching role.]
**Question:** Do you prepare students for international exams (SAT, IELTS, AP, IB, subject olympiads) as part of your duties?
**Type:** multiple_choice (single answer)
**Options:** Yes, it is a core part of my role / Yes, occasionally / No
Branch logic:
- If "Yes, it is a core part of my role" OR "Yes, occasionally" → trigger Q S2C-Q5.

---

**Q S2C-Q5** *(conditional)*
[GOAL: Measure additional hours absorbed by exam preparation outside the standard curriculum.]
**Question:** How many extra hours per week do you spend on international exam preparation outside your standard curriculum?
**Type:** multiple_choice (single answer)
**Options:** Under 2 hours / 2–5 hours / 5–10 hours / More than 10 hours
Branch logic: None.

---

**Q S2C-Q6** [GOAL: Capture perception of workload difference compared to ordinary schools.]
**Question:** Compared to a regular school, how would you describe the workload of teaching high-achieving students?
**Type:** multiple_choice (single answer)
**Options:** Much harder / Slightly harder / About the same / Easier in some ways / Easier overall
Branch logic: None.

---

**Q S2C-Q7** [GOAL: Detect presence of structured peer review or classroom observation.]
**Question:** Is there a formal peer review or classroom observation system at your school?
**Type:** multiple_choice (single answer)
**Options:** Yes, regular / Yes, occasional / No / I am not sure
Branch logic: None.

---

**Q S2C-Q8** [GOAL: Measure perceived training adequacy relative to the high expectations placed on PIIMA teachers.]
**Question:** Do you feel that the training and support you receive matches the expectations placed on you?
**Type:** multiple_choice (single answer)
**Options:** Yes, fully / Mostly / Partly / Not really / Not at all
Branch logic: None.

---

### 2D — SPECIALIZED / INNOVATION SCHOOL BLOCK

**Section intro:** These questions are specifically about teaching at a specialized or innovation school.

---

**Q S2D-Q1** [GOAL: Establish whether olympiad preparation is part of the teacher's role.]
**Question:** Do you regularly prepare students for subject olympiads?
**Type:** multiple_choice (single answer)
**Options:** Yes, regularly / Occasionally / No
Branch logic:
- If "Yes, regularly" OR "Occasionally" → trigger Q S2D-Q2.

---

**Q S2D-Q2** *(conditional)*
[GOAL: Quantify olympiad-prep time and detect whether it is compensated.]
**Question:** Approximately how many hours per week do you spend on olympiad preparation, and is this work paid separately?
**Type:** multiple_choice (single answer)
**Options:**
- Under 3 hours, and yes it is paid separately
- Under 3 hours, but it is not paid separately
- 3–6 hours, and yes it is paid separately
- 3–6 hours, but it is not paid separately
- More than 6 hours, paid separately
- More than 6 hours, not paid separately

Branch logic: None.

---

**Q S2D-Q3** [GOAL: Distinguish teachers who design their own curriculum from those following a central plan.]
**Question:** Do you design your own curriculum, or do you follow a central one?
**Type:** multiple_choice (single answer)
**Options:** I design my own / I adapt a central curriculum / I follow a central curriculum exactly
Branch logic: None.

---

**Q S2D-Q4** [GOAL: Surface real-world differentiation strategies used by teachers with mixed-ability classes.]
**Question:** When students in the same class are at very different ability levels, how do you usually handle it? (You can describe a few methods you use.)
**Type:** open_text (optional, ≤ 600 characters)
**Prompts shown:** "For example: extra tasks for advanced students, peer-tutoring, different homework sets, separate small groups…"
Branch logic: None.

---

**Q S2D-Q5** [GOAL: Identify the most pressing challenges unique to teaching a high-performing cohort.]
**Question:** What is the biggest challenge of teaching at a specialized or innovation school?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Pressure from students themselves
- Pressure from parents
- Keeping material challenging enough
- Balancing standard curriculum with advanced content
- Lack of advanced teaching materials in Uzbek
- Lack of advanced teaching materials in Russian
- Insufficient training for advanced topics
- Other (specify)

Branch logic: None.

---

**Q S2D-Q6** [GOAL: Map cross-school professional networks, important for distribution of any future tool.]
**Question:** Do you collaborate with teachers from other specialized schools? How?
**Type:** multiple_choice (multi-select)
**Options:**
- Yes, through Telegram groups
- Yes, through joint events or workshops
- Yes, through informal meetings
- Yes, through official methodological associations
- No, I work mostly alone
- Other (specify)

Branch logic: None.

---

### 2E — LEARNING CENTER BLOCK

**Section intro:** These questions are specifically about working at a learning center or as a private tutor.

---

**Q S2E-Q1** [GOAL: Identify the dominant teaching purpose at the center, which determines tool needs.]
**Question:** What is the primary goal of your teaching at the center?
**Type:** multiple_choice (single answer)
**Options:**
- DTM and university entrance preparation
- IELTS, TOEFL or other foreign-language certification
- School subject tutoring
- General school support and homework help
- Olympiad preparation
- Skills (programming, design, etc.)
- Other (specify)

Branch logic: None.

---

**Q S2E-Q2** [GOAL: Measure total weekly student load across group and individual formats.]
**Question:** Combining all your group and individual lessons, how many students do you teach in a typical week?
**Type:** multiple_choice (single answer)
**Options:** Under 20 / 20–50 / 50–100 / 100–200 / More than 200
Branch logic: None.

---

**Q S2E-Q3** [GOAL: Identify the dominant business pressure shaping the teacher's working life.]
**Question:** What is currently your biggest business-side pressure?
**Type:** multiple_choice (single answer)
**Options:**
- Losing existing students
- Attracting new students
- Keeping parents satisfied
- Producing measurable results
- Competition from other centers
- Pricing my services
- Other (specify)

Branch logic:
- If "Losing existing students" OR "Keeping parents satisfied" → trigger Q S2E-Q4.

---

**Q S2E-Q4** *(conditional)*
[GOAL: Surface the actual complaints driving student loss or parent dissatisfaction.]
**Question:** What do parents most often complain about?
**Type:** open_text (optional, ≤ 400 characters)
Branch logic: None.

---

**Q S2E-Q5** [GOAL: Determine whether teachers track student progress formally or by intuition.]
**Question:** Do you track each student's progress in a formal system?
**Type:** multiple_choice (single answer)
**Options:** Yes, in a formal system / Yes, but informally (notes, mental tracking) / No
Branch logic:
- If "Yes, in a formal system" → trigger Q S2E-Q6.

---

**Q S2E-Q6** *(conditional)*
[GOAL: Catalogue the tools currently used for student tracking.]
**Question:** What tool do you use to track student progress?
**Type:** open_text (≤ 200 characters)
Branch logic: None.

---

**Q S2E-Q7** [GOAL: Measure dependency on own-created vs. shared materials.]
**Question:** Do you create your own teaching materials or use shared or purchased ones?
**Type:** multiple_choice (single answer)
**Options:** I create everything myself / Mostly my own with some shared / About half and half / Mostly shared / Entirely shared or purchased
Branch logic: None.

---

**Q S2E-Q8** [GOAL: Identify dominant communication channels with parents — critical for any parent-facing feature.]
**Question:** How do you mainly communicate with parents?
**Type:** multiple_choice (multi-select, up to 3)
**Options:** Telegram / Phone calls / In-person meetings only / WhatsApp / Instagram / Email / Other (specify)
Branch logic: None.

---

**Q S2E-Q9** [GOAL: Measure professional isolation, a quality-of-life factor for freelance teachers.]
**Question:** Do you feel professionally isolated, without colleagues or institutional support?
**Type:** multiple_choice (single answer)
**Options:** Yes, completely / Somewhat / Not really / No, I have a strong network
Branch logic: None.

---

## SECTION 3 — TIME & WORKLOAD (all teachers)

**Section intro:** These questions are about where your time actually goes — the parts of teaching that happen outside the classroom.

---

**Q S3Q1** [GOAL: Quantify the invisible out-of-class workload.]
**Question:** Roughly how many hours per week do you spend on teaching-related work **outside** actual class time — planning, grading, paperwork, and communication?
**Type:** multiple_choice (single answer)
**Options:** Under 5 hours / 5–10 hours / 10–15 hours / 15–20 hours / More than 20 hours
Branch logic: None.

---

**Q S3Q2** [GOAL: Identify the three biggest time-consumers, the strongest signal for product prioritisation.]
**Question:** Of your out-of-class time, which tasks take the most time? Please pick your top 3 and rank them.
**Type:** ranking (top 3 from list)
**Options to rank:**
- Lesson planning
- Creating tests or exam materials
- Grading and giving feedback
- Student progress reports
- Communicating with parents
- Administrative paperwork
- Finding or preparing learning resources
- Professional development and learning
- Other (specify)

Branch logic: None.

---

**Q S3Q3** [GOAL: Separate "most time-consuming" from "most psychologically draining" — these are often different.]
**Question:** Which one of these tasks do you find the most draining, even if it does not take the longest?
**Type:** multiple_choice (single answer; same list as S3Q2)
Branch logic: None.

---

**Q S3Q4** [GOAL: Identify the single most valuable automation target from the teacher's perspective.]
**Question:** If one of these tasks could be made faster or done automatically, which would change your work life the most?
**Type:** multiple_choice (single answer; same list as S3Q2 plus open-text "Other")
Branch logic: None.

---

**Q S3Q5** [GOAL: Measure the encroachment of work onto personal time.]
**Question:** Do you work on weekends on school-related tasks?
**Type:** multiple_choice (single answer)
**Options:** Always / Often / Sometimes / Rarely / Never
Branch logic: None.

---

## SECTION 4 — TOOLS & TECHNOLOGY CURRENTLY USED (all teachers, deep branching)

**Section intro:** A few questions about what you actually use in your daily work. There are no right or wrong answers.

---

**Q S4Q1** [GOAL: Map the actual tool landscape teachers operate in today.]
**Question:** Which of the following do you currently use for any part of your teaching work? Select all that apply.
**Type:** multiple_choice (multi-select)
**Options:**
- Microsoft Word
- Excel or Google Sheets
- PowerPoint or Google Slides
- Telegram (for work purposes)
- YouTube (for lesson material)
- Google Search
- Canva
- A school-specific platform (Kundalik, EduOn, internal LMS, etc.)
- AI tools (ChatGPT, Gemini, Claude, etc.)
- None of these
- Other (specify)

Branch logic:
- If "AI tools" is selected → trigger Q S4Q2 through Q S4Q5.
- If "AI tools" is NOT selected → trigger Q S4Q6 and Q S4Q7.
- If "Telegram (for work purposes)" is selected → trigger Q S4Q8 and Q S4Q9.
- If "A school-specific platform" is selected → trigger Q S4Q10 through Q S4Q12.

---

**Q S4Q2** *(conditional — AI users)*
[GOAL: Identify which AI tools are actually used in Uzbekistan today.]
**Question:** Which AI tools do you use?
**Type:** multiple_choice (multi-select)
**Options:** ChatGPT / Gemini / Claude / Notion AI / DeepSeek / A local Uzbek AI tool / Other (specify)
Branch logic: None.

---

**Q S4Q3** *(conditional — AI users)*
[GOAL: Establish frequency of AI use to size the active user segment.]
**Question:** How often do you use AI tools for work?
**Type:** multiple_choice (single answer)
**Options:** Every day / Several times a week / Weekly / Occasionally / I have tried it once or twice
Branch logic: None.

---

**Q S4Q4** *(conditional — AI users)*
[GOAL: Identify the use cases where AI is already providing teacher value.]
**Question:** What do you mainly use AI tools for?
**Type:** multiple_choice (multi-select, up to 4)
**Options:**
- Lesson planning
- Writing documents and reports
- Answering students' questions
- Creating test or exam questions
- Translating texts
- Generating explanations of concepts
- Summarising material
- Brainstorming activities and exercises
- Other (specify)

Branch logic: None.

---

**Q S4Q5** *(conditional — AI users)*
[GOAL: Measure satisfaction and surface the gaps in current AI tooling for Uzbek teachers.]
**Question:** How satisfied are you with the AI tools you use? (1 = not at all satisfied, 5 = completely satisfied)
**Type:** rating_scale (1–5, endpoints labeled)
Branch logic: None.

---

**Q S4Q5b** *(conditional — AI users; appears together with S4Q5)*
[GOAL: Surface specific frustrations to inform product design priorities.]
**Question:** What is missing or frustrating about the AI tools you currently use?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- Limited support for Uzbek language
- Does not match the Uzbek school curriculum
- I do not trust the accuracy
- Privacy and data concerns
- Too complex to use
- Too expensive
- Slow or unstable
- Other (specify)

Branch logic: None.

---

**Q S4Q6** *(conditional — non-AI users)*
[GOAL: Diagnose adoption barriers among teachers who do not use AI.]
**Question:** What stops you from using AI tools?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- I don't know what they are
- I don't trust their accuracy
- I do not have time to learn
- Language barrier
- School does not allow it
- I see no need
- Privacy concerns
- Other (specify)

Branch logic: None.

---

**Q S4Q7** *(conditional — non-AI users)*
[GOAL: Detect the small "tried once" segment which may convert with the right product.]
**Question:** Have you ever tried an AI tool, even once?
**Type:** yes_no
Branch logic:
- If "Yes" → trigger Q S4Q7b.

---

**Q S4Q7b** *(conditional)*
[GOAL: Understand what specifically caused teachers to drop AI tools.]
**Question:** What stopped you from continuing to use it?
**Type:** open_text (optional, ≤ 300 characters)
Branch logic: None.

---

**Q S4Q8** *(conditional — Telegram users)*
[GOAL: Map the variety of professional uses Telegram is being repurposed for.]
**Question:** How do you use Telegram for work? Select all that apply.
**Type:** multiple_choice (multi-select)
**Options:**
- Parent group chats
- Student group chats
- Receiving school notices
- Sharing materials
- Chatting with colleagues
- Subscribing to teacher channels
- Other (specify)

Branch logic: None.

---

**Q S4Q9** *(conditional — Telegram users)*
[GOAL: Measure whether Telegram is a deliberate professional choice or a workaround.]
**Question:** Do you consider Telegram a real professional tool, or a workaround you use because nothing better exists?
**Type:** multiple_choice (single answer)
**Options:** A real professional tool / A workaround / I have no other choice
Branch logic: None.

---

**Q S4Q10** *(conditional — school platform users)*
[GOAL: Identify which platforms are actually in use across schools.]
**Question:** Which school platform do you use? (Please write its name.)
**Type:** open_text (≤ 80 characters)
Branch logic: None.

---

**Q S4Q11** *(conditional — school platform users)*
[GOAL: Measure satisfaction with existing school platforms.]
**Question:** How satisfied are you with this platform? (1 = not at all, 5 = completely)
**Type:** rating_scale (1–5)
Branch logic: None.

---

**Q S4Q12** *(conditional — school platform users)*
[GOAL: Capture qualitative strengths and weaknesses of current school platforms.]
**Question:** What does this platform do well, and what does it do poorly?
**Type:** open_text (optional, ≤ 500 characters)
Branch logic: None.

---

## SECTION 5 — DOCUMENTATION & ADMINISTRATIVE LOAD (all teachers)

**Section intro:** A short block about the paperwork side of teaching. Your answers help us understand exactly how much time documents take.

> **Privacy reminder:** Your answers remain anonymous.

---

**Q S5Q1** [GOAL: Inventory the document types every teacher must regularly produce.]
**Question:** Which of these documents do you regularly prepare or maintain? Select all that apply.
**Type:** multiple_choice (multi-select)
**Options:**
- Lesson plans
- Class journal
- Student grade reports
- Student characteristic letters (tavsifnoma)
- Parent meeting records
- Quarterly or annual reports
- Exam result summaries
- Other (specify)

Branch logic: None.

---

**Q S5Q2** [GOAL: Identify the actual production method, which determines automation feasibility.]
**Question:** How do you usually produce these documents?
**Type:** multiple_choice (multi-select)
**Options:**
- By hand on paper
- Typing in Word from scratch every time
- Modifying a saved template
- Copying from a previous year
- Using a school system
- Other (specify)

Branch logic: None.

---

**Q S5Q3** [GOAL: Quantify total weekly documentation time.]
**Question:** How much time do you spend on documentation in a typical week?
**Type:** multiple_choice (single answer)
**Options:** Under 1 hour / 1–3 hours / 3–5 hours / 5–8 hours / More than 8 hours
Branch logic: None.

---

**Q S5Q4** [GOAL: Detect quality-of-format issues by measuring rejection or correction frequency.]
**Question:** Have your documents ever been rejected or returned for corrections?
**Type:** multiple_choice (single answer)
**Options:** Yes, often / Yes, occasionally / Rarely / Never
Branch logic:
- If "Yes, often" OR "Yes, occasionally" → trigger Q S5Q4b.

---

**Q S5Q4b** *(conditional)*
[GOAL: Identify the typical reasons for rejection, informing template design.]
**Question:** What was usually wrong when your documents were returned?
**Type:** open_text (optional, ≤ 400 characters)
Branch logic: None.

---

**Q S5Q5** [GOAL: Directly measure perceived value of automated, compliant document generation.]
**Question:** If a tool could automatically generate fully formatted, compliant documents from simple inputs, how valuable would that be to you? (1 = not useful at all, 5 = would change my work completely)
**Type:** rating_scale (1–5)
Branch logic: None.

---

## SECTION 6 — STUDENT ASSESSMENT & FEEDBACK (all teachers)

---

**Q S6Q1** [GOAL: Identify the dominant grading method, informing assessment-feature design.]
**Question:** How do you primarily grade student work?
**Type:** multiple_choice (single answer)
**Options:** On paper by hand / In a spreadsheet / In a school platform / Mentally, without a written record / Other (specify)
Branch logic: None.

---

**Q S6Q2** [GOAL: Measure individual feedback frequency, a strong indicator of teaching quality.]
**Question:** How often do you give written individual feedback on student work?
**Type:** multiple_choice (single answer)
**Options:** After every assignment / Often / Sometimes / Rarely / Never
Branch logic:
- If "Rarely" OR "Never" → trigger Q S6Q3.

---

**Q S6Q3** *(conditional)*
[GOAL: Diagnose the barriers preventing teachers from giving individual feedback.]
**Question:** What stops you from giving more individual feedback?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- It takes too much time
- It is not required by school or Ministry
- Students do not read it
- There is no easy system to deliver it
- Parents read it instead of students
- Other (specify)

Branch logic: None.

---

**Q S6Q4** [GOAL: Quantify weekly assessment volume per teacher.]
**Question:** How many students' work do you assess in a typical week?
**Type:** multiple_choice (single answer)
**Options:** Under 30 / 30–60 / 60–100 / 100–150 / More than 150
Branch logic: None.

---

**Q S6Q5** [GOAL: Measure existence of a consistent system for tracking student progress over time.]
**Question:** Do you have a consistent system for tracking each student's progress over time?
**Type:** multiple_choice (single answer)
**Options:** Yes, detailed / Yes, rough / Not really / No
Branch logic: None.

---

**Q S6Q6** [GOAL: Collect open ideas teachers themselves have for easier assessment.]
**Question:** What would make assessment easier for you?
**Type:** open_text (optional, ≤ 500 characters)
Branch logic: None.

---

## SECTION 7 — PROFESSIONAL DEVELOPMENT & SUPPORT (all teachers)

---

**Q S7Q1** [GOAL: Measure participation in professional development over the past year.]
**Question:** In the past year, have you taken part in any professional training or development?
**Type:** multiple_choice (single answer)
**Options:** Yes, multiple times / Yes, once / No
Branch logic:
- If "Yes" → trigger Q S7Q2 and Q S7Q3.
- If "No" → trigger Q S7Q4.

---

**Q S7Q2** *(conditional)*
[GOAL: Identify who organises teacher PD, illuminating the support ecosystem.]
**Question:** Who organised the training you attended?
**Type:** multiple_choice (multi-select)
**Options:** Ministry of Public Education / My school / An external organisation / I paid for it myself / An online course / An international body (British Council, etc.) / Other (specify)
Branch logic: None.

---

**Q S7Q3** *(conditional)*
[GOAL: Measure perceived usefulness of attended training.]
**Question:** Was the training useful to you in practice? (1 = not useful at all, 5 = extremely useful)
**Type:** rating_scale (1–5)
Branch logic: None.

---

**Q S7Q4** *(conditional)*
[GOAL: Diagnose the barriers to PD participation.]
**Question:** Why did you not participate in any professional training?
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- It is not available in my area
- I do not have time
- It is not required of me
- I am not interested
- It is too expensive
- The training I have seen is not useful
- Other (specify)

Branch logic: None.

---

**Q S7Q5** [GOAL: Measure perceived adequacy of administrative support.]
**Question:** Do you feel adequately supported by your school administration?
**Type:** multiple_choice (single answer)
**Options:** Yes / Somewhat / No / I have no opinion
Branch logic: None.

---

**Q S7Q6** [GOAL: Measure perception of how the Uzbek education system values teachers — a high-signal policy question.]
**Question:** Do you feel that the Uzbek education system values teachers fairly?
**Type:** multiple_choice (single answer)
**Options:** Yes / Somewhat / No / Prefer not to answer
Branch logic: None.

---

**Q S7Q7** [GOAL: Collect a single qualitative wish per teacher about working conditions — a major qualitative data point.]
**Question:** What is one thing you wish someone would improve about teaching conditions in Uzbekistan?
**Type:** open_text (optional, ≤ 800 characters)
**Display note:** Present this question on its own screen with extra spacing — make it feel important.
Branch logic: None.

---

## SECTION 8 — AWARENESS & PRODUCT WILLINGNESS (all teachers)

**Section intro:** A final short block about new tools. Your answers help us design something teachers actually need.

> **Privacy reminder:** Your answers remain anonymous and are never linked to your name or contact details.

---

**Q S8Q1** [GOAL: Measure baseline awareness of AI teaching tools.]
**Question:** Have you heard of any AI tools designed specifically for teachers?
**Type:** multiple_choice (single answer)
**Options:** Yes, I use one / Yes, but I have not tried it / I have heard of them vaguely / No
Branch logic: None.

---

**Q S8Q2** [GOAL: Measure openness to trying a time-saving tool — the headline conversion metric.]
**Question:** If a tool existed that could handle your most time-consuming task in minutes, would you try it?
**Type:** multiple_choice (single answer)
**Options:** Yes, definitely / Probably / It depends on the tool / Probably not / No
Branch logic: None.

---

**Q S8Q3** [GOAL: Identify the trust factors that drive adoption of new tools among Uzbek teachers.]
**Question:** What would make you trust a new digital tool for your work? (Pick up to 3.)
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- It is free to try
- It is made in Uzbekistan
- A colleague recommends it
- It is approved by the school or Ministry
- It works in Uzbek language
- It is backed by research
- It is simple to use
- It does not require an account
- Other (specify)

Branch logic: None.

---

**Q S8Q4** [GOAL: Identify the deal-breakers that prevent adoption.]
**Question:** What would make you refuse to use a new tool? (Pick up to 3.)
**Type:** multiple_choice (multi-select, up to 3)
**Options:**
- It requires a paid subscription
- It is too complex
- I have privacy concerns
- My school does not allow it
- It does not work in Uzbek
- I do not trust AI accuracy
- I prefer my current methods
- It requires constant internet
- Other (specify)

Branch logic: None.

---

**Q S8Q5** [GOAL: Measure willingness to use a free AI-powered teacher assistant — a clean adoption signal.]
**Question:** Would you be willing to use a free AI-powered teacher assistant if it was available today?
**Type:** multiple_choice (single answer)
**Options:** Yes / Yes, but I would need to see it first / I am not sure / Probably not / No
Branch logic:
- If "Yes" OR "Yes, but I would need to see it first" → trigger Q S8Q6.

---

**Q S8Q6** *(conditional)*
[GOAL: Establish willingness-to-pay thresholds segmented by anonymous bracket.]
**Question:** Would you pay for such a tool if it genuinely saved you 5 or more hours per week?
**Type:** multiple_choice (single answer)
**Options:**
- Yes, if it is affordable
- Yes, under 50,000 UZS per month
- Yes, under 100,000 UZS per month
- Yes, more than 100,000 UZS per month if it is excellent
- No, I would only use it free
- It should be paid for by the school
- Other (specify)

Branch logic: None.

---

**Q S8Q7** *(conditional — only if `INST_TYPE_SELECT` = Private / Presidential / Learning Center)*
[GOAL: Measure institutional willingness-to-pay, a B2B signal.]
**Question:** Do you think your school or center would pay for a tool that saved teacher time and improved student results?
**Type:** multiple_choice (single answer)
**Options:** Very likely / Possibly / Unlikely / I do not know / Definitely not
Branch logic: None.

---

## SECTION 9 — CLOSING OPEN QUESTIONS (all teachers)

---

**Q S9Q1** [GOAL: Capture the single most important qualitative change teachers wish for in their daily work.]
**Question:** If you could change one thing about your daily work as a teacher — just one — what would it be?
**Type:** open_text (no character limit)
**Display note:** Full-screen, generous spacing, no other elements on screen.
Branch logic: None.

---

**Q S9Q2** [GOAL: Surface blind spots that researchers and product builders consistently miss.]
**Question:** *(Optional)* Is there anything about your experience as a teacher in Uzbekistan that you think researchers and product developers simply do not understand?
**Type:** open_text (optional, no character limit)
**Display note:** Clearly labelled optional. Full-screen, generous spacing.
Branch logic: None.

---

## CLOSING SCREEN

**Display:** Thank-you message, summary of next steps, optional email field.

**Message:**
> Thank you for sharing your time and your real experience. Your answers will inform both national-level research and the design of tools that genuinely help teachers in Uzbekistan.
>
> The full aggregated results will be published openly. If you would like to receive the report when it is ready, you may leave your email address below. Your email is stored separately from your answers and will never be linked to anything you wrote here.

**Optional input:**
- Field: "Email (optional)"
- Validation: standard email format
- Storage: separate table, no foreign key to survey responses.

---

## END OF SURVEY
