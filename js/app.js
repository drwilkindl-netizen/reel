// Main application controller for reel — Instagram Reel Creator Studio

import {
  PALETTES,
  CAPTION_STYLES,
  TONES,
  MUSIC_MOODS,
  QUICK_TOPICS,
} from './palettes.js';
import { generateLocalReel, generateGeminiReel } from './generator.js';
import { ReelCanvasRenderer } from './renderer.js';
import { ReelAudioEngine } from './audio.js';
import { exportCoverPng, exportReelVideo } from './exporter.js';
import {
  loadSettings,
  saveSettings,
  loadHistory,
  saveReelToHistory,
  deleteReelFromHistory,
} from './storage.js';

// Fallback for light-dismiss on <dialog closedby="any"> where unsupported (e.g. Safari)
function installDialogClosedByFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) dialog.close();
    });
  }
}

// State
const settings = loadSettings();
const canvas = document.getElementById('reel-canvas');
const renderer = new ReelCanvasRenderer(canvas);
const audioEngine = new ReelAudioEngine();
const imageCache = new Map(); // sceneId -> HTMLImageElement

let currentReel = null;
let isPlaying = false;
let currentTimeSec = 0.85;
let lastFrameMs = 0;
let rafId = 0;
let lastSpokenSceneId = null;
let voiceoverEnabled = false;
let exportAbortController = null;
let lastExportUrl = null;
let toastTimer = null;

// DOM refs
const els = {
  topicInput: document.getElementById('topic-input'),
  topicCounter: document.getElementById('topic-counter'),
  quickTopics: document.getElementById('quick-topics'),
  generateBtn: document.getElementById('generate-btn'),
  generateBtnLabel: document.getElementById('generate-btn-label'),
  durationSeg: document.getElementById('duration-segmented'),
  toneSelect: document.getElementById('tone-select'),
  captionStyleSelect: document.getElementById('caption-style-select'),
  paletteGrid: document.getElementById('palette-grid'),
  musicSelect: document.getElementById('music-select'),
  handleInput: document.getElementById('handle-input'),
  voiceoverToggle: document.getElementById('voiceover-toggle'),
  engineStatus: document.getElementById('engine-status'),
  engineStatusLabel: document.getElementById('engine-status-label'),

  previewFrame: document.getElementById('preview-frame'),
  stagePlayPill: document.getElementById('stage-play-pill'),
  stagePillIcon: document.getElementById('stage-pill-icon'),
  igSafeOverlay: document.getElementById('ig-safe-overlay'),
  igSafeHandle: document.getElementById('ig-safe-handle'),
  igSafeCaption: document.getElementById('ig-safe-caption'),
  sceneDots: document.getElementById('scene-dots'),
  scrubber: document.getElementById('timeline-scrubber'),
  timecodeDisplay: document.getElementById('timecode-display'),
  playToggleBtn: document.getElementById('play-toggle-btn'),
  playIcon: document.getElementById('play-icon'),
  restartBtn: document.getElementById('restart-btn'),
  muteToggleBtn: document.getElementById('mute-toggle-btn'),
  muteIcon: document.getElementById('mute-icon'),
  safeZoneBtn: document.getElementById('safe-zone-btn'),
  exportVideoBtn: document.getElementById('export-video-btn'),
  exportCoverBtn: document.getElementById('export-cover-btn'),

  tabScenes: document.getElementById('tab-scenes'),
  tabCopy: document.getElementById('tab-copy'),
  panelScenes: document.getElementById('panel-scenes'),
  panelCopy: document.getElementById('panel-copy'),
  sceneList: document.getElementById('scene-list'),
  addSceneBtn: document.getElementById('add-scene-btn'),
  igCaptionBox: document.getElementById('ig-caption-box'),
  hashtagsPreview: document.getElementById('hashtags-preview'),
  hookAltList: document.getElementById('hook-alt-list'),
  copyCaptionBtn: document.getElementById('copy-caption-btn'),
  copyScriptBtn: document.getElementById('copy-script-btn'),

  historyDialog: document.getElementById('history-dialog'),
  historyList: document.getElementById('history-list'),
  openHistoryBtn: document.getElementById('open-history-btn'),

  aiDialog: document.getElementById('ai-dialog'),
  aiForm: document.getElementById('ai-settings-form'),
  aiCloseX: document.getElementById('ai-close-x'),
  geminiKeyInput: document.getElementById('gemini-key-input'),
  geminiModelInput: document.getElementById('gemini-model-input'),
  clearAiBtn: document.getElementById('clear-ai-btn'),

  exportDialog: document.getElementById('export-dialog'),
  exportStatusText: document.getElementById('export-status-text'),
  exportProgressbar: document.getElementById('export-progressbar'),
  exportProgressFill: document.getElementById('export-progress-fill'),
  exportResultBox: document.getElementById('export-result-box'),
  exportPreviewVideo: document.getElementById('export-preview-video'),
  exportFileMeta: document.getElementById('export-file-meta'),
  exportErrorBox: document.getElementById('export-error-box'),
  exportCancelBtn: document.getElementById('export-cancel-btn'),
  exportCancelX: document.getElementById('export-cancel-x'),
  exportDownloadLink: document.getElementById('export-download-link'),

  toast: document.getElementById('toast'),
};

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.setAttribute('data-open', 'true');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.setAttribute('data-open', 'false');
  }, 2400);
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function updateEngineBadge() {
  const hasGemini = Boolean(settings.geminiApiKey && settings.geminiApiKey.trim());
  els.engineStatus.dataset.mode = hasGemini ? 'gemini' : 'local';
  els.engineStatusLabel.textContent = hasGemini ? 'Gemini IA' : 'Motor rápido';
}

