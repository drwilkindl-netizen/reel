// Real browser video exporter (MediaRecorder + Canvas captureStream + Web Audio)
// plus 1080x1920 PNG cover frame export.

function pickSupportedMimeType() {
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  if (typeof MediaRecorder === 'undefined') return '';
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

export function slugifyFilename(text) {
  const slug = String(text || 'mi-reel')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return slug || 'mi-reel';
}

export function exportCoverPng(renderer, reel, imageCache, timeSec = 0.8) {
  renderer.render(reel, timeSec, imageCache);
  const dataUrl = renderer.canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${slugifyFilename(reel.topic)}-portada.png`;
  a.click();
}

export function exportReelVideo({ renderer, reel, audioEngine, imageCache, onProgress, signal }) {
  return new Promise((resolve, reject) => {
    if (typeof MediaRecorder === 'undefined' || !renderer.canvas.captureStream) {
      reject(new Error('Tu navegador no admite exportación de video directa con MediaRecorder.'));
      return;
    }

    const totalSec = renderer.getTotalDuration(reel);
    const canvasStream = renderer.canvas.captureStream(30);
    const combinedTracks = [...canvasStream.getVideoTracks()];

    // Attach synthesized music track when selected
    const useMusic = reel.musicMood && reel.musicMood !== 'none';
    if (useMusic) {
      const audioStream = audioEngine.getAudioStream();
      if (audioStream) {
        combinedTracks.push(...audioStream.getAudioTracks());
      }
      audioEngine.startMusic(reel.musicMood, true);
    }

    const combinedStream = new MediaStream(combinedTracks);
    const mimeType = pickSupportedMimeType();
    const options = mimeType ? { mimeType, videoBitsPerSecond: 4_500_000 } : { videoBitsPerSecond: 4_500_000 };

    let recorder;
    try {
      recorder = new MediaRecorder(combinedStream, options);
    } catch (err) {
      audioEngine.stopMusic();
      reject(new Error(`No se pudo iniciar la grabación: ${err.message}`));
      return;
    }

    const chunks = [];
    let rafId = 0;
    let finished = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      audioEngine.stopMusic();
    };

    const onAbort = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (recorder.state !== 'inactive') {
        try { recorder.stop(); } catch {}
      }
      reject(new DOMException('Exportación cancelada.', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onerror = (ev) => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error(ev?.error?.message || 'Error al codificar el video.'));
    };

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (signal) signal.removeEventListener('abort', onAbort);

      const finalMime = recorder.mimeType || mimeType || 'video/webm';
      const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: finalMime });
      const url = URL.createObjectURL(blob);
      resolve({
        blob,
        url,
        ext,
        mimeType: finalMime,
        filename: `${slugifyFilename(reel.topic)}.${ext}`,
      });
    };

    recorder.start(250);
    const startMs = performance.now();

    const step = (nowMs) => {
      if (finished) return;
      const elapsedSec = (nowMs - startMs) / 1000;
      const clamped = Math.min(elapsedSec, totalSec);
      renderer.render(reel, clamped, imageCache);
      if (onProgress) onProgress(Math.min(100, (clamped / totalSec) * 100), clamped, totalSec);

      if (elapsedSec >= totalSec) {
        if (recorder.state === 'recording') recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  });
}
