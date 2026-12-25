<div align="center">

<a href="https://juan2894.github.io/pinguino-medico-pai1/">
  <img src="./public/og-thumbnail-en.png" alt="Pingüino Médico — Stanford Probability for AI Calibration Diagram (+25.32 log10 likelihood, 2.55 pp average gap)" width="880" />
</a>

# Pingüino Médico · 10-Year Cardiovascular Risk (Stanford PAI1)

**Baseline Bernoulli vs. 8-Factor Clinical Logistic Regression on Framingham Heart Study Data (`n = 3,803`)**

[![Deploy to GitHub Pages](https://github.com/juan2894/pinguino-medico-pai1/actions/workflows/deploy.yml/badge.svg)](https://github.com/juan2894/pinguino-medico-pai1/actions/workflows/deploy.yml)
[![Live App (EN)](https://img.shields.io/badge/Live_App-English-084298?style=flat&logo=githubpages)](https://juan2894.github.io/pinguino-medico-pai1/?lang=en)
[![Live App (ES)](https://img.shields.io/badge/App_en_Vivo-Espa%C3%B1ol-0F6B64?style=flat&logo=githubpages)](https://juan2894.github.io/pinguino-medico-pai1/)
[![Stanford Certificate](https://img.shields.io/badge/Stanford_PAI1-Certificate_5x8716-8C1515?style=flat)](https://pai.stanford.edu/pai1/certificate/5x8716)
[![License: MIT](https://img.shields.io/badge/Code_License-MIT-1D1D1B?style=flat)](./LICENSE)

*Interactive bilingual (EN/ES) final project for **Stanford Probability for AI (PAI1)**, created by a physician connecting probability theory and calibration auditing to outpatient chronic-care clinical workflows (**Pingüino Médico**).*

[🌐 Open Interactive App (EN)](https://juan2894.github.io/pinguino-medico-pai1/?lang=en) · [🌐 Abrir App Interactiva (ES)](https://juan2894.github.io/pinguino-medico-pai1/) · [🎓 Official Stanford Certificate (`5x8716`)](https://pai.stanford.edu/pai1/certificate/5x8716) · [🎬 59-Second Video](https://juan2894.github.io/pinguino-medico-pai1/#showcase-video) · [🇪🇸 Leer en Español](#-versión-en-español)

</div>

---

## Research Question

> On real clinical patient data (**Framingham Heart Study**, `n = 3,803` complete records), how much does an **8-factor clinical logistic regression** (9 parameters) improve the **score ($\log_{10}$ likelihood)** and **calibration (average gap)** over a **1-parameter Bernoulli baseline** when predicting 10-year coronary heart disease (`TenYearCHD`)?

---

## Prior Guess vs. Locked Test Set Results (`n = 1,141`)

Before fitting any parameters, `30%` of the cohort was locked away in a deterministic stratified split (`seed = 20261129`: `2,662` train / `1,141` locked test, zero overlap) and opened **once** at the end.

| Evaluation Metric | Prior Guess (*before looking*) | Baseline Bernoulli (`p = 0.1536`) | Clinical Logistic Regression (8 factors / 9 params) | Verdict on Locked Test Set |
| :--- | :--- | :---: | :---: | :--- |
| **Score ($\log_{10}$ likelihood)** | Logistic regression improves score | `-212.34` (`-0.1861`/pt) | **`-187.02`** (`-0.1639`/pt) | **Confirmed (`+25.32` gain)** — matches train (`-0.1648`/pt), zero overfitting |
| **Calibration (*average gap*)** | Expected *overconfident* | `0.03 pp` marginal / **`9.98 pp`** across 10 risk deciles | **`2.55 pp`** (*calibrated*) | **Surprise #1:** Well-calibrated overall (only `+3.3 pp` in D10: `41.6%` vs. `38.3%`; binomial SE `±3.7 pp`/decile) |
| **Top standardized weights ($w$)** | Expected **smoking** #1 | — | 1. Age (`+0.585`)<br>2. **Systolic BP (`+0.321`)**<br>3. **Smoking (`+0.247`)**<br>4. Male sex (`+0.233`)<br>5. Glucose (`+0.201`)<br>6. Prevalent HTN (`+0.088`)<br>7. Total Chol (`+0.078`)<br>8. **BMI (`-0.0002`)** | **Surprise #2:** Systolic BP outweighs smoking among modifiable levers; BMI vanishes because its effect flows through mediators (BP, glucose, cholesterol) |

---

## Four Clinical & Probabilistic Takeaways

1. **Compact models can calibrate cleanly without black boxes:** A representative stratified split (`70/30`) plus a 9-parameter model (`≈296` training patients per parameter) achieved a `2.55 pp` average gap with fully auditable clinical weights.
2. **The population-average trap (Bernoulli):** Assigning everyone `15.4%` looks nearly unbiased marginally (`0.03 pp`), yet fails by **`9.98 pp`** across clinical risk deciles. In real chronic-care outpatient clinics—where very high-risk patients predominate—relying on population averages drives systematic underestimation and clinical inertia.
3. **Modifiable levers & multivariable mediation:** Age dominates absolute risk, but **systolic blood pressure** (`+0.321`) outweighs **cigarettes/day** (`+0.247`) among modifiable targets. BMI (`-0.0002`) is not harmless—its cardiovascular impact is absorbed by its downstream metabolic mediators already in the model.
4. **Internal calibration $\neq$ external clinical validity:** A `2.55 pp` gap on historical US Framingham data does **not** authorize direct clinical use in modern Colombian outpatient care. It omits **kidney function (eGFR)**, uses total cholesterol instead of **risk-adjusted LDL-C targets (`<100`, `<70`, `<55 mg/dL`)**, ignores **statin therapy calibration drift**, and external validation in **PURE–Colombia (2025)** (*Eur J Prev Cardiol*, [`PMID: 39041366`](https://pubmed.ncbi.nlm.nih.gov/39041366/) · [`PMC12066169`](https://pmc.ncbi.nlm.nih.gov/articles/PMC12066169/)) confirmed that Framingham overestimates risk (up to `72%` in men) and requires local recalibration.

---

## What Is Inside This Repository

- **Exact 4-Tab Stanford Submission (`src/stanford-app/`):** Preserved faithfully as verified by Stanford's official checker (`0` runtime network calls, WCAG AA/AAA contrast, `≥ 16 px` typography):
  1. *Hypothesis & Models* (prior guess, model stories, locked test protocol)
  2. *Training Set (70%)* (live Bernoulli likelihood curve, standardized weight ranking, 9 interactive parameter sliders)
  3. *Outpatient Clinical Simulator* (real-time individual $w_j z_j$ contribution chart vs. Bernoulli baseline)
  4. *Sealed 30% Locked Test Set* (click-to-open reveal with `y = x` reliability diagram, decile table, sampling uncertainty, and 4 takeaways)
- **Public Showcase Shell (`src/ShowcaseWrapper.tsx`):** Embeds the **59-second H.264 walkthrough video** (`public/pinguino-medico-pai1-en-final.mp4` + WebVTT captions), direct **Stanford Certificate (`5x8716`)** link, **Sources**, and **AI Transparency Disclosure**.
- **Reproducible Modeling Pipeline (`scripts/fit_models.mjs`):** Zero-dependency Node.js script implementing deterministic Mulberry32 stratified splitting and exact Newton-Raphson (IRLS) MLE convergence (`1e-12`).
- **Documentation & Governance:** [`SOURCES.md`](./SOURCES.md), [`AI-NOTES.md`](./AI-NOTES.md), [`LICENSE`](./LICENSE), and automated GitHub Pages deployment ([`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)).

---

## Reproducibility & Local Development

### Verify exact model reproduction (`0` dependencies)
Download `framingham.csv` from [`GauravPadawe/Framingham-Heart-Study`](https://github.com/GauravPadawe/Framingham-Heart-Study) and run:
```bash
node scripts/fit_models.mjs ./framingham.csv
```
The script cleans the 4,240 raw rows to 3,803 complete records, recreates the exact `70/30` split (`seed = 20261129`), converges Newton-Raphson MLE on training data only, and verifies a **byte-for-byte match** against `src/stanford-app/framingham_data.json`.

### Run the web application locally
```bash
npm install
npm run dev
```

### Build static production bundle
```bash
npm run build
npm run preview
```

---

## Next Clinical Phase (Pingüino Médico Roadmap)

This project established the deterministic auditing methodology (*locked test set*, decile calibration diagrams, and external drift verification) now guiding the next clinical phase of **Pingüino Médico**:
- Integrating published **PURE–Colombia (2025)** recalibration multipliers with **SCORE2 / SCORE2-Diabetes**.
- Incorporating **AHA PREVENT (2024)** equations natively accounting for **eGFR (CKD-EPI 2021)**, non-HDL/HDL cholesterol, statin therapy, and antihypertensive treatment, while maintaining strict risk-stratified **LDL-C targets**.

---

## Educational & Clinical Notice

> **Not a medical device:** This application is an educational demonstration of probability modeling and calibration built on a historical NHLBI teaching cohort. It must **not** be used for diagnosis, prescribing, or clinical decision-making.

---

<details id="-versión-en-español">
<summary><strong>🇪🇸 Versión en Español (haz clic para desplegar)</strong></summary>

### Pregunta de investigación
En datos clínicos reales del **Framingham Heart Study** (`n = 3,803` pacientes completos), ¿cuánto mejora el **score ($\log_{10}$ likelihood)** y la **calibración (*average gap*)** una **regresión logística clínica de 8 factores** (9 parámetros) frente a un **modelo basal Bernoulli** (1 parámetro) al predecir enfermedad coronaria a 10 años?

### Resultados clave en el *Locked Test Set* (`n = 1,141`, abierto una sola vez)
- **Score ($\log_{10}$ likelihood):** subió de `-212.34` (Bernoulli) a **`-187.02`** (Regresión Logística), una ganancia de **`+25.32`** sin sobreajuste (`-0.1639`/pac en prueba vs. `-0.1648`/pac en entrenamiento).
- **Calibración (*average gap*):** contra la hipótesis inicial de sobreconfianza, resultó **bien calibrada (`2.55 pp`)**, mientras el basal Bernoulli falla por **`9.98 pp`** al estratificar por deciles de riesgo clínico (aunque parezca casi perfecto en el promedio global: `0.03 pp`).
- **Factores modificables y mediación del IMC:** detrás de la edad (`+0.585`), la **presión arterial sistólica (`+0.321`)** superó al **tabaquismo (`+0.247`)**; el **IMC (`-0.0002`)** casi desaparece porque su impacto cardiovascular opera a través de sus mediadores metabólicos (presión, glucosa y colesterol) ya presentes en el modelo.
- **Límite clínico externo:** la calibración interna en Framingham histórico **no equivale a validez externa** en la consulta actual en Colombia. Faltan función renal (**TFG**), metas estrictas de **LDL-C** ajustadas por riesgo (`<100`, `<70`, `<55 mg/dL`), efecto de **estatinas** y recalibración local (confirmada por **PURE–Colombia 2025**, `PMID: 39041366` / `PMC12066169`).

### Enlaces principales
- 🌐 **App interactiva (Español):** https://juan2894.github.io/pinguino-medico-pai1/
- 🌐 **App interactiva (English):** https://juan2894.github.io/pinguino-medico-pai1/?lang=en
- 🎓 **Certificado oficial de Stanford PAI1 (`5x8716`):** https://pai.stanford.edu/pai1/certificate/5x8716
- 📚 **Fuentes:** [`SOURCES.md`](./SOURCES.md) · 🤖 **Transparencia IA:** [`AI-NOTES.md`](./AI-NOTES.md) · ⚙️ **Script reproducible:** [`scripts/fit_models.mjs`](./scripts/fit_models.mjs)

> **Aviso educativo:** Este proyecto demuestra conceptos de probabilidad y calibración sobre una cohorte educativa histórica (NHLBI) y **no debe utilizarse** para diagnóstico ni decisiones médicas reales.

</details>
