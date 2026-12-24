# Pingüino Médico · Riesgo Cardiovascular a 10 Años (Stanford PAI1)

Sitio web público del proyecto final de **Stanford Probability for AI (PAI1)** conectado con el ecosistema **Pingüino Médico Crónicos**.

- 🌐 **Sitio interactivo en vivo (GitHub Pages):** https://juan2894.github.io/pinguino-medico-pai1/
- 🎓 **Certificado oficial de Stanford PAI1 (`5x8716`):** https://pai.stanford.edu/pai1/certificate/5x8716

## ¿Qué incluye este sitio?
1. **La aplicación interactiva exacta de 4 pestañas entregada en Stanford** (bilingüe Español / English, contraste WCAG AA/AAA, fuentes `≥ 16 px`):
   - **1. Hipótesis y Modelos:** hipótesis previa (*guess before looking*), historia probabilística (Bernoulli 1 parámetro vs. Regresión Logística 8 factores / 9 parámetros) y protocolo del *locked test set*.
   - **2. Entrenamiento (70%, `n = 2,662`):** curva numérica de $\log_{10}$ likelihood Bernoulli, ranking estandarizado de pesos y 9 controles interactivos en vivo.
   - **3. Simulador Clínico (*Pingüino Médico Crónicos*):** perfil interactivo con contribución individual $w_j z_j$ frente al basal Bernoulli.
   - **4. Locked Test Set (30%, `n = 1,141`):** inicia sellado y al abrirse revela ganancia de **`+25.32`** en $\log_{10}$ likelihood sin sobreajuste, diagrama de calibración real ($y = x$) con *average gap* de **`2.55 pp`** (*calibrated*) frente a **`9.98 pp`** del basal Bernoulli por deciles, incertidumbre muestral (`±3.7 pp`/decil) y los **4 pilares de conclusión clínica** (incluyendo validación externa *PURE–Colombia 2025*).
2. **Video oficial de 59 segundos** (`1280×720`, H.264 `yuv420p + faststart`, subtítulos integrados + pista WebVTT).
3. **Acceso directo al Certificado de Stanford (`5x8716`), Resumen de Fuentes (`SOURCES.md`) y Transparencia de Uso de IA (`AI-NOTES.md`)**.
4. **Metadatos Open Graph / Twitter Card** con favicon vectorial y miniatura 16:9 (`1280×720`) para vista previa al compartir en LinkedIn o WhatsApp.

## Desarrollo local
```bash
npm install
npm run dev
```

## Compilación estática (`dist/`)
```bash
npm run build
npm run preview
```

## Aviso educativo
Este proyecto demuestra conceptos de probabilidad y calibración sobre la cohorte histórica educativa del Framingham Heart Study (NHLBI). No debe utilizarse para diagnóstico ni decisiones clínicas reales sin recalibración externa local (función renal TFG, metas de LDL-C y tratamiento contemporáneo con estatinas).