function populateSelectsAndSwatches() {
  // Tones
  for (const t of TONES) {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    els.toneSelect.appendChild(opt);
  }

  // Caption styles
  for (const s of CAPTION_STYLES) {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.name;
    els.captionStyleSelect.appendChild(opt);
  }

  // Music moods
  for (const m of MUSIC_MOODS) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.name;
    els.musicSelect.appendChild(opt);
  }

  // Quick topic chips
  for (const topic of QUICK_TOPICS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.textContent = topic;
    btn.addEventListener('click', () => {
      els.topicInput.value = topic;
      updateTopicCounter();
      handleGenerateReel();
    });
    els.quickTopics.appendChild(btn);
  }

  // Palette swatches
  for (const p of Object.values(PALETTES)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch-btn';
    btn.dataset.palette = p.id;
    btn.setAttribute('aria-pressed', p.id === 'coral' ? 'true' : 'false');
    btn.setAttribute('aria-label', `Paleta ${p.name}`);

    const dot = document.createElement('span');
    dot.className = 'swatch-dot';
    dot.style.background = p.swatch;

    const label = document.createElement('span');
    label.textContent = p.name;

    btn.append(dot, label);
    btn.addEventListener('click', () => {
      setPalette(p.id);
    });
    els.paletteGrid.appendChild(btn);
  }

  els.handleInput.value = settings.handle || '@tu_cuenta';
  updateTopicCounter();
  updateEngineBadge();
}

function updateTopicCounter() {
  els.topicCounter.textContent = `${els.topicInput.value.length} / 120`;
}

function getSelectedDuration() {
  const active = els.durationSeg.querySelector('button[aria-pressed="true"]');
  return active ? Number(active.dataset.duration) : 30;
}

function setSelectedDuration(sec) {
  for (const btn of els.durationSeg.querySelectorAll('button')) {
    btn.setAttribute('aria-pressed', Number(btn.dataset.duration) === sec ? 'true' : 'false');
  }
}

function setPalette(paletteId) {
  if (currentReel) {
    currentReel.paletteId = paletteId;
    saveReelToHistory(currentReel);
  }
  for (const btn of els.paletteGrid.querySelectorAll('.swatch-btn')) {
    btn.setAttribute('aria-pressed', btn.dataset.palette === paletteId ? 'true' : 'false');
  }
  renderFrame();
}

function renderFrame() {
  if (!currentReel) return;
  const info = renderer.render(currentReel, currentTimeSec, imageCache);
  const total = info.total;
  els.scrubber.max = String(total);
  els.scrubber.value = String(Math.min(currentTimeSec, total));
  els.timecodeDisplay.textContent = `${formatTime(currentTimeSec)} / ${formatTime(total)}`;

  // Highlight active scene card & dot
  for (const dot of els.sceneDots.querySelectorAll('.scene-dot-btn')) {
    dot.setAttribute('aria-current', Number(dot.dataset.index) === info.index ? 'true' : 'false');
  }
  for (const card of els.sceneList.querySelectorAll('.scene-card')) {
    card.dataset.active = String(Number(card.dataset.index) === info.index);
  }

  // Trigger voiceover on scene change during playback
  if (isPlaying && voiceoverEnabled && info.scene && info.scene.id !== lastSpokenSceneId) {
    lastSpokenSceneId = info.scene.id;
    audioEngine.speakScene(`${info.scene.headline}. ${info.scene.subtext}`, true);
  }
}

