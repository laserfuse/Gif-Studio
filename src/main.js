import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import './style.css';

const byId = (id) => document.getElementById(id);
const fileInput = byId('fileInput');
const video = byId('video');
const previewStage = byId('previewStage');
const timeline = byId('timeline');
const startHandle = byId('startHandle');
const endHandle = byId('endHandle');
const exportButton = byId('exportButton');
const homeButton = byId('homeButton');
const toast = byId('toast');

const state = {
  file: null,
  duration: 0,
  start: 0,
  end: 0,
  dragging: null,
  exporting: false,
  cancelExport: false,
  toastTimeout: null,
  videoUrl: null,
};

function formatTime(seconds) {
  const centiseconds = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds * 100 : 0));
  const minutes = Math.floor(centiseconds / 6000);
  const secondsPart = Math.floor((centiseconds % 6000) / 100);
  const hundredths = centiseconds % 100;
  return `${String(minutes).padStart(2, '0')}:${String(secondsPart).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function getMinimumGap() {
  return Math.min(0.01, state.duration / 100);
}

function roundToCentisecond(seconds) {
  return Math.round(seconds * 100) / 100;
}

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(state.toastTimeout);
  state.toastTimeout = window.setTimeout(() => {
    toast.hidden = true;
  }, 4200);
}

function setStatus(message) {
  const status = byId('statusMessage');
  status.textContent = message;
}

function updateTimeline() {
  if (!state.duration) return;
  const startPercent = (state.start / state.duration) * 100;
  const endPercent = (state.end / state.duration) * 100;
  const playPercent = (video.currentTime / state.duration) * 100;
  byId('timelineSelected').style.left = `${startPercent}%`;
  byId('timelineSelected').style.width = `${Math.max(0, endPercent - startPercent)}%`;
  byId('timelineLeft').style.width = `${startPercent}%`;
  byId('timelineRight').style.left = `${endPercent}%`;
  byId('timelineRight').style.width = `${100 - endPercent}%`;
  startHandle.style.left = `${startPercent}%`;
  endHandle.style.left = `${endPercent}%`;
  byId('playhead').style.left = `${playPercent}%`;
  byId('startTime').textContent = formatTime(state.start);
  byId('endTime').textContent = formatTime(state.end);
  byId('clipDuration').textContent = formatTime(state.end - state.start);
  byId('previewTime').textContent = `${formatTime(video.currentTime)} / ${formatTime(state.duration)}`;
  startHandle.setAttribute('aria-valuetext', formatTime(state.start));
  endHandle.setAttribute('aria-valuetext', formatTime(state.end));
  exportButton.disabled = !state.file || state.exporting || state.end - state.start < 0.01;
}

function loadVideo(file) {
  if (!file || (!file.type.startsWith('video/') && !/\.(mp4|mov|webm|m4v|ogv)$/i.test(file.name))) {
    showToast('Choisissez un fichier vidéo MP4, MOV ou WebM.');
    return;
  }

  if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
  state.file = file;
  state.videoUrl = URL.createObjectURL(file);
  video.src = state.videoUrl;
  video.load();
  homeButton.hidden = false;
  setStatus('Chargement de la vidéo…');
}

function togglePlayback() {
  if (!state.file) return;
  if (video.paused) {
    const startFromSelection = async () => {
      if (Math.abs(video.currentTime - state.start) > 0.005) {
        await waitForSeek(state.start);
      }
      await video.play();
    };
    startFromSelection().catch(() => showToast('La lecture de cette vidéo n’a pas pu démarrer.'));
  } else {
    video.pause();
  }
}

function seekFromPointer(event) {
  const bounds = timeline.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
  video.currentTime = ratio * state.duration;
}

function moveHandle(handleName, event) {
  const bounds = timeline.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
  const time = Math.min(state.duration, roundToCentisecond(ratio * state.duration));
  const minimumGap = getMinimumGap();
  if (handleName === 'start') {
    state.start = Math.min(time, state.end - minimumGap);
  } else {
    state.end = Math.max(time, state.start + minimumGap);
  }
  if (video.currentTime < state.start || video.currentTime > state.end) {
    video.currentTime = handleName === 'start' ? state.start : state.end;
  }
  updateTimeline();
}

function handleKeyMove(handleName, event) {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const preciseStep = event.shiftKey ? 1 : 0.01;
  const adjustment = event.key === 'ArrowRight' ? preciseStep : -preciseStep;
  const minimumGap = getMinimumGap();
  if (handleName === 'start') {
    state.start = Math.min(state.end - minimumGap, Math.max(0, roundToCentisecond(state.start + adjustment)));
  } else {
    state.end = Math.max(state.start + minimumGap, Math.min(state.duration, roundToCentisecond(state.end + adjustment)));
  }
  updateTimeline();
}

function setExportProgress(completed, total) {
  const percent = total ? Math.round((completed / total) * 100) : 0;
  byId('progressValue').textContent = `${percent}%`;
  byId('progressBar').style.width = `${percent}%`;
  byId('progressLabel').textContent = completed >= total ? 'Finalisation…' : `Encodage de l’image ${completed} / ${total}`;
}

function waitForSeek(targetTime) {
  if (Math.abs(video.currentTime - targetTime) < 0.001 && video.readyState >= 2) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
    };
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('Impossible de lire une image de la vidéo.'));
    };
    video.addEventListener('seeked', onSeeked, { once: true });
    video.addEventListener('error', onError, { once: true });
    video.currentTime = targetTime;
  });
}

async function exportGif() {
  if (state.exporting) {
    state.cancelExport = true;
    byId('exportButtonLabel').textContent = 'Annulation…';
    exportButton.disabled = true;
    return;
  }
  if (!state.file || !state.duration) return;

  state.exporting = true;
  state.cancelExport = false;
  const wasPlaying = !video.paused;
  const previousTime = video.currentTime;
  const fps = Number(byId('fpsSelect').value);
  const maxWidth = Number(byId('sizeSelect').value);
  const frameDelay = Math.max(20, Math.round(1000 / fps));
  const frameCount = Math.ceil((state.end - state.start) * fps);
  const width = Math.min(maxWidth, video.videoWidth);
  const height = Math.max(1, Math.round((video.videoHeight / video.videoWidth) * width));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const gif = GIFEncoder();
  const originalLabel = byId('exportButtonLabel').textContent;

  exportButton.disabled = true;
  homeButton.disabled = true;
  exportButton.classList.add('is-cancel');
  byId('exportButtonLabel').textContent = 'Annuler l’export';
  byId('progressWrap').hidden = false;
  byId('workspaceFooter').hidden = false;
  setStatus('Votre GIF est en cours de création…');
  setExportProgress(0, frameCount);

  try {
    video.pause();
    for (let frame = 0; frame < frameCount; frame += 1) {
      if (state.cancelExport) break;
      const timestamp = Math.min(state.end, state.start + frame / fps);
      await waitForSeek(timestamp);
      context.drawImage(video, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      const palette = quantize(pixels, 256);
      const indexedPixels = applyPalette(pixels, palette);
      gif.writeFrame(indexedPixels, width, height, {
        palette,
        delay: frameDelay,
        repeat: 0,
      });
      setExportProgress(frame + 1, frameCount);
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }

    if (state.cancelExport) {
      setStatus('Export annulé.');
      return;
    }

    gif.finish();
    const blob = new Blob([gif.bytes()], { type: 'image/gif' });
    const downloadUrl = URL.createObjectURL(blob);
    const downloadLink = byId('downloadLink');
    const baseName = state.file.name.replace(/\.[^.]+$/, '') || 'gif-studio';
    downloadLink.href = downloadUrl;
    downloadLink.download = `${baseName}.gif`;
    downloadLink.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);
    setStatus('Votre GIF est prêt et téléchargé.');
  } catch (error) {
    console.error('Échec de la création du GIF :', error);
    setStatus('La création du GIF a échoué.');
    showToast(error instanceof Error ? error.message : 'Une erreur inattendue est survenue pendant l’export.');
  } finally {
    state.exporting = false;
    state.cancelExport = false;
    exportButton.classList.remove('is-cancel');
    byId('exportButtonLabel').textContent = originalLabel;
    byId('progressWrap').hidden = true;
    byId('workspaceFooter').hidden = true;
    homeButton.disabled = false;
    video.currentTime = Math.min(previousTime, state.duration);
    if (wasPlaying) video.play().catch(() => {});
    updateTimeline();
  }
}

byId('chooseButton').addEventListener('click', () => fileInput.click());
homeButton.addEventListener('click', () => window.location.reload());
fileInput.addEventListener('change', (event) => {
  const [file] = event.target.files;
  if (file) loadVideo(file);
  fileInput.value = '';
});

byId('playButton').addEventListener('click', togglePlayback);
video.addEventListener('click', togglePlayback);
video.addEventListener('loadedmetadata', () => {
  if (!Number.isFinite(video.duration) || !video.videoWidth || !video.videoHeight) {
    showToast('Cette vidéo ne peut pas être lue dans votre navigateur.');
    setStatus('Format vidéo non pris en charge.');
    return;
  }
  state.duration = video.duration;
  state.start = 0;
  state.end = video.duration;
  byId('emptyState').hidden = true;
  byId('previewOverlay').hidden = false;
  byId('editor').hidden = false;
  video.classList.add('is-visible');
  setStatus('Vidéo chargée. Ajustez les poignées pour choisir votre extrait.');
  updateTimeline();
});
video.addEventListener('error', () => {
  state.file = null;
  state.duration = 0;
  homeButton.hidden = true;
  byId('emptyState').hidden = false;
  byId('previewOverlay').hidden = true;
  byId('editor').hidden = true;
  video.classList.remove('is-visible');
  setStatus('Format vidéo non pris en charge.');
  showToast('Impossible de lire cette vidéo. Essayez un fichier MP4, MOV ou WebM.');
});
video.addEventListener('timeupdate', () => {
  if (!video.paused && video.currentTime >= state.end) {
    video.pause();
    video.currentTime = state.end;
  }
  updateTimeline();
});
video.addEventListener('play', () => {
  byId('previewStage').classList.add('is-playing');
  byId('playButton').setAttribute('aria-label', 'Mettre en pause');
});
video.addEventListener('pause', () => {
  byId('previewStage').classList.remove('is-playing');
  byId('playButton').setAttribute('aria-label', 'Lire la vidéo');
});
video.addEventListener('ended', () => {
  video.currentTime = state.start;
});

timeline.addEventListener('pointerdown', (event) => {
  if (event.target === startHandle || event.target === endHandle) return;
  seekFromPointer(event);
});
for (const [handle, name] of [[startHandle, 'start'], [endHandle, 'end']]) {
  handle.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    state.dragging = name;
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', (event) => {
    if (state.dragging === name) moveHandle(name, event);
  });
  handle.addEventListener('pointerup', () => {
    state.dragging = null;
  });
  handle.addEventListener('pointercancel', () => {
    state.dragging = null;
  });
  handle.addEventListener('keydown', (event) => handleKeyMove(name, event));
}

exportButton.addEventListener('click', exportGif);

previewStage.addEventListener('dragenter', (event) => {
  event.preventDefault();
  byId('dropOverlay').hidden = false;
});
previewStage.addEventListener('dragover', (event) => event.preventDefault());
previewStage.addEventListener('dragleave', (event) => {
  if (!previewStage.contains(event.relatedTarget)) byId('dropOverlay').hidden = true;
});
previewStage.addEventListener('drop', (event) => {
  event.preventDefault();
  byId('dropOverlay').hidden = true;
  loadVideo(event.dataTransfer.files[0]);
});
window.addEventListener('dragover', (event) => event.preventDefault());
window.addEventListener('drop', (event) => event.preventDefault());

window.addEventListener('beforeunload', () => {
  if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
});
