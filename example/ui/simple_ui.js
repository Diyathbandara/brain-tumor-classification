/* ── Config ──────────────────────────────────────────────────── */
const API_BASE = 'http://localhost:8000';

/* ── DOM refs ────────────────────────────────────────────────── */
const dropZone        = document.getElementById('dropZone');
const fileInput       = document.getElementById('fileInput');
const previewWrap     = document.getElementById('previewWrap');
const previewImg      = document.getElementById('previewImg');
const previewLabel    = document.getElementById('previewLabel');
const classifyBtn     = document.getElementById('classifyBtn');
const uploadError     = document.getElementById('uploadError');

const resultPlaceholder = document.getElementById('resultPlaceholder');
const resultPanel       = document.getElementById('resultPanel');
const predictionBadge   = document.getElementById('predictionBadge');
const confidenceText    = document.getElementById('confidenceText');
const scoresContainer   = document.getElementById('scoresContainer');
const metaRow           = document.getElementById('metaRow');
const heatmapImg        = document.getElementById('heatmapImg');
const heatmapWrap       = document.getElementById('heatmapWrap');
const resultOriginalImg = document.getElementById('resultOriginalImg');

const tabOriginal = document.getElementById('tabOriginal');
const tabHeatmap  = document.getElementById('tabHeatmap');
const imgOriginal = document.getElementById('imgOriginal');

const explainSection = document.getElementById('explainSection');
const explainBtn     = document.getElementById('explainBtn');
const explainBody    = document.getElementById('explainBody');

const healthDot   = document.getElementById('healthDot');
const healthLabel = document.getElementById('healthLabel');
const samplesGrid = document.getElementById('samplesGrid');

/* ── State ───────────────────────────────────────────────────── */
let selectedFile    = null;
let lastPrediction  = null;
let lastConfidence  = null;

/* ── Class metadata ──────────────────────────────────────────── */
const CLASS_META = {
  glioma:     { emoji: '🔴', label: 'Glioma',      desc: 'Malignant — glial cell origin' },
  meningioma: { emoji: '🟡', label: 'Meningioma',  desc: 'Usually benign — meninges origin' },
  pituitary:  { emoji: '🔵', label: 'Pituitary',   desc: 'Usually benign — pituitary adenoma' },
  no_tumour:  { emoji: '🟢', label: 'No Tumour',   desc: 'Healthy brain tissue detected' },
};

/* ══════════════════════════════════════════════════════════════
   Health check
   ══════════════════════════════════════════════════════════════ */
async function checkHealth() {
  try {
    const res  = await fetch(`${API_BASE}/health`);
    const data = await res.json();
    if (data.status === 'ok' && data.model_loaded) {
      healthDot.className   = 'health-dot ok';
      healthLabel.textContent = `API online · ${data.model_arch}`;
    } else {
      healthDot.className   = 'health-dot fail';
      healthLabel.textContent = 'Model not loaded';
    }
  } catch {
    healthDot.className   = 'health-dot fail';
    healthLabel.textContent = 'API offline';
  }
}

/* ══════════════════════════════════════════════════════════════
   Sample images
   ══════════════════════════════════════════════════════════════ */
async function loadSamples() {
  try {
    const res  = await fetch(`${API_BASE}/samples`);
    const data = await res.json();
    samplesGrid.innerHTML = '';
    data.samples.forEach(s => {
      const card = document.createElement('div');
      card.className = 'sample-card';
      card.title = `Try ${s.class} sample`;

      const meta   = CLASS_META[s.class] ?? {};
      const imgSrc = `${API_BASE}/samples/${s.filename}`;

      card.innerHTML = `
        <img src="${imgSrc}" alt="${s.class}" loading="lazy"
             onerror="this.style.display='none'"/>
        <div class="sample-card-label">${meta.emoji ?? ''} ${(meta.label ?? s.class).replace('_', ' ')}</div>
      `;
      card.addEventListener('click', () => loadSampleFile(imgSrc, s.class, s.filename));
      samplesGrid.appendChild(card);
    });
  } catch {
    samplesGrid.innerHTML = '<p style="color:var(--muted);font-size:0.82rem">Could not load sample images.</p>';
  }
}

/* Fetch a sample image as a File object and treat it like a manual upload */
async function loadSampleFile(url, cls, filename) {
  try {
    const res  = await fetch(url);
    const blob = await res.blob();
    const file = new File([blob], filename, { type: blob.type });
    setFile(file);
  } catch {
    showError('Could not load sample image — ensure the API is running.');
  }
}

