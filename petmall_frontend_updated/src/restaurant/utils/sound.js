// Order-success sound. Browsers block audio that is not started by a user tap,
// and the order is placed after an async payment, so we "unlock" the audio
// on the Pay click (primeSuccessSound) and play it later (playSuccessSound).
const SRC = '/sounds/booking-success.aac';
let audio = null;

const getAudio = () => {
  if (!audio && typeof Audio !== 'undefined') {
    audio = new Audio(SRC);
    audio.preload = 'auto';
  }
  return audio;
};

/** Call inside a click handler (e.g. "Pay"). */
export const primeSuccessSound = () => {
  const a = getAudio();
  if (!a) return;
  a.muted = true;
  a.play()
    .then(() => {
      a.pause();
      a.currentTime = 0;
      a.muted = false;
    })
    .catch(() => {
      a.muted = false;
    });
};

export const playSuccessSound = () => {
  const a = getAudio();
  if (!a) return;
  a.muted = false;
  a.currentTime = 0;
  a.volume = 1;
  a.play().catch(() => {});
};

export const stopSuccessSound = () => audio?.pause();
