# AI Notes & Transparency Disclosure

In accordance with the **Stanford Probability for AI (PAI1) AI Policy**, this log documents which AI tools were used, what they assisted with, and which decisions and analyses belong strictly to the author.

- **Setup (2026-11-29):** Using Google Antigravity, the agent set up the `pai-final-project` starter bundle, verified `node tools/check.mjs`, installed preview dependencies (`npm install`), and read `AGENTS.md` and `AI-POLICY.md`.
- **Project design decisions (author):**
  - **Question:** On real clinical patient data, how much does a logistic regression model with clinical risk factors improve the score ($\log_{10}$ likelihood) and calibration (average gap) over a baseline Bernoulli model when predicting 10-year coronary heart disease risk?
  - **Dataset:** Framingham Heart Study (public 10-year CHD teaching subset).
  - **Guess before looking:** Logistic regression will improve the score, will be overconfident, and smoking will have the largest parameter weight.
  - **Locked test set:** Stratified 70% train / 30% locked test split, opened once at the end.
  - **Model choice:** Model B — 8 clinical factors aligned with Pingüino Médico Chronic Care (`age`, `male`, `sysBP`, `totChol`, `cigsPerDay`, `glucose`, `BMI`, `prevalentHyp`) plus baseline bias (9 parameters total) vs. baseline Bernoulli (1 parameter `p`).
  - **Visual identity:** Provided the original Pingüino Médico logo (`pinguino-medico.svg`) and brand palette (`#8CCDF1`, `#E6F6FF`, `#1D1D1B`, `#F1E60E`) to adapt into the React app.
- **Data preparation and model fitting (agent):**
  - Downloaded the public `framingham.csv` teaching subset (4,240 raw rows), removed 437 rows with missing values in the 8 selected factors, leaving 3,803 complete patient records.
  - Performed a reproducible stratified 70/30 split (`seed = 20261129`: 2,662 train / 1,141 locked test), standardized all 8 features strictly using training-set mean and standard deviation, and fit the exact MLE parameters via Newton-Raphson strictly on the 70% training set (reproducible script in `scripts/fit_models.mjs`).
  - Saved the compact standardized dataset and fitted parameters to `framingham_data.json`.
- **Website implementation, audit, and visual integration (agent — 2026-11-29 & 2026-12-12):**
  - Built the interactive bilingual (ES/EN) React application in `App.tsx` and `App.css`.
  - Imported the author's `pinguino-medico.svg` logo cleanly as an ES module and adapted the Pingüino Médico palette to meet WCAG AA/AAA contrast ($\ge 4.5:1$) and $\ge 16\text{ px}$ font sizes everywhere (including chart tooltips).
  - Fixed the Bernoulli `ReferenceLine` to use a numeric X axis so it tracks any value of `p` (including `0.1536`), upgraded the calibration chart to a true predicted-vs-observed reliability diagram with the `y = x` diagonal, added a sampling uncertainty note (`±3.7 pp` binomial SE per decile), and verified `node tools/check.mjs` passed with zero issues.
- **Thumbnail creation (agent — 2026-12-12):**
  - Generated 16:9 (`1280 × 720` px) thumbnails in both English and Spanish embedding the author's `pinguino-medico.svg` logo and the real 10-decile locked test calibration curve (`n = 1,141`).
- **Final clinical interpretation and conclusions (author + Google Gemini web & Antigravity — 2026-12-17 to 2026-12-18):**
  - The author conducted a structured clinical reflection (assisted by Google Gemini web for guided Q&A) and authored the 4 final conclusions: (1) representative stratified split + compact 9-parameter model explains internal calibration without a black box; (2) population-average Bernoulli baseline causes systematic underestimation in real high-risk outpatient clinics; (3) systolic BP outweighs smoking among modifiable levers while BMI acts through metabolic mediators; (4) external validity limits in modern Colombian clinics include missing kidney function (eGFR), risk-adjusted LDL-C targets (`<100`, `<70`, `<55 mg/dL`), statin therapy calibration drift, and PURE–Colombia external validation findings.
- **Final video production (author + agent — 2026-12-19):**
  - The author generated the English Text-to-Speech narration in Microsoft Clipchamp and recorded 3 clean full-screen walkthrough takes of the live app showing the hypothesis/models, training curves/8-parameter weights, live opening of the 30% locked test set, calibration diagram, and final takeaway.
  - Using Google Antigravity, the agent aligned exact word-level timestamps offline with local OpenAI Whisper (`base`), wrote the subtitle track, synchronized the 3 screen takes to the narration track, burned in captions, and encoded the final 59.00-second H.264 `yuv420p + faststart` MP4 (`5.91 MB`).
- **Public GitHub Pages Showcase Packaging (agent — 2026-12-23 to 2026-12-25):**
  - Packaged the exact submitted 4-tab Stanford app unchanged inside a standalone GitHub Pages wrapper (`src/ShowcaseWrapper.tsx`) alongside the 59-second video, certificate verification link (`5x8716`), Open Graph metadata, GitHub Actions deployment workflow (`.github/workflows/deploy.yml`), and zero-vulnerability Vite 8 build (`npm audit`: 0 vulnerabilities).

---

## Submitted AI Disclosure Summary (Stanford PAI1 Form)

> **AI tools used:** Google Antigravity (coding agent), Google Gemini (guided clinical reflection), Microsoft Clipchamp (screen recording and English Text-to-Speech narration), and local OpenAI Whisper (`base`) + FFmpeg (caption alignment and 59.0s MP4 encoding).
>
> **What AI helped with:** Data cleaning and deterministic 70/30 stratified splitting of the public Framingham teaching dataset (`framingham.csv`), Newton-Raphson MLE fitting, interactive React/Recharts implementation (`App.tsx`, `App.css`), WCAG AA/AAA visual adaptation of the Pingüino Médico identity, 16:9 PNG thumbnail generation, Stanford submission rule checks (`tools/check.mjs`), 60s script timing, caption burning, and static GitHub Pages packaging.
>
> **Author's own work and decisions:** Defining the clinical research question connected to outpatient chronic care (*Pingüino Médico*), choosing Framingham, selecting the 8 clinical risk factors (9 parameters), recording the prior guess before looking, choosing the stratified 70/30 locked test split, providing the original Pingüino Médico logo and palette, authoring the 4 clinical conclusions (internal calibration via compact model, Bernoulli underestimation in high-risk clinics, systolic BP vs. smoking and BMI mediation, and external validity limits around kidney function/eGFR, risk-adjusted LDL targets, and statin therapy), and recording/reviewing the final submission.