/* ══════════════════════════════════════════════════════════════
   File handling
   ══════════════════════════════════════════════════════════════ */
function setFile(file) {
  selectedFile = file;
  hideError();
  resetResults();

  // Preview
  const url = URL.createObjectURL(file);
  previewImg.src       = url;
  previewLabel.textContent = `${file.name} — ${formatBytes(file.size)}`;
  previewWrap.classList.add('show');

  // Mirror to results panel original tab
  resultOriginalImg.src = url;

  classifyBtn.disabled = false;
}

function formatBytes(b) {
  if (b < 1024)       return `${b} B`;
  if (b < 1048576)    return `${(b/1024).toFixed(1)} KB`;
  return `${(b/1048576).toFixed(1)} MB`;
}

/* ── Drag-and-drop ───────────────────────────────────────────── */
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
['dragleave', 'dragend'].forEach(ev => dropZone.addEventListener(ev, () => dropZone.classList.remove('dragover')));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const f = e.dataTransfer.files?.[0];
  if (f) validateAndSet(f);
});
fileInput.addEventListener('change', () => {
  if (fileInput.files?.[0]) validateAndSet(fileInput.files[0]);
});

const ALLOWED_TYPES = ['image/jpeg', 'image/png'];
const ALLOWED_EXTS  = ['.jpg', '.jpeg', '.png', '.dcm'];
const MAX_SIZE      = 10 * 1024 * 1024;

function validateAndSet(file) {
  const ext = '.' + (file.name.split('.').pop() ?? '').toLowerCase();
  if (!ALLOWED_EXTS.includes(ext)) {
    showError(`Unsupported file type "${ext}". Please upload JPEG, PNG, or DICOM.`);
    return;
  }
  if (file.size > MAX_SIZE) {
    showError(`File too large (${formatBytes(file.size)}). Maximum 10 MB.`);
    return;
  }
  setFile(file);
}

/* ══════════════════════════════════════════════════════════════
   Classify
   ══════════════════════════════════════════════════════════════ */
classifyBtn.addEventListener('click', classify);

async function classify() {
  if (!selectedFile) return;

  setLoading(true);
  hideError();

  const form = new FormData();
  form.append('file', selectedFile);

  try {
    const res = await fetch(`${API_BASE}/classify`, { method: 'POST', body: form });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail ?? `Server error ${res.status}`);
    }

    const data = await res.json();
    renderResults(data);
  } catch (e) {
    showError(e.message ?? 'Classification failed. Check the API is running.');
  } finally {
    setLoading(false);
  }
}

function setLoading(on) {
  if (on) {
    classifyBtn.disabled = true;
    classifyBtn.innerHTML = '<span class="spinner"></span> Classifying…';
  } else {
    classifyBtn.disabled = false;
    classifyBtn.innerHTML = 'Classify Image';
  }
}

/* ══════════════════════════════════════════════════════════════
   Render results
   ══════════════════════════════════════════════════════════════ */
const SCORE_COLOURS = {
  glioma:     '#f87171',
  meningioma: '#fbbf24',
  pituitary:  '#60a5fa',
  no_tumour:  '#4ade80',
};

