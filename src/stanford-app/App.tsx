import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FaBalanceScale,
  FaChartLine,
  FaCheckCircle,
  FaHeartbeat,
  FaLock,
  FaLockOpen,
  FaRedo,
  FaStethoscope,
  FaUserMd,
} from 'react-icons/fa';
import rawData from './framingham_data.json';
import pinguinoLogo from './pinguino-medico.svg';
import './App.css';

type Lang = 'es' | 'en';
type SectionId = 'overview' | 'train' | 'patient' | 'locked';

interface FeatureMeta {
  key: string;
  mean: number;
  std: number;
}

interface DatasetPayload {
  meta: {
    sourceName: string;
    sourceUrl: string;
    totalRawRows: number;
    droppedIncompleteRows: number;
    completeRows: number;
    trainCount: number;
    testCount: number;
    trainPositives: number;
    testPositives: number;
    splitSeed: number;
    splitMethod: string;
  };
  features: FeatureMeta[];
  fitted: {
    bernoulliP: number;
    bias: number;
    weights: number[];
  };
  train: number[][];
  test: number[][];
}

const DATA = rawData as DatasetPayload;

const TOOLTIP_STYLE = {
  fontSize: 16,
  borderRadius: 8,
  border: '2px solid #1d1d1b',
  backgroundColor: '#ffffff',
  color: '#1d1d1b',
};

const FEATURE_INFO: Record<
  string,
  {
    labelEs: string;
    labelEn: string;
    unit: string;
    min: number;
    max: number;
    step: number;
    binary?: boolean;
  }
> = {
  age: { labelEs: 'Edad', labelEn: 'Age', unit: 'años / yrs', min: 32, max: 75, step: 1 },
  male: { labelEs: 'Sexo masculino', labelEn: 'Male sex', unit: '0 = F, 1 = M', min: 0, max: 1, step: 1, binary: true },
  sysBP: { labelEs: 'Presión sistólica', labelEn: 'Systolic BP', unit: 'mmHg', min: 90, max: 220, step: 1 },
  totChol: { labelEs: 'Colesterol total', labelEn: 'Total cholesterol', unit: 'mg/dL', min: 130, max: 380, step: 5 },
  cigsPerDay: { labelEs: 'Cigarrillos / día', labelEn: 'Cigarettes / day', unit: 'cigs/day', min: 0, max: 50, step: 1 },
  glucose: { labelEs: 'Glucosa en ayunas', labelEn: 'Fasting glucose', unit: 'mg/dL', min: 55, max: 260, step: 1 },
  BMI: { labelEs: 'IMC (BMI)', labelEn: 'BMI', unit: 'kg/m²', min: 17, max: 45, step: 0.5 },
  prevalentHyp: {
    labelEs: 'Hipertensión prevalente',
    labelEn: 'Prevalent hypertension',
    unit: '0 = No, 1 = Sí/Yes',
    min: 0,
    max: 1,
    step: 1,
    binary: true,
  },
};

