'use strict';
/*
 * Sons de Grignotin.
 *  - Bruitages de dessin animé synthétisés en direct (Web Audio) : ressort,
 *    kazoo, sifflet à coulisse, cliquet de manivelle, cheminée, cloche…
 *  - Voix du monstre : courtes répliques FR/EN (synthèse vocale OpenAI,
 *    générées une fois et livrées avec l'app), jouées un peu plus aiguës.
 */
window.sfx = (() => {
  let ctx = null;
  let master = null;
  let enabled = true;      // bruitages
  let voiceOn = true;      // voix de Grignotin
  let sfxVol = 1;          // volume des bruitages (0 à 1)
  let voiceVol = 1;        // volume des voix (0 à 1)
  let lang = 'fr';
  let who = 'grignotin';   // ou 'grillotine' : mêmes répliques, plus aiguës
  let noiseBuf = null;

  function ac() {
    if (!ctx) {
      ctx = new AudioContext();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      master = ctx.createGain();
      master.gain.value = 0.5 * sfxVol;
      master.connect(comp).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  const now = () => ctx.currentTime;

  function env(g, t, a, peak, d, sustain = 0) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    if (sustain) g.gain.setValueAtTime(peak, t + a + sustain);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + sustain + d);
  }

  /** Oscillateur avec glissando, vibrato et filtre optionnels. */
  function osc({
    type = 'sine', f0, f1 = f0, glide = 'exp', t = 0, a = 0.005, s = 0, d = 0.2, vol = 0.3,
    vib = 0, vibRate = 6, filter = null, q = 1, dest = master,
  }) {
    const t0 = now() + t;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    const end = t0 + a + s + d;
    if (f1 !== f0) {
      if (glide === 'exp') o.frequency.exponentialRampToValueAtTime(f1, end);
      else o.frequency.linearRampToValueAtTime(f1, end);
    }
    if (vib) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = vibRate;
      lg.gain.value = vib;
      l.connect(lg).connect(o.frequency);
      l.start(t0);
      l.stop(end + 0.05);
    }
    env(g, t0, a, vol, d, s);
    let node = o;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = filter.type || 'lowpass';
      f.frequency.value = filter.f;
      f.Q.value = filter.q || q;
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(dest);
    o.start(t0);
    o.stop(end + 0.05);
    return o;
  }

  /** Bruit filtré (craquements, souffle, vapeur). */
  function noise({ t = 0, a = 0.002, s = 0, d = 0.08, vol = 0.3, type = 'bandpass', f = 1800, f1 = f, q = 1.2 }) {
    const t0 = now() + t;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(f, t0);
    if (f1 !== f) flt.frequency.exponentialRampToValueAtTime(f1, t0 + a + s + d);
    flt.Q.value = q;
    const g = ctx.createGain();
    env(g, t0, a, vol, d, s);
    src.connect(flt).connect(g).connect(master);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + a + s + d + 0.05);
  }

  /** Cloche : partiels inharmoniques qui s'éteignent. */
  function bell(freq, t = 0, vol = 0.22, d = 1.2) {
    [[1, 1], [2.76, 0.45], [5.4, 0.25], [8.93, 0.12]].forEach(([r, v]) => {
      osc({ type: 'sine', f0: freq * r, t, a: 0.002, d: d / Math.sqrt(r), vol: vol * v });
    });
  }

  /** Note de kazoo : dent de scie nasillarde avec vibrato. */
  function kazoo(freq, t, dur, vol = 0.16, bend = 1) {
    osc({
      type: 'sawtooth', f0: freq, f1: freq * bend, glide: 'lin', t, a: 0.03, s: dur * 0.7, d: dur * 0.3,
      vol, vib: freq * 0.03, vibRate: 7, filter: { type: 'bandpass', f: 1100, q: 1.4 },
    });
    osc({ type: 'square', f0: freq, f1: freq * bend, glide: 'lin', t, a: 0.03, s: dur * 0.7, d: dur * 0.3, vol: vol * 0.25, filter: { f: 2500 } });
  }

  const N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, C6: 1046.5 };

  const sounds = {
    // --- Grignotin mange ---
    chomp() {
      noise({ d: 0.05, vol: 0.35, f: 900, q: 0.8 });
      noise({ t: 0.045, d: 0.06, vol: 0.25, f: 2400, q: 1 });
      osc({ type: 'triangle', f0: 180, f1: 70, d: 0.09, vol: 0.3 });
    },
    crunch() {
      for (let i = 0; i < 5; i++) noise({ t: i * 0.028 + Math.random() * 0.01, d: 0.03, vol: 0.3, f: 1500 + Math.random() * 2500, q: 2 });
      osc({ type: 'triangle', f0: 140, f1: 60, d: 0.08, vol: 0.2 });
    },
    gulp() {
      osc({ type: 'sine', f0: 420, f1: 110, d: 0.16, vol: 0.4 });
      osc({ type: 'sine', f0: 900, f1: 1500, t: 0.12, d: 0.06, vol: 0.12 });
    },
    burp() {
      osc({ type: 'sawtooth', f0: 95, f1: 62, a: 0.03, s: 0.25, d: 0.25, vol: 0.32, vib: 18, vibRate: 22, filter: { f: 520, q: 3 } });
      noise({ a: 0.02, s: 0.2, d: 0.2, vol: 0.12, type: 'lowpass', f: 400 });
    },
    sniff() {
      noise({ a: 0.03, d: 0.1, vol: 0.18, f: 2600, f1: 4200, q: 3 });
      noise({ t: 0.16, a: 0.03, d: 0.12, vol: 0.2, f: 2800, f1: 4800, q: 3 });
    },
    // --- Expressions ---
    hungry() { // sifflet à coulisse qui monte + petit ressort
      osc({ type: 'sine', f0: 380, f1: 1250, glide: 'lin', a: 0.02, s: 0.25, d: 0.1, vol: 0.2, vib: 14, vibRate: 9 });
      sounds.boing(0.32, 0.12);
    },
    boing(t = 0, vol = 0.25) {
      osc({ type: 'sine', f0: 140, f1: 320, t, a: 0.005, d: 0.45, vol, vib: 60, vibRate: 28 });
      osc({ type: 'triangle', f0: 70, f1: 160, t, a: 0.005, d: 0.4, vol: vol * 0.5, vib: 30, vibRate: 28 });
    },
    pop() {
      osc({ type: 'sine', f0: 1300, f1: 300, d: 0.07, vol: 0.32 });
      noise({ d: 0.02, vol: 0.12, f: 3000 });
    },
    squeak() { // canard en caoutchouc (clics de l'interface)
      osc({ type: 'square', f0: 1450, f1: 1900, d: 0.05, vol: 0.07, filter: { f: 3200 } });
    },
    tickle() {
      [0, 0.09, 0.18, 0.27].forEach((t, i) => osc({ type: 'sine', f0: 900 + i * 120, f1: 1300 + i * 120, t, d: 0.06, vol: 0.14 }));
    },
    whoosh() {
      noise({ a: 0.12, d: 0.25, vol: 0.28, f: 500, f1: 3200, q: 1.5 });
    },
    slideDown() {
      osc({ type: 'sine', f0: 1100, f1: 300, glide: 'lin', a: 0.02, s: 0.2, d: 0.15, vol: 0.18, vib: 12, vibRate: 8 });
    },
    sad() { // trombone triste : wah wah wah waaah
      const notes = [[311, 0], [294, 0.32], [277, 0.64]];
      for (const [f, t] of notes) osc({ type: 'sawtooth', f0: f, t, a: 0.04, s: 0.16, d: 0.1, vol: 0.16, filter: { f: 900, q: 2 } });
      osc({ type: 'sawtooth', f0: 262, f1: 245, t: 0.96, a: 0.04, s: 0.6, d: 0.35, vol: 0.18, vib: 9, vibRate: 5.5, filter: { f: 800, q: 2 } });
    },
    // --- Victoires ---
    ding() { bell(1568, 0, 0.2, 1.3); },
    fanfare() { // fanfare au kazoo
      const seq = [[N.G4, 0, 0.12], [N.C5, 0.13, 0.12], [N.E5, 0.26, 0.12], [N.G5, 0.39, 0.32], [N.E5, 0.74, 0.12], [N.G5, 0.87, 0.55]];
      for (const [f, t, d] of seq) kazoo(f, t, d);
      noise({ t: 0.87, a: 0.01, d: 0.5, vol: 0.08, type: 'highpass', f: 6000 });
    },
    levelup() {
      const seq = [[N.C5, 0], [N.E5, 0.1], [N.G5, 0.2], [N.C6, 0.3]];
      for (const [f, t] of seq) bell(f, t, 0.16, 0.9);
      sounds.fanfare();
    },
    sparkle() { // succès débloqué
      [N.E5, N.G5, N.C6, N.E5 * 2].forEach((f, i) => bell(f, i * 0.07, 0.12, 0.7));
      noise({ a: 0.05, d: 0.6, vol: 0.06, type: 'highpass', f: 7000 });
    },
    // --- La machine à paquets ---
    crank() { // cliquetis de manivelle
      for (let i = 0; i < 6; i++) noise({ t: i * 0.055, d: 0.018, vol: 0.22, f: 3200 + (i % 2) * 900, q: 6 });
    },
    chug() { // moteur poussif
      osc({ type: 'square', f0: 58, f1: 50, d: 0.14, vol: 0.18, filter: { f: 260, q: 4 } });
      noise({ d: 0.08, vol: 0.12, type: 'lowpass', f: 300 });
    },
    steam() { // la cheminée crache
      noise({ a: 0.03, s: 0.15, d: 0.4, vol: 0.14, type: 'highpass', f: 2500, f1: 5000 });
    },
    whistle() { // sifflet de vapeur
      osc({ type: 'sine', f0: 1180, f1: 1260, a: 0.05, s: 0.35, d: 0.2, vol: 0.12, vib: 8, vibRate: 11 });
      osc({ type: 'sine', f0: 1480, f1: 1560, a: 0.05, s: 0.35, d: 0.2, vol: 0.08, vib: 8, vibRate: 11 });
      noise({ a: 0.05, s: 0.3, d: 0.2, vol: 0.06, type: 'bandpass', f: 1300, q: 4 });
    },
    spring() { // le paquet est éjecté
      sounds.boing(0, 0.28);
      noise({ d: 0.06, vol: 0.2, f: 600 });
    },
    thud() { // le paquet atterrit
      osc({ type: 'sine', f0: 120, f1: 45, d: 0.18, vol: 0.45 });
      noise({ d: 0.07, vol: 0.18, type: 'lowpass', f: 700 });
    },
    // --- Vie propre ---
    snore() {
      noise({ a: 0.5, s: 0.3, d: 0.6, vol: 0.07, type: 'lowpass', f: 380, q: 4 });
      osc({ type: 'sawtooth', f0: 70, f1: 62, a: 0.5, s: 0.3, d: 0.6, vol: 0.05, filter: { f: 300 } });
      osc({ type: 'sine', f0: 900, f1: 1400, t: 1.6, d: 0.35, vol: 0.05, vib: 20, vibRate: 12 });
    },
    wake() {
      osc({ type: 'sine', f0: 300, f1: 1400, a: 0.005, d: 0.18, vol: 0.2 });
      sounds.boing(0.12, 0.18);
    },
    queasy() { // mal de mer
      osc({ type: 'sine', f0: 300, f1: 180, glide: 'lin', a: 0.1, s: 0.6, d: 0.4, vol: 0.14, vib: 40, vibRate: 2.5 });
    },
    // --- Mini-jeu ---
    catch(combo = 0) {
      const f = 600 * Math.pow(1.06, Math.min(combo, 24));
      osc({ type: 'sine', f0: f, f1: f * 1.6, d: 0.08, vol: 0.2 });
      noise({ t: 0.04, d: 0.03, vol: 0.15, f: 2600 });
    },
    buzz() {
      osc({ type: 'sawtooth', f0: 110, f1: 95, a: 0.01, s: 0.15, d: 0.1, vol: 0.18, filter: { f: 700, q: 2 } });
      osc({ type: 'square', f0: 116, f1: 98, a: 0.01, s: 0.15, d: 0.1, vol: 0.08, filter: { f: 700 } });
    },
    tick() { osc({ type: 'square', f0: 2200, d: 0.02, vol: 0.05, filter: { f: 4000 } }); },
    // --- La fusée-nuage (envoi par lien) ---
    countdown(last = false) { // bip du compte à rebours
      osc({ type: 'square', f0: last ? 1320 : 880, a: 0.005, s: last ? 0.16 : 0.06, d: 0.05, vol: 0.09, filter: { f: 3200 } });
    },
    ignite() { // allumage : pchhh qui monte
      noise({ a: 0.25, s: 0.2, d: 0.5, vol: 0.22, type: 'bandpass', f: 300, f1: 1400, q: 0.8 });
      osc({ type: 'sawtooth', f0: 40, f1: 70, a: 0.2, s: 0.3, d: 0.4, vol: 0.12, filter: { f: 220, q: 3 } });
    },
    liftoff() { // décollage
      noise({ a: 0.08, s: 0.5, d: 1.1, vol: 0.3, type: 'bandpass', f: 380, f1: 2600, q: 0.7 });
      osc({ type: 'sine', f0: 180, f1: 900, a: 0.05, s: 0.35, d: 0.7, vol: 0.12, vib: 15, vibRate: 9 });
    },
    rumble() { // le moteur pendant la montée (répété)
      noise({ a: 0.05, s: 0.25, d: 0.25, vol: 0.12, type: 'lowpass', f: 260, q: 2 });
      osc({ type: 'sawtooth', f0: 50 + Math.random() * 10, a: 0.05, d: 0.4, vol: 0.05, filter: { f: 200 } });
    },
    pouf() { // la fusée plonge dans le nuage
      noise({ a: 0.01, d: 0.4, vol: 0.24, type: 'lowpass', f: 1400, f1: 260 });
      osc({ type: 'sine', f0: 520, f1: 170, d: 0.28, vol: 0.18 });
    },
    fizzle() { // panne : pfffft
      noise({ a: 0.02, s: 0.3, d: 0.5, vol: 0.18, type: 'bandpass', f: 2200, f1: 400, q: 1.5 });
      osc({ type: 'sine', f0: 700, f1: 120, glide: 'lin', a: 0.02, s: 0.3, d: 0.3, vol: 0.12, vib: 20, vibRate: 14 });
    },
    chute() { // le parachute s'ouvre : flop !
      noise({ a: 0.004, d: 0.14, vol: 0.26, type: 'bandpass', f: 900, q: 0.8 });
      osc({ type: 'sine', f0: 420, f1: 260, d: 0.32, vol: 0.12, vib: 25, vibRate: 7 });
    },
    // compatibilité
    click() { sounds.squeak(); },
  };

  // ---------- Voix ----------

  const VOICES = ['hello', 'hungry', 'yum', 'nomnom', 'pardon', 'tada', 'package', 'machine', 'ohno', 'tickle',
    'levelup', 'achievement', 'yawn', 'huh', 'seasick', 'usb', 'game', 'yuck', 'liftoff', 'cloud'];
  let voiceEl = null;
  let voiceUntil = 0;
  const cache = new Map();

  function clip(id) {
    // Grillotine a ses propres fichiers (montés plus haut) et dit son nom dans « hello ».
    const src = who === 'grillotine'
      ? `voices/grillotine/${lang}/${id === 'hello' ? 'hello_g' : id}.mp3`
      : `voices/${lang}/${id}.mp3`;
    let a = cache.get(src);
    if (!a) {
      a = new Audio(src);
      a.preload = 'auto';
      // Dès qu'une réplique se termine (ou échoue), la suivante peut parler.
      const free = () => { if (voiceEl === a) voiceUntil = performance.now() + 200; };
      a.addEventListener('ended', free);
      a.addEventListener('error', free);
      cache.set(src, a);
    }
    return a;
  }

  /** Charge à l'avance les répliques de la langue courante : la première lecture est immédiate. */
  function preloadVoices() {
    for (const id of VOICES) clip(id).load();
  }

  function voice(id, { force = false, rate = 1.08 } = {}) {
    if (!voiceOn) return;
    const t = performance.now();
    if (!force && t < voiceUntil) return;
    const a = clip(id);
    if (voiceEl && voiceEl !== a) voiceEl.pause();
    voiceEl = a;
    a.preservesPitch = false; // plus aigu, plus « dessin animé »
    a.playbackRate = rate;
    a.volume = voiceVol;
    a.currentTime = 0;
    // Tant qu'elle parle, pas d'autre réplique (sauf si forcée). Garde-fou : 4 s.
    const dur = Number.isFinite(a.duration) && a.duration ? (a.duration / rate) * 1000 + 200 : 4000;
    voiceUntil = t + dur;
    a.play().catch(() => { if (voiceEl === a) voiceUntil = 0; });
  }

  return {
    play(name, ...args) {
      if (!enabled || !sounds[name]) return;
      try { ac(); sounds[name](...args); } catch { /* son facultatif */ }
    },
    voice,
    setEnabled(v) { enabled = !!v; },
    /** Volumes de 0 à 1 ; s'appliquent tout de suite, même à une réplique en cours. */
    setVolumes({ sfx: s, voice: v } = {}) {
      if (Number.isFinite(s)) {
        sfxVol = Math.min(1, Math.max(0, s));
        if (master) master.gain.setTargetAtTime(0.5 * sfxVol, ctx.currentTime, 0.02);
      }
      if (Number.isFinite(v)) {
        voiceVol = Math.min(1, Math.max(0, v));
        if (voiceEl) voiceEl.volume = voiceVol;
      }
    },
    setVoice(v) {
      voiceOn = !!v;
      if (!voiceOn && voiceEl) voiceEl.pause();
    },
    setLang(l) {
      const next = l === 'en' ? 'en' : 'fr';
      const changed = next !== lang || !cache.size;
      lang = next;
      if (changed) preloadVoices();
    },
    setWho(w) {
      const next = w === 'grillotine' ? 'grillotine' : 'grignotin';
      if (next === who) return;
      who = next;
      if (voiceEl) voiceEl.pause();
      voiceUntil = 0;
      preloadVoices();
    },
    voices: VOICES,
  };
})();
