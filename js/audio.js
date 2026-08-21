/* Tiny Web Audio band for the cheer squad and the tubs. */

const Sfx = (() => {
  let ctx = null;
  let muted = false;
  let master = null;
  let drone = null;
  let droneGain = null;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      ctx = new C();
      master = ctx.createGain();
      master.gain.value = 0.28;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function envGain(t, a, d, peak = 1) {
    const g = ac().createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(master);
    return g;
  }

  function tone(freq, dur, type = "square", peak = 0.4) {
    if (muted) return;
    const c = ac();
    const t = c.currentTime;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.connect(envGain(t, 0.012, dur, peak));
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, peak, filterFreq) {
    if (muted) return;
    const c = ac();
    const t = c.currentTime;
    const n = c.createBufferSource();
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = filterFreq;
    f.Q.value = 0.8;
    n.connect(f);
    f.connect(envGain(t, 0.01, dur, peak));
    n.start(t);
    n.stop(t + dur);
  }

  const api = {
    unlock() {
      try {
        ac();
      } catch (_) {
        /* ignore */
      }
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.28;
      if (muted && droneGain) droneGain.gain.value = 0;
      return muted;
    },
    isMuted() {
      return muted;
    },
    stomp() {
      tone(80, 0.12, "square", 0.7);
      tone(160, 0.08, "square", 0.25);
      noise(0.08, 0.3, 400);
    },
    call() {
      tone(392, 0.14, "square", 0.35);
      setTimeout(() => tone(523, 0.18, "square", 0.4), 80);
    },
    splash() {
      noise(0.22, 0.55, 900);
      tone(220, 0.08, "sine", 0.15);
    },
    soak() {
      noise(0.35, 0.22, 500);
      tone(180, 0.2, "sine", 0.1);
    },
    steam() {
      noise(0.4, 0.28, 1800);
    },
    fire() {
      noise(0.35, 0.4, 350);
      tone(90, 0.25, "sawtooth", 0.15);
    },
    fizz() {
      noise(0.28, 0.3, 3200);
    },
    zap() {
      tone(720, 0.05, "square", 0.3);
      tone(180, 0.12, "sawtooth", 0.2);
    },
    chime() {
      tone(659, 0.2, "sine", 0.25);
      setTimeout(() => tone(988, 0.28, "sine", 0.2), 90);
    },
    haunt() {
      tone(92, 0.4, "triangle", 0.2);
      tone(98, 0.4, "sine", 0.12);
    },
    dew() {
      tone(880, 0.08, "sine", 0.15);
      tone(1320, 0.12, "sine", 0.1);
    },
    warn() {
      tone(440, 0.1, "square", 0.3);
      setTimeout(() => tone(440, 0.1, "square", 0.3), 140);
    },
    overheat() {
      tone(110, 0.5, "sawtooth", 0.4);
      noise(0.5, 0.4, 200);
    },
    totonoe() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(f, 0.28, "sine", 0.22), i * 120);
      });
    },
    pour() {
      noise(0.45, 0.25, 1400);
      tone(140, 0.3, "sine", 0.12);
    },
    success() {
      [392, 523, 659, 784].forEach((f, i) => {
        setTimeout(() => tone(f, 0.16, "square", 0.22), i * 90);
      });
    },
    click() {
      tone(660, 0.04, "square", 0.12);
    },
    playBath(kind) {
      if (typeof api[kind] === "function") api[kind]();
      else api.soak();
    },
    ambience(on, heat) {
      if (muted) {
        if (droneGain) droneGain.gain.value = 0;
        return;
      }
      const c = ac();
      if (on && !drone) {
        drone = c.createOscillator();
        drone.type = "sawtooth";
        drone.frequency.value = 48;
        const f = c.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 180;
        droneGain = c.createGain();
        droneGain.gain.value = 0.0001;
        drone.connect(f);
        f.connect(droneGain);
        droneGain.connect(master);
        drone.start();
      }
      if (droneGain) {
        const t = c.currentTime;
        const g = on ? 0.04 + heat * 0.08 : 0.0001;
        droneGain.gain.cancelScheduledValues(t);
        droneGain.gain.linearRampToValueAtTime(g, t + 0.2);
      }
    },
  };
  return api;
})();
