/** Play a short scanner result tone using the browser Web Audio API. */
export function playScannerTone(success) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const duration = success ? 0.16 : 0.28;
    const now = context.currentTime;

    oscillator.type = "sine";
    oscillator.frequency.value = success ? 880 : 240;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.01);
    oscillator.onended = () => context.close();
  } catch {
    // Audio may be unavailable until the browser allows audio playback.
  }
}