function sigmoid(z: number): number {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

function log10LikelihoodBernoulli(rows: number[][], p: number): number {
  const clamped = Math.min(Math.max(p, 1e-12), 1 - 1e-12);
  const logP = Math.log10(clamped);
  const log1mP = Math.log10(1 - clamped);
  let total = 0;
  for (let i = 0; i < rows.length; i++) {
    total += rows[i][8] === 1 ? logP : log1mP;
  }
  return total;
}

function predictLogisticRows(rows: number[][], bias: number, weights: number[]): number[] {
  const out = new Array<number>(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    let z = bias;
    for (let j = 0; j < 8; j++) {
      z += weights[j] * r[j];
    }
    out[i] = sigmoid(z);
  }
  return out;
}

function log10LikelihoodFromProbs(probs: number[], rows: number[][]): number {
  let total = 0;
  for (let i = 0; i < rows.length; i++) {
    const p = Math.min(Math.max(probs[i], 1e-12), 1 - 1e-12);
    total += rows[i][8] === 1 ? Math.log10(p) : Math.log10(1 - p);
  }
  return total;
}

interface CalibrationBin {
  decile: number;
  label: string;
  n: number;
  predPct: number;
  obsPct: number;
  perfectPct: number;
  bernoulliPct: number;
  gapPct: number;
  bernGapPct: number;
}

function computeCalibration(
  probs: number[],
  rows: number[][],
  bernoulliP: number,
  numBins = 10,
): {
  bins: CalibrationBin[];
  reliabilitySeries: Array<{ predPct: number; perfectPct: number; obsPct: number | null; label?: string }>;
  averageGapPct: number;
  bernoulliOverallGapPct: number;
  bernoulliSubgroupGapPct: number;
  signedDiffPct: number;
} {
  const pairs = probs.map((p, i) => ({ p, y: rows[i][8] })).sort((a, b) => a.p - b.p);
  const bins: CalibrationBin[] = [];
  let weightedGap = 0;
  let weightedBernGap = 0;
  let weightedSigned = 0;

  const overallObs = rows.reduce((acc, r) => acc + r[8], 0) / rows.length;
  const bernoulliOverallGapPct = Math.abs(bernoulliP - overallObs) * 100;

  for (let b = 0; b < numBins; b++) {
    const start = Math.floor((b * pairs.length) / numBins);
    const end = Math.floor(((b + 1) * pairs.length) / numBins);
    const slice = pairs.slice(start, end);
    const meanP = slice.reduce((acc, item) => acc + item.p, 0) / slice.length;
    const obs = slice.reduce((acc, item) => acc + item.y, 0) / slice.length;
    const gap = Math.abs(meanP - obs);
    const bernGap = Math.abs(bernoulliP - obs);
    const w = slice.length / pairs.length;
    weightedGap += w * gap;
    weightedBernGap += w * bernGap;
    weightedSigned += w * (meanP - obs);

    const predRounded = Number((meanP * 100).toFixed(1));
    bins.push({
      decile: b + 1,
      label: `D${b + 1}`,
      n: slice.length,
      predPct: predRounded,
      obsPct: Number((obs * 100).toFixed(1)),
      perfectPct: predRounded,
      bernoulliPct: Number((bernoulliP * 100).toFixed(1)),
      gapPct: Number((gap * 100).toFixed(1)),
      bernGapPct: Number((bernGap * 100).toFixed(1)),
    });
  }

  // Reliability diagram series with true y = x diagonal from 0% to 48%
  const reliabilitySeries = [
    { predPct: 0, perfectPct: 0, obsPct: null },
    ...bins.map(bin => ({
      predPct: bin.predPct,
      perfectPct: bin.predPct,
      obsPct: bin.obsPct,
      label: bin.label,
    })),
    { predPct: 48, perfectPct: 48, obsPct: null },
  ];

  return {
    bins,
    reliabilitySeries,
    averageGapPct: weightedGap * 100,
    bernoulliOverallGapPct,
    bernoulliSubgroupGapPct: weightedBernGap * 100,
    signedDiffPct: weightedSigned * 100,
  };
}

function calibrationStatus(
  averageGapPct: number,
  signedDiffPct: number,
  lang: Lang,
): { label: string; tone: 'teal' | 'amber' | 'rose' } {
  if (averageGapPct <= 3.0) {
    return {
      label: lang === 'es' ? 'Calibrado (calibrated)' : 'Calibrated',
      tone: 'teal',
    };
  }
  if (signedDiffPct > 0.5) {
    return {
      label: lang === 'es' ? 'Sobreconfiado (overconfident)' : 'Overconfident',
      tone: 'rose',
    };
  }
  if (signedDiffPct < -0.5) {
    return {
      label: lang === 'es' ? 'Subconfiado (underconfident)' : 'Underconfident',
      tone: 'amber',
    };
  }
  return {
    label: lang === 'es' ? 'Descalibrado en extremos' : 'Miscalibrated across groups',
    tone: 'amber',
  };
}

const PATIENT_PRESETS = [
  {
    id: 'low',
    labelEs: 'Adulta joven de bajo riesgo',
    labelEn: 'Low-risk younger adult',
    values: { age: 38, male: 0, sysBP: 112, totChol: 190, cigsPerDay: 0, glucose: 78, BMI: 23.0, prevalentHyp: 0 },
  },
  {
    id: 'smoker',
    labelEs: 'Fumador hipertenso (54 años)',
    labelEn: 'Hypertensive smoker (age 54)',
    values: { age: 54, male: 1, sysBP: 158, totChol: 255, cigsPerDay: 20, glucose: 96, BMI: 27.5, prevalentHyp: 1 },
  },
  {
    id: 'metabolic',
    labelEs: 'Adulto mayor metabólico (65 años)',
    labelEn: 'Older metabolic profile (age 65)',
    values: { age: 65, male: 1, sysBP: 172, totChol: 270, cigsPerDay: 10, glucose: 165, BMI: 31.0, prevalentHyp: 1 },
  },
];

// [Refactor 2026-12-23] Original signature preserved:
// export default function App() {
//   const [lang, setLang] = useState<Lang>('es');
export interface StanfordAppProps {
  lang?: Lang;
  onLangChange?: (next: Lang) => void;
}

export default function App({ lang: controlledLang, onLangChange }: StanfordAppProps = {}) {
  const [internalLang, setInternalLang] = useState<Lang>('es');
  const lang = controlledLang ?? internalLang;
  const setLang = (next: Lang) => {
    setInternalLang(next);
    if (onLangChange) {
      onLangChange(next);
    }
  };
  const [activeSection, setActiveSection] = useState<SectionId>('overview');

  // Interactive parameters (initialized to exact MLE learned on the 70% training set)
  const [bernP, setBernP] = useState<number>(DATA.fitted.bernoulliP);
  const [bias, setBias] = useState<number>(DATA.fitted.bias);
  const [weights, setWeights] = useState<number[]>(() => DATA.fitted.weights.slice());

  // Locked test set starts sealed, opened explicitly by the user
  const [testUnlocked, setTestUnlocked] = useState<boolean>(false);

  // Patient simulator values
  const [patient, setPatient] = useState<Record<string, number>>(PATIENT_PRESETS[1].values);

  const isEs = lang === 'es';

  const resetLearnedParameters = () => {
    setBernP(DATA.fitted.bernoulliP);
    setBias(DATA.fitted.bias);
    setWeights(DATA.fitted.weights.slice());
  };

  // Numeric Bernoulli score curve across parameter p (0.02 to 0.50 in 0.01 steps)
  const bernoulliCurve = useMemo(() => {
    const pts: Array<{ p: number; score: number }> = [];
    for (let i = 2; i <= 50; i++) {
      const pGuess = Number((i / 100).toFixed(2));
      pts.push({
        p: pGuess,
        score: Number(log10LikelihoodBernoulli(DATA.train, pGuess).toFixed(2)),
      });
    }
    return pts;
  }, []);

  // Training set evaluations (live as parameters change)
  const trainEval = useMemo(() => {
    const bernScore = log10LikelihoodBernoulli(DATA.train, bernP);
    const probs = predictLogisticRows(DATA.train, bias, weights);
    const logScore = log10LikelihoodFromProbs(probs, DATA.train);
    const cal = computeCalibration(probs, DATA.train, bernP, 10);
    return {
      bernScore,
      logScore,
      gain: logScore - bernScore,
      bernPerPatient: bernScore / DATA.train.length,
      logPerPatient: logScore / DATA.train.length,
      cal,
    };
  }, [bernP, bias, weights]);

  // Locked test set evaluations (strictly using frozen MLE parameters from training)
  const lockedEval = useMemo(() => {
    const bernScore = log10LikelihoodBernoulli(DATA.test, DATA.fitted.bernoulliP);
    const probs = predictLogisticRows(DATA.test, DATA.fitted.bias, DATA.fitted.weights);
    const logScore = log10LikelihoodFromProbs(probs, DATA.test);
    const cal = computeCalibration(probs, DATA.test, DATA.fitted.bernoulliP, 10);
    return {
      bernScore,
      logScore,
      gain: logScore - bernScore,
      bernPerPatient: bernScore / DATA.test.length,
      logPerPatient: logScore / DATA.test.length,
      perPatientFactor: Math.pow(10, (logScore - bernScore) / DATA.test.length),
      cal,
    };
  }, []);

  // Weight ranking data for horizontal bar chart
  const weightChartData = useMemo(() => {
    return DATA.features
      .map((f, idx) => ({
        key: f.key,
        name: isEs ? FEATURE_INFO[f.key].labelEs : FEATURE_INFO[f.key].labelEn,
        weight: Number(weights[idx].toFixed(3)),
        absWeight: Math.abs(weights[idx]),
      }))
      .sort((a, b) => b.absWeight - a.absWeight);
  }, [weights, isEs]);

  // Patient simulator computation (full floating-point precision in linearSum)
  const patientEval = useMemo(() => {
    let exactSum = bias;
    const contributions = DATA.features.map((f, idx) => {
      const rawVal = patient[f.key];
      const z = (rawVal - f.mean) / f.std;
      const exactContrib = weights[idx] * z;
      exactSum += exactContrib;
      return {
        key: f.key,
        name: isEs ? FEATURE_INFO[f.key].labelEs : FEATURE_INFO[f.key].labelEn,
        rawVal,
        z,
        contrib: Number(exactContrib.toFixed(3)),
      };
    });
    const prob = sigmoid(exactSum);
    return {
      contributions,
      linearSum: exactSum,
      prob,
      relativeRisk: prob / bernP,
    };
  }, [patient, bias, weights, bernP, isEs]);

  const trainCalBadge = calibrationStatus(trainEval.cal.averageGapPct, trainEval.cal.signedDiffPct, lang);
  const testCalBadge = calibrationStatus(lockedEval.cal.averageGapPct, lockedEval.cal.signedDiffPct, lang);
  const d8 = lockedEval.cal.bins[7];
  const d10 = lockedEval.cal.bins[9];

  return (
    <main className="pai-shell">
      <header className="pai-header">
        <div className="pai-header-top">
          <div className="pai-brand-group">
            <div className="pai-logo-frame">
              <img
                src={pinguinoLogo}
                alt={isEs ? 'Logotipo de Pingüino Médico' : 'Pingüino Médico logo'}
                className="pai-logo-img"
              />
            </div>
            <span className="pai-badge">
              <FaHeartbeat aria-hidden="true" />
              {isEs
                ? 'Stanford Probability for AI · Pingüino Médico Crónicos'
                : 'Stanford Probability for AI · Pingüino Médico Chronic Care'}
            </span>
          </div>

          <div
            className="pai-lang-toggle"
            role="group"
            aria-label={isEs ? 'Idioma de la interfaz' : 'Interface language'}
          >
            <button
              type="button"
              className={`pai-lang-btn ${isEs ? 'active' : ''}`}
              aria-pressed={isEs}
              onClick={() => setLang('es')}
            >
              Español
            </button>
            <button
              type="button"
              className={`pai-lang-btn ${!isEs ? 'active' : ''}`}
              aria-pressed={!isEs}
              onClick={() => setLang('en')}
            >
              English
            </button>
          </div>
        </div>

        <h1>
          {isEs
            ? 'Riesgo Cardiovascular a 10 Años: Bernoulli Basal vs. Regresión Logística Clínica'
            : '10-Year Cardiovascular Risk: Baseline Bernoulli vs. Clinical Logistic Regression'}
        </h1>

        <p className="pai-question-box">
          <strong>{isEs ? 'Pregunta central: ' : 'Research question: '}</strong>
          {isEs
            ? 'En datos clínicos reales de pacientes (Framingham Heart Study), ¿cuánto mejora el score (log₁₀ likelihood) y la calibración (average gap) una regresión logística de 8 factores clínicos frente a un modelo basal Bernoulli al predecir enfermedad coronaria a 10 años?'
            : 'On real clinical patient data (Framingham Heart Study), how much does an 8-factor clinical logistic regression improve the score (log₁₀ likelihood) and calibration (average gap) over a baseline Bernoulli model when predicting 10-year coronary heart disease?'}
        </p>
      </header>

      <nav className="pai-nav" aria-label={isEs ? 'Secciones del proyecto' : 'Project sections'}>
        <button
          type="button"
          className={`pai-tab-btn ${activeSection === 'overview' ? 'active' : ''}`}
          aria-pressed={activeSection === 'overview'}
          onClick={() => setActiveSection('overview')}
        >
          <FaStethoscope aria-hidden="true" />
          {isEs ? '1. Hipótesis y Modelos' : '1. Hypothesis & Models'}
        </button>
        <button
          type="button"
          className={`pai-tab-btn ${activeSection === 'train' ? 'active' : ''}`}
          aria-pressed={activeSection === 'train'}
          onClick={() => setActiveSection('train')}
        >
          <FaChartLine aria-hidden="true" />
          {isEs ? '2. Entrenamiento (70%)' : '2. Training Set (70%)'}
        </button>
        <button
          type="button"
          className={`pai-tab-btn ${activeSection === 'patient' ? 'active' : ''}`}
          aria-pressed={activeSection === 'patient'}
          onClick={() => setActiveSection('patient')}
        >
          <FaUserMd aria-hidden="true" />
          {isEs ? '3. Simulador Clínico' : '3. Clinical Simulator'}
        </button>
        <button
          type="button"
          className={`pai-tab-btn ${activeSection === 'locked' ? 'active' : ''}`}
          aria-pressed={activeSection === 'locked'}
          onClick={() => setActiveSection('locked')}
        >
          {testUnlocked ? <FaLockOpen aria-hidden="true" /> : <FaLock aria-hidden="true" />}
          {isEs ? '4. Locked Test Set (30%)' : '4. Locked Test Set (30%)'}
        </button>
      </nav>

      {activeSection === 'overview' && (
        <>
          <section className="pai-card">
            <h2>
              <FaBalanceScale aria-hidden="true" />
              {isEs ? 'Hipótesis previa (antes de ver los datos)' : 'Guess before looking at the data'}
            </h2>
            <p>
              {isEs
                ? 'Antes de ajustar los modelos o abrir el locked test set, definí tres predicciones basadas en mi trabajo construyendo Pingüino Médico Crónicos:'
                : 'Before fitting the models or opening the locked test set, I recorded three predictions based on my work building Pingüino Médico Chronic Care:'}
            </p>
            <div className="pai-grid-3">
              <div className="pai-stat-box blue">
                <span className="pai-stat-label">{isEs ? 'Predicción 1 · Score' : 'Guess 1 · Score'}</span>
                <span className="pai-stat-sub">
                  {isEs
                    ? 'La regresión logística clínica superará claramente en score (log₁₀ likelihood) al modelo basal Bernoulli.'
                    : 'Clinical logistic regression will clearly outperform the baseline Bernoulli model in score (log₁₀ likelihood).'}
                </span>
              </div>
              <div className="pai-stat-box amber">
                <span className="pai-stat-label">{isEs ? 'Predicción 2 · Calibración' : 'Guess 2 · Calibration'}</span>
                <span className="pai-stat-sub">
                  {isEs
                    ? 'Esperaba que la regresión logística resultara sobreconfiada (overconfident) al predecir riesgos a 10 años.'
                    : 'I expected logistic regression to turn out overconfident when predicting 10-year risk.'}
                </span>
              </div>
              <div className="pai-stat-box teal">
                <span className="pai-stat-label">{isEs ? 'Predicción 3 · Factor #1' : 'Guess 3 · Top factor'}</span>
                <span className="pai-stat-sub">
                  {isEs
                    ? 'Esperaba que el tabaquismo (cigarrillos/día) tuviera el mayor parámetro (peso) dentro del modelo.'
                    : 'I expected smoking (cigarettes/day) to have the largest parameter (weight) in the model.'}
                </span>
              </div>
            </div>
          </section>

          <section className="pai-card">
            <h2>
              <FaHeartbeat aria-hidden="true" />
              {isEs ? 'Historia probabilística de los dos modelos' : 'Probabilistic story of the two models'}
            </h2>
            <div className="pai-grid-2">
              <div className="pai-story-box">
                <h3>{isEs ? 'Modelo 1: Basal Bernoulli (1 parámetro)' : 'Model 1: Baseline Bernoulli (1 parameter)'}</h3>
                <p>
                  {isEs
                    ? 'Historia: cada paciente desarrolla enfermedad coronaria en los próximos 10 años de manera independiente con la misma probabilidad constante p, sin mirar edad, presión, colesterol ni hábitos.'
                    : 'Story: each patient develops coronary heart disease within 10 years independently with the same constant probability p, ignoring age, blood pressure, cholesterol, and habits.'}
                </p>
                <div className="pai-formula">P(Yᵢ = 1) = p &nbsp;|&nbsp; Score = Σ [ yᵢ·log₁₀(p) + (1 − yᵢ)·log₁₀(1 − p) ]</div>
              </div>

              <div className="pai-story-box teal">
                <h3>
                  {isEs
                    ? 'Modelo 2: Regresión Logística Clínica (9 parámetros)'
                    : 'Model 2: Clinical Logistic Regression (9 parameters)'}
                </h3>
                <p>
                  {isEs
                    ? 'Historia: cada paciente i recibe una probabilidad individual pᵢ al pasar una suma ponderada de 8 factores clínicos estandarizados (edad, sexo, presión sistólica, colesterol total, cigarrillos/día, glucosa, IMC e hipertensión prevalente) por la función sigmoide σ(z). Luego su desenlace sigue un ensayo Bernoulli(pᵢ).'
                    : 'Story: each patient i gets an individual probability pᵢ by passing a weighted sum of 8 standardized clinical factors (age, sex, systolic BP, total cholesterol, cigarettes/day, glucose, BMI, and prevalent hypertension) through the sigmoid function σ(z), then drawing a Bernoulli(pᵢ) outcome.'}
                </p>
                <div className="pai-formula">pᵢ = σ(b + w₁zᵢ₁ + … + w₈zᵢ₈) &nbsp;|&nbsp; σ(z) = 1 / (1 + e⁻ᶻ)</div>
              </div>
            </div>
          </section>

          <section className="pai-card">
            <h2>
              <FaLock aria-hidden="true" />
              {isEs ? 'Datos reales y protocolo del Locked Test Set' : 'Real data and Locked Test Set protocol'}
            </h2>
            <p>
              {isEs
                ? 'Se utilizaron datos reales del Framingham Heart Study (subconjunto educativo público del NHLBI). De 4,240 registros iniciales se excluyeron 437 filas con valores faltantes en alguno de los 8 factores, dejando 3,803 pacientes completos. Antes de ajustar los parámetros, bloqueamos un 30% estratificado como locked test set para abrirlo una sola vez al final.'
                : 'We used real data from the Framingham Heart Study (public NHLBI educational subset). From 4,240 initial records, 437 rows with missing values in any of the 8 factors were removed, leaving 3,803 complete patients. Before fitting parameters, a stratified 30% split was locked away as a locked test set to open once at the end.'}
            </p>
            <div className="pai-grid-4">
              <div className="pai-stat-box">
                <span className="pai-stat-label">{isEs ? 'Pacientes completos' : 'Complete patients'}</span>
                <span className="pai-stat-value">{DATA.meta.completeRows.toLocaleString()}</span>
                <span className="pai-stat-sub">
                  {isEs
                    ? `de ${DATA.meta.totalRawRows.toLocaleString()} (${DATA.meta.droppedIncompleteRows} incompletos)`
                    : `of ${DATA.meta.totalRawRows.toLocaleString()} (${DATA.meta.droppedIncompleteRows} incomplete)`}
                </span>
              </div>
              <div className="pai-stat-box blue">
                <span className="pai-stat-label">{isEs ? 'Entrenamiento (70%)' : 'Training set (70%)'}</span>
                <span className="pai-stat-value">{DATA.meta.trainCount.toLocaleString()}</span>
                <span className="pai-stat-sub">
                  {DATA.meta.trainPositives} {isEs ? 'casos CHD' : 'CHD cases'} (
                  {((DATA.meta.trainPositives / DATA.meta.trainCount) * 100).toFixed(2)}%)
                </span>
              </div>
              <div className="pai-stat-box amber">
                <span className="pai-stat-label">Locked Test Set (30%)</span>
                <span className="pai-stat-value">{DATA.meta.testCount.toLocaleString()}</span>
                <span className="pai-stat-sub">
                  {DATA.meta.testPositives} {isEs ? 'casos CHD' : 'CHD cases'} (
                  {((DATA.meta.testPositives / DATA.meta.testCount) * 100).toFixed(2)}%)
                </span>
              </div>
              <div className="pai-stat-box teal">
                <span className="pai-stat-label">{isEs ? 'Estandarización' : 'Standardization'}</span>
                <span className="pai-stat-value">z = (x − μ)/σ</span>
                <span className="pai-stat-sub">
                  {isEs ? 'Calculada solo con el 70% train' : 'Computed strictly on 70% train'}
                </span>
              </div>
            </div>
            <div className="pai-btn-row">
              <button type="button" className="pai-btn" onClick={() => setActiveSection('train')}>
                {isEs ? 'Ir al paso 2: explorar entrenamiento (70%)' : 'Go to step 2: explore training set (70%)'}
              </button>
            </div>
          </section>
        </>
      )}

      {activeSection === 'train' && (
        <>
          <section className="pai-card">
            <h2>
              <FaChartLine aria-hidden="true" />
              {isEs
                ? 'Modelo 1 en entrenamiento (n = 2,662): parámetro p del Bernoulli'
                : 'Model 1 on training set (n = 2,662): Bernoulli parameter p'}
            </h2>
            <p>
              {isEs
                ? 'Mueve el parámetro p del modelo basal Bernoulli y observa cómo cambia su score (log₁₀ likelihood; más alto es mejor). El máximo se alcanza exactamente en la tasa observada de entrenamiento (p = 0.1536).'
                : 'Adjust parameter p of the baseline Bernoulli model and watch its score (log₁₀ likelihood; higher is better). The peak occurs exactly at the observed training rate (p = 0.1536).'}
            </p>

            <div className="pai-slider-card">
              <div className="pai-slider-header">
                <label htmlFor="bern-p-slider">
                  {isEs ? 'Parámetro p (probabilidad constante a 10 años)' : 'Parameter p (constant 10-year probability)'}
                </label>
                <span className="pai-slider-val">
                  p = {bernP.toFixed(4)} ({(bernP * 100).toFixed(2)}%)
                </span>
              </div>
              <input
                id="bern-p-slider"
                className="pai-range"
                type="range"
                min={0.02}
                max={0.5}
                step={0.002}
                value={bernP}
                onChange={e => setBernP(Number(e.target.value))}
              />
            </div>

            <div
              className="pai-chart-wrap"
              role="img"
              aria-label={
                isEs
                  ? 'Curva de score log10 likelihood del modelo Bernoulli según el parámetro numérico p en entrenamiento'
                  : 'Bernoulli model log10 likelihood score curve across numeric parameter p on training data'
              }
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bernoulliCurve} margin={{ top: 18, right: 24, bottom: 36, left: 26 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#9ac5df" />
                  <XAxis
                    dataKey="p"
                    type="number"
                    domain={[0.02, 0.5]}
                    tickCount={10}
                    tickFormatter={(v: number) => v.toFixed(2)}
                    tick={{ fontSize: 16, fill: '#1d1d1b' }}
                    label={{
                      value: isEs ? 'Parámetro p' : 'Parameter p',
                      position: 'insideBottom',
                      offset: -24,
                      style: { fontSize: 16, fill: '#1d1d1b', fontWeight: 700 },
                    }}
                  />
                  <YAxis
                    tick={{ fontSize: 16, fill: '#1d1d1b' }}
                    label={{
                      value: 'Score (log₁₀)',
                      angle: -90,
                      position: 'insideLeft',
                      offset: -12,
                      style: { fontSize: 16, fill: '#1d1d1b', fontWeight: 700 },
                    }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value: number) => [value.toFixed(2), 'Score (log₁₀)']}
                    labelFormatter={(label: number) => `p = ${Number(label).toFixed(2)}`}
                  />
                  <ReferenceLine
                    x={Number(bernP.toFixed(4))}
                    stroke="#b42318"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    label={{
                      value: `p = ${bernP.toFixed(3)}`,
                      position: 'top',
                      fill: '#b42318',
                      fontSize: 16,
                      fontWeight: 700,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score (log₁₀)"
                    stroke="#084298"
                    strokeWidth={3}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="pai-card">
            <h2>
              <FaHeartbeat aria-hidden="true" />
              {isEs
                ? 'Modelo 2 en entrenamiento (n = 2,662): los 9 parámetros de la Regresión Logística'
                : 'Model 2 on training set (n = 2,662): the 9 Logistic Regression parameters'}
            </h2>
            <p>
              {isEs
                ? 'Como los 8 factores están estandarizados en entrenamiento (media 0, desviación estándar 1), el tamaño de cada parámetro w muestra directamente cuánto aporta +1 desviación estándar de ese factor clínico al riesgo coronario.'
                : 'Because all 8 factors are standardized on the training set (mean 0, std 1), each parameter w directly shows how much +1 standard deviation of that clinical factor shifts coronary risk.'}
            </p>

            <div className="pai-grid-4">
              <div className="pai-stat-box">
                <span className="pai-stat-label">{isEs ? 'Score Bernoulli (train)' : 'Bernoulli score (train)'}</span>
                <span className="pai-stat-value">{trainEval.bernScore.toFixed(2)}</span>
                <span className="pai-stat-sub">
                  {trainEval.bernPerPatient.toFixed(4)} / {isEs ? 'paciente' : 'patient'}
                </span>
              </div>
              <div className="pai-stat-box blue">
                <span className="pai-stat-label">{isEs ? 'Score Logística (train)' : 'Logistic score (train)'}</span>
                <span className="pai-stat-value">{trainEval.logScore.toFixed(2)}</span>
                <span className="pai-stat-sub">
                  {trainEval.logPerPatient.toFixed(4)} / {isEs ? 'paciente' : 'patient'}
                </span>
              </div>
              <div className="pai-stat-box teal">
                <span className="pai-stat-label">{isEs ? 'Ganancia en Score (Δ)' : 'Score gain (Δ)'}</span>
                <span className="pai-stat-value">
                  {trainEval.gain >= 0 ? '+' : ''}
                  {trainEval.gain.toFixed(2)}
                </span>
                <span className="pai-stat-sub">{isEs ? 'Mayor es mejor' : 'Higher is better'}</span>
              </div>
              <div className="pai-stat-box">
                <span className="pai-stat-label">{isEs ? 'Average gap (train)' : 'Average gap (train)'}</span>
                <span className="pai-stat-value">{trainEval.cal.averageGapPct.toFixed(2)} pp</span>
                <span className="pai-stat-sub">{trainCalBadge.label}</span>
              </div>
            </div>

            <h3>
              {isEs
                ? 'Ranking de los 8 parámetros clínicos estandarizados (w₁ … w₈)'
                : 'Ranking of the 8 standardized clinical parameters (w₁ … w₈)'}
            </h3>
            <div
              className="pai-chart-wrap tall"
              role="img"
              aria-label={
                isEs
                  ? 'Gráfico de barras horizontales con los parámetros estandarizados de los 8 factores clínicos'
                  : 'Horizontal bar chart of standardized parameters for the 8 clinical factors'
              }
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weightChartData} layout="vertical" margin={{ top: 10, right: 32, bottom: 26, left: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#9ac5df" />
                  <XAxis
                    type="number"
                    domain={[-0.3, 0.85]}
                    tick={{ fontSize: 16, fill: '#1d1d1b' }}
                    label={{
                      value: isEs ? 'Parámetro estandarizado (w)' : 'Standardized parameter (w)',
                      position: 'insideBottom',
                      offset: -16,
                      style: { fontSize: 16, fill: '#1d1d1b', fontWeight: 700 },
                    }}
                  />
                  <YAxis type="category" dataKey="name" width={185} tick={{ fontSize: 16, fill: '#1d1d1b' }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <ReferenceLine x={0} stroke="#1d1d1b" strokeWidth={2} />
                  <Bar dataKey="weight" name={isEs ? 'Parámetro w' : 'Parameter w'} radius={[0, 6, 6, 0]}>
                    {weightChartData.map(entry => (
                      <Cell
                        key={entry.key}
                        fill={
                          entry.key === 'cigsPerDay'
                            ? '#9a5b00'
                            : entry.weight >= 0.2
                              ? '#084298'
                              : '#0f6b64'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="pai-muted">
              {isEs
                ? 'En el ajuste óptimo MLE de entrenamiento, la barra ocre destaca el tabaquismo (3.er peso más grande: +0.247), superado por edad (+0.585) y presión sistólica (+0.321). El IMC queda en −0.0002 una vez que presión sistólica, glucosa y colesterol ya están en el modelo.'
                : 'Under the optimal training MLE fit, the amber bar highlights smoking (3rd largest weight: +0.247), behind age (+0.585) and systolic BP (+0.321). BMI drops to −0.0002 once systolic BP, glucose, and cholesterol are already included.'}
            </p>

            <h3>
              {isEs
                ? 'Experimenta ajustando los 9 parámetros (recalcula score en vivo en train)'
                : 'Experiment by adjusting the 9 parameters (live score recomputation on train)'}
            </h3>
            <div className="pai-btn-row">
              <button type="button" className="pai-btn secondary" onClick={resetLearnedParameters}>
                <FaRedo aria-hidden="true" />
                {isEs ? 'Restaurar parámetros óptimos (MLE train)' : 'Restore optimal parameters (train MLE)'}
              </button>
            </div>

            <div className="pai-controls-grid">
              <div className="pai-slider-card">
                <div className="pai-slider-header">
                  <label htmlFor="param-bias">{isEs ? 'Sesgo basal (b)' : 'Baseline bias (b)'}</label>
                  <span className="pai-slider-val">{bias.toFixed(3)}</span>
                </div>
                <input
                  id="param-bias"
                  className="pai-range"
                  type="range"
                  min={-3.5}
                  max={-0.5}
                  step={0.02}
                  value={bias}
                  onChange={e => setBias(Number(e.target.value))}
                />
              </div>

              {DATA.features.map((f, idx) => (
                <div className="pai-slider-card" key={f.key}>
                  <div className="pai-slider-header">
                    <label htmlFor={`param-${f.key}`}>
                      w ({isEs ? FEATURE_INFO[f.key].labelEs : FEATURE_INFO[f.key].labelEn})
                    </label>
                    <span className="pai-slider-val">{weights[idx].toFixed(3)}</span>
                  </div>
                  <input
                    id={`param-${f.key}`}
                    className="pai-range"
                    type="range"
                    min={-0.5}
                    max={1.0}
                    step={0.01}
                    value={weights[idx]}
                    onChange={e => {
                      const next = weights.slice();
                      next[idx] = Number(e.target.value);
                      setWeights(next);
                    }}
                  />
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {activeSection === 'patient' && (
        <section className="pai-card">
          <h2>
            <FaUserMd aria-hidden="true" />
            {isEs
              ? 'Simulador de consulta externa (Pingüino Médico Crónicos)'
              : 'Outpatient clinical simulator (Pingüino Médico Chronic Care)'}
          </h2>
          <p>
            {isEs
              ? `Ingresa el perfil de un paciente hipotético para ver cómo la regresión logística de 8 factores personaliza el riesgo coronario a 10 años frente al modelo basal Bernoulli (${(bernP * 100).toFixed(1)}% fijo para todos). Uso estrictamente educativo.`
              : `Enter a hypothetical patient profile to see how the 8-factor logistic regression personalizes 10-year coronary risk compared with the constant baseline Bernoulli model (${(bernP * 100).toFixed(1)}% for everyone). Strictly for educational use.`}
          </p>

          <div className="pai-btn-row" role="group" aria-label={isEs ? 'Perfiles de ejemplo' : 'Example profiles'}>
            {PATIENT_PRESETS.map(preset => (
              <button
                key={preset.id}
                type="button"
                className="pai-preset-btn"
                onClick={() => setPatient({ ...preset.values })}
              >
                {isEs ? preset.labelEs : preset.labelEn}
              </button>
            ))}
          </div>

          <div className="pai-grid-3">
            <div className="pai-stat-box">
              <span className="pai-stat-label">{isEs ? 'Modelo Basal Bernoulli' : 'Baseline Bernoulli model'}</span>
              <span className="pai-stat-value">{(bernP * 100).toFixed(1)}%</span>
              <span className="pai-stat-sub">
                {isEs ? 'Igual para cualquier paciente' : 'Same for every patient'}
              </span>
            </div>
            <div className="pai-stat-box blue">
              <span className="pai-stat-label">
                {isEs ? 'Regresión Logística (8 factores)' : 'Logistic Regression (8 factors)'}
              </span>
              <span className="pai-stat-value">{(patientEval.prob * 100).toFixed(1)}%</span>
              <span className="pai-stat-sub">
                z = {patientEval.linearSum.toFixed(2)} → σ(z) = {patientEval.prob.toFixed(3)}
              </span>
            </div>
            <div className={`pai-stat-box ${patientEval.relativeRisk >= 1.5 ? 'rose' : 'teal'}`}>
              <span className="pai-stat-label">
                {isEs ? 'Riesgo relativo vs. basal' : 'Relative risk vs. baseline'}
              </span>
              <span className="pai-stat-value">{patientEval.relativeRisk.toFixed(2)}×</span>
              <span className="pai-stat-sub">
                {patientEval.prob < 0.1
                  ? isEs
                    ? 'Riesgo estimado bajo (<10%)'
                    : 'Lower estimated risk (<10%)'
                  : patientEval.prob < 0.25
                    ? isEs
                      ? 'Riesgo estimado intermedio (10%–25%)'
                      : 'Intermediate estimated risk (10%–25%)'
                    : isEs
                      ? 'Riesgo estimado elevado (≥25%)'
                      : 'Elevated estimated risk (≥25%)'}
              </span>
            </div>
          </div>

          <div className="pai-controls-grid">
            {DATA.features.map(f => {
              const info = FEATURE_INFO[f.key];
              const label = isEs ? info.labelEs : info.labelEn;
              if (info.binary) {
                return (
                  <div className="pai-slider-card" key={f.key}>
                    <label htmlFor={`pt-${f.key}`}>{label}</label>
                    <select
                      id={`pt-${f.key}`}
                      className="pai-select"
                      value={patient[f.key]}
                      onChange={e => setPatient({ ...patient, [f.key]: Number(e.target.value) })}
                    >
                      <option value={0}>{f.key === 'male' ? (isEs ? '0 — Femenino' : '0 — Female') : '0 — No'}</option>
                      <option value={1}>
                        {f.key === 'male' ? (isEs ? '1 — Masculino' : '1 — Male') : isEs ? '1 — Sí' : '1 — Yes'}
                      </option>
                    </select>
                  </div>
                );
              }
              return (
                <div className="pai-slider-card" key={f.key}>
                  <div className="pai-slider-header">
                    <label htmlFor={`pt-${f.key}`}>{label}</label>
                    <span className="pai-slider-val">
                      {patient[f.key]} {info.unit}
                    </span>
                  </div>
                  <input
                    id={`pt-${f.key}`}
                    className="pai-range"
                    type="range"
                    min={info.min}
                    max={info.max}
                    step={info.step}
                    value={patient[f.key]}
                    onChange={e => setPatient({ ...patient, [f.key]: Number(e.target.value) })}
                  />
                </div>
              );
            })}
          </div>

          <h3>
            {isEs
              ? 'Contribución de cada factor al log-odds (wⱼ · zⱼ) de este paciente'
              : "Each factor contribution to this patient's log-odds (wⱼ · zⱼ)"}
          </h3>
          <div
            className="pai-chart-wrap"
            role="img"
            aria-label={
              isEs
                ? 'Contribución individual de cada uno de los 8 factores al riesgo de este paciente'
                : "Individual contribution of each of the 8 clinical factors to this patient's risk"
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={patientEval.contributions}
                layout="vertical"
                margin={{ top: 10, right: 28, bottom: 20, left: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#9ac5df" />
                <XAxis type="number" tick={{ fontSize: 16, fill: '#1d1d1b' }} />
                <YAxis type="category" dataKey="name" width={185} tick={{ fontSize: 16, fill: '#1d1d1b' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <ReferenceLine x={0} stroke="#1d1d1b" strokeWidth={2} />
                <Bar dataKey="contrib" name={isEs ? 'Aporte al log-odds' : 'Log-odds contribution'} radius={[4, 4, 4, 4]}>
                  {patientEval.contributions.map(item => (
                    <Cell key={item.key} fill={item.contrib >= 0 ? '#b42318' : '#0f6b64'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {activeSection === 'locked' && (
        <section className="pai-card">
          <h2>
            {testUnlocked ? <FaLockOpen aria-hidden="true" /> : <FaLock aria-hidden="true" />}
            {isEs
              ? 'Evaluación final en el Locked Test Set (30%, n = 1,141)'
              : 'Final evaluation on the Locked Test Set (30%, n = 1,141)'}
          </h2>

          {!testUnlocked ? (
            <div className="pai-sealed-panel">
              <h3>
                {isEs
                  ? 'Conjunto de prueba bloqueado (1,141 pacientes no vistos durante entrenamiento)'
                  : 'Locked test set sealed (1,141 patients untouched during training)'}
              </h3>
              <p>
                {isEs
                  ? 'Los parámetros de ambos modelos (p del Bernoulli y los 9 parámetros de la regresión logística) quedaron congelados usando exclusivamente el 70% de entrenamiento. Abre el locked test set una sola vez para verificar tu hipótesis en datos nunca vistos.'
                  : "Both models' parameters (Bernoulli p and the 9 logistic regression parameters) were frozen using strictly the 70% training split. Open the locked test set once to test your predictions on unseen patients."}
              </p>
              <button type="button" className="pai-btn teal" onClick={() => setTestUnlocked(true)}>
                <FaLockOpen aria-hidden="true" />
                {isEs ? 'Abrir Locked Test Set (1,141 pacientes)' : 'Open Locked Test Set (1,141 patients)'}
              </button>
            </div>
          ) : (
            <>
              <div className="pai-btn-row">
                <button type="button" className="pai-btn secondary" onClick={() => setTestUnlocked(false)}>
                  <FaLock aria-hidden="true" />
                  {isEs ? 'Volver a sellar (para demostración)' : 'Re-seal (for demo)'}
                </button>
              </div>

              <div className="pai-grid-4">
                <div className="pai-stat-box">
                  <span className="pai-stat-label">
                    {isEs ? 'Score Bernoulli (test)' : 'Bernoulli score (test)'}
                  </span>
                  <span className="pai-stat-value">{lockedEval.bernScore.toFixed(2)}</span>
                  <span className="pai-stat-sub">
                    {lockedEval.bernPerPatient.toFixed(4)} / {isEs ? 'paciente' : 'patient'}
                  </span>
                </div>

                <div className="pai-stat-box blue">
                  <span className="pai-stat-label">
                    {isEs ? 'Score Logística (test)' : 'Logistic score (test)'}
                  </span>
                  <span className="pai-stat-value">{lockedEval.logScore.toFixed(2)}</span>
                  <span className="pai-stat-sub">
                    {lockedEval.logPerPatient.toFixed(4)} / {isEs ? 'paciente' : 'patient'}
                  </span>
                </div>

                <div className="pai-stat-box teal">
                  <span className="pai-stat-label">{isEs ? 'Mejora en Score (Δ)' : 'Score gain (Δ)'}</span>
                  <span className="pai-stat-value">+{lockedEval.gain.toFixed(2)}</span>
                  <span className="pai-stat-sub">
                    {isEs
                      ? `10^${lockedEval.gain.toFixed(1)}× más verosímil (${lockedEval.perPatientFactor.toFixed(3)}×/pac)`
                      : `10^${lockedEval.gain.toFixed(1)}× more likely (${lockedEval.perPatientFactor.toFixed(3)}×/pt)`}
                  </span>
                </div>

                <div className={`pai-stat-box ${testCalBadge.tone}`}>
                  <span className="pai-stat-label">
                    {isEs ? 'Average gap · Logística' : 'Average gap · Logistic'}
                  </span>
                  <span className="pai-stat-value">{lockedEval.cal.averageGapPct.toFixed(2)} pp</span>
                  <span className="pai-stat-sub">{testCalBadge.label}</span>
                </div>
              </div>

              <h3>
                {isEs
                  ? 'Diagrama de calibración en el Locked Test Set (Predicho vs. Observado)'
                  : 'Calibration diagram on the Locked Test Set (Predicted vs. Observed)'}
              </h3>
              <p>
                {isEs
                  ? `Cada punto agrupa ~114 pacientes del locked test set ordenados en 10 deciles de riesgo predicho. Si el modelo está calibrado, los puntos siguen la diagonal perfecta (y = x). Puntos por debajo indican sobreconfianza (overconfident); por encima, subconfianza (underconfident). La línea vertical roja marca el basal Bernoulli (${(DATA.fitted.bernoulliP * 100).toFixed(1)}%): aunque en el promedio global casi no tiene sesgo (${lockedEval.cal.bernoulliOverallGapPct.toFixed(2)} pp), al separar pacientes por riesgo clínico acumula un average gap de ${lockedEval.cal.bernoulliSubgroupGapPct.toFixed(2)} pp frente a solo ${lockedEval.cal.averageGapPct.toFixed(2)} pp de la regresión logística.`
                  : `Each point groups ~114 locked test patients sorted into 10 predicted-risk deciles. A calibrated model tracks the perfect diagonal (y = x). Points below the diagonal are overconfident; points above are underconfident. The vertical red line marks the constant Bernoulli baseline (${(DATA.fitted.bernoulliP * 100).toFixed(1)}%): while nearly unbiased in the overall average (${lockedEval.cal.bernoulliOverallGapPct.toFixed(2)} pp), across these 10 clinical risk subgroups its average gap is ${lockedEval.cal.bernoulliSubgroupGapPct.toFixed(2)} pp versus only ${lockedEval.cal.averageGapPct.toFixed(2)} pp for logistic regression.`}
              </p>

              <div
                className="pai-chart-wrap tall"
                role="img"
                aria-label={
                  isEs
                    ? 'Diagrama de calibración con eje X probabilidad predicha y eje Y frecuencia observada real comparado con la diagonal perfecta y igual a x'
                    : 'Calibration diagram plotting predicted probability on X axis against observed rate on Y axis compared with the perfect y equals x diagonal'
                }
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={lockedEval.cal.reliabilitySeries}
                    margin={{ top: 28, right: 28, bottom: 42, left: 22 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#9ac5df" />
                    <XAxis
                      dataKey="predPct"
                      type="number"
                      domain={[0, 48]}
                      unit="%"
                      tick={{ fontSize: 16, fill: '#1d1d1b' }}
                      label={{
                        value: isEs ? 'Probabilidad predicha promedio (%)' : 'Mean predicted probability (%)',
                        position: 'insideBottom',
                        offset: -26,
                        style: { fontSize: 16, fill: '#1d1d1b', fontWeight: 700 },
                      }}
                    />
                    <YAxis
                      type="number"
                      domain={[0, 48]}
                      unit="%"
                      tick={{ fontSize: 16, fill: '#1d1d1b' }}
                      label={{
                        value: isEs ? 'Frecuencia observada real (%)' : 'Actual observed rate (%)',
                        angle: -90,
                        position: 'insideLeft',
                        offset: -10,
                        style: { fontSize: 16, fill: '#1d1d1b', fontWeight: 700 },
                      }}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value: number | null, name: string) =>
                        value === null ? ['—', name] : [`${Number(value).toFixed(1)}%`, name]
                      }
                      labelFormatter={(label: number) =>
                        isEs ? `Predicho: ${Number(label).toFixed(1)}%` : `Predicted: ${Number(label).toFixed(1)}%`
                      }
                    />
                    <Legend verticalAlign="top" wrapperStyle={{ fontSize: 16, paddingBottom: 12 }} />
                    <ReferenceLine
                      x={Number((DATA.fitted.bernoulliP * 100).toFixed(1))}
                      stroke="#b42318"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      label={{
                        value: isEs ? 'Basal Bernoulli (15.4%)' : 'Bernoulli (15.4%)',
                        position: 'top',
                        fill: '#b42318',
                        fontSize: 16,
                        fontWeight: 700,
                      }}
                    />
                    <Line
                      type="linear"
                      dataKey="perfectPct"
                      name={isEs ? 'Calibración perfecta (y = x)' : 'Perfect calibration (y = x)'}
                      stroke="#1d1d1b"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="obsPct"
                      name={isEs ? 'Regresión Logística · Observado (10 deciles)' : 'Logistic Regression · Observed (10 deciles)'}
                      stroke="#084298"
                      strokeWidth={3}
                      dot={{ r: 6, fill: '#0f6b64', stroke: '#1d1d1b', strokeWidth: 1.5 }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="pai-table-wrap">
                <table className="pai-table">
                  <thead>
                    <tr>
                      <th>{isEs ? 'Decil' : 'Decile'}</th>
                      <th>n</th>
                      <th>{isEs ? 'Predicho Logística' : 'Logistic predicted'}</th>
                      <th>{isEs ? 'Observado real' : 'Observed rate'}</th>
                      <th>{isEs ? 'Brecha Logística' : 'Logistic gap'}</th>
                      <th>{isEs ? 'Brecha Bernoulli (15.4%)' : 'Bernoulli gap (15.4%)'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lockedEval.cal.bins.map(bin => (
                      <tr key={bin.decile}>
                        <td>{bin.label}</td>
                        <td>{bin.n}</td>
                        <td>{bin.predPct.toFixed(1)}%</td>
                        <td>{bin.obsPct.toFixed(1)}%</td>
                        <td>{bin.gapPct.toFixed(1)} pp</td>
                        <td>{bin.bernGapPct.toFixed(1)} pp</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pai-uncertainty-box">
                <h3 style={{ marginTop: 0 }}>
                  {isEs ? '¿Qué tan seguros estamos? (Incertidumbre muestral)' : 'How sure are we? (Sampling uncertainty)'}
                </h3>
                <p style={{ marginBottom: 0 }}>
                  {isEs
                    ? `Cada decil del locked test set tiene n ≈ 114 pacientes. Para una probabilidad real cercana al 20%, el error estándar binomial de un grupo de 114 personas es √(0.20 × 0.80 / 114) ≈ ±3.7 puntos porcentuales. Esto explica por qué un desvío aislado como D8 (${d8.predPct.toFixed(1)}% predicho vs. ${d8.obsPct.toFixed(1)}% observado) es compatible con variación muestral y confirma que el average gap global de ${lockedEval.cal.averageGapPct.toFixed(2)} pp refleja una calibración sólida. Aun así, cambiaríamos de opinión si el modelo se aplicara a poblaciones contemporáneas o latinoamericanas distintas a la cohorte histórica de Framingham.`
                    : `Each decile in the locked test set contains n ≈ 114 patients. Near a 20% true rate, the binomial standard error of a 114-patient group is √(0.20 × 0.80 / 114) ≈ ±3.7 percentage points. That explains why a single noisy bin like D8 (${d8.predPct.toFixed(1)}% predicted vs. ${d8.obsPct.toFixed(1)}% observed) is consistent with sampling noise, while the overall average gap of ${lockedEval.cal.averageGapPct.toFixed(2)} pp reflects solid calibration. What would change our mind: evaluating on a modern or non-US clinical cohort whose baseline risk differs from historical Framingham.`}
                </p>
              </div>

              <h3>
                <FaCheckCircle aria-hidden="true" />{' '}
                {isEs
                  ? '¿Qué significan los resultados? Los 4 pilares de conclusión clínica'
                  : 'What the results mean: 4 clinical and probabilistic takeaways'}
              </h3>
              <ul className="pai-verdict-list">
                <li className="pai-verdict-item match">
                  <span className="pai-pill teal">
                    {isEs
                      ? 'Pilar 1 · Calibración interna y transparencia (Sorpresa #1)'
                      : 'Pillar 1 · Internal calibration & transparency (Surprise #1)'}
                  </span>
                  <p>
                    {isEs
                      ? `Confirmado en score: la regresión logística mejoró de ${lockedEval.bernScore.toFixed(2)} a ${lockedEval.logScore.toFixed(2)} (+${lockedEval.gain.toFixed(2)} log₁₀ likelihood) igualando el score de entrenamiento (−0.1648 vs. ${lockedEval.logPerPatient.toFixed(4)}/pac). Contra mi hipótesis de sobreconfianza, resultó bien calibrada (average gap de ${lockedEval.cal.averageGapPct.toFixed(2)} pp; solo +${d10.gapPct.toFixed(1)} pp en D10: ${d10.predPct.toFixed(1)}% vs. ${d10.obsPct.toFixed(1)}%). Una muestra representativa (70/30 estratificado) y un modelo compacto de 9 parámetros (≈296 pacientes por parámetro) previenen el sobreajuste y permiten auditar cada variable sin recurrir a una caja negra.`
                      : `Score gain confirmed: logistic regression improved from ${lockedEval.bernScore.toFixed(2)} to ${lockedEval.logScore.toFixed(2)} (+${lockedEval.gain.toFixed(2)} log₁₀ likelihood), matching train score (−0.1648 vs. ${lockedEval.logPerPatient.toFixed(4)}/pt). Contrary to my overconfidence guess, it is well calibrated (average gap ${lockedEval.cal.averageGapPct.toFixed(2)} pp; only +${d10.gapPct.toFixed(1)} pp in D10: ${d10.predPct.toFixed(1)}% vs. ${d10.obsPct.toFixed(1)}%). A representative stratified split plus a compact 9-parameter model (≈296 patients/parameter) prevents overfitting and keeps every clinical weight auditable without a black box.`}
                  </p>
                </li>

                <li className="pai-verdict-item surprise">
                  <span className="pai-pill amber">
                    {isEs
                      ? 'Pilar 2 · La trampa del promedio poblacional (Bernoulli)'
                      : 'Pillar 2 · The population-average trap (Bernoulli)'}
                  </span>
                  <p>
                    {isEs
                      ? `El modelo basal Bernoulli (${(DATA.fitted.bernoulliP * 100).toFixed(1)}% fijo) parece casi perfecto en el total global (brecha marginal de ${lockedEval.cal.bernoulliOverallGapPct.toFixed(2)} pp), pero falla por ${lockedEval.cal.bernoulliSubgroupGapPct.toFixed(2)} pp al separar pacientes por riesgo real. En una consulta crónica real —donde la mayoría de los pacientes son de muy alto riesgo—, guiarse por el promedio poblacional provocaría subestimación sistemática, subtratamiento e inercia clínica.`
                      : `The constant Bernoulli baseline (${(DATA.fitted.bernoulliP * 100).toFixed(1)}%) looks nearly unbiased overall (${lockedEval.cal.bernoulliOverallGapPct.toFixed(2)} pp marginal gap), yet fails by ${lockedEval.cal.bernoulliSubgroupGapPct.toFixed(2)} pp across real clinical risk groups. In an outpatient clinic where most patients are very high risk, relying on a population average leads to systematic underestimation, undertreatment, and clinical inertia.`}
                  </p>
                </li>

                <li className="pai-verdict-item surprise">
                  <span className="pai-pill amber">
                    {isEs
                      ? 'Pilar 3 · Factores modificables y mediación del IMC (Sorpresa #2)'
                      : 'Pillar 3 · Modifiable levers & BMI mediation (Surprise #2)'}
                  </span>
                  <p>
                    {isEs
                      ? 'Esperaba que el tabaquismo fuera el peso #1. Aunque la edad (w = +0.585) domina el riesgo absoluto, entre los factores modificables la presión arterial sistólica (w = +0.321) supera al tabaquismo (w = +0.247), corrigiendo la intuición inicial. Además, el IMC (w = −0.0002) casi desaparece en el modelo multivariable no porque sea inocuo, sino porque su impacto cardiovascular actúa a través de sus mediadores (presión arterial, glucosa y colesterol) ya incluidos en el modelo.'
                      : 'I expected smoking to rank #1. While age (w = +0.585) dominates absolute risk, among modifiable levers systolic blood pressure (w = +0.321) outweighs smoking (w = +0.247), correcting my initial clinical intuition. Meanwhile, BMI (w = −0.0002) nearly vanishes in the multivariable model not because obesity is harmless, but because its cardiovascular effect flows through mediators (blood pressure, glucose, and cholesterol) already included in the model.'}
                  </p>
                </li>

                <li className="pai-verdict-item surprise">
                  <span className="pai-pill rose">
                    {isEs
                      ? 'Pilar 4 · Límites externos (¿qué me haría cambiar de opinión?)'
                      : 'Pillar 4 · External validity limits (what would change my mind?)'}
                  </span>
                  <p>
                    {isEs
                      ? 'La calibración de 2.55 pp prueba validez interna en Framingham histórico (EE. UU., era pre-estatinas), pero no validez externa en mi consulta actual en Colombia: (1) omite la función renal (TFG), un multiplicador mayor de riesgo; (2) usa colesterol total en vez de metas estrictas de LDL-C ajustadas por riesgo (<100, <70, <55 mg/dL o menos según cardiología); (3) más de la mitad de mis pacientes requieren estatinas, generando deriva de calibración; y (4) validaciones externas como PURE–Colombia (3,802 adultos, 13.2 años) confirmaron que Framingham sobreestima el riesgo (hasta 72% en hombres) y exige recalibración local.'
                      : 'An average gap of 2.55 pp proves internal validity on historical Framingham data (US, pre-statin era), not external validity in modern Colombian clinics: (1) it omits kidney function (eGFR), a major risk multiplier; (2) it uses total cholesterol rather than risk-adjusted LDL-C targets (<100, <70, <55 mg/dL or lower per cardiology); (3) over half of my chronic-care patients require statins, introducing calibration drift; and (4) external validation in PURE–Colombia (3,802 adults, 13.2-year follow-up) confirmed Framingham overestimates risk (up to 72% in men) and requires local recalibration.'}
                  </p>
                </li>
              </ul>

              <blockquote className="pai-closing-quote">
                <span className="pai-closing-quote-label">
                  {isEs ? 'Conclusión final' : 'Final takeaway'}
                </span>
                {isEs
                  ? '“Un modelo probabilístico simple y transparente puede estar bien calibrado sin ser una caja negra, pero la calibración en papel no basta: antes de llevarlo a consulta real, debemos recalibrarlo con función renal, metas de LDL y pacientes en tratamiento actual.”'
                  : '“A simple, transparent probabilistic model can be well-calibrated without being a black box—but internal calibration isn’t enough: before using it in real clinics, we must recalibrate it with kidney function, LDL targets, and patients on modern therapy.”'}
              </blockquote>
            </>
          )}
        </section>
      )}

      <footer className="pai-footer">
        <p style={{ margin: '0 0 8px' }}>
          <strong>Data:</strong> Framingham Heart Study (public educational subset originally from the National Heart,
          Lung, and Blood Institute — NHLBI), retrieved from{' '}
          <a href="https://github.com/GauravPadawe/Framingham-Heart-Study" target="_blank" rel="noopener noreferrer">
            github.com/GauravPadawe/Framingham-Heart-Study
          </a>{' '}
          (3,803 complete patient records from 4,240 raw rows; 70% train / 30% stratified locked test set).
        </p>
        <p style={{ margin: 0 }}>
          {isEs
            ? 'Aviso educativo: Esta aplicación demuestra conceptos de probabilidad y calibración (Stanford Probability for AI) usando una cohorte histórica y no debe emplearse para diagnóstico o decisiones médicas reales.'
            : 'Educational notice: This app demonstrates probability and calibration concepts (Stanford Probability for AI) on a historical cohort and must not be used for real medical diagnosis or clinical care.'}
        </p>
      </footer>
    </main>
  );
}
