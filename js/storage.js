// Client-side localStorage persistence for reel

const HISTORY_KEY = 'reel_studio_history_v1';
const SETTINGS_KEY = 'reel_studio_settings_v1';
const MAX_HISTORY = 18;

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      handle: typeof parsed.handle === 'string' ? parsed.handle : '@tu_cuenta',
      geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
      geminiModel: typeof parsed.geminiModel === 'string' && parsed.geminiModel.trim()
        ? parsed.geminiModel.trim()
        : 'gemini-2.5-flash',
    };
  } catch {
    return {
      handle: '@tu_cuenta',
      geminiApiKey: '',
      geminiModel: 'gemini-2.5-flash',
    };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      handle: settings.handle ?? '@tu_cuenta',
      geminiApiKey: settings.geminiApiKey ?? '',
      geminiModel: settings.geminiModel || 'gemini-2.5-flash',
    }));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReelToHistory(reel) {
  try {
    const list = loadHistory();
    // Strip transient blob/object URLs and HTMLImageElements before persisting
    const serializable = {
      id: reel.id,
      topic: reel.topic,
      tone: reel.tone,
      paletteId: reel.paletteId,
      captionStyle: reel.captionStyle,
      musicMood: reel.musicMood,
      targetDuration: reel.targetDuration,
      handle: reel.handle,
      caption: reel.caption,
      hashtags: reel.hashtags,
      altHooks: reel.altHooks,
      source: reel.source,
      updatedAt: new Date().toISOString(),
      scenes: reel.scenes.map((s) => ({
        id: s.id,
        role: s.role,
        badge: s.badge,
        headline: s.headline,
        subtext: s.subtext,
        duration: s.duration,
        motion: s.motion,
      })),
    };
    const filtered = list.filter((item) => item.id !== serializable.id);
    filtered.unshift(serializable);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore storage quota errors
  }
}

export function deleteReelFromHistory(id) {
  try {
    const list = loadHistory().filter((item) => item.id !== id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    return list;
  } catch {
    return [];
  }
}
