# Survey Architecture, Data Plan, and Publishing Recommendations

Companion document to the trilingual survey instrument.

**Files in this set**
- `01-survey-english.md` — master version with branch logic, research goals, all IDs
- `02-survey-uzbek.md` — deployable Uzbek (Latin) version
- `03-survey-russian.md` — deployable Russian version
- `04-architecture-and-analytics.md` — *this document*

---

## 1. Path Summary Table

Every teacher follows a personalised path determined by the institution selected at Step 1 and by their answers inside each section. The figures below count actual questions a teacher of that type will see, assuming average branching (some optional branches answered "yes", some "no").

| Institution type | Section 0 (demographics) | Section 1 (infra) | Section 2 (institution-specific) | Section 3 (workload) | Section 4 (tools) | Section 5 (docs) | Section 6 (assessment) | Section 7 (PD) | Section 8 (product) | Section 9 (closing) | **Total seen** | **Est. completion time** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Public school | 8 | 4–6 | 7–10 | 5 | 4–8 | 5–6 | 5–6 | 4–5 | 5–6 | 2 | **22–28** | 14–18 min |
| Private school | 8 | 4–6 | 7–8 | 5 | 4–8 | 5–6 | 5–6 | 4–5 | 6–7 | 2 | **22–27** | 13–17 min |
| Presidential (PIIMA) | 8 | 4–6 | 7–8 | 5 | 4–8 | 5–6 | 5–6 | 4–5 | 6–7 | 2 | **22–27** | 13–17 min |
| Specialized / Innovation | 8 | 4–6 | 5–6 | 5 | 4–8 | 5–6 | 5–6 | 4–5 | 5–6 | 2 | **20–25** | 12–16 min |
| Learning center | 8 | 4–6 | 7–9 | 5 | 4–8 | 5–6 | 5–6 | 4–5 | 6–7 | 2 | **22–28** | 13–17 min |

**Hard cap:** No teacher path exceeds 28 questions.
**Total unique questions in tree:** 68 (counting conditional sub-questions and all 5 institution blocks).
**Median completion time target:** under 15 minutes.

---

## 2. Data Architecture — every unique data point this survey produces

Each row below corresponds to a stored variable, grouped by analytical purpose. Variables are tagged by source question ID for traceability.

### 2.1 Demographic data

| Variable | Type | Source | Notes |
|---|---|---|---|
| `region` | categorical (15 values) | S0Q1 | Geographic backbone |
| `gender` | categorical (3) | S0Q2 | Includes opt-out |
| `age_range` | ordinal (5 bands) | S0Q3 | |
| `experience_years` | ordinal (5 bands) | S0Q4 | |
| `subject_area` | categorical (8) | S0Q5 | |
| `weekly_student_load` | ordinal (5 bands) | S0Q6 | True cognitive load proxy |
| `employment_type` | categorical (4) | S0Q7 | |
| `monthly_income_band` | ordinal (5 bands + opt-out) | S0Q8 | Optional |
| `institution_type` | categorical (5) | INST_TYPE_SELECT | Branching key |
| `language_preference` | categorical (3) | LANG_SELECT | UI signal + cohort marker |

### 2.2 Infrastructure data

| Variable | Type | Source |
|---|---|---|
| `primary_device` | categorical (5) | S1Q1 |
| `internet_quality` | categorical (4) | S1Q2 |
| `computer_access` | categorical (3) | S1Q3 |
| `os_comfort` | categorical (4) | S1Q4 |
| `phone_app_preference` | categorical (4) | S1Q5 (conditional) |
| `connectivity_friction_text` | open text | S1Q6 (conditional) |

### 2.3 Institution-specific reality data (sparse — only populated for the matching block)

**Public:** `pub_admin_hours`, `pub_top_docs[]`, `pub_lesson_plan_time`, `pub_template_required`, `pub_template_usefulness`, `pub_inspection_frequency`, `pub_inspection_prep_time`, `pub_extra_roles[]`, `pub_class_size`, `pub_printer_access`.

**Private:** `pri_management_metrics[]`, `pri_material_origin`, `pri_material_tools[]`, `pri_parent_contact_frequency`, `pri_parent_topics[]`, `pri_innovation_pressure`, `pri_review_system`, `pri_curriculum_autonomy`.

**Presidential:** `pres_english_share`, `pres_english_material_adequacy`, `pres_reporting_recipients[]`, `pres_intl_exam_role`, `pres_intl_exam_hours`, `pres_workload_vs_regular`, `pres_peer_review`, `pres_training_adequacy`.

**Specialized:** `sp_olympiad_role`, `sp_olympiad_hours_and_pay`, `sp_curriculum_authorship`, `sp_differentiation_text`, `sp_biggest_challenge[]`, `sp_cross_school_collab[]`.