function renderResults(data) {
  lastPrediction = data.prediction;
  lastConfidence = data.confidence;

  /* Show panel, hide placeholder */
  resultPlaceholder.style.display = 'none';
  resultPanel.style.display       = 'block';

  /* Prediction badge */
  const meta = CLASS_META[data.prediction] ?? { emoji: '❓', label: data.prediction };
  predictionBadge.textContent  = `${meta.emoji}  ${meta.label}`;
  predictionBadge.className    = `prediction-badge ${data.prediction}`;

  /* Confidence */
  const pct = Math.round(data.confidence * 100);
  confidenceText.textContent = `${pct}% confidence`;

  /* Score bars */
  scoresContainer.innerHTML = '';
  const sorted = Object.entries(data.all_scores).sort((a, b) => b[1] - a[1]);
  sorted.forEach(([cls, score]) => {
    const isTop  = cls === data.prediction;
    const colour = SCORE_COLOURS[cls] ?? 'var(--accent)';
    const pctVal = (score * 100).toFixed(1);
    const label  = (CLASS_META[cls]?.label ?? cls).replace('_', ' ');

    const row = document.createElement('div');
    row.className = 'score-row';
    row.innerHTML = `
      <span class="score-label" title="${label}">${label}</span>
      <div class="score-bar-bg">
        <div class="score-bar-fill${isTop ? ' top' : ''}"
             style="width:0%; background:${isTop ? '' : colour}"
             data-target="${score * 100}"></div>
      </div>
      <span class="score-pct">${pctVal}%</span>
    `;
    scoresContainer.appendChild(row);
  });

  /* Animate bars on next frame */
  requestAnimationFrame(() => {
    scoresContainer.querySelectorAll('.score-bar-fill').forEach(el => {
      el.style.width = el.dataset.target + '%';
    });
  });

  /* Meta chips */
  metaRow.innerHTML = `
    <span class="meta-chip">${data.is_tumour ? '⚠️ Tumour detected' : '✅ No tumour'}</span>
    <span class="meta-chip">⏱ ${data.processing_time_ms} ms</span>
    <span class="meta-chip">${meta.desc ?? ''}</span>
  `;

  /* Heatmap */
  heatmapImg.src = `data:image/png;base64,${data.heatmap_base64}`;
  heatmapWrap.classList.add('show');

  /* Switch to heatmap tab automatically */
  activateTab('heatmap');

  /* Show explain section */
  explainSection.style.display = 'block';
  explainBody.classList.remove('show');
  explainBody.innerHTML = '';
  explainBtn.disabled   = false;
  explainBtn.innerHTML  = 'Generate AI Explanation';
}

/* ── Tabs ────────────────────────────────────────────────────── */
function activateTab(name) {
  if (name === 'heatmap') {
    tabHeatmap.classList.add('active');
    tabOriginal.classList.remove('active');
    heatmapWrap.classList.add('show');
    imgOriginal.classList.remove('show');
  } else {
    tabOriginal.classList.add('active');
    tabHeatmap.classList.remove('active');
    imgOriginal.classList.add('show');
    heatmapWrap.classList.remove('show');
  }
}

tabOriginal.addEventListener('click', () => activateTab('original'));
tabHeatmap.addEventListener('click',  () => activateTab('heatmap'));

/* ══════════════════════════════════════════════════════════════
   Explain (RAG)
   ══════════════════════════════════════════════════════════════ */
explainBtn.addEventListener('click', async () => {
  if (!lastPrediction) return;

  explainBtn.disabled  = true;
  explainBtn.innerHTML = '<span class="spinner"></span> Generating explanation…';

  try {
    const res = await fetch(`${API_BASE}/explain`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ prediction: lastPrediction, confidence: lastConfidence }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail ?? `Server error ${res.status}`);
    }

    const data = await res.json();
    renderExplanation(data);
  } catch (e) {
    explainBody.innerHTML = `<span style="color:var(--danger)">${e.message}</span>`;
    explainBody.classList.add('show');
    explainBtn.disabled  = false;
    explainBtn.innerHTML = 'Retry Explanation';
  }
});

function renderExplanation(data) {
  let html = `<p>${escapeHtml(data.explanation).replace(/\n/g, '</p><p style="margin-top:0.5rem">')}</p>`;

  if (data.sources?.length) {
    html += `<div class="sources">`;
    data.sources.forEach(s => {
      const title = s.title ?? 'Source';
      const year  = s.year  ? ` (${s.year})` : '';
      html += `<span class="source-chip">📄 ${escapeHtml(title)}${year}</span>`;
    });
    html += `</div>`;
  }

  if (data.disclaimer) {
    html += `<div class="disclaimer">${escapeHtml(data.disclaimer)}</div>`;
  }

  explainBody.innerHTML = html;
  explainBody.classList.add('show');
  explainBtn.disabled  = false;
  explainBtn.innerHTML = '↻ Regenerate Explanation';
}

/* ══════════════════════════════════════════════════════════════
   Helpers
   ══════════════════════════════════════════════════════════════ */
function showError(msg) {
  uploadError.textContent = msg;
  uploadError.classList.add('show');
}

function hideError() {
  uploadError.classList.remove('show');
}

function resetResults() {
  resultPlaceholder.style.display = 'flex';
  resultPanel.style.display       = 'none';
  explainSection.style.display    = 'none';
  explainBody.classList.remove('show');
  heatmapWrap.classList.remove('show');
  lastPrediction = null;
  lastConfidence = null;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ══════════════════════════════════════════════════════════════
   Init
   ══════════════════════════════════════════════════════════════ */
checkHealth();
loadSamples();
setInterval(checkHealth, 30_000);   // refresh health every 30s
