/* Lightweight Web Audio API mechanical keystroke synthesizer */

window.KeyflowAudio = (() => {
  let ctx = null;
  let enabled = false;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (enabled) ensureContext();
  }

  function isEnabled() {
    return enabled;
  }

  function playClick(isError = false) {
    if (!enabled) return;
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime;

    if (isError) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.065);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.075);
      return;
    }

    // Soft tactile mechanical key switch thock
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const pitchJitter = 0.94 + Math.random() * 0.12;

    osc.type = "sine";
    osc.frequency.setValueAtTime(320 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(95 * pitchJitter, now + 0.032);

    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  function playComplete() {
    if (!enabled) return;
    const audio = ensureContext();
    if (!audio) return;

    const notes = [523.25, 659.25, 783.99];
    const now = audio.currentTime;
    notes.forEach((freq, idx) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const start = now + idx * 0.06;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.05, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  return {
    setEnabled,
    isEnabled,
    playClick,
    playComplete
  };
})();