**Learning center:** `lc_primary_goal`, `lc_weekly_students`, `lc_business_pressure`, `lc_parent_complaints_text`, `lc_tracking_system`, `lc_tracking_tool_text`, `lc_material_origin`, `lc_parent_channels[]`, `lc_isolation`.

### 2.4 Workflow & time data

| Variable | Type | Source |
|---|---|---|
| `out_of_class_hours` | ordinal (5 bands) | S3Q1 |
| `top3_time_consumers` | ranked array of 3 | S3Q2 |
| `most_draining_task` | categorical (9) | S3Q3 |
| `automation_priority_task` | categorical (9) + text | S3Q4 |
| `weekend_work_frequency` | ordinal (5) | S3Q5 |
| `documentation_types[]` | multi-categorical (8) | S5Q1 |
| `documentation_method[]` | multi-categorical (6) | S5Q2 |
| `weekly_doc_hours` | ordinal (5) | S5Q3 |
| `doc_rejection_frequency` | ordinal (4) | S5Q4 |
| `doc_rejection_reasons_text` | open text | S5Q4b (conditional) |
| `auto_doc_value_score` | rating 1–5 | S5Q5 |
| `grading_method` | categorical (5) | S6Q1 |
| `feedback_frequency` | ordinal (5) | S6Q2 |
| `feedback_barriers[]` | multi-categorical (6) | S6Q3 (conditional) |
| `weekly_assessment_volume` | ordinal (5) | S6Q4 |
| `progress_tracking_consistency` | ordinal (4) | S6Q5 |
| `assessment_wishes_text` | open text | S6Q6 |

### 2.5 Tool adoption data

| Variable | Type | Source |
|---|---|---|
| `tools_used[]` | multi-categorical (11) | S4Q1 |
| `ai_tools_used[]` | multi-categorical (7) | S4Q2 (conditional) |
| `ai_frequency` | ordinal (5) | S4Q3 (conditional) |
| `ai_use_cases[]` | multi-categorical (9) | S4Q4 (conditional) |
| `ai_satisfaction` | rating 1–5 | S4Q5 (conditional) |
| `ai_pain_points[]` | multi-categorical (8) | S4Q5b (conditional) |
| `ai_non_adoption_reasons[]` | multi-categorical (8) | S4Q6 (conditional) |
| `ai_tried_once` | boolean | S4Q7 (conditional) |
| `ai_drop_reason_text` | open text | S4Q7b (conditional) |
| `telegram_uses[]` | multi-categorical (7) | S4Q8 (conditional) |
| `telegram_status` | categorical (3) | S4Q9 (conditional) |
| `school_platform_name` | open text | S4Q10 (conditional) |
| `school_platform_satisfaction` | rating 1–5 | S4Q11 (conditional) |
| `school_platform_strengths_text` | open text | S4Q12 (conditional) |

### 2.6 Product readiness data

| Variable | Type | Source |
|---|---|---|
| `ai_teacher_tool_awareness` | ordinal (4) | S8Q1 |
| `would_try_time_saver` | ordinal (5) | S8Q2 |
| `trust_drivers[]` | multi-categorical (9) | S8Q3 |
| `refusal_drivers[]` | multi-categorical (9) | S8Q4 |
| `free_ai_willingness` | ordinal (5) | S8Q5 |
| `willingness_to_pay_band` | categorical (7) | S8Q6 (conditional) |
| `institutional_willingness_to_pay` | ordinal (5) | S8Q7 (conditional) |

### 2.7 Policy-relevant data

| Variable | Type | Source |
|---|---|---|
| `pd_participation` | ordinal (3) | S7Q1 |
| `pd_organisers[]` | multi-categorical (7) | S7Q2 (conditional) |
| `pd_usefulness_score` | rating 1–5 | S7Q3 (conditional) |
| `pd_non_participation_reasons[]` | multi-categorical (7) | S7Q4 (conditional) |
| `admin_support_perception` | categorical (4) | S7Q5 |
| `system_values_teachers` | categorical (4) | S7Q6 |
| `wish_for_improvement_text` | open text | S7Q7 |
| `one_change_text` | open text | S9Q1 |
| `researchers_misunderstand_text` | open text | S9Q2 |

### 2.8 Anonymised contact data (stored separately)

| Variable | Type | Source | Storage |
|---|---|---|---|
| `report_email` | email string | Closing screen | Separate table, **no foreign key** to responses |

---

## 3. Cross-Analysis Opportunities

Ten specific paired analyses this dataset enables, each with the variables involved and the policy or product question it answers.