function getSceneStartTime(index) {
  if (!currentReel) return 0;
  let sum = 0;
  for (let i = 0; i < index; i += 1) {
    sum += Math.max(1, Number(currentReel.scenes[i]?.duration) || 4);
  }
  return sum;
}

function jumpToScene(index) {
  currentTimeSec = getSceneStartTime(index) + 0.35;
  lastSpokenSceneId = null;
  renderFrame();
}

function renderSceneDots() {
  els.sceneDots.replaceChildren();
  if (!currentReel) return;
  currentReel.scenes.forEach((scene, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scene-dot-btn';
    btn.dataset.index = String(idx);
    btn.setAttribute('aria-label', `Ir a escena ${idx + 1}: ${scene.role}`);
    btn.style.flexGrow = String(Math.max(1, Number(scene.duration) || 4));
    btn.addEventListener('click', () => jumpToScene(idx));
    els.sceneDots.appendChild(btn);
  });
}

function renderSceneEditor() {
  els.sceneList.replaceChildren();
  if (!currentReel) return;

  currentReel.scenes.forEach((scene, idx) => {
    const card = document.createElement('article');
    card.className = 'scene-card';
    card.dataset.index = String(idx);

    // Header row
    const head = document.createElement('div');
    head.className = 'scene-card-head';

    const badgeBtn = document.createElement('button');
    badgeBtn.type = 'button';
    badgeBtn.className = 'scene-badge-btn';
    badgeBtn.textContent = `0${idx + 1} · ${scene.role}`;
    badgeBtn.title = 'Saltar vista previa a esta escena';
    badgeBtn.addEventListener('click', () => jumpToScene(idx));

    const actions = document.createElement('div');
    actions.className = 'scene-actions';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'btn btn-ghost btn-icon-sm';
    upBtn.textContent = '↑';
    upBtn.disabled = idx === 0;
    upBtn.setAttribute('aria-label', `Subir escena ${idx + 1}`);
    upBtn.addEventListener('click', () => moveScene(idx, -1));

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'btn btn-ghost btn-icon-sm';
    downBtn.textContent = '↓';
    downBtn.disabled = idx === currentReel.scenes.length - 1;
    downBtn.setAttribute('aria-label', `Bajar escena ${idx + 1}`);
    downBtn.addEventListener('click', () => moveScene(idx, 1));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-ghost btn-icon-sm';
    delBtn.textContent = '✕';
    delBtn.disabled = currentReel.scenes.length <= 2;
    delBtn.setAttribute('aria-label', `Eliminar escena ${idx + 1}`);
    delBtn.addEventListener('click', () => removeScene(idx));

    actions.append(upBtn, downBtn, delBtn);
    head.append(badgeBtn, actions);

    // Badge + Duration row
    const metaRow = document.createElement('div');
    metaRow.className = 'scene-meta-row';

    const badgeField = document.createElement('div');
    badgeField.className = 'field';
    const badgeLabel = document.createElement('label');
    badgeLabel.className = 'section-label';
    badgeLabel.textContent = 'Etiqueta';
    const badgeInput = document.createElement('input');
    badgeInput.type = 'text';
    badgeInput.className = 'input';
    badgeInput.maxLength = 26;
    badgeInput.value = scene.badge || '';
    badgeInput.addEventListener('input', () => {
      scene.badge = badgeInput.value;
      renderFrame();
      saveReelToHistory(currentReel);
    });
    badgeField.append(badgeLabel, badgeInput);

    const durField = document.createElement('div');
    durField.className = 'field';
    const durLabel = document.createElement('label');
    durLabel.className = 'section-label';
    durLabel.textContent = 'Seg.';
    const durInput = document.createElement('input');
    durInput.type = 'number';
    durInput.className = 'input';
    durInput.min = '2';
    durInput.max = '15';
    durInput.step = '1';
    durInput.value = String(scene.duration || 4);
    durInput.addEventListener('input', () => {
      scene.duration = Math.max(2, Math.min(15, Number(durInput.value) || 4));
      renderSceneDots();
      renderFrame();
      saveReelToHistory(currentReel);
    });
    durField.append(durLabel, durInput);

    metaRow.append(badgeField, durField);

    // Headline
    const hField = document.createElement('div');
    hField.className = 'field';
    const hLabel = document.createElement('label');
    hLabel.className = 'section-label';
    hLabel.textContent = 'Título principal';
    const hInput = document.createElement('input');
    hInput.type = 'text';
    hInput.className = 'input';
    hInput.value = scene.headline || '';
    hInput.addEventListener('input', () => {
      scene.headline = hInput.value;
      renderFrame();
      saveReelToHistory(currentReel);
    });
    hField.append(hLabel, hInput);

    // Subtext
    const sField = document.createElement('div');
    sField.className = 'field';
    const sLabel = document.createElement('label');
    sLabel.className = 'section-label';
    sLabel.textContent = 'Subtítulo / narración';
    const sInput = document.createElement('textarea');
    sInput.className = 'textarea-sm';
    sInput.value = scene.subtext || '';
    sInput.addEventListener('input', () => {
      scene.subtext = sInput.value;
      renderFrame();
      saveReelToHistory(currentReel);
    });
    sField.append(sLabel, sInput);

    // Optional background image per scene
    const mediaRow = document.createElement('div');
    mediaRow.className = 'scene-media-row';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.className = 'sr-only';
    const inputId = `scene-img-${scene.id}`;
    fileInput.id = inputId;

    const fileLabel = document.createElement('label');
    fileLabel.className = 'file-label';
    fileLabel.htmlFor = inputId;
    fileLabel.textContent = imageCache.has(scene.id) ? 'Cambiar foto de fondo' : '+ Foto de fondo (opcional)';

    const clearImgBtn = document.createElement('button');
    clearImgBtn.type = 'button';
    clearImgBtn.className = 'btn btn-ghost btn-sm';
    clearImgBtn.textContent = 'Quitar';
    clearImgBtn.hidden = !imageCache.has(scene.id);
    clearImgBtn.addEventListener('click', () => {
      imageCache.delete(scene.id);
      fileLabel.textContent = '+ Foto de fondo (opcional)';
      clearImgBtn.hidden = true;
      renderFrame();
    });

    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          imageCache.set(scene.id, img);
          fileLabel.textContent = 'Foto cargada ✓';
          clearImgBtn.hidden = false;
          jumpToScene(idx);
          showToast('Foto de fondo añadida a la escena');
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });

    mediaRow.append(fileInput, fileLabel, clearImgBtn);
    card.append(head, metaRow, hField, sField, mediaRow);
    els.sceneList.appendChild(card);
  });
}

