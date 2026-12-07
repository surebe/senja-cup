// audio.js — synthetic WebAudio only: kick thump, referee whistle, crowd
// cheer (filtered noise), UI click. No audio files, no network. The
// context is created lazily on the first user gesture.

export function createSfx() {
  let ac = null;
  let master = null;

  function ensure() {
    if (ac) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      ac = new Ctor();
      master = ac.createGain();
      master.gain.value = 0.35;
      master.connect(ac.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    try {
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch { /* audio is decoration; never break the game */ }
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure()) return;
    try {
      const t = ac.currentTime;
      const len = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = filterFreq;
      f.Q.value = 0.8;
      const g = ac.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(t);
    } catch { /* audio is decoration; never break the game */ }
  }

  return {
    unlock() { ensure(); if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); },
    pass() { tone(520, 0.09, 'sine', 0.25, 760); },
    shoot() { tone(180, 0.16, 'triangle', 0.4, 70); noise(0.08, 0.2, 900); },
    tackle() { noise(0.1, 0.25, 500); },
    dive() { noise(0.18, 0.18, 700); },
    save() { tone(300, 0.2, 'square', 0.18, 140); noise(0.25, 0.2, 1200); },
    goal() {
      noise(1.6, 0.5, 1100);
      tone(523, 0.5, 'sine', 0.2);
      tone(659, 0.5, 'sine', 0.2);
      tone(784, 0.7, 'sine', 0.22);
    },
    whistle() {
      tone(2350, 0.35, 'square', 0.12);
      setTimeout(() => tone(2350, 0.35, 'square', 0.12), 380);
      setTimeout(() => tone(2350, 0.9, 'square', 0.14), 760);
    },
    click() { tone(880, 0.05, 'sine', 0.15); },
  };
}