1. **Region × AI tool adoption rate**
   `region` × `tools_used[].includes("AI tools")`
   *Question:* Where in Uzbekistan are AI tools already in the hands of teachers? Where is adoption near zero? Identifies regional intervention priorities.

2. **Income bracket × Willingness to pay**
   `monthly_income_band` × `willingness_to_pay_band`
   *Question:* Is willingness to pay actually correlated with income, or is value perception more important than disposable income?

3. **Institution type × Weekly out-of-class hours**
   `institution_type` × `out_of_class_hours`
   *Question:* Which institution type has the heaviest hidden workload? Critical for both policy advocacy and product targeting.

4. **Subject area × Most draining task**
   `subject_area` × `most_draining_task`
   *Question:* Does the same task drain a maths teacher and a language teacher equally? Drives subject-specific feature prioritisation.

5. **Experience years × Trust drivers**
   `experience_years` × `trust_drivers[]`
   *Question:* Do early-career and veteran teachers trust new tools for different reasons? Drives differentiated onboarding messaging.

6. **Gender × Administrative load**
   `gender` × (`pub_admin_hours` ∪ `weekly_doc_hours`)
   *Question:* Are women carrying a disproportionate administrative burden? A policy-grade equity finding.

7. **Region × Internet quality × Smartphone-only share**
   `region` × `internet_quality` × `primary_device`
   *Question:* Where does product design need to be offline-first and phone-first? Drives infrastructure-aware roll-out.

8. **Class size × Feedback frequency**
   `pub_class_size` × `feedback_frequency`
   *Question:* At what class size does individual student feedback effectively collapse? Establishes a class-size policy threshold.

9. **PD participation × Tool adoption × Satisfaction**
   `pd_participation` × `tools_used[]` × `ai_satisfaction`
   *Question:* Is professional development the strongest predictor of tool adoption and satisfaction? Tests the "training before tools" hypothesis.

10. **Institution type × Parent contact frequency × Most draining task**
    `institution_type` × `pri_parent_contact_frequency`/`lc_parent_channels[]` × `most_draining_task`
    *Question:* In which institutional contexts is parent communication itself the work, and how does that reshape the design of any tool intended to help teachers?

**Bonus cross-cuts to explore opportunistically:**
- Top-3 ranked time consumers (S3Q2) intersected with the single automation-priority task (S3Q4) reveals where teachers' rational time analysis and their emotional desire to delegate diverge.
- Open-text fields (S5Q4b, S6Q6, S7Q7, S9Q1, S9Q2) should be thematically coded; the resulting themes become a categorical variable usable in all the cross-cuts above.

---

## 4. Second Survey Recommendations

This instrument deliberately stays under 28 questions and prioritises adoption signals over depth. A follow-up wave should pursue what this survey cannot reach.

1. **Diary/time-study wave.** Self-report on weekly hours is well known to be biased upward for memorable tasks and downward for fragmented ones. A two-week structured time diary with a sample of 200–400 teachers across the five institution types would calibrate Section 3 numbers and give defensible baselines for "hours saved" claims.

2. **Student-outcome linkage.** This survey does not touch student outcomes at all. A second wave should pair teacher self-report on tool use with anonymised aggregate student progress data (DTM scores by school, attainment gains) to test whether tool use actually correlates with outcomes.

3. **Parent-side survey.** A short parallel survey of parents — particularly in private schools and learning centers — would let us validate or challenge what teachers report parents complain about. Asymmetries between the two sides are themselves a finding.

4. **Administrator perspective.** Principals, methodologists, and PIIMA central staff control purchasing and approval. A 30-question administrator survey would establish the institutional buying journey, the real approval bottlenecks, and the actual line items in school budgets available for digital tools.

5. **In-depth qualitative follow-up.** 30–40 hour-long semi-structured interviews, sampled across the open-text outliers and high-pain teachers, would explain *why* the quantitative patterns appear. This is essential for product design and for narrative-quality publishable findings.

6. **Longitudinal repeat (every 18 months).** The Uzbek education system is changing rapidly. The same instrument re-run in 2027 and 2029 would produce a trend dataset of national value, well beyond any single product roadmap.

7. **Targeted under-sampled regions.** Initial deployment will almost certainly under-represent Qoraqalpog'iston, Surxondaryo, and rural districts of Jizzax. A targeted Wave 1.5 with on-the-ground recruiters in those areas would correct geographic bias before publishing aggregate national figures.

8. **Comparative regional benchmark.** Running a stripped-down 12-question version with teachers in Kazakhstan, Kyrgyzstan, and Tajikistan would let us frame Uzbek findings within a Central Asian context and strengthen policy advocacy.

---

## 5. Publishing Format Recommendation

The single most important publishing decision is this: the report goes back to teachers first, before it goes to ministries, donors, or the press. Doing this builds the trust that sustains every future wave.

