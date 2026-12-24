import { useEffect, useState } from 'react';
import {
  FaArrowUp,
  FaAward,
  FaBookOpen,
  FaCheckCircle,
  FaDownload,
  FaExternalLinkAlt,
  FaFilm,
  FaRobot,
} from 'react-icons/fa';
import App from './stanford-app/App';
import './ShowcaseWrapper.css';

type Lang = 'es' | 'en';

const CERTIFICATE_URL = 'https://pai.stanford.edu/pai1/certificate/5x8716';
const LIVE_SITE_URL = 'https://juan2894.github.io/pinguino-medico-pai1/';

function getInitialLang(): Lang {
  if (typeof window === 'undefined') return 'es';
  const param = new URLSearchParams(window.location.search).get('lang');
  if (param === 'en' || param === 'es') return param;
  return 'es';
}

export default function ShowcaseWrapper() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const isEs = lang === 'es';

  useEffect(() => {
    document.documentElement.lang = isEs ? 'es' : 'en';
    document.title = isEs
      ? 'Pingüino Médico · Riesgo Cardiovascular a 10 Años (Stanford PAI1)'
      : 'Pingüino Médico · 10-Year Cardiovascular Risk (Stanford PAI1)';
  }, [isEs]);

  const handleLangChange = (next: Lang) => {
    setLang(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history errors on file:// previews
    }
  };

  return (
    <div id="top" className="pm-web-root">
      {/* Compact top bar linking directly to the 59s video, Stanford certificate, and sources */}
      <div className="pm-web-topbar-wrap">
        <div
          className="pm-web-topbar"
          role="region"
          aria-label={isEs ? 'Accesos rápidos del proyecto y certificado' : 'Project showcase and certificate links'}
        >
          <div className="pm-web-topbar-info">
            <span className="pm-web-star-pill">
              <FaAward aria-hidden="true" />
              {isEs ? 'Proyecto Final · Stanford PAI1' : 'Final Project · Stanford PAI1'}
            </span>
            <span className="pm-web-topbar-note">
              {isEs
                ? 'App interactiva exacta entregada en Stanford + video de 59 s y fuentes'
                : 'Exact interactive app submitted to Stanford + 59s video & sources'}
            </span>
          </div>

          <div className="pm-web-topbar-actions">
            <a href="#showcase-video" className="pm-web-link-btn">
              <FaFilm aria-hidden="true" />
              {isEs ? 'Video (59 s)' : '59s Video'}
            </a>
            <a
              href={CERTIFICATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="pm-web-link-btn primary"
            >
              <FaAward aria-hidden="true" />
              {isEs ? 'Certificado Stanford' : 'Stanford Certificate'}
              <FaExternalLinkAlt aria-hidden="true" className="pm-web-ext-icon" />
            </a>
            <a href="#showcase-sources" className="pm-web-link-btn">
              <FaBookOpen aria-hidden="true" />
              {isEs ? 'Fuentes e IA' : 'Sources & AI'}
            </a>
          </div>
        </div>
      </div>

      {/* Exact 4-tab Stanford Probability for AI interactive app */}
      <App lang={lang} onLangChange={handleLangChange} />

      {/* Integrated 59s Video Showcase + Stanford Certificate + Sources & AI Transparency */}
      <div className="pm-web-extra">
        <section id="showcase-video" className="pai-card pm-web-section" aria-labelledby="showcase-video-heading">
          <div className="pm-web-section-head">
            <h2 id="showcase-video-heading">
              <FaFilm aria-hidden="true" />
              {isEs
                ? 'Video oficial de presentación (59 segundos)'
                : 'Official 59-Second Presentation Video'}
            </h2>
            <div className="pm-web-chips">
              <span className="pm-web-chip">59 s · 1280×720 H.264</span>
              <span className="pm-web-chip">
                {isEs ? 'Audio y subtítulos en inglés (formato Stanford)' : 'English narration & burned-in captions'}
              </span>
            </div>
          </div>

          <p>
            {isEs
              ? 'Recorrido de 59 segundos presentado en Stanford Probability for AI (PAI1): plantea la pregunta clínica, compara el modelo basal Bernoulli frente a la regresión logística de 8 factores y abre el locked test set de 1,141 pacientes en vivo.'
              : 'The 59-second walkthrough submitted to Stanford Probability for AI (PAI1): frames the clinical question, compares the Bernoulli baseline against 8-factor logistic regression, and reveals the 1,141-patient locked test set live.'}
          </p>

          <div className="pm-web-video-frame">
            <video
              controls
              playsInline
              preload="metadata"
              poster={isEs ? './og-thumbnail-es.png' : './og-thumbnail-en.png'}
              aria-label={
                isEs
                  ? 'Video de presentación de 59 segundos del proyecto Pingüino Médico para Stanford Probability for AI'
                  : '59-second presentation video of the Pingüino Médico final project for Stanford Probability for AI'
              }
            >
              <source src="./pinguino-medico-pai1-en-final.mp4" type="video/mp4" />
              <track
                kind="captions"
                src="./pinguino-medico-pai1-en-final.vtt"
                srcLang="en"
                label="English captions"
              />
              {isEs
                ? 'Tu navegador no soporta reproducción HTML5 de video MP4.'
                : 'Your browser does not support HTML5 MP4 video playback.'}
            </video>
          </div>

          <div className="pm-web-video-links">
            <a
              href="./pinguino-medico-pai1-en-final.mp4"
              download="pinguino-medico-pai1-en-final.mp4"
              className="pm-web-link-btn"
            >
              <FaDownload aria-hidden="true" />
              {isEs ? 'Descargar video MP4 (5.9 MB)' : 'Download MP4 video (5.9 MB)'}
            </a>
            <a href="./og-thumbnail-en.png" target="_blank" rel="noopener noreferrer" className="pm-web-link-btn">
              {isEs ? 'Miniatura 16:9 (EN)' : '16:9 Thumbnail (EN)'}
              <FaExternalLinkAlt aria-hidden="true" className="pm-web-ext-icon" />
            </a>
            <a href="./og-thumbnail-es.png" target="_blank" rel="noopener noreferrer" className="pm-web-link-btn">
              {isEs ? 'Miniatura 16:9 (ES)' : '16:9 Thumbnail (ES)'}
              <FaExternalLinkAlt aria-hidden="true" className="pm-web-ext-icon" />
            </a>
          </div>
        </section>

        <section id="showcase-sources" className="pai-card pm-web-section" aria-labelledby="showcase-sources-heading">
          <h2 id="showcase-sources-heading">
            <FaBookOpen aria-hidden="true" />
            {isEs
              ? 'Certificado de Stanford, Resumen de Fuentes y Transparencia IA'
              : 'Stanford Certificate, Sources Summary & AI Transparency'}
          </h2>

          {/* Certificate verification highlight */}
          <div className="pm-web-cert-box">
            <div className="pm-web-cert-text">
              <h3>
                <FaAward aria-hidden="true" />{' '}
                {isEs
                  ? 'Certificado oficial — Stanford Probability for AI (PAI1)'
                  : 'Official Certificate — Stanford Probability for AI (PAI1)'}
              </h3>
              <p>
                {isEs
                  ? 'Este sitio web aloja de forma pública e interactiva el proyecto final entregado y verificado en Stanford PAI1 (ID de certificado: 5x8716), con la misma carpeta app/ aprobada por el validador oficial del curso.'
                  : 'This public web page hosts the interactive final project submitted and verified for Stanford PAI1 (Certificate ID: 5x8716), preserving the exact 4-tab React application passed by the course checker.'}
              </p>
              <p className="pm-web-cert-url">
                <strong>{isEs ? 'Enlace de verificación:' : 'Verification link:'}</strong>{' '}
                <a href={CERTIFICATE_URL} target="_blank" rel="noopener noreferrer">
                  {CERTIFICATE_URL}
                </a>
              </p>
            </div>
            <a
              href={CERTIFICATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="pai-btn pm-web-cert-cta"
            >
              <FaAward aria-hidden="true" />
              {isEs ? 'Abrir certificado en Stanford' : 'Open Stanford Certificate'}
              <FaExternalLinkAlt aria-hidden="true" className="pm-web-ext-icon" />
            </a>
          </div>

          {/* Sources table from SOURCES.md */}
          <h3>
            <FaCheckCircle aria-hidden="true" />{' '}
            {isEs ? 'Fuentes de datos y evidencia externa citadas (SOURCES.md)' : 'Cited Data Sources & External Evidence (SOURCES.md)'}
          </h3>
          <div className="pai-table-wrap">
            <table className="pai-table">
              <thead>
                <tr>
                  <th>{isEs ? 'Fuente / Dataset' : 'Source / Dataset'}</th>
                  <th>{isEs ? 'Origen y enlaces verificables' : 'Origin & verifiable links'}</th>
                  <th>{isEs ? 'Uso y licencia' : 'Usage & license'}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Framingham Heart Study</strong>
                    <br />
                    {isEs
                      ? '3,803 registros completos (de 4,240 filas crudas); división estratificada 70% entrenamiento (2,662) / 30% locked test set (1,141), semilla 20261129.'
                      : '3,803 complete patient records (of 4,240 raw rows); stratified 70% train (2,662) / 30% locked test set (1,141), seed 20261129.'}
                  </td>
                  <td>
                    {isEs ? 'Subconjunto educativo público del ' : 'Public teaching subset originally from '}
                    <a
                      href="https://biolincc.nhlbi.nih.gov/studies/framcohort/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      NHLBI / BioLINCC
                    </a>
                    {isEs ? ', obtenido del espejo público en GitHub: ' : ', downloaded from public GitHub mirror: '}
                    <a
                      href="https://github.com/GauravPadawe/Framingham-Heart-Study"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      GauravPadawe/Framingham-Heart-Study
                    </a>
                    .
                  </td>
                  <td>
                    {isEs
                      ? 'Uso estrictamente educativo y académico (no apto para uso comercial ni diagnóstico clínico directo).'
                      : 'Educational and academic research use only (not for commercial or direct clinical diagnostic use).'}
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>PURE–Colombia (2025)</strong>
                    <br />
                    {isEs
                      ? 'Validación externa y comparación de 6 modelos de riesgo cardiovascular en 3,802 adultos colombianos (40–69 años, seguimiento medio de 13.2 años).'
                      : 'External validation and comparison of six cardiovascular risk prediction models in 3,802 Colombian adults (aged 40–69, mean 13.2-year follow-up).'}
                  </td>
                  <td>
                    <em>European Journal of Preventive Cardiology</em> (May 2025) ·{' '}
                    <a href="https://pubmed.ncbi.nlm.nih.gov/39041366/" target="_blank" rel="noopener noreferrer">
                      PubMed (PMID: 39041366)
                    </a>{' '}
                    ·{' '}
                    <a
                      href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12066169/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      PMC12066169
                    </a>{' '}
                    ·{' '}
                    <a href="https://doi.org/10.1093/eurjpc/zwae242" target="_blank" rel="noopener noreferrer">
                      DOI: 10.1093/eurjpc/zwae242
                    </a>
                  </td>
                  <td>
                    {isEs
                      ? 'Investigación académica publicada; citada únicamente para discutir validez externa y necesidad de recalibración local (no usada en el entrenamiento).'
                      : 'Published academic research; cited strictly in the external validity discussion (not used in model fitting).'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* AI transparency disclosure from AI-NOTES.md */}
          <div className="pm-web-ai-box">
            <h3>
              <FaRobot aria-hidden="true" />{' '}
              {isEs ? 'Transparencia de uso de IA (Política de Stanford PAI1)' : 'AI Usage Disclosure (Stanford PAI1 Policy)'}
            </h3>
            <p>
              <strong>{isEs ? 'Herramientas usadas: ' : 'AI tools used: '}</strong>
              {isEs
                ? 'Google Antigravity (agente de código), Google Gemini (reflexión clínica guiada), Microsoft Clipchamp (grabación de pantalla y narración Texto a Voz en inglés) y OpenAI Whisper local + FFmpeg (alineación exacta de subtítulos y exportación a 59.0 s).'
                : 'Google Antigravity (coding agent), Google Gemini (guided clinical reflection), Microsoft Clipchamp (screen recording and English Text-to-Speech narration), and local OpenAI Whisper + FFmpeg (caption timestamp alignment and 59.0s MP4 encoding).'}
            </p>
            <p>
              <strong>{isEs ? 'Apoyo técnico de IA: ' : 'What AI helped with: '}</strong>
              {isEs
                ? 'Limpieza determinista del dataset público Framingham, división estratificada 70/30, ajuste MLE por Newton-Raphson, implementación React/Recharts con accesibilidad WCAG AA/AAA, exportación de miniaturas 16:9 a partir del logo original, auditoría contra tools/check.mjs, cronometraje del guion y empaquetado web para GitHub Pages.'
                : 'Deterministic cleaning of the public Framingham dataset, stratified 70/30 splitting, Newton-Raphson MLE fitting, interactive React/Recharts implementation with WCAG AA/AAA contrast, 16:9 PNG thumbnail rendering from the original SVG logo, Stanford rule verification (tools/check.mjs), script timing, and static GitHub Pages packaging.'}
            </p>
            <p style={{ marginBottom: 0 }}>
              <strong>{isEs ? 'Autoría y decisiones propias: ' : 'Author’s own work and decisions: '}</strong>
              {isEs
                ? 'Formulación de la pregunta clínica conectada con consulta crónica ambulatoria (Pingüino Médico), elección del dataset Framingham, selección de los 8 factores clínicos (9 parámetros), registro de la hipótesis previa antes de ver los datos, protocolo del locked test set 70/30, identidad visual y logotipo original de Pingüino Médico, autoría de los 4 pilares de conclusión clínica (calibración interna, subestimación del basal Bernoulli en consulta de alto riesgo, presión sistólica vs. tabaquismo y mediación del IMC, y límites externos respecto a función renal TFG, metas de LDL-C y uso de estatinas) y grabación/revisión final.'
                : 'Defining the clinical research question connected to outpatient chronic care (Pingüino Médico), choosing Framingham, selecting the 8 clinical risk factors (9 parameters), recording the prior guess before looking, choosing the 70/30 locked test split, providing the original Pingüino Médico logo and palette, authoring the 4 clinical conclusions (internal calibration via compact model, Bernoulli underestimation in high-risk clinics, systolic BP vs. smoking and BMI mediation, and external validity limits around kidney function/eGFR, risk-adjusted LDL targets, and statin therapy), and recording/reviewing the final submission.'}
            </p>
          </div>

          <div className="pm-web-bottom-row">
            <span className="pai-muted">
              {isEs ? 'URL pública permanente: ' : 'Permanent public URL: '}
              <a href={LIVE_SITE_URL} className="pm-web-inline-link">
                {LIVE_SITE_URL}
              </a>
            </span>
            <a href="#top" className="pm-web-link-btn">
              <FaArrowUp aria-hidden="true" />
              {isEs ? 'Volver arriba' : 'Back to top'}
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