function renderCopyPanel() {
  if (!currentReel) return;
  els.igCaptionBox.value = currentReel.caption || '';
  els.igSafeCaption.textContent = (currentReel.caption || '').split('\n')[0] || currentReel.topic;
  els.igSafeHandle.textContent = currentReel.handle || '@tu_cuenta';

  els.hashtagsPreview.replaceChildren();
  for (const tag of currentReel.hashtags || []) {
    const span = document.createElement('span');
    span.className = 'hashtag';
    span.textContent = tag;
    els.hashtagsPreview.appendChild(span);
  }

  els.hookAltList.replaceChildren();
  for (const hook of currentReel.altHooks || []) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hook-alt-btn';
    btn.textContent = hook;
    btn.addEventListener('click', () => {
      if (currentReel.scenes[0]) {
        currentReel.scenes[0].headline = hook;
        renderSceneEditor();
        jumpToScene(0);
        saveReelToHistory(currentReel);
        showToast('Gancho actualizado en la escena 1');
      }
    });
    els.hookAltList.appendChild(btn);
  }
}

function applyReel(reel, { save = true, autoScroll = true } = {}) {
  pausePlayback();
  currentReel = reel;
  currentTimeSec = 0.85;
  lastSpokenSceneId = null;

  els.topicInput.value = reel.topic || '';
  updateTopicCounter();
  els.toneSelect.value = reel.tone || 'viral';
  els.captionStyleSelect.value = reel.captionStyle || 'bold-pop';
  els.musicSelect.value = reel.musicMood || 'lofi';
  els.handleInput.value = reel.handle || settings.handle || '@tu_cuenta';
  setSelectedDuration(reel.targetDuration || 30);

  for (const btn of els.paletteGrid.querySelectorAll('.swatch-btn')) {
    btn.setAttribute('aria-pressed', btn.dataset.palette === reel.paletteId ? 'true' : 'false');
  }

  renderSceneDots();
  renderSceneEditor();
  renderCopyPanel();
  renderFrame();

  if (save) saveReelToHistory(reel);
  if (autoScroll && window.innerWidth <= 760) {
    els.previewFrame.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function moveScene(idx, delta) {
  const target = idx + delta;
  if (!currentReel || target < 0 || target >= currentReel.scenes.length) return;
  const arr = currentReel.scenes;
  [arr[idx], arr[target]] = [arr[target], arr[idx]];
  renderSceneDots();
  renderSceneEditor();
  jumpToScene(target);
  saveReelToHistory(currentReel);
}

function removeScene(idx) {
  if (!currentReel || currentReel.scenes.length <= 2) return;
  const removed = currentReel.scenes.splice(idx, 1)[0];
  if (removed) imageCache.delete(removed.id);
  renderSceneDots();
  renderSceneEditor();
  currentTimeSec = Math.min(currentTimeSec, renderer.getTotalDuration(currentReel));
  renderFrame();
  saveReelToHistory(currentReel);
}

function addScene() {
  if (!currentReel) return;
  const newScene = {
    id: `scene_${Math.random().toString(36).slice(2, 9)}`,
    role: 'Escena',
    badge: 'NUEVO PUNTO',
    headline: 'Tu idea principal aquí',
    subtext: 'Añade una frase corta y directa para mantener la retención.',
    duration: 4,
    motion: 'zoom-in',
  };
  const insertAt = Math.max(1, currentReel.scenes.length - 1);
  currentReel.scenes.splice(insertAt, 0, newScene);
  renderSceneDots();
  renderSceneEditor();
  jumpToScene(insertAt);
  saveReelToHistory(currentReel);
  showToast('Nueva escena añadida');
}

function updatePlayButtons() {
  els.previewFrame.dataset.playing = String(isPlaying);
  const pauseSvg = '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>';
  const playSvg = '<path d="M8 5v14l11-7z"/>';
  els.playIcon.innerHTML = isPlaying ? pauseSvg : playSvg;
  els.stagePillIcon.innerHTML = isPlaying ? pauseSvg : playSvg;
  els.playToggleBtn.setAttribute('aria-label', isPlaying ? 'Pausar vista previa' : 'Reproducir vista previa');
}

function tick(nowMs) {
  if (!isPlaying || !currentReel) return;
  const dt = Math.min(0.1, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;
  const total = renderer.getTotalDuration(currentReel);
  currentTimeSec += dt;

  if (currentTimeSec >= total) {
    currentTimeSec = 0;
    lastSpokenSceneId = null;
  }

  renderFrame();
  rafId = requestAnimationFrame(tick);
}

function startPlayback() {
  if (!currentReel || isPlaying) return;
  const total = renderer.getTotalDuration(currentReel);
  if (currentTimeSec >= total - 0.1) currentTimeSec = 0;
  isPlaying = true;
  lastSpokenSceneId = null;
  lastFrameMs = performance.now();
  audioEngine.startMusic(currentReel.musicMood);
  updatePlayButtons();
  rafId = requestAnimationFrame(tick);
}

function pausePlayback() {
  isPlaying = false;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  audioEngine.stopMusic();
  audioEngine.stopVoice();
  updatePlayButtons();
}

function togglePlayback() {
  if (isPlaying) pausePlayback();
  else startPlayback();
}

async function handleGenerateReel() {
  const topic = els.topicInput.value.trim();
  if (!topic) {
    showToast('Escribe un tema para crear tu Reel');
    els.topicInput.focus();
    return;
  }

  const activePalette = els.paletteGrid.querySelector('.swatch-btn[aria-pressed="true"]')?.dataset.palette || 'coral';
  const params = {
    topic,
    tone: els.toneSelect.value,
    targetDuration: getSelectedDuration(),
    paletteId: activePalette,
    captionStyle: els.captionStyleSelect.value,
    musicMood: els.musicSelect.value,
    handle: els.handleInput.value.trim() || '@tu_cuenta',
  };

  els.generateBtn.disabled = true;
  els.generateBtn.dataset.loading = 'true';
  els.generateBtnLabel.textContent = settings.geminiApiKey ? 'Generando con Gemini...' : 'Creando Reel...';

  try {
    let reel;
    if (settings.geminiApiKey && settings.geminiApiKey.trim()) {
      try {
        reel = await generateGeminiReel({
          ...params,
          apiKey: settings.geminiApiKey.trim(),
          model: settings.geminiModel || 'gemini-2.5-flash',
        });
        showToast('Reel creado con Gemini IA');
      } catch (err) {
        console.warn('Gemini fallback to local generator:', err);
        reel = generateLocalReel(params);
        showToast('Gemini no respondió; se usó el motor rápido');
      }
    } else {
      await new Promise((r) => setTimeout(r, 260));
      reel = generateLocalReel(params);
      showToast('¡Reel listo para revisar y descargar!');
    }

    imageCache.clear();
    applyReel(reel);
    startPlayback();
  } finally {
    els.generateBtn.disabled = false;
    els.generateBtn.dataset.loading = 'false';
    els.generateBtnLabel.textContent = 'Crear Reel';
  }
}

function renderHistoryModal() {
  const list = loadHistory();
  els.historyList.replaceChildren();
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Todavía no tienes Reels guardados. Crea el primero desde el panel izquierdo.';
    els.historyList.appendChild(empty);
    return;
  }

  for (const item of list) {
    const row = document.createElement('div');
    row.className = 'history-item';

    const info = document.createElement('div');
    info.className = 'history-info';
    const title = document.createElement('p');
    title.className = 'history-topic';
    title.textContent = item.topic;
    const meta = document.createElement('span');
    meta.className = 'history-meta';
    const dateStr = item.updatedAt ? new Date(item.updatedAt).toLocaleDateString('es-ES') : '';
    meta.textContent = `${item.scenes?.length || 0} escenas · ${item.source === 'gemini' ? 'Gemini IA' : 'Motor rápido'} · ${dateStr}`;
    info.append(title, meta);

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'btn btn-sm btn-primary';
    openBtn.textContent = 'Abrir';
    openBtn.addEventListener('click', () => {
      imageCache.clear();
      applyReel(item, { save: false });
      els.historyDialog.close();
      showToast('Reel cargado desde el historial');
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-ghost btn-icon-sm';
    delBtn.textContent = '✕';
    delBtn.setAttribute('aria-label', `Eliminar ${item.topic}`);
    delBtn.addEventListener('click', () => {
      deleteReelFromHistory(item.id);
      renderHistoryModal();
    });

    row.append(info, openBtn, delBtn);
    els.historyList.appendChild(row);
  }
}

async function handleExportVideo() {
  if (!currentReel) return;
  pausePlayback();

  if (lastExportUrl) {
    URL.revokeObjectURL(lastExportUrl);
    lastExportUrl = null;
  }

  exportAbortController = new AbortController();
  els.exportResultBox.hidden = true;
  els.exportErrorBox.hidden = true;
  els.exportDownloadLink.hidden = true;
  els.exportCancelBtn.textContent = 'Cancelar';
  els.exportStatusText.textContent = 'Grabando fotogramas 1080×1920 y pista de audio en tiempo real...';
  els.exportProgressFill.style.inlineSize = '0%';
  els.exportProgressbar.setAttribute('aria-valuenow', '0');

  els.exportDialog.showModal();

  try {
    const result = await exportReelVideo({
      renderer,
      reel: currentReel,
      audioEngine,
      imageCache,
      signal: exportAbortController.signal,
      onProgress: (pct, cur, tot) => {
        const rounded = Math.round(pct);
        els.exportProgressFill.style.inlineSize = `${rounded}%`;
        els.exportProgressbar.setAttribute('aria-valuenow', String(rounded));
        els.exportStatusText.textContent = `Grabando ${formatTime(cur)} / ${formatTime(tot)} (${rounded}%)...`;
      },
    });

    lastExportUrl = result.url;
    els.exportProgressFill.style.inlineSize = '100%';
    els.exportProgressbar.setAttribute('aria-valuenow', '100');
    els.exportStatusText.textContent = '¡Tu Reel está listo para descargar!';
    els.exportPreviewVideo.src = result.url;
    const sizeMb = (result.blob.size / (1024 * 1024)).toFixed(2);
    els.exportFileMeta.textContent = `Archivo: ${result.filename} · ${sizeMb} MB · Formato: ${result.ext.toUpperCase()} (1080×1920)`;
    els.exportResultBox.hidden = false;
    els.exportDownloadLink.href = result.url;
    els.exportDownloadLink.download = result.filename;
    els.exportDownloadLink.hidden = false;
    els.exportCancelBtn.textContent = 'Cerrar';
    renderFrame();
  } catch (err) {
    if (err?.name === 'AbortError') {
      els.exportDialog.close();
      renderFrame();
      return;
    }
    els.exportStatusText.textContent = 'No se pudo completar la exportación.';
    els.exportErrorBox.textContent = err.message || 'Ocurrió un error inesperado.';
    els.exportErrorBox.hidden = false;
    els.exportCancelBtn.textContent = 'Cerrar';
    renderFrame();
  } finally {
    exportAbortController = null;
  }
}

function cancelOrCloseExport() {
  if (exportAbortController) {
    exportAbortController.abort();
  } else {
    els.exportDialog.close();
  }
}

function bindEvents() {
  installDialogClosedByFallback();

  els.topicInput.addEventListener('input', updateTopicCounter);
  els.topicInput.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleGenerateReel();
    }
  });

  els.generateBtn.addEventListener('click', handleGenerateReel);

  // Duration segmented buttons
  for (const btn of els.durationSeg.querySelectorAll('button')) {
    btn.addEventListener('click', () => {
      const sec = Number(btn.dataset.duration);
      setSelectedDuration(sec);
      if (currentReel) {
        currentReel.targetDuration = sec;
        const perScene = Math.max(2, Math.round(sec / currentReel.scenes.length));
        currentReel.scenes.forEach((s) => { s.duration = perScene; });
        renderSceneDots();
        renderSceneEditor();
        renderFrame();
        saveReelToHistory(currentReel);
      }
    });
  }

  els.toneSelect.addEventListener('change', () => {
    if (currentReel) {
      currentReel.tone = els.toneSelect.value;
      saveReelToHistory(currentReel);
    }
  });

  els.captionStyleSelect.addEventListener('change', () => {
    if (currentReel) {
      currentReel.captionStyle = els.captionStyleSelect.value;
      renderFrame();
      saveReelToHistory(currentReel);
    }
  });

  els.musicSelect.addEventListener('change', () => {
    const mood = els.musicSelect.value;
    audioEngine.setMood(mood);
    if (currentReel) {
      currentReel.musicMood = mood;
      saveReelToHistory(currentReel);
    }
  });

  els.handleInput.addEventListener('input', () => {
    const val = els.handleInput.value;
    settings.handle = val;
    saveSettings(settings);
    if (currentReel) {
      currentReel.handle = val;
      els.igSafeHandle.textContent = val || '@tu_cuenta';
      renderFrame();
    }
  });

  els.voiceoverToggle.addEventListener('change', () => {
    voiceoverEnabled = els.voiceoverToggle.checked;
    if (!voiceoverEnabled) audioEngine.stopVoice();
    else showToast('Voz en vista previa activada');
  });

  // Preview stage interactions
  canvas.addEventListener('click', togglePlayback);
  els.playToggleBtn.addEventListener('click', togglePlayback);
  els.restartBtn.addEventListener('click', () => {
    currentTimeSec = 0;
    lastSpokenSceneId = null;
    renderFrame();
  });

  els.muteToggleBtn.addEventListener('click', () => {
    const nextMuted = !audioEngine.muted;
    audioEngine.setMuted(nextMuted);
    els.muteToggleBtn.setAttribute('aria-pressed', String(nextMuted));
    els.muteIcon.innerHTML = nextMuted
      ? '<path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
      : '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
  });

  els.safeZoneBtn.addEventListener('click', () => {
    const next = els.safeZoneBtn.getAttribute('aria-pressed') !== 'true';
    els.safeZoneBtn.setAttribute('aria-pressed', String(next));
    els.igSafeOverlay.dataset.visible = String(next);
  });

  els.scrubber.addEventListener('input', () => {
    currentTimeSec = Number(els.scrubber.value) || 0;
    lastSpokenSceneId = null;
    renderFrame();
  });

  els.exportVideoBtn.addEventListener('click', handleExportVideo);
  els.exportCoverBtn.addEventListener('click', () => {
    if (!currentReel) return;
    exportCoverPng(renderer, currentReel, imageCache, 0.8);
    showToast('Portada 1080×1920 descargada');
  });

  // Tabs
  const setTab = (tab) => {
    const isScenes = tab === 'scenes';
    els.tabScenes.setAttribute('aria-selected', String(isScenes));
    els.tabCopy.setAttribute('aria-selected', String(!isScenes));
    els.panelScenes.hidden = !isScenes;
    els.panelCopy.hidden = isScenes;
  };
  els.tabScenes.addEventListener('click', () => setTab('scenes'));
  els.tabCopy.addEventListener('click', () => setTab('copy'));

  els.addSceneBtn.addEventListener('click', addScene);

  els.igCaptionBox.addEventListener('input', () => {
    if (currentReel) {
      currentReel.caption = els.igCaptionBox.value;
      els.igSafeCaption.textContent = currentReel.caption.split('\n')[0] || currentReel.topic;
      saveReelToHistory(currentReel);
    }
  });

  els.copyCaptionBtn.addEventListener('click', async () => {
    if (!currentReel) return;
    try {
      await navigator.clipboard.writeText(els.igCaptionBox.value);
      showToast('Descripción y hashtags copiados');
    } catch {
      els.igCaptionBox.select();
      document.execCommand('copy');
      showToast('Descripción copiada');
    }
  });

  els.copyScriptBtn.addEventListener('click', async () => {
    if (!currentReel) return;
    const text = currentReel.scenes
      .map((s, i) => `Escena ${i + 1} (${s.role} - ${s.duration}s)\n[${s.badge}] ${s.headline}\n${s.subtext}`)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('Guion completo copiado');
    } catch {
      showToast('No se pudo copiar automáticamente');
    }
  });

  // History dialog
  els.openHistoryBtn.addEventListener('click', () => {
    renderHistoryModal();
    // Invoker command opens modal on supported browsers; fallback for older ones
    if (!('commandForElement' in HTMLButtonElement.prototype) && !els.historyDialog.open) {
      els.historyDialog.showModal();
    }
  });

  // AI settings dialog
  document.getElementById('open-ai-btn').addEventListener('click', () => {
    els.geminiKeyInput.value = settings.geminiApiKey || '';
    els.geminiModelInput.value = settings.geminiModel || 'gemini-2.5-flash';
    if (!('commandForElement' in HTMLButtonElement.prototype) && !els.aiDialog.open) {
      els.aiDialog.showModal();
    }
  });

  els.aiCloseX.addEventListener('click', () => els.aiDialog.close());

  els.aiForm.addEventListener('submit', () => {
    settings.geminiApiKey = els.geminiKeyInput.value.trim();
    settings.geminiModel = els.geminiModelInput.value.trim() || 'gemini-2.5-flash';
    saveSettings(settings);
    updateEngineBadge();
    showToast(settings.geminiApiKey ? 'Gemini IA configurado en tu navegador' : 'Usando motor rápido integrado');
  });

  els.clearAiBtn.addEventListener('click', () => {
    settings.geminiApiKey = '';
    els.geminiKeyInput.value = '';
    saveSettings(settings);
    updateEngineBadge();
    els.aiDialog.close();
    showToast('Cambiado a motor rápido sin clave API');
  });

  // Export dialog cancel/close
  els.exportCancelBtn.addEventListener('click', cancelOrCloseExport);
  els.exportCancelX.addEventListener('click', cancelOrCloseExport);
  els.exportDialog.addEventListener('cancel', (e) => {
    if (exportAbortController) {
      e.preventDefault();
      exportAbortController.abort();
    }
  });

  // Spacebar toggles playback when not typing in an input
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) {
      if (!els.exportDialog.open && !els.aiDialog.open && !els.historyDialog.open) {
        e.preventDefault();
        togglePlayback();
      }
    }
  });
}

// Initialize app
populateSelectsAndSwatches();
bindEvents();

// Load initial sample Reel (or most recent saved reel)
const existingHistory = loadHistory();
const initialReel = existingHistory.length
  ? existingHistory[0]
  : generateLocalReel({
      topic: '3 hábitos para ser más productivo',
      tone: 'viral',
      targetDuration: 30,
      paletteId: 'coral',
      captionStyle: 'bold-pop',
      musicMood: 'lofi',
      handle: settings.handle || '@tu_cuenta',
    });

applyReel(initialReel, { save: !existingHistory.length, autoScroll: false });

// Re-render once Google Fonts finish loading so Canvas typography is razor sharp
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => renderFrame());
}

// Register Service Worker for mobile PWA install & offline cache
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Optional native install prompt hook on Android Chrome
let deferredInstallPrompt = null;
const installBtn = document.getElementById('install-app-btn');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installBtn) installBtn.hidden = false;
});
if (installBtn) {
  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtn.hidden = true;
    if (outcome === 'accepted') showToast('¡reel instalada en tu dispositivo!');
  });
}