### 5.1 Three artefacts, three audiences

| Artefact | Audience | Format | Length |
|---|---|---|---|
| **A. Teachers' Report** | Survey participants and the wider teaching community | Free, downloadable PDF + interactive web page; all three languages; mobile-optimised | 16–24 pages |
| **B. Policy Brief** | Ministry of Public Education, PIIMA, regional education authorities, donors | PDF + executive summary | 8–12 pages |
| **C. Researcher Dataset** | Academics, journalists, NGOs | Anonymised CSV + codebook + replication notebook | — |

### 5.2 The Teachers' Report — structure that builds trust

1. **Open with a thank-you and the headline number.** "X,XXX teachers from all 14 regions and Tashkent shared their experience." Specificity proves the survey was real.
2. **Show the picture of who answered.** Demographics, regional spread, institution-type spread. Teachers will look for "people like me" first; representation is what makes them keep reading.
3. **Quote teachers in their own words, in their own language.** Pull at least 20 verbatim quotes from S7Q7, S9Q1, and S9Q2. Display each quote with the institution type, region, and years of experience — no names, no schools. Quoting teachers back to themselves is the single most trust-building move available.
4. **Show the five biggest findings as headline charts.** One chart, one sentence each. Visuals must be readable on a phone screen.
5. **Show a regional dashboard.** Each of the 14 regions plus Tashkent gets a half-page card with that region's headline numbers next to the national average. This is the section every teacher will share.
6. **Section per institution type.** Each block reports findings only for that institution type so teachers can find their own context immediately.
7. **End with "What happens next."** What is being built in response to this data. What the next survey wave will ask. How teachers can contribute. An invitation to the next round.

### 5.3 Distribution principles

- **Telegram first.** This is where Uzbek teachers actually read. Native Telegram channel post with a clean PDF attachment, plus an instant-view article. Not a link to a downloads page.
- **All three languages, with the user's language pre-selected by their original survey choice** if they opted into the email list.
- **Embargo period of zero.** Teachers receive the report at the same time as journalists and the ministry. Embargoing teachers in favour of press damages trust permanently.
- **Quote attribution discipline.** Never combine more than one demographic attribute with a verbatim quote if doing so could deanonymise a respondent in a small region.

### 5.4 What NOT to do

- Do not publish only a PR-quality infographic without an accompanying methodologically transparent PDF. Teachers and journalists in Uzbekistan are increasingly sceptical of polished but evidence-free claims.
- Do not lead the report with what the survey means for the product. Lead with what teachers said. The product implications belong in the policy brief, not the teachers' report.
- Do not publish weighted figures without explaining the weighting in plain language. Where samples are too small to publish (e.g. Qoraqalpog'iston with under 30 respondents), suppress the cell and say so explicitly rather than imputing.

### 5.5 Privacy guarantees that must appear in the published report

- "No name, school name, or identifying number was ever collected."
- "Optional emails are stored separately and were never linked to any answer."
- "Regional cells with fewer than 30 respondents are suppressed in this report to protect respondent privacy."
- "The full anonymised dataset is available on request to bona fide researchers under a data-use agreement."

---

## 6. Implementation Notes for the Survey Platform

These are practical execution notes for whoever builds and hosts the survey instrument.

- **Engine:** Any branching-capable survey platform works. Recommended: a self-hosted instance of LimeSurvey or Formbricks for full data sovereignty. Avoid Google Forms — branching depth is insufficient and data residency is poor for a national-scale Uzbek study.
- **Mobile-first.** More than half of expected respondents will complete on a phone. Test every screen at 360 px width.
- **Persistent language toggle.** Top-bar toggle must persist on every screen; switching language must preserve all answers so far.
- **Save-and-resume.** A unique resume link by email (only if email is provided up front and stored separately) lets teachers complete in two sittings. Without email, store progress in browser local storage for 7 days.
- **Progress indicator.** Show "Section X of 9" rather than a percentage, since branching makes a true percentage misleading.
- **Inclusive controls.** Ranking questions must work with both drag and tap-to-rank, as drag is awkward on small touch screens.
- **Privacy reminders.** Display the privacy banner at the top of Section 0, at the top of Section 5, and at the top of Section 8 as specified in the instrument.
- **Validation discipline.** Do not require any optional question. The optional flag is binding.
- **Time-stamping.** Capture start-time and end-time per response for quality analysis only; do not store IP addresses beyond the duration of the session (used only for spam protection).
- **Honeypot field.** Single hidden field to catch automated submissions.
- **Pilot first.** Run a paper-and-screen pilot with 25 teachers across all five institution types before national launch; revise wording where teachers ask questions about what a question means.

---

## END OF DOCUMENT
