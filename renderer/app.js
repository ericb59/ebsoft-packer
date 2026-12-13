'use strict';
(() => {
  const api = window.api;
  const sfx = window.sfx;
  const L = window.I18N;
  const t = (...a) => L.t(...a);
  const S = (...a) => L.say(...a);
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const monster = $('#monster');
  const speech = $('#speech');
  const fx = $('#fx');
  const pkg = $('#package');
  const stage = $('#stage');
  const machine = $('#machine');

  let settings = {};
  let stats = { crumbs: 0, bytes: 0, zips: 0, cleans: 0, dsStore: 0, usb: 0 };
  let achievements = {};
  let finder = { available: false, installed: false };
  let items = [];           // [{ path, name, kind, summary }]
  let zipPaths = [];        // derniers paquets fabriqués
  let working = false;
  let gameOn = false;
  let mood = 'idle';
  let view = 'empty';
  let viewBefore = 'empty'; // vue à retrouver en quittant une vue « par-dessus »
  let doneState = null;     // pour réécrire l'écran de fin si la langue change
  let lastActivity = Date.now();
  let tickles = 0;
  let sendJob = null;       // envoi par lien en préparation { files, dirs, from }
  let sendDur = 259200;     // durée choisie pour ce lien (secondes)
  let sentState = null;     // dernier envoi réussi { uploads, errors, cancelled }
  let historyTab = 'packages';

  const OVERLAYS = ['stats', 'settings', 'help', 'history', 's3', 'update'];
  // Même barème que src/progress.js (un test vérifie qu'ils restent identiques).
  const RANK_MINS = [0, 200, 1000, 5000, 25000, 100000];
  const rankIndex = (n) => RANK_MINS.reduce((best, min, i) => (n >= min ? i : best), 0);

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const sum = (arr, f) => arr.reduce((acc, x) => acc + (f(x) || 0), 0);
  const fmtSize = (b) => L.fmtSize(b);
  const num = (n) => L.num(n);
  const voice = (id, o) => sfx.voice(id, o);

  function setWorking(v) {
    working = v;
    api.setWorking(v);
  }

  // ---------- Langue ----------

  function applyLang(l, announce) {
    L.setLang(l);
    sfx.setLang(l);
    $$('#langMini button').forEach((b) => b.classList.toggle('on', b.dataset.lang === L.lang));
    $$('#langSeg button').forEach((b) => b.classList.toggle('on', b.dataset.lang === (settings.lang || 'auto')));
    applyDest();
    if (view === 'scanned') renderList(true);
    if (view === 'stats') renderStats();
    if (view === 'settings') renderSettings();
    if (view === 'history') renderHistory();
    if (view === 'usb') renderUsb();
    if (view === 'done' && doneState) renderDone();
    if (view === 'send') renderSend();
    if (view === 'sent') renderSent();
    if (view === 's3') applyProviderHints();
    if (view === 'history' && historyTab === 'uploads') renderUploads();
    if (view === 'update') renderUpdate();
    renderVersionTip();
    if (announce && !working) {
      sfx.play('pop');
      say(S('hello', L.scene(currentBg())));
    }
  }

  /** Applique le personnage : dessin, voix, textes. Rend true s'il a changé. */
  function applyWho(w) {
    const next = w === 'grillotine' ? 'grillotine' : 'grignotin';
    monster.dataset.who = next;
    monster.setAttribute('aria-label', next === 'grillotine' ? 'Grillotine' : 'Grignotin');
    sfx.setWho(next);
    $$('#whoSeg button').forEach((b) => b.classList.toggle('on', b.dataset.who === next));
    if (L.who === next) return false;
    L.setWho(next);
    return true;
  }

  let swapping = false;
  async function setWho(w) {
    if (swapping || w === (settings.character || 'grignotin')) return;
    swapping = true;
    if (mood === 'sleep') wakeUp(true);
    sfx.play('whoosh');
    monster.classList.remove('swap');
    void monster.getBoundingClientRect();
    monster.classList.add('swap');
    await sleep(330); // au plus fin de la pirouette, on change de personnage
    applySettings(await api.setSettings({ character: w }));
    sfx.play('sparkle');
    await sleep(380);
    monster.classList.remove('swap');
    say(S('hello', L.scene(currentBg())));
    voice('hello', { force: true });
    swapping = false;
  }

  async function setLang(l) {
    if (l === (settings.lang || 'auto') && l !== 'auto' && L.lang === l) return;
    sfx.play('squeak');
    applySettings(await api.setSettings({ lang: l }), true);
  }

  // ---------- Décors ----------

  const BACKGROUNDS = ['cuisine', 'usine', 'piquenique', 'bureau', 'espace', 'tanniere', 'boulangerie', 'fete', 'hiver', 'ocean'];
  let bgIndex = -1;
  let bgFront = 0;
  const currentBg = () => BACKGROUNDS[bgIndex] || '';

  async function changeBackground(announce) {
    let i;
    do { i = Math.floor(Math.random() * BACKGROUNDS.length); } while (BACKGROUNDS.length > 1 && i === bgIndex);
    bgIndex = i;
    const layers = $$('.bg-layer');
    const next = layers[1 - bgFront];
    const img = new Image();
    img.src = `backgrounds/${BACKGROUNDS[i]}.webp`;
    try { await img.decode(); } catch { return; }
    next.style.backgroundImage = `url("${img.src}")`;
    next.classList.add('on');
    layers[bgFront].classList.remove('on');
    bgFront = 1 - bgFront;
    if (announce && !working) say(L.scene(BACKGROUNDS[i]));
  }
  setInterval(() => { if (!working && !gameOn && !document.hidden) changeBackground(false); }, 4 * 60 * 1000);
  document.addEventListener('dblclick', (e) => {
    if (e.target === document.body || e.target.id === 'stage' || e.target.tagName === 'MAIN') changeBackground(true);
  });

  // ---------- Monstre ----------

  function setMood(m) {
    if (mood === 'sleep' && m !== 'sleep') stopZzz();
    mood = m;
    monster.dataset.state = m;
  }

  function say(text) {
    // En français, « ! ? : ; » ne partent jamais seuls à la ligne (espace insécable).
    if (L.lang === 'fr') text = String(text).replace(/ ([!?:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
    speech.textContent = text;
    speech.classList.remove('pop');
    void speech.offsetWidth;
    speech.classList.add('pop');
    aimBubble();
  }

  /*
   * La pointe de la bulle vise toujours le visage du personnage, où qu'ils soient :
   * par-dessous si le visage est plus bas, sinon sur le côté qui lui fait face.
   * On recalcule à chaque réplique, quand la fenêtre change de taille et pendant
   * les déplacements du personnage (machine, fusée, mini-jeu…).
   */
  let aimUntil = 0;
  let aimFrame = 0;
  function aimNow() {
    const b = speech.getBoundingClientRect();
    const m = monster.getBoundingClientRect();
    if (!b.width || !m.width) return;
    const s = m.width / 300;
    const tx = m.left + 150 * s;            // milieu du visage
    const ty = m.top + 110 * s;             // hauteur des yeux
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    let side;
    let pos;
    let lean;
    if (ty > b.bottom - 6) {
      side = 'bottom';
      pos = clamp(tx - b.left, 26, b.width - 26);
      // Plus le visage est loin sur le côté, plus la pointe penche vers lui.
      lean = clamp(Math.atan2(tx - (b.left + pos), ty - b.bottom) * 180 / Math.PI, -28, 28);
    } else {
      side = tx < b.left + b.width / 2 ? 'left' : 'right';
      pos = clamp(ty - b.top, 16, b.height - 16);
      lean = 0;
    }
    speech.dataset.tail = side;
    speech.style.setProperty('--tail', pos.toFixed(1) + 'px');
    speech.style.setProperty('--lean', lean.toFixed(1) + 'deg');
  }
  function aimBubble(ms = 900) {
    aimUntil = Math.max(aimUntil, performance.now() + ms);
    if (aimFrame) return;
    const loop = () => {
      aimNow();
      aimFrame = performance.now() < aimUntil ? requestAnimationFrame(loop) : 0;
    };
    aimFrame = requestAnimationFrame(loop);
  }
  window.addEventListener('resize', () => aimBubble(300));
  // Le personnage se déplace quand la scène change de mode (machine, fusée, jeu…).
  new MutationObserver(() => aimBubble(1100)).observe(stage, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => aimBubble(700)).observe(monster, { attributes: true, attributeFilter: ['style', 'class'] });

  function calmDown(from, ms) {
    setTimeout(() => { if (!working && !gameOn && mood === from) setMood('idle'); }, ms);
  }

  function showView(name) {
    view = name;
    $$('.view').forEach((v) => { v.hidden = v.dataset.view !== name; });
  }

  const eyes = [...monster.querySelectorAll('.eye')].map((eye) => {
    const c = eye.querySelector('.eye-white');
    return { pupil: eye.querySelector('.pupil'), cx: +c.getAttribute('cx'), cy: +c.getAttribute('cy') };
  });
  function lookAt(x, y) {
    const r = monster.getBoundingClientRect();
    const s = r.width / 300;
    for (const e of eyes) {
      const dx = x - (r.left + e.cx * s);
      const dy = y - (r.top + e.cy * s);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 160) * 10;
      e.pupil.style.transform = `translate(${(dx / d) * k}px, ${(dy / d) * k}px)`;
    }
  }
  document.addEventListener('mousemove', (e) => { lastActivity = Date.now(); lookAt(e.clientX, e.clientY); });
  document.addEventListener('keydown', () => { lastActivity = Date.now(); });

  (function blinkLoop() {
    setTimeout(async () => {
      monster.classList.add('blink');
      await sleep(130);
      monster.classList.remove('blink');
      if (Math.random() < 0.25) {
        await sleep(160);
        monster.classList.add('blink');
        await sleep(120);
        monster.classList.remove('blink');
      }
      blinkLoop();
    }, rand(2200, 5200));
  })();

  monster.addEventListener('mouseenter', () => { if (mood === 'sleep') wakeUp(); });
  monster.addEventListener('click', async () => {
    if (mood === 'sleep') { wakeUp(); return; }
    if (working || gameOn || ['hungry', 'seasick', 'wake'].includes(mood)) return;
    tickles++;
    if (tickles >= ACH_GOAL.tickle) unlock('tickle');
    const before = mood;
    sfx.play('tickle');
    if (Math.random() < 0.5) voice('tickle');
    setMood('excited');
    say(L.pick('tickles'));
    await sleep(1100);
    if (!working && mood === 'excited') setMood(before === 'excited' ? 'idle' : before);
  });

  function mouthPoint() {
    const r = monster.getBoundingClientRect();
    return { x: r.left + r.width * 0.5, y: r.top + r.height * (195 / 300) };
  }

  // ---------- Vie propre : sieste et mal de mer ----------

  let zzzTimer = null;
  let snores = 0;

  function spawnZ() {
    const z = document.createElement('span');
    z.className = 'z';
    z.textContent = Math.random() < 0.5 ? 'Z' : 'z';
    const mr = monster.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    z.style.left = `${mr.left - sr.left + mr.width * 0.7}px`;
    z.style.top = `${mr.top - sr.top + mr.height * 0.25}px`;
    $('#zzz').appendChild(z);
    z.addEventListener('animationend', () => z.remove());
  }

  function fallAsleep() {
    setMood('sleep');
    say(S('sleep'));
    voice('yawn');
    snores = 0;
    spawnZ();
    let n = 0;
    zzzTimer = setInterval(() => {
      spawnZ();
      n++;
      if (n % 5 === 0 && snores < 3) { snores++; sfx.play('snore'); }
    }, 1100);
  }

  function stopZzz() {
    clearInterval(zzzTimer);
    zzzTimer = null;
  }

  function wakeUp(quiet) {
    if (mood !== 'sleep') return;
    lastActivity = Date.now();
    setMood('wake');
    if (!quiet) {
      sfx.play('wake');
      voice('huh', { force: true });
      say(S('wake'));
    }
    calmDown('wake', 900);
  }

  setInterval(() => {
    if (working || gameOn || mood !== 'idle' || document.hidden) return;
    if (!['empty', 'scanned', 'done'].includes(view)) return;
    if (Date.now() - lastActivity > 60000) fallAsleep();
  }, 5000);

  api.onShaken(() => {
    if (working || gameOn || mood === 'seasick') return;
    if (mood === 'sleep') stopZzz();
    setMood('seasick');
    sfx.play('queasy');
    voice('seasick', { force: true });
    say(S('seasick'));
    calmDown('seasick', 3400);
  });

  // ---------- Effets ----------

  const DOC_ICON = '<svg viewBox="0 0 14 17"><path d="M1 1 H9 L13 5 V16 H1 Z"/><path d="M9 1 V5 H13" fill="none"/></svg>';

  /** Fait voler des étiquettes de fichiers vers une cible (bouche ou trémie de la machine). */
  function launchFlyers(names, total, cap, target, onArrive, className = '') {
    const n = Math.min(Math.max(total, 1), cap);
    const list = names && names.length ? names : ['.DS_Store'];
    const jobs = [];
    for (let i = 0; i < n; i++) {
      jobs.push(new Promise((resolve) => {
        setTimeout(() => {
          const el = document.createElement('div');
          el.className = 'flyer ' + className;
          el.innerHTML = DOC_ICON;
          const label = document.createElement('span');
          label.textContent = list[i % list.length].slice(0, 22);
          el.appendChild(label);
          fx.appendChild(el);
          const W = window.innerWidth;
          const H = window.innerHeight;
          const m = target();
          const w = el.offsetWidth;
          const h = el.offsetHeight;
          const fromLeft = Math.random() < 0.5;
          const sx = fromLeft ? rand(10, W * 0.35) : rand(W * 0.55, W - w - 10);
          const sy = rand(H * 0.55, H - 90);
          const mx = (sx + m.x) / 2 + (fromLeft ? -60 : 60);
          const my = Math.min(sy, m.y) - rand(60, 140);
          const rot = rand(-40, 40);
          const anim = el.animate([
            { transform: `translate(${sx}px, ${sy}px) rotate(0deg) scale(.6)`, opacity: 0 },
            { transform: `translate(${sx}px, ${sy - 10}px) rotate(${rot / 3}deg) scale(1)`, opacity: 1, offset: 0.12 },
            { transform: `translate(${mx}px, ${my}px) rotate(${rot}deg) scale(1)`, offset: 0.6 },
            { transform: `translate(${m.x - w / 2}px, ${m.y - h / 2}px) rotate(${rot * 2}deg) scale(.15)`, opacity: 0.9 },
          ], { duration: rand(780, 1000), easing: 'cubic-bezier(.45,.05,.75,.6)', fill: 'forwards' });
          anim.onfinish = () => {
            el.remove();
            onArrive(i, m);
            resolve();
          };
        }, i * 170);
      }));
    }
    return Promise.all(jobs);
  }

  const eatArrive = (i, p) => { sfx.play(i % 2 ? 'crunch' : 'chomp'); crumbs(p); };

  function crumbs(p) {
    const colors = ['#f6c98f', '#d8955a', '#fff', '#c9b6ff'];
    for (let i = 0; i < 7; i++) {
      const c = document.createElement('div');
      c.className = 'crumb';
      const size = rand(5, 10);
      c.style.width = c.style.height = size + 'px';
      c.style.background = colors[i % colors.length];
      fx.appendChild(c);
      const a = rand(Math.PI * 0.1, Math.PI * 0.9);
      const dist = rand(30, 70);
      const ex = p.x + Math.cos(a) * dist * (Math.random() < 0.5 ? -1 : 1);
      const ey = p.y + Math.sin(a) * dist * 0.4 + 40;
      c.animate([
        { transform: `translate(${p.x}px, ${p.y}px)`, opacity: 1 },
        { transform: `translate(${(p.x + ex) / 2}px, ${p.y - rand(10, 30)}px)`, offset: 0.4 },
        { transform: `translate(${ex}px, ${ey}px)`, opacity: 0 },
      ], { duration: rand(500, 800), easing: 'ease-out' }).onfinish = () => c.remove();
    }
  }

  function confetti(amount = 90) {
    const colors = ['#ff6b6b', '#ffd166', '#3ddc97', '#7c4dff', '#ff7eb6', '#8ec5ff'];
    const W = window.innerWidth;
    const H = window.innerHeight;
    for (let i = 0; i < amount; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.background = colors[i % colors.length];
      fx.appendChild(c);
      const x = rand(0, W);
      const drift = rand(-120, 120);
      const spin = rand(360, 1080) * (Math.random() < 0.5 ? -1 : 1);
      c.animate([
        { transform: `translate(${x}px, -20px) rotate(0deg)` },
        { transform: `translate(${x + drift}px, ${H + 30}px) rotate(${spin}deg)` },
      ], { duration: rand(1600, 2800), delay: rand(0, 400), easing: 'cubic-bezier(.25,.6,.5,1)', fill: 'both' })
        .onfinish = () => c.remove();
    }
  }

  function hidePackage() { pkg.hidden = true; }

  // ---------- La machine à paquets ----------

  let machineSounds = null;

  async function machineIn() {
    if (!machine.hidden && !machine.classList.contains('leave')) return;
    machine.hidden = false;
    machine.className = 'enter';
    stage.classList.add('machine-on');
    sfx.play('whoosh');
    await sleep(700);
    machine.classList.remove('enter');
  }

  function machineWork(on) {
    machine.classList.toggle('working', on);
    clearInterval(machineSounds);
    machineSounds = null;
    if (on) {
      let beat = 0;
      sfx.play('crank');
      machineSounds = setInterval(() => {
        beat++;
        sfx.play(beat % 2 ? 'chug' : 'crank');
        if (beat % 4 === 0) sfx.play('steam');
      }, 500);
    }
  }

  async function machineOut() {
    machineWork(false);
    if (machine.hidden) return;
    machine.className = 'leave';
    stage.classList.remove('machine-on');
    await sleep(500);
    if (machine.classList.contains('leave')) { machine.hidden = true; machine.className = ''; }
  }

  function machinePoint(x, y) {
    const r = machine.getBoundingClientRect();
    return { x: r.left + r.width * (x / 200), y: r.top + r.height * (y / 230) };
  }
  const hopperPoint = () => machinePoint(61, 40);
  const hopperArrive = (i) => { if (i % 2 === 0) sfx.play('gulp'); };

  /** La machine siffle, sursaute et recrache le paquet emballé. */
  async function machineSpit(name, quick) {
    machine.classList.add('hot');
    sfx.play('whistle');
    sfx.play('steam');
    await sleep(quick ? 300 : 600);
    machineWork(false);
    machine.classList.remove('hot');
    machine.classList.add('ding');
    sfx.play('ding');
    setTimeout(() => machine.classList.remove('ding'), 520);

    pkg.querySelector('.package-name').textContent = name;
    pkg.hidden = false;
    const pr = pkg.getBoundingClientRect();
    const slot = machinePoint(146, 182);
    const dx = slot.x - (pr.left + pr.width / 2);
    const dy = slot.y - (pr.top + pr.height / 2);
    sfx.play('spring');
    await pkg.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(.15) rotate(20deg)`, opacity: 0 },
      { transform: `translate(${dx * 0.6}px, ${dy - 150}px) scale(.8) rotate(-200deg)`, opacity: 1, offset: 0.45 },
      { transform: 'translate(0, 0) scale(1.15, .8) rotate(-360deg)', offset: 0.8 },
      { transform: 'translate(0, -16px) scale(.95, 1.06) rotate(-360deg)', offset: 0.9 },
      { transform: 'translate(0, 0) scale(1) rotate(-360deg)' },
    ], { duration: quick ? 650 : 950, easing: 'cubic-bezier(.3,.1,.4,1)' }).finished;
    sfx.play('thud');
  }

  // ---------- Statistiques, rang et cadeaux ----------

  function applyStats(s, bump) {
    if (!s) return;
    stats = s;
    $('#statsCount').textContent = L.compact(s.crumbs);
    setRankLook(rankIndex(s.crumbs), false);
    if (bump) {
      const b = $('#statsBadge');
      b.classList.remove('bump');
      void b.offsetWidth;
      b.classList.add('bump');
    }
  }

  const GIFT_CLASS = ['', '.acc-bib', '.acc-toque', '.acc-fork', '.acc-crown', '.acc-cape'];
  // Objets gagnés aux rangs 1 à 5 : on peut choisir de les porter ou non.
  const OUTFIT = ['', 'bib', 'toque', 'fork', 'crown', 'cape'];
  const OUTFIT_ICONS = ['', '🍼', '🧑‍🍳', '🍴', '👑', '🦸'];

  function applyOutfit() {
    monster.dataset.off = (settings.outfitOff || []).join(' ');
  }

  function renderWardrobe() {
    const box = $('#wardrobe');
    box.textContent = '';
    const i = rankIndex(stats.crumbs);
    const off = settings.outfitOff || [];
    // Seuls les objets déjà gagnés apparaissent ; rien à montrer avant le premier rang.
    box.closest('.wardrobe').hidden = i < 1;
    for (let k = 1; k <= Math.min(i, OUTFIT.length - 1); k++) {
      const id = OUTFIT[k];
      const worn = !off.includes(id);
      const b = document.createElement('button');
      b.className = 'wear' + (worn ? ' on' : '');
      b.dataset.item = id;
      const ico = document.createElement('span');
      ico.className = 'wear-ico';
      ico.textContent = OUTFIT_ICONS[k];
      const name = document.createElement('span');
      name.textContent = t('outfit')[k];
      b.append(ico, name);
      b.setAttribute('aria-pressed', String(worn));
      // La toque se cache sous la couronne quand les deux sont portées.
      const under = id === 'toque' && worn && i >= 4 && !off.includes('crown');
      b.title = `${t('outfit')[k]} · ${under ? t('wardrobeUnder') : worn ? t('wardrobeOn') : t('wardrobeOff')}`;
      if (under) b.classList.add('under');
      b.addEventListener('click', () => toggleOutfit(k));
      box.appendChild(b);
    }
  }

  async function toggleOutfit(k) {
    const id = OUTFIT[k];
    const off = new Set(settings.outfitOff || []);
    const wearing = !off.has(id);
    if (wearing) off.add(id); else off.delete(id);
    applySettings(await api.setSettings({ outfitOff: [...off] }));
    sfx.play(wearing ? 'slideDown' : 'sparkle');
    if (!wearing) {
      const el = monster.querySelector(GIFT_CLASS[k]);
      if (el) { el.classList.remove('gift'); void el.getBoundingClientRect(); el.classList.add('gift'); }
    }
    say(wearing ? S('wearOff', t('myGifts')[k]) : S('wearOn', t('myGifts')[k]));
    if (view === 'stats') renderWardrobe();
  }

  function setRankLook(i, animate) {
    monster.dataset.rank = String(i);
    if (animate && GIFT_CLASS[i]) {
      const el = monster.querySelector(GIFT_CLASS[i]);
      if (el) { el.classList.remove('gift'); void el.getBoundingClientRect(); el.classList.add('gift'); }
    }
  }

  function renderStats() {
    const ranks = t('ranks');
    const gifts = t('gifts');
    const i = rankIndex(stats.crumbs);
    const next = RANK_MINS[i + 1];
    $('#rankTitle').textContent = ranks[i];
    if (next !== undefined) {
      const pct = ((stats.crumbs - RANK_MINS[i]) / (next - RANK_MINS[i])) * 100;
      $('#rankBar').style.width = Math.max(2, pct).toFixed(1) + '%';
      $('#rankNext').textContent = t('toNext', next - stats.crumbs, ranks[i + 1]);
    } else {
      $('#rankBar').style.width = '100%';
      $('#rankNext').textContent = t('maxRank');
    }
    $('#stCrumbs').textContent = L.compact(stats.crumbs);
    $('#stBytes').textContent = fmtSize(stats.bytes);
    $('#stZips').textContent = L.compact(stats.zips);
    $('#stCleans').textContent = L.compact(stats.cleans);
    renderAchievements();
    renderWardrobe();
    $('#achHint').textContent = next !== undefined ? t('nextGift', gifts[i + 1], ranks[i + 1]) : t('allGifts');
  }

  function showStats() {
    showOverlay('stats');
  }

  async function celebrateLevel(before) {
    const a = rankIndex(before);
    const b = rankIndex(stats.crumbs);
    if (b <= a) return;
    await sleep(1600);
    setMood('happy');
    sfx.play('levelup');
    voice('levelup', { force: true });
    confetti(140);
    setRankLook(b, true);
    say(S('levelUp', t('ranks')[b], t('gifts')[b]));
    calmDown('happy', 4000);
  }

  // ---------- Succès ----------

  const ACH_ICONS = {
    first_meal: '🍪', ds100: '🧹', ds1000: '💥', macosx: '🏺', zip_fix: '🔧', win_crumbs: '🪟', multi: '🍱',
    feast: '🎉', big_zip: '🐘', usb: '🔑', share: '📮', night_owl: '🦉', tickle: '🤭', gamer: '🕹️', cloud: '☁️',
  };
  // Objectifs des succès (relevés en 1.3.0).
  const ACH_GOAL = {
    ds100: 500, ds1000: 5000, macosx: 10, zip_fix: 5, win_crumbs: 100, multi: 20, feast: 2000,
    big_zip: 5e9, usb: 5, share: 10, night_owl: 3, tickle: 50, gamer: 100, cloud: 10,
  };
  // Compteurs cumulés, pour les succès qui en ont un : progression « 123 / 500 » dans le ventre.
  const ACH_COUNT = {
    ds100: () => stats.dsStore, ds1000: () => stats.dsStore, macosx: () => stats.macosx, zip_fix: () => stats.zipFix,
    win_crumbs: () => stats.winCrumbs, usb: () => stats.usb, share: () => stats.shares, cloud: () => stats.uploads,
    night_owl: () => stats.nights, gamer: () => settings.bestGame,
  };
  const achNow = (id) => Number(ACH_COUNT[id] && ACH_COUNT[id]()) || 0;
  const reached = (id) => achNow(id) >= ACH_GOAL[id];

  /** Compte un partage ou un envoi, puis débloque le succès si l'objectif est atteint. */
  async function countUp(key, n, id) {
    const next = await api.bumpStat(key, n);
    if (next) stats = next;
    if (reached(id)) unlock(id);
  }

  const toastQueue = [];
  let toastBusy = false;
  let freshAch = new Set();

  async function unlock(id) {
    if (achievements[id]) return;
    achievements = { ...achievements, [id]: new Date().toISOString() }; // évite les doublons pendant l'appel
    const saved = await api.unlock(id);
    if (saved) achievements = saved;
    freshAch.add(id);
    toastQueue.push(id);
    if (!toastBusy) runToasts();
  }

  async function runToasts() {
    toastBusy = true;
    await sleep(900);
    while (toastQueue.length) {
      const id = toastQueue.shift();
      const [name] = L.ach(id);
      const el = $('#toast');
      el.querySelector('.toast-ico').textContent = ACH_ICONS[id] || '🏆';
      el.querySelector('.toast-title').textContent = t('achUnlocked');
      el.querySelector('.toast-sub').textContent = name;
      el.classList.remove('out');
      el.hidden = false;
      sfx.play('sparkle');
      voice('achievement');
      if (view === 'stats') renderAchievements();
      await sleep(2600);
      el.classList.add('out');
      await sleep(360);
      el.hidden = true;
    }
    toastBusy = false;
  }

  function renderAchievements() {
    const grid = $('#achGrid');
    grid.textContent = '';
    const ids = L.achIds();
    let got = 0;
    for (const id of ids) {
      const [name, desc] = L.ach(id);
      const on = !!achievements[id];
      if (on) got++;
      const b = document.createElement('button');
      b.className = 'ach' + (on ? '' : ' locked') + (freshAch.has(id) ? ' fresh' : '');
      b.textContent = on ? ACH_ICONS[id] : '?';
      const prog = !on && ACH_COUNT[id] ? ` · ${num(Math.min(achNow(id), ACH_GOAL[id]))} / ${num(ACH_GOAL[id])}` : '';
      b.title = on ? `${name} — ${desc}` : `🔒 ${desc}${prog}`;
      const hint = () => { $('#achHint').textContent = on ? `${ACH_ICONS[id]} ${name} — ${desc}` : `🔒 ${desc}${prog}`; };
      b.addEventListener('mouseenter', hint);
      b.addEventListener('click', () => { sfx.play('squeak'); hint(); });
      grid.appendChild(b);
    }
    freshAch = new Set();
    $('#achCount').textContent = `${got} / ${ids.length}`;
  }

  function checkAchievements({ results = [], itemCount = 1, removed = 0 }) {
    if (stats.crumbs > 0) unlock('first_meal');
    // Compteurs cumulés (tenus par le processus principal, d'une session à l'autre).
    for (const id of ['ds100', 'ds1000', 'macosx', 'zip_fix', 'win_crumbs', 'usb', 'night_owl']) if (reached(id)) unlock(id);
    // Exploits d'un seul passage.
    if (itemCount >= ACH_GOAL.multi) unlock('multi');
    if (removed >= ACH_GOAL.feast) unlock('feast');
    if (results.some((r) => r.zipSize >= ACH_GOAL.big_zip)) unlock('big_zip');
  }

  // ---------- Clic droit du Finder ----------

  function applyFinder(s) {
    if (!s) return;
    finder = { available: !!s.available, installed: !!s.installed };
    $('#finderTip').hidden = !finder.available || finder.installed;
    renderFinderRow();
  }

  function renderFinderRow() {
    const row = $('#finderRow');
    row.textContent = '';
    if (!finder.available) { row.textContent = t('optFinderDev'); return; }
    const btn = document.createElement('button');
    btn.className = 'link';
    btn.textContent = finder.installed ? t('optFinderOn') : t('optFinderOff');
    btn.onclick = () => toggleFinder(!finder.installed);
    row.append(btn);
  }

  async function toggleFinder(on) {
    sfx.play('squeak');
    const r = on ? await api.finderInstall() : await api.finderUninstall();
    finderResult(r, on);
  }

  function finderResult(r, on) {
    if (!r) return;
    if (!r.ok) { setMood('sad'); sfx.play('sad'); say(r.error); calmDown('sad', 2600); return; }
    applyFinder(r);
    if (r.installed) {
      setMood('happy');
      sfx.play('ding');
      say(S('finderOn'));
      calmDown('happy', 2500);
    } else if (on === false || !r.installed) {
      sfx.play('slideDown');
      say(S('finderOff'));
    }
  }

  // ---------- Réglages ----------

  const opts = () => ({ hiddenAll: !!settings.hiddenAll, winSafe: settings.winSafe !== false, winJunk: !!settings.winJunk });

  function applyDest() {
    const dest = $('#btnDest');
    dest.textContent = settings.destLabel || t('destAsk');
    dest.title = settings.destDir || t('destPick');
  }

  function applySettings(s, announce) {
    if (!s) return;
    settings = s;
    sfx.setEnabled(s.sound);
    sfx.setVoice(s.voice !== false);
    sfx.setVolumes({ sfx: level(s.sfxVolume), voice: level(s.voiceVolume) });
    if (s.version) $('#appVersion').textContent = `v${s.version}`;
    const whoChanged = applyWho(s.character);
    applyOutfit();
    $('#optSound').checked = !!s.sound;
    $('#optVoice').checked = s.voice !== false;
    renderSettings();
    applyStats(s.stats);
    if (s.achievements) achievements = s.achievements;
    if (s.finder) applyFinder(s.finder);
    const l = s.langEffective || 'fr';
    if (l !== L.lang || announce || whoChanged) applyLang(l, announce);
    else {
      $$('#langMini button').forEach((b) => b.classList.toggle('on', b.dataset.lang === L.lang));
      $$('#langSeg button').forEach((b) => b.classList.toggle('on', b.dataset.lang === (s.lang || 'auto')));
      applyDest();
    }
  }

  const level = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1);

  function renderVolumes() {
    for (const [id, key] of [['#volSfx', 'sfxVolume'], ['#volVoice', 'voiceVolume']]) {
      const pct = Math.round(level(settings[key]) * 100);
      $(id).value = String(pct);
      $(id + 'Out').textContent = pct + ' %';
      $(id).style.setProperty('--fill', pct + '%');
    }
  }

  function renderSettings() {
    renderVolumes();
    $$('[data-opt]').forEach((el) => {
      const k = el.dataset.opt;
      el.checked = k === 'winSafe' ? settings.winSafe !== false : !!settings[k];
    });
    renderFinderRow();
    renderS3Row();
  }

  async function toggle(key, value) {
    applySettings(await api.setSettings({ [key]: value }));
    sfx.play('squeak');
    if (key === 'hiddenAll' && value) say(S('hiddenWarn'));
    if (['hiddenAll', 'winSafe', 'winJunk'].includes(key) && items.length && !working) rescanAll(true);
  }
  $('#optSound').addEventListener('change', (e) => toggle('sound', e.target.checked));
  $('#optVoice').addEventListener('change', async (e) => {
    await toggle('voice', e.target.checked);
    if (e.target.checked) voice('yum', { force: true });
  });
  $$('[data-opt]').forEach((el) => el.addEventListener('change', () => toggle(el.dataset.opt, el.checked)));

  // Curseurs de volume : on entend le réglage pendant qu'on glisse, on l'enregistre au lâcher.
  for (const [id, key, kind] of [['#volSfx', 'sfxVolume', 'sfx'], ['#volVoice', 'voiceVolume', 'voice']]) {
    const el = $(id);
    el.addEventListener('input', () => {
      const v = Number(el.value) / 100;
      sfx.setVolumes({ [kind]: v });
      $(id + 'Out').textContent = el.value + ' %';
      el.style.setProperty('--fill', el.value + '%');
    });
    el.addEventListener('change', async () => {
      applySettings(await api.setSettings({ [key]: Number(el.value) / 100 }));
      if (kind === 'sfx') sfx.play('pop');
      else if (settings.voice !== false) voice('yum', { force: true });
    });
  }
  $$('#langMini button, #langSeg button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $$('#whoSeg button').forEach((b) => b.addEventListener('click', () => setWho(b.dataset.who)));

  // ---------- Vues « par-dessus » : ventre, réglages, aide, historique ----------

  function showOverlay(name) {
    if (working || gameOn) return;
    if (mood === 'sleep') wakeUp(true);
    if (view === name) { back(); return; }
    if (view === 's3') saveS3(true); // on quitte les réglages S3 : rien n'est perdu
    if (!OVERLAYS.includes(view)) viewBefore = view;
    sfx.play('pop');
    if (name === 'stats') {
      renderStats();
      setMood('excited');
      say(stats.crumbs ? S('bellyFull', stats.crumbs) : S('bellyEmpty'));
      calmDown('excited', 1400);
    } else if (name === 'settings') {
      renderSettings();
      say(S('settingsHi'));
    } else if (name === 'help') {
      say(S('helpHi'));
    } else if (name === 'history') {
      setHistoryTab(historyTab);
      say(S('historyHi'));
    } else if (name === 'update') {
      if (!upd) return;
      renderUpdate();
      setMood('excited');
      say(S('updHi', upd.latest));
      calmDown('excited', 1400);
    }
    showView(name);
  }

  function back() {
    sfx.play('squeak');
    const to = OVERLAYS.includes(viewBefore) ? 'empty' : viewBefore;
    showView(to);
    if (to === 'scanned') renderList(true);
    if (to === 'usb') renderUsb();
    if (to === 'send') renderSend();
    if (to === 'sent') renderSent();
    if (to === 'done' && doneState) renderDone();
  }
  $$('.btn-back').forEach((b) => b.addEventListener('click', back));

  // ---------- Paquets récents et partage ----------

  /** Petit lien texte des listes (Finder, Partager, Supprimer…). */
  function linkBtn(label, fn, { cls = '', title = '' } = {}) {
    const b = document.createElement('button');
    b.className = 'link' + (cls ? ' ' + cls : '');
    b.textContent = label;
    if (title) b.title = title;
    b.onclick = fn;
    return b;
  }

  /** Lien qui demande confirmation : premier clic « Sûr ? », second clic dans les 3 s pour agir. */
  function confirmLink(label, run, title) {
    const b = linkBtn(label, async () => {
      if (!b.classList.contains('sure')) {
        sfx.play('squeak');
        b.classList.add('sure');
        b.textContent = t('upSure');
        setTimeout(() => { if (b.isConnected && !b.disabled) { b.classList.remove('sure'); b.textContent = label; } }, 3000);
        return;
      }
      b.disabled = true;
      await run();
    }, { title });
    return b;
  }

  async function renderHistory(given) {
    const list = given || await api.history();
    const ul = $('#historyList');
    ul.textContent = '';
    $('#historyEmpty').hidden = list.length > 0;
    const df = new Intl.DateTimeFormat(L.lang === 'fr' ? 'fr-FR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
    for (const h of list) {
      const li = document.createElement('li');
      if (!h.exists) li.className = 'gone';
      const ic = document.createElement('span');
      ic.className = 'kind-icon kind-zip';
      const txt = document.createElement('span');
      txt.className = 'h-txt';
      const nm = document.createElement('span');
      nm.className = 'h-name';
      nm.textContent = h.name;
      nm.title = h.path;
      const meta = document.createElement('span');
      meta.className = 'h-meta';
      meta.textContent = h.exists ? `${fmtSize(h.size || 0)} · ${df.format(new Date(h.date))}` : `${t('historyGone')} · ${df.format(new Date(h.date))}`;
      txt.append(nm, meta);
      li.append(ic, txt);
      if (h.exists) {
        li.append(
          linkBtn(t('finder'), () => { sfx.play('squeak'); api.reveal(h.path); }),
          linkBtn(t('share'), () => share([h.path])),
          linkBtn(t('sendTo'), () => openSend({ files: [{ path: h.path, name: h.name, size: h.size || 0 }], dirs: [], from: 'history' })),
          confirmLink(t('hDelete'), () => removeHistory(h), t('hDeleteTip')),
        );
      } else {
        li.append(linkBtn(t('hForget'), () => removeHistory(h), { title: t('hForgetTip') }));
      }
      ul.appendChild(li);
    }
  }

  async function removeHistory(h) {
    const r = await api.historyRemove(h.path);
    if (!r.ok) { sfx.play('sad'); say(r.error || S('indigestion')); }
    else if (r.trashed) { sfx.play('pouf'); say(S('historyTrashed')); }
    else sfx.play('squeak');
    renderHistory(r.history);
  }

  async function share(paths) {
    sfx.play('whoosh');
    const ok = await api.share(paths);
    if (!ok) return;
    say(S('shared'));
    countUp('shares', 1, 'share');
  }

  // ---------- Liste d'éléments ----------

  const needsClean = (it) => {
    const s = it.summary;
    return s.junkCount > 0 || (it.kind === 'zip' && (s.repaired > 0 || (s.renamed > 0 && settings.winSafe !== false)));
  };

  async function fail(message) {
    setWorking(false);
    machineOut();
    setMood('sad');
    sfx.play('sad');
    voice('ohno');
    say(message);
    showView(items.length ? 'scanned' : 'empty');
    if (items.length) renderList(true);
    calmDown('sad', 2600);
  }

  let addChain = Promise.resolve();
  function addPaths(paths) {
    addChain = addChain.then(() => doAdd(paths)).catch(() => {});
    return addChain;
  }

  async function doAdd(paths) {
    paths = (paths || []).filter(Boolean);
    if (!paths.length) return;
    if (gameOn) endGame();
    if (working) { say(S('busyMouth')); return; }
    if (mood === 'sleep') wakeUp(true);
    lastActivity = Date.now();
    const listShown = view === 'scanned' || (OVERLAYS.includes(view) && viewBefore === 'scanned');
    const appending = listShown && items.length > 0;
    if (!appending) { items = []; hidePackage(); machineOut(); }
    const fresh = paths.filter((p) => !items.some((it) => it.path === p));
    if (!fresh.length) { say(S('already')); return; }

    setMood('sniff');
    sfx.play('sniff');
    say(fresh.length > 1 ? S('sniffMany', fresh.length) : S('sniff'));
    const errors = [];
    const started = Date.now();
    for (const p of fresh) {
      const info = await api.inspect(p);
      if (!info.ok) { errors.push(info.error); continue; }
      if (items.some((it) => it.path === info.path)) continue;
      const res = await api.scan(info.path, opts());
      if (!res.ok) { errors.push(`${info.name} : ${res.error}`); continue; }
      items.push({ ...info, summary: res.summary, isNew: true });
    }
    const wait = 700 - (Date.now() - started);
    if (wait > 0) await sleep(wait);

    if (!items.length) return fail(errors[0] || S('nothingEdible'));
    renderList(false, appending);
    if (errors.length) setTimeout(() => say(errors.length > 1 ? S('spitMany', errors.length, errors[0]) : errors[0]), 1400);
  }

  async function rescanAll(quiet) {
    const next = [];
    for (const it of items) {
      const res = await api.scan(it.path, opts());
      if (res.ok) next.push({ ...it, summary: res.summary, isNew: false });
    }
    items = next;
    if (!items.length) { if (!OVERLAYS.includes(view)) showView('empty'); return; }
    renderList(quiet);
  }

  function removeItem(i) {
    sfx.play('squeak');
    items.splice(i, 1);
    if (!items.length) { reset(); return; }
    renderList(true);
  }

  function aggregate() {
    const groups = new Map();
    for (const it of items) {
      for (const g of it.summary.groups) {
        const cur = groups.get(g.label) || { ...g, count: 0, size: 0 };
        cur.count += g.count;
        cur.size += g.size;
        groups.set(g.label, cur);
      }
    }
    const f = (k) => sum(items, (it) => it.summary[k]);
    return {
      junkCount: f('junkCount'), junkSize: f('junkSize'), keptFiles: f('keptFiles'), keptSize: f('keptSize'),
      renamed: f('renamed'), longPaths: f('longPaths'), symlinks: f('symlinks'), errors: f('errors'), repaired: f('repaired'),
      groups: [...groups.values()].sort((a, b) => b.count - a.count),
    };
  }

  function renderList(quiet, appending) {
    const s = aggregate();
    const single = items.length === 1;
    const zips = items.filter((it) => it.kind === 'zip').length;

    const allFiles = items.every((it) => it.kind === 'file');
    const fileCount = items.filter((it) => it.kind === 'file').length;
    const zippable = items.length - fileCount;
    const dirCount = items.filter((it) => it.kind === 'dir').length;
    $('#chipIcon').className = 'kind-icon ' + (single ? kindClass(items[0].kind) : 'kind-many');
    $('#folderName').textContent = single ? items[0].name : t('elements', items.length);
    $('#folderName').title = single ? items[0].path : items.map((it) => it.name).join('\n');

    const ul = $('#itemList');
    ul.textContent = '';
    ul.hidden = single;
    if (!single) {
      items.forEach((it, i) => {
        const li = document.createElement('li');
        if (it.isNew && appending) li.className = 'new';
        const ic = document.createElement('span');
        ic.className = 'kind-icon ' + kindClass(it.kind);
        const nm = document.createElement('span');
        nm.className = 'it-name';
        nm.textContent = it.name;
        nm.title = it.path;
        const ct = document.createElement('span');
        const n = it.summary.junkCount;
        ct.className = 'it-count' + (n ? '' : ' clean');
        ct.textContent = it.kind === 'file' ? fmtSize(it.size || 0)
          : n ? t('crumbs', n) : (it.kind === 'zip' && it.summary.repaired ? t('accentsToFix') : t('clean'));
        const del = document.createElement('button');
        del.className = 'it-del';
        del.textContent = '×';
        del.onclick = () => removeItem(i);
        li.append(ic, nm, ct, del);
        ul.appendChild(li);
        it.isNew = false;
      });
    }

    $('#junkCount').textContent = num(s.junkCount);
    $('#junkCount').hidden = allFiles;
    $('#junkText').textContent = allFiles ? t('fileOnly', items.length, fmtSize(s.keptSize))
      : s.junkCount ? `${t('found', s.junkCount)} · ${fmtSize(s.junkSize)}` : t('alreadyClean');

    const groupsUl = $('#junkGroups');
    groupsUl.textContent = '';
    for (const g of s.groups.slice(0, 30)) {
      const li = document.createElement('li');
      const code = document.createElement('code');
      code.textContent = g.label;
      if (g.os === 'win') code.className = 'win';
      const desc = document.createElement('span');
      desc.className = 'desc';
      desc.textContent = L.junkDesc(g.key);
      const cnt = document.createElement('span');
      cnt.className = 'cnt';
      cnt.textContent = '×' + num(g.count);
      li.append(code, desc, cnt);
      groupsUl.appendChild(li);
    }
    $('#junkDetails').hidden = s.junkCount === 0;

    const notes = allFiles ? [] : [t('keep', s.keptFiles, fmtSize(s.keptSize))];
    if (fileCount && !allFiles) notes.push(t('filesNotZipped', fileCount));
    if (s.repaired) notes.push(t('repairedWill', s.repaired));
    if (s.renamed && settings.winSafe !== false) notes.push(t('renamedWill', s.renamed));
    if (s.longPaths) notes.push(t('longPaths', s.longPaths));
    if (s.symlinks) notes.push(t('symlinks', s.symlinks));
    if (s.errors) notes.push(t('unreadable', s.errors));
    $('#notes').textContent = notes.join(' ');

    $('#btnClean .btn-sub').textContent = single
      ? t(zips ? 'subCleanZip' : 'subCleanDir')
      : t(zips ? 'subCleanMany' : 'subCleanDirs');
    $('#btnZip .btn-sub').textContent = zippable === 1 ? t(zips ? 'subZipZip' : 'subZipDir') : t('subZipMany');
    $('#btnZip .btn-title').textContent = zippable > 1 ? t('zipTitleMany', zippable) : t('zipTitle');
    $('#btnClean').disabled = !items.some(needsClean);
    $('#scanActions').hidden = allFiles;
    $('#destRow').hidden = allFiles;
    $('#btnSend .btn-sub').textContent = dirCount ? t('subSendZip') : t('subSendRaw');
    if (!OVERLAYS.includes(view)) showView('scanned');

    if (quiet) return;
    if (appending) {
      setMood('excited');
      sfx.play('hungry');
      say(S('moreAdded', s.junkCount));
    } else if (allFiles) {
      setMood('excited');
      sfx.play('pop');
      say(S('fileReady'));
      calmDown('excited', 1500);
    } else if (s.junkCount === 0) {
      setMood('idle');
      say(s.repaired ? S('accentsOnly') : S('nothing'));
    } else {
      setMood('excited');
      sfx.play('hungry');
      voice('yum');
      say(s.junkCount > 50 ? S('feast', num(s.junkCount)) : S('found', s.junkCount));
    }
  }

  // ---------- Progression ----------

  let unProgress = null;
  function trackProgress(label) {
    $('#busyText').textContent = label;
    $('#bar').style.width = '0%';
    $('#busyDetail').textContent = ' ';
    if (unProgress) unProgress();
    unProgress = api.onProgress((p) => {
      const pct = p.total ? Math.min(100, (p.done / p.total) * 100) : 0;
      $('#bar').style.width = pct.toFixed(1) + '%';
      if (p.phase === 'clean' && p.current) $('#busyDetail').textContent = p.current;
      if (p.phase === 'zip') $('#busyDetail').textContent = t('zipEntries', num(p.entries), num(p.entriesTotal));
    });
  }
  function stopProgress() {
    if (unProgress) { unProgress(); unProgress = null; }
    $('#bar').style.width = '100%';
  }

  const flyerCap = (n) => (n === 1 ? 18 : Math.max(3, Math.min(10, Math.floor(30 / n))));

  // ---------- Écran de fin ----------

  function setDoneButtons({ main, shareBtn, sendBtn }) {
    const m = $('#btnDoneMain');
    m.hidden = !main;
    if (main) { m.textContent = main.label; m.onclick = main.onClick; }
    $('#btnShare').hidden = !shareBtn;
    $('#btnDoneSend').hidden = !sendBtn;
    const visible = 1 + (main ? 1 : 0) + (shareBtn ? 1 : 0) + (sendBtn ? 1 : 0);
    $('#doneActions').className = 'actions' + (visible === 3 ? ' three' : visible === 1 ? ' single' : '');
  }

  function renderDone() {
    const d = doneState;
    if (!d) return;
    if (d.type === 'clean') {
      const { results, removed, size, resisted, repaired, errors } = d;
      $('#doneTitle').textContent = removed ? t('doneCleanTitle', removed) : t('doneZipFixed');
      let text = removed ? t('doneCleanText', fmtSize(size)) : t('doneNothing');
      text += results.length > 1 ? t('inN', results.length) : (removed ? t('inName', results[0].name) : '');
      if (repaired) text += t('repairedDone', repaired);
      const zipCount = results.filter((r) => r.kind === 'zip').length;
      if (zipCount) text += zipCount > 1 ? t('zipTrashN') : t('zipTrash1');
      if (resisted) text += t('resisted', resisted);
      if (errors.length) text += t('spat', errors.join(' ; '));
      $('#doneText').textContent = text;
      setDoneButtons({
        main: {
          label: results.length > 1 ? t('packAlsoN') : t('packAlso'),
          onClick: async () => { sfx.play('squeak'); await rescanAll(true); doZip(); },
        },
      });
    } else if (d.type === 'zip') {
      const { results, cancelled, errors } = d;
      $('#doneTitle').textContent = results.length > 1 ? t('doneZipTitleN', results.length) : t('doneZipTitle');
      let text;
      if (results.length === 1) {
        const r = results[0];
        const bits = [`${r.zipFile} · ${fmtSize(r.zipSize)}`, t('filesN', r.keptFiles)];
        if (r.junkCount) bits.push(t('leftOut', r.junkCount));
        text = bits.join(' · ') + '.';
      } else {
        const names = results.slice(0, 3).map((r) => r.zipFile).join(', ');
        const more = results.length > 3 ? t('andOthers', results.length - 3) : '';
        text = `${names}${more} · ${t('total', fmtSize(sum(results, (r) => r.zipSize)))} · ${t('leftOut', sum(results, (r) => r.junkCount))}.`;
      }
      const renamed = sum(results, (r) => r.renamed);
      const repaired = sum(results, (r) => r.repaired);
      if (repaired) text += t('repairedDone', repaired);
      if (renamed && settings.winSafe !== false) text += t('renamedDone', renamed);
      if (cancelled) text += t('stopped');
      if (errors.length) text += t('spat', errors.join(' ; '));
      $('#doneText').textContent = text;
      setDoneButtons({
        main: { label: t('showFinder'), onClick: () => { sfx.play('squeak'); api.reveal(zipPaths[zipPaths.length - 1]); } },
        shareBtn: true,
        sendBtn: true,
      });
    } else if (d.type === 'usb') {
      $('#doneTitle').textContent = t('usbDone', d.removed);
      $('#doneText').textContent = d.ejected ? t('usbEjected') : (d.ejectError || '');
      setDoneButtons({});
    }
  }

  // ---------- Action 1 : croquer ----------

  async function doClean() {
    const targets = items.filter(needsClean);
    if (working || !targets.length) return;
    setWorking(true);
    hidePackage();
    machineOut();
    showView('busy');
    const crumbsBefore = stats.crumbs;
    const results = [];
    const errors = [];

    for (let k = 0; k < targets.length; k++) {
      const it = targets[k];
      const s = it.summary;
      const prefix = targets.length > 1 ? `${k + 1}/${targets.length} · ` : '';
      trackProgress(t('busyClean', prefix, it.name));
      setMood(s.junkCount ? 'eating' : 'excited');
      say(k === 0 ? S('eatStart') : L.pick('eatNext'));
      if (k === 0) voice('nomnom');
      const flying = s.junkCount ? launchFlyers(s.sample, s.junkCount, flyerCap(targets.length), mouthPoint, eatArrive) : sleep(800);
      const res = await api.clean(it.path, opts());
      await flying;
      if (!res.ok) { errors.push(`${it.name} : ${res.error}`); continue; }
      results.push(res.result);
      applyStats(res.stats, true);
    }
    stopProgress();
    if (!results.length) return fail(errors[0] || S('indigestion'));

    const removed = sum(results, (r) => r.removed);
    if (removed) {
      sfx.play('gulp');
      setMood('burp');
      sfx.play('burp');
      say(S('burp'));
      setTimeout(() => voice('pardon', { force: true }), 650);
      await sleep(1700);
    }
    setMood('happy');
    sfx.play('fanfare');
    confetti();
    voice('tada');
    say(results.length > 1 ? S('cleanDoneN') : S('cleanDone'));

    doneState = {
      type: 'clean',
      results,
      removed,
      size: sum(results, (r) => r.removedSize),
      resisted: sum(results, (r) => r.failed.length),
      repaired: sum(results.filter((r) => r.kind === 'zip'), (r) => r.repaired),
      errors,
    };
    renderDone();
    showView('done');
    setWorking(false);
    checkAchievements({ results, kind: 'clean', itemCount: targets.length, removed });
    await celebrateLevel(crumbsBefore);
    calmDown('happy', 4000);
  }

  // ---------- Action 2 : emballer (la machine à paquets) ----------

  // Bouton « Annuler » de l'écran de travail : emballage ou envoi, selon ce qui tourne.
  let busyCancel = null;
  function showBusyCancel(label, fn) {
    const b = $('#btnBusyCancel');
    busyCancel = fn;
    b.textContent = label;
    b.disabled = false;
    b.hidden = !fn;
  }

  let zipStop = false;

  async function doZip({ targets, forSend = false } = {}) {
    const list = targets || items.filter((it) => it.kind !== 'file');
    if (working || !list.length) return null;
    setWorking(true);
    hidePackage();
    showView('busy');
    const crumbsBefore = stats.crumbs;
    const results = [];
    const errors = [];
    let cancelled = false;
    let stopped = false;
    zipPaths = [];
    zipStop = false;
    showBusyCancel(t('zipCancel'), () => {
      zipStop = true;
      $('#btnBusyCancel').disabled = true;
      setMood('sad');
      say(S('zipStopping'));
      api.zipCancel();
    });

    for (let k = 0; k < list.length; k++) {
      if (zipStop) { stopped = true; break; }
      const it = list[k];
      const s = it.summary;
      const prefix = list.length > 1 ? `${k + 1}/${list.length} · ` : '';
      trackProgress(t('busyZip', prefix, it.name));
      hidePackage();

      const started = Date.now();
      const zipping = api.zip(it.path, opts());
      if (k === 0) await machineIn();

      // 1. Grignotin croque d'abord les miettes…
      if (s.junkCount) {
        setMood('eating');
        say(k === 0 ? S('zipStartJunk') : L.pick('zipNext'));
        if (k === 0) voice('nomnom');
        await launchFlyers(s.sample, s.junkCount, Math.min(10, flyerCap(list.length)), mouthPoint, eatArrive);
        sfx.play('gulp');
      } else {
        say(k === 0 ? S('zipStart') : L.pick('zipNext'));
      }

      // 2. … puis tourne la manivelle pendant que les vrais fichiers filent dans la machine.
      setMood('cranking');
      machineWork(true);
      if (k === 0) voice('machine');
      const feeding = launchFlyers(s.keptSample, s.keptFiles, Math.min(8, flyerCap(list.length)), hopperPoint, hopperArrive, 'kept');
      const res = await zipping;
      await feeding;
      if (zipStop || (!res.ok && res.aborted)) {
        stopped = true;
        // Un zip qui a eu le temps de finir avant le clic est gardé.
        if (res.ok) { results.push(res.result); zipPaths.push(res.result.zipPath); applySettings(res.settings); applyStats(res.stats, true); }
        machineWork(false);
        break;
      }
      const minCrank = list.length > 1 ? 900 : 1600;
      const elapsed = Date.now() - started;
      if (elapsed < minCrank + 600) await sleep(minCrank + 600 - elapsed);

      if (!res.ok && res.cancelled) { cancelled = true; machineWork(false); break; }
      if (!res.ok) { errors.push(`${it.name} : ${res.error}`); machineWork(false); continue; }
      results.push(res.result);
      zipPaths.push(res.result.zipPath);
      applySettings(res.settings);
      applyStats(res.stats, true);

      // 3. La machine siffle et recrache le paquet.
      setMood('excited');
      await machineSpit(res.result.zipFile, list.length > 1);
    }
    stopProgress();
    machineWork(false);
    showBusyCancel('', null);

    if (stopped && (forSend || !results.length)) {
      setWorking(false);
      machineOut();
      setMood('sad');
      sfx.play('slideDown');
      say(S('zipStopped'));
      if (forSend && sendJob) { renderSend(); showView('send'); } else showView(items.length ? 'scanned' : 'empty');
      if (items.length && !forSend) renderList(true);
      calmDown('sad', 2500);
      return null;
    }
    if (stopped) cancelled = true;

    if (!results.length && cancelled) {
      setWorking(false);
      machineOut();
      setMood('sad');
      sfx.play('slideDown');
      say(S('noDest'));
      showView('scanned');
      calmDown('sad', 2500);
      return null;
    }
    if (!results.length) { fail(errors[0] || S('indigestion')); return null; }
    if (forSend) {
      // La suite se passe dans la fusée : on reste « au travail ».
      checkAchievements({ results, kind: 'zip', itemCount: list.length, removed: sum(results, (r) => r.junkCount) });
      return { results, errors, crumbsBefore };
    }

    if (results.length > 1) pkg.querySelector('.package-name').textContent = t('packagesN', results.length);
    setMood('happy');
    confetti();
    sfx.play('fanfare');
    voice('package', { force: true });
    say(results.length > 1 ? S('zipDoneN', results.length) : S('zipDone'));

    doneState = { type: 'zip', results, cancelled, errors };
    renderDone();
    showView('done');
    setWorking(false);
    setTimeout(() => { if (!working && view === 'done') machineOut(); }, 1800);
    checkAchievements({ results, kind: 'zip', itemCount: list.length, removed: sum(results, (r) => r.junkCount) });
    await celebrateLevel(crumbsBefore);
    calmDown('happy', 4000);
    return null;
  }

  // ---------- Envoi par lien (S3) ----------

  const kindClass = (k) => (k === 'zip' ? 'kind-zip' : k === 'file' ? 'kind-file' : 'kind-dir');
  const PROVIDER_NAMES = { aws: 'Amazon S3', b2: 'Backblaze B2', r2: 'Cloudflare R2', wasabi: 'Wasabi', scaleway: 'Scaleway', ovh: 'OVHcloud' };
  const providerName = (p) => PROVIDER_NAMES[p] || 'S3';
  // Adresse type et région d'exemple de chaque fournisseur ({region} est remplacé à l'envoi).
  const PRESETS = {
    aws: { endpoint: '', region: 'eu-west-3', ph: () => t('endpointAuto') },
    b2: { endpoint: 'https://s3.{region}.backblazeb2.com', region: 'eu-central-003' },
    r2: { endpoint: '', region: 'auto', ph: () => t('endpointR2') },
    wasabi: { endpoint: 'https://s3.{region}.wasabisys.com', region: 'eu-central-1' },
    scaleway: { endpoint: 'https://s3.{region}.scw.cloud', region: 'fr-par' },
    ovh: { endpoint: 'https://s3.{region}.io.cloud.ovh.net', region: 'gra' },
    other: { endpoint: '', region: 'us-east-1', ph: () => t('endpointOther') },
  };
  const s3Where = () => {
    const c = settings.s3 || {};
    return c.bucket ? c.bucket + (c.prefix ? '/' + c.prefix : '') : '';
  };
  const dateFmt = () => new Intl.DateTimeFormat(L.lang === 'fr' ? 'fr-FR' : 'en-US', {
    weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  });
  function markDur(sel, d) {
    $$(`${sel} button`).forEach((b) => b.classList.toggle('on', Number(b.dataset.dur) === d));
  }

  // 1. Préparer l'envoi : liste, durée du lien, destination.

  function openSend(job) {
    if (working || gameOn || !job || !(job.files.length + job.dirs.length)) return;
    if (mood === 'sleep') wakeUp(true);
    if (!OVERLAYS.includes(view)) viewBefore = view;
    sendJob = job;
    sendDur = settings.linkDuration || 259200;
    sfx.play('pop');
    renderSend();
    showView('send');
    setMood(settings.s3Ready ? 'excited' : 'idle');
    say(settings.s3Ready ? S('sendHi') : S('s3Need'));
    calmDown('excited', 1500);
  }

  function renderSend() {
    const j = sendJob;
    if (!j) return;
    const rows = [
      ...j.dirs.map((it) => ({ name: (it.summary.zipName || it.name + '.zip'), size: it.summary.keptSize, kind: 'zip', approx: true })),
      ...j.files.map((f) => ({ name: f.name, size: f.size, kind: /\.zip$/i.test(f.name) ? 'zip' : 'file' })),
    ];
    const ul = $('#sendList');
    ul.textContent = '';
    for (const r of rows) {
      const li = document.createElement('li');
      const ic = document.createElement('span');
      ic.className = 'kind-icon ' + kindClass(r.kind);
      const nm = document.createElement('span');
      nm.className = 's-name';
      nm.textContent = r.name;
      const sz = document.createElement('span');
      sz.className = 's-size';
      sz.textContent = (r.approx ? '≈ ' : '') + fmtSize(r.size || 0);
      li.append(ic, nm, sz);
      ul.appendChild(li);
    }
    $('#sendNote').textContent = j.dirs.length ? t('sendDirsNote', j.dirs.length) : t('sendRawNote');
    const ready = !!settings.s3Ready;
    $('#sendReady').hidden = !ready;
    $('#sendNeedSetup').hidden = ready;
    markDur('#durSeg', sendDur);
    $('#sendWhere').textContent = ready ? t('sendWhere', providerName((settings.s3 || {}).provider), s3Where()) : '';
    const go = $('#btnSendGo');
    go.textContent = t('sendGo', rows.length) + ' ';
    const ico = document.createElement('span');
    ico.className = 'cloud-ico';
    go.appendChild(ico);
  }

  function cancelSend() {
    if (working) return;
    sfx.play('squeak');
    const from = sendJob ? sendJob.from : 'empty';
    sendJob = null;
    if (from === 'history') { showView('history'); setHistoryTab('packages'); return; }
    if (from === 'done' && doneState) { renderDone(); showView('done'); return; }
    if (from === 'scanned' && items.length) { renderList(true); return; }
    showView('empty');
  }

  // 2. Le lanceur de nuages : fusée, compte à rebours, montée, parachute.

  const launchEl = $('#launch');
  const rocket = $('#rocket');
  const cloudEl = $('#cloud');
  const chute = $('#chute');
  let engineTimers = [];
  let rise = 120;

  function rocketPoint(x, y) {
    const r = rocket.getBoundingClientRect();
    return { x: r.left + r.width * (x / 80), y: r.top + r.height * (y / 176) };
  }
  const hatchPoint = () => rocketPoint(40, 62);

  async function launchIn() {
    chute.getAnimations().forEach((a) => a.cancel());
    chute.hidden = true;
    chute.className = '';
    rocket.className = '';
    rocket.style.setProperty('--y', '0px');
    cloudEl.className = '';
    cloudEl.style.setProperty('--p', '0');
    launchEl.hidden = false;
    launchEl.className = 'enter';
    stage.classList.add('launch-on');
    sfx.play('whoosh');
    await sleep(820);
    launchEl.classList.remove('enter');
  }

  async function launchOut() {
    stopEngine();
    if (launchEl.hidden) return;
    launchEl.className = 'leave';
    stage.classList.remove('launch-on');
    await sleep(520);
    if (launchEl.classList.contains('leave')) {
      launchEl.hidden = true;
      launchEl.className = '';
      chute.hidden = true;
    }
  }

  /** Les fichiers (et le paquet sorti de la machine) montent à bord. */
  async function loadRocket(names) {
    setMood('excited');
    say(S('sendLoad'));
    if (!pkg.hidden) {
      const pr = pkg.getBoundingClientRect();
      const h = hatchPoint();
      const dx = h.x - (pr.left + pr.width / 2);
      const dy = h.y - (pr.top + pr.height / 2);
      sfx.play('boing');
      await pkg.animate([
        { transform: 'none' },
        { transform: `translate(${dx * 0.5}px, ${dy - 110}px) scale(.6) rotate(-180deg)`, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(-360deg)`, opacity: 0.4 },
      ], { duration: 800, easing: 'cubic-bezier(.4,.1,.6,1)' }).finished;
      hidePackage();
      sfx.play('gulp');
    }
    await launchFlyers(names, names.length, Math.min(8, Math.max(3, names.length)), hatchPoint, (i) => sfx.play(i % 2 ? 'pop' : 'gulp'), 'kept');
    rocket.classList.add('loaded');
    sfx.play('thud');
    await sleep(300);
  }

  async function countdown() {
    rocket.classList.add('rumble');
    for (const n of [3, 2, 1]) {
      say(`${n}…`);
      sfx.play('countdown');
      await sleep(640);
    }
  }

  function spawnPuff() {
    const lr = launchEl.getBoundingClientRect();
    const p = rocketPoint(40, 150);
    const el = document.createElement('span');
    el.className = 'puff';
    const size = rand(14, 28);
    el.style.width = el.style.height = size + 'px';
    el.style.left = (p.x - lr.left + rand(-9, 9)) + 'px';
    el.style.top = (p.y - lr.top) + 'px';
    el.style.setProperty('--dx', rand(-34, 34) + 'px');
    el.addEventListener('animationend', () => el.remove());
    launchEl.appendChild(el);
  }

  function startEngine() {
    stopEngine();
    engineTimers = [setInterval(spawnPuff, 110), setInterval(() => sfx.play('rumble'), 420)];
  }
  function stopEngine() {
    engineTimers.forEach(clearInterval);
    engineTimers = [];
  }

  /** Altitude de la fusée : 0 = sur le pas de tir, 1 = dans le nuage. Le nuage gonfle avec. */
  function setAltitude(a) {
    rocket.style.setProperty('--y', `${-a * rise}px`);
    cloudEl.style.setProperty('--p', String(Math.max(0, Math.min(1, a))));
  }

  function liftoff() {
    sfx.play('countdown', true);
    sfx.play('liftoff');
    voice('liftoff', { force: true });
    say(S('liftoff'));
    const r = rocket.getBoundingClientRect();
    const c = cloudEl.getBoundingClientRect();
    rise = Math.max(70, r.top - (c.top + c.height * 0.42));
    rocket.classList.add('ignite', 'burn');
    cloudEl.classList.add('hungry');
    startEngine();
    setAltitude(0.12);
  }

  async function fizzle() {
    stopEngine();
    rocket.classList.remove('burn', 'ignite', 'rumble');
    rocket.classList.add('fizzle');
    cloudEl.classList.remove('hungry');
    cloudEl.classList.add('sad');
    sfx.play('fizzle');
    setAltitude(0);
    await sleep(650);
    sfx.play('thud');
    await sleep(450);
  }

  async function arrive() {
    setAltitude(1);
    await sleep(650);
    rocket.classList.add('gone');
    rocket.style.setProperty('--y', `${-(rise + 36)}px`);
    await sleep(240);
    stopEngine();
    cloudEl.classList.remove('hungry');
    cloudEl.classList.add('gulp');
    sfx.play('pouf');
    sfx.play('sparkle');
    await sleep(520);
    cloudEl.classList.add('happy');
  }

  /** Le lien redescend du nuage en parachute et se pose devant Grignotin. */
  async function parachute() {
    const lr = launchEl.getBoundingClientRect();
    const c = cloudEl.getBoundingClientRect();
    const m = monster.getBoundingClientRect();
    chute.hidden = false;
    chute.className = '';
    const w = chute.offsetWidth;
    const h = chute.offsetHeight;
    const x0 = c.left + c.width * 0.5 - lr.left - w / 2;
    const y0 = c.top + c.height * 0.6 - lr.top - h / 2;
    const x1 = m.left + m.width * 0.8 - lr.left - w / 2;
    const y1 = lr.height - h + 2;
    sfx.play('chute');
    const frames = [0, 0.2, 0.4, 0.6, 0.8, 1].map((o, i) => {
      const side = i === 0 || i === 5 ? 0 : (i % 2 ? 1 : -1);
      return {
        transform: `translate(${x0 + (x1 - x0) * o + side * 16}px, ${y0 + (y1 - y0) * o}px) rotate(${side * 12}deg) scale(${i === 0 ? 0.3 : 1})`,
        offset: o,
      };
    });
    await chute.animate(frames, { duration: 1700, easing: 'ease-in-out', fill: 'forwards' }).finished;
    chute.classList.add('landed');
    sfx.play('thud');
    sfx.play('spring');
  }

  // 3. L'envoi lui-même, qui pilote l'animation.

  let unUpload = null;
  function stopUploadProgress() {
    if (unUpload) { unUpload(); unUpload = null; }
    showBusyCancel('', null);
  }

  async function doSend() {
    const j = sendJob;
    if (working || !j) return;
    if (!settings.s3Ready) { openS3('send'); return; }
    const dur = sendDur;
    let files = j.files.slice();
    let zipErrors = [];
    let crumbsBefore = null;

    // Les dossiers passent d'abord dans la machine à paquets.
    if (j.dirs.length) {
      const zipped = await doZip({ targets: j.dirs, forSend: true });
      if (!zipped) return;
      files = [...zipped.results.map((r) => ({ path: r.zipPath, name: r.zipFile, size: r.zipSize })), ...files];
      zipErrors = zipped.errors;
      crumbsBefore = zipped.crumbsBefore;
      sendJob = { ...j, files, dirs: [] }; // en cas d'échec, on renverra les zips sans tout réemballer
      await machineOut();
    }

    setWorking(true);
    showView('busy');
    const total = sum(files, (f) => f.size);
    $('#busyText').textContent = files.length > 1 ? t('busyUploadN', files.length) : t('busyUpload', files[0].name);
    $('#bar').style.width = '0%';
    $('#busyDetail').textContent = `0 / ${fmtSize(total)}`;
    const up = { progress: 0, result: null };
    stopUploadProgress();
    showBusyCancel(t('cancel'), () => { sfx.play('squeak'); api.s3Cancel(); });
    unUpload = api.onS3Progress((p) => {
      up.progress = p.total ? p.loaded / p.total : 0;
      $('#bar').style.width = (up.progress * 100).toFixed(1) + '%';
      $('#busyDetail').textContent = `${p.count > 1 ? `${p.index + 1}/${p.count} · ` : ''}${fmtSize(p.loaded)} / ${fmtSize(p.total)}`;
    });
    // Une fois l'envoi terminé, « Annuler » n'aurait plus d'effet : on le retire tout de suite.
    api.s3Upload(files.map((f) => f.path), { expiresIn: dur })
      .then((r) => { up.result = r; }, (e) => { up.result = { ok: false, error: String(e && e.message ? e.message : e) }; })
      .then(() => showBusyCancel('', null));

    await launchIn();
    await loadRocket(files.map((f) => f.name));
    await countdown();
    if (up.result && !up.result.ok) { await fizzle(); return sendFailed(up.result); }

    liftoff();
    while (!up.result) {
      setAltitude(0.12 + 0.76 * up.progress);
      const eye = rocketPoint(40, 40);
      lookAt(eye.x, eye.y); // Grignotin suit la fusée des yeux
      await sleep(150);
    }
    const r = up.result;
    if (!r.ok) { await fizzle(); return sendFailed(r); }
    stopUploadProgress();
    $('#bar').style.width = '100%';
    setAltitude(0.9);
    await sleep(450);
    await arrive();
    await parachute();

    setMood('happy');
    confetti(70);
    voice('cloud', { force: true });
    say(r.uploads.length > 1 ? S('sendDoneN', r.uploads.length) : S('sendDone'));
    sentState = { uploads: r.uploads, errors: [...zipErrors, ...(r.errors || [])], cancelled: !!r.cancelled };
    sendJob = null;
    renderSent();
    showView('sent');
    setWorking(false);
    countUp('uploads', r.uploads.length, 'cloud');
    setTimeout(() => { if (!working) launchOut(); }, 3600);
    if (crumbsBefore !== null) await celebrateLevel(crumbsBefore);
    calmDown('happy', 4000);
  }

  function sendFailed(r) {
    stopUploadProgress();
    setWorking(false);
    launchOut();
    setMood('sad');
    if (r.cancelled) {
      sfx.play('slideDown');
      say(S('sendCancelled'));
    } else {
      sfx.play('sad');
      voice('ohno');
      say(r.error || S('indigestion'));
    }
    renderSend();
    showView('send');
    calmDown('sad', 2600);
  }

  // 4. Envoyé : partager le lien.

  function renderSent() {
    const st = sentState;
    if (!st) return;
    const ups = st.uploads;
    $('#sentTitle').textContent = ups.length > 1 ? t('sentTitleN', ups.length) : t('sentTitle');
    const first = Math.min(...ups.map((u) => Date.parse(u.expires)));
    let text = ups.length === 1 ? `${ups[0].name} · ${fmtSize(ups[0].size)} · ` : `${t('total', fmtSize(sum(ups, (u) => u.size)))} · `;
    text += t('sentExpires', dateFmt().format(new Date(first)));
    if (st.errors.length) text += t('spat', st.errors.join(' ; '));
    if (st.cancelled) text += ' ' + t('uploadStopped');
    $('#sentText').textContent = text;
    $('#sentLink').value = ups.map((u) => u.url).join('  ');
    $('#btnCopyLink').textContent = ups.length > 1 ? t('copyLinks') : t('copyLink');
  }

  /** Message de partage : mot par défaut, liens, échéance, signature (nom et e-mail). */
  function shareMessage(ups, sh = settings.share || {}) {
    const name = (sh.name || '').trim();
    const email = (sh.email || '').trim();
    const subject = ups.length > 1 ? t('mailSubjectN', name, ups.length) : t('mailSubject', name, ups[0].name);
    const lines = [(sh.message || '').trim() || t('mailDefault'), ''];
    for (const u of ups) lines.push(`📦 ${u.name} (${fmtSize(u.size)})`, u.url, '');
    lines.push(t('mailExpires', dateFmt().format(new Date(Math.min(...ups.map((u) => Date.parse(u.expires)))))));
    if (name || email) lines.push('', '—', ...[name, email].filter(Boolean));
    return { subject, body: lines.join('\n') };
  }

  async function mailLinks(ups) {
    sfx.play('whoosh');
    if (await api.mailTo(shareMessage(ups))) { say(S('mailOpened')); countUp('shares', 1, 'share'); }
  }

  async function copyLinks(ups, btn) {
    if (!(await api.copyText(ups.map((u) => u.url).join('\n')))) return;
    sfx.play('ding');
    say(S('linkCopied'));
    if (btn) {
      const label = btn.textContent;
      btn.textContent = t('copied');
      setTimeout(() => { btn.textContent = label; }, 1400);
    }
  }

  $('#btnSendGo').addEventListener('click', () => { sfx.play('squeak'); doSend(); });
  $('#btnSendCancel').addEventListener('click', cancelSend);
  $$('.btn-send-cancel').forEach((b) => b.addEventListener('click', cancelSend));
  $('#btnSendSetup').addEventListener('click', () => openS3('send'));
  $$('#durSeg button').forEach((b) => b.addEventListener('click', () => {
    sendDur = Number(b.dataset.dur);
    markDur('#durSeg', sendDur);
    sfx.play('tick');
  }));
  $('#btnBusyCancel').addEventListener('click', () => { if (busyCancel) { sfx.play('squeak'); busyCancel(); } });
  $('#btnMail').addEventListener('click', () => sentState && mailLinks(sentState.uploads));
  $('#btnCopyLink').addEventListener('click', (e) => sentState && copyLinks(sentState.uploads, e.currentTarget));
  $('#btnShareLink').addEventListener('click', async () => {
    if (!sentState) return;
    sfx.play('whoosh');
    if (await api.shareText(shareMessage(sentState.uploads).body)) { say(S('shared')); countUp('shares', 1, 'share'); }
  });
  $('#sentLink').addEventListener('focus', (e) => e.target.select());
  $('#btnSentDone').addEventListener('click', () => { sfx.play('squeak'); reset(); });
  $('#btnSentUploads').addEventListener('click', () => { historyTab = 'uploads'; showOverlay('history'); });

  // 5. Réglages S3 et partage.

  let s3From = 'settings';
  let s3Provider = 'aws';
  let defDur = 259200;

  function renderS3Row() {
    $('#s3Row').textContent = settings.s3Ready ? t('s3RowOn', `${providerName((settings.s3 || {}).provider)} · ${s3Where()}`) : t('s3RowOff');
    $('#s3Row').title = $('#s3Row').textContent;
  }

  function applyProviderHints() {
    const p = PRESETS[$('#fProvider').value] || PRESETS.other;
    $('#fEndpoint').placeholder = p.ph ? p.ph() : p.endpoint;
    $('#fRegion').placeholder = p.region;
    $('#fSecret').placeholder = (settings.s3 || {}).hasSecret ? t('secretSaved') : t('secretPh');
    $('#fMessage').placeholder = t('mailDefault');
  }

  function renderS3Form() {
    const c = settings.s3 || {};
    const sh = settings.share || {};
    s3Provider = c.provider || 'aws';
    $('#fProvider').value = s3Provider;
    $('#fEndpoint').value = c.endpoint || '';
    $('#fRegion').value = c.region || '';
    $('#fBucket').value = c.bucket || '';
    $('#fPrefix').value = c.prefix || '';
    $('#fKeyId').value = c.accessKeyId || '';
    $('#fSecret').value = '';
    $('#fName').value = sh.name || '';
    $('#fEmail').value = sh.email || '';
    $('#fMessage').value = sh.message || '';
    defDur = settings.linkDuration || 259200;
    markDur('#defDurSeg', defDur);
    $$('.field.bad').forEach((f) => f.classList.remove('bad'));
    applyProviderHints();
  }

  function setS3Tab(tab) {
    $$('#s3Tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $$('[data-view="s3"] [data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
    if (tab === 'share') renderMailPreview();
  }

  /** Aperçu du message tel qu'il partira, avec un faux fichier, à chaque frappe. */
  function renderMailPreview() {
    const sample = [{
      name: t('pvFile'), size: 48e6, url: 'https://…/' + t('pvFile') + '?X-Amz-Signature=…',
      expires: new Date(Date.now() + defDur * 1000).toISOString(),
    }];
    const m = shareMessage(sample, { name: $('#fName').value, email: $('#fEmail').value, message: $('#fMessage').value });
    $('#pvSubject').textContent = m.subject;
    $('#pvBody').textContent = m.body;
  }
  ['#fName', '#fEmail', '#fMessage'].forEach((s) => $(s).addEventListener('input', renderMailPreview));

  function s3Status(text, kind) {
    const el = $('#s3Status');
    el.textContent = text || ' ';
    el.className = 's3-status center small' + (kind ? ' ' + kind : '');
  }

  function openS3(from, tab = 'storage') {
    if (working || gameOn) return;
    if (mood === 'sleep') wakeUp(true);
    if (!OVERLAYS.includes(view)) viewBefore = view;
    s3From = from || 'settings';
    sfx.play('pop');
    renderS3Form();
    setS3Tab(tab);
    s3Status('');
    say(S('s3Hi'));
    showView('s3');
  }

  async function saveS3(quiet) {
    $$('.field.bad').forEach((f) => f.classList.remove('bad'));
    const r = await api.s3Save({
      s3: {
        provider: $('#fProvider').value, endpoint: $('#fEndpoint').value, region: $('#fRegion').value,
        bucket: $('#fBucket').value, prefix: $('#fPrefix').value, accessKeyId: $('#fKeyId').value,
        secretAccessKey: $('#fSecret').value,
      },
      share: { name: $('#fName').value, email: $('#fEmail').value, message: $('#fMessage').value },
      linkDuration: defDur,
    });
    if (!r.ok) {
      const el = { endpoint: '#fEndpoint', bucket: '#fBucket', email: '#fEmail' }[r.field];
      if (el) {
        setS3Tab(r.field === 'email' ? 'share' : 'storage');
        $(el).closest('.field').classList.add('bad');
        $(el).focus();
      }
      s3Status(r.error, 'bad');
      sfx.play('buzz');
      return false;
    }
    applySettings(r.settings);
    $('#fSecret').value = '';
    applyProviderHints();
    if (!quiet) { s3Status(t('s3Saved'), 'ok'); sfx.play('ding'); say(S('s3Saved')); }
    return true;
  }

  async function testS3() {
    if (!(await saveS3(true))) return;
    const btn = $('#btnS3Test');
    btn.disabled = true;
    s3Status(t('testing'));
    setMood('sniff');
    sfx.play('sniff');
    const r = await api.s3Test();
    btn.disabled = false;
    if (r.ok) {
      s3Status(t('testOk'), 'ok');
      setMood('happy');
      sfx.play('sparkle');
      say(S('s3TestOk'));
      calmDown('happy', 2200);
    } else {
      s3Status(r.error, 'bad');
      setMood('sad');
      sfx.play('sad');
      say(r.error);
      calmDown('sad', 2600);
    }
  }

  /** Retour : on enregistre d'abord (rien n'est perdu), puis on revient d'où l'on venait. */
  async function s3Back() {
    if (!(await saveS3(true))) return;
    sfx.play('squeak');
    if (s3From === 'send' && sendJob) { renderSend(); showView('send'); return; }
    if (s3From === 'sent' && sentState) { renderSent(); showView('sent'); return; }
    if (s3From === 'help') { showView('help'); return; }
    renderSettings();
    showView('settings');
  }

  $('#fProvider').addEventListener('change', () => {
    const old = PRESETS[s3Provider] || PRESETS.other;
    const nu = PRESETS[$('#fProvider').value] || PRESETS.other;
    const ep = $('#fEndpoint');
    const rg = $('#fRegion');
    if (!ep.value.trim() || ep.value.trim() === old.endpoint) ep.value = nu.endpoint;
    if (!rg.value.trim() || rg.value.trim() === old.region) rg.value = nu.region;
    s3Provider = $('#fProvider').value;
    applyProviderHints();
    sfx.play('tick');
  });
  $$('#s3Tabs button').forEach((b) => b.addEventListener('click', () => { sfx.play('tick'); setS3Tab(b.dataset.tab); }));
  $$('#defDurSeg button').forEach((b) => b.addEventListener('click', () => {
    defDur = Number(b.dataset.dur);
    markDur('#defDurSeg', defDur);
    renderMailPreview();
    sfx.play('tick');
  }));
  $('#btnS3Save').addEventListener('click', () => saveS3(false));
  $('#btnS3Test').addEventListener('click', testS3);
  $('#btnS3Back').addEventListener('click', s3Back);
  $('#btnS3Setup').addEventListener('click', () => openS3('settings'));
  $('#btnS3Msg').addEventListener('click', () => openS3('settings', 'share'));
  $('#btnSendMsg').addEventListener('click', () => openS3('send', 'share'));
  $('#btnSentMsg').addEventListener('click', () => openS3('sent', 'share'));
  $('#btnHelpS3').addEventListener('click', () => openS3('help'));

  // 6. Mes envois (dans l'historique).

  function setHistoryTab(tab) {
    historyTab = tab;
    $$('#historyTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $$('[data-view="history"] [data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
    if (tab === 'uploads') renderUploads();
    else renderHistory();
  }
  $$('#historyTabs button').forEach((b) => b.addEventListener('click', () => { sfx.play('tick'); setHistoryTab(b.dataset.tab); }));

  function relTime(iso) {
    const rtf = new Intl.RelativeTimeFormat(L.lang === 'fr' ? 'fr-FR' : 'en-US', { numeric: 'auto' });
    const sec = (Date.parse(iso) - Date.now()) / 1000;
    if (Math.abs(sec) < 3600) return rtf.format(Math.round(sec / 60), 'minute');
    if (Math.abs(sec) < 2 * 86400) return rtf.format(Math.round(sec / 3600), 'hour');
    return rtf.format(Math.round(sec / 86400), 'day');
  }

  async function renderUploads(given) {
    const list = given || await api.s3Uploads();
    const ul = $('#uploadsList');
    ul.textContent = '';
    $('#uploadsEmpty').hidden = list.length > 0;
    const df = new Intl.DateTimeFormat(L.lang === 'fr' ? 'fr-FR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
    for (const u of list) {
      const live = !u.deleted && Date.parse(u.expires) > Date.now();
      const li = document.createElement('li');
      if (u.deleted) li.className = 'gone';
      const ic = document.createElement('span');
      ic.className = 'kind-icon kind-cloud';
      const txt = document.createElement('span');
      txt.className = 'h-txt';
      const nm = document.createElement('span');
      nm.className = 'h-name';
      nm.textContent = u.name;
      nm.title = `${u.bucket} · ${df.format(new Date(u.created))}`;
      const meta = document.createElement('span');
      meta.className = 'h-meta';
      if (live) meta.textContent = `${fmtSize(u.size)} · ${t('upExpires', relTime(u.expires))}`;
      else if (u.deleted) {
        const at = u.deletedAt || u.expires;
        meta.textContent = `${Date.parse(at) < Date.parse(u.expires) ? t('upRemoved') : t('upDeleted')} · ${df.format(new Date(at))}`;
      }
      else if (u.deleteError) { meta.textContent = u.gaveUp ? `${t('upGaveUp')} · ${u.deleteError}` : t('upFailed', u.deleteError); meta.classList.add('bad'); }
      else meta.textContent = t('upDeleting');
      txt.append(nm, meta);
      li.append(ic, txt);
      if (live) {
        li.append(
          linkBtn(t('upLink'), (e) => copyLinks([u], e.currentTarget)),
          linkBtn(t('upMail'), () => mailLinks([u])),
        );
      }
      // « Supprimer » efface le fichier du stockage S3 (le lien meurt) ; le fichier du Mac n'est pas touché.
      const removeUpload = async () => {
        const r = await api.s3Delete(u.id);
        if (r.ok) { sfx.play('pouf'); say(S('uploadDeleted')); } else { sfx.play('sad'); say(r.error || S('indigestion')); }
        renderUploads(r.uploads);
      };
      if (live) li.append(confirmLink(t('upDelete'), removeUpload, t('upDeleteTip')));
      else if (!u.deleted) li.append(linkBtn(t('upRetry'), (e) => { e.currentTarget.disabled = true; removeUpload(); }, { title: t('upDeleteTip') }));
      else li.append(linkBtn(t('hForget'), async () => { sfx.play('squeak'); renderUploads(await api.s3Forget(u.id)); }, { title: t('hForgetTip') }));
      ul.appendChild(li);
    }
  }

  // ---------- Clés USB ----------

  let usbVol = null;
  let usbSummary = null;
  let usbScanning = false;

  async function showUsb(vol) {
    if (!vol || working) return;
    if (gameOn) endGame();
    if (mood === 'sleep') wakeUp(true);
    usbVol = vol;
    usbSummary = null;
    usbScanning = true;
    if (view !== 'usb') viewBefore = OVERLAYS.includes(view) ? viewBefore : view;
    showView('usb');
    renderUsb();
    setMood('sniff');
    sfx.play('sniff');
    voice('usb', { force: true });
    say(S('usb', vol.name));
    const res = await api.scan(vol.path, opts());
    if (usbVol !== vol) return;
    usbScanning = false;
    usbSummary = res.ok ? res.summary : { error: res.error };
    renderUsb();
    setMood(usbSummary.junkCount ? 'hungry' : 'idle');
    if (usbSummary.junkCount) { sfx.play('hungry'); calmDown('hungry', 1800); }
  }

  function renderUsb() {
    if (!usbVol) return;
    $('#usbDesc').textContent = t('usbDesc', usbVol.name, usbVol.fs, usbVol.size ? fmtSize(usbVol.size) : '');
    const go = $('#btnUsbGo');
    const alt = $('#btnUsbAlt');
    if (usbScanning || !usbSummary) {
      $('#usbText').textContent = t('usbScanning');
      go.disabled = alt.disabled = true;
      go.textContent = t('usbCleanEject');
      alt.textContent = t('usbCleanOnly');
      return;
    }
    if (usbSummary.error) {
      $('#usbText').textContent = usbSummary.error;
      go.disabled = alt.disabled = true;
      return;
    }
    const n = usbSummary.junkCount;
    let text = n ? t('usbFound', n) : t('usbNone');
    if ((usbSummary.groups || []).some((g) => g.label === '.Trashes/')) text += t('usbTrash');
    $('#usbText').textContent = text;
    go.disabled = alt.disabled = false;
    go.textContent = n ? t('usbCleanEject') : t('usbEjectOnly');
    alt.textContent = t('usbCleanOnly');
    alt.hidden = !n;
    $('#usbText').title = n ? usbSummary.groups.map((g) => `${g.label} ×${g.count}`).join('\n') : '';
  }

  async function doUsb(eject) {
    if (working || !usbVol || !usbSummary || usbSummary.error) return;
    const vol = usbVol;
    const s = usbSummary;
    setWorking(true);
    hidePackage();
    machineOut();
    showView('busy');
    trackProgress(t('busyClean', '', vol.name));
    const crumbsBefore = stats.crumbs;
    if (s.junkCount) {
      setMood('eating');
      say(S('eatStart'));
      voice('nomnom');
    } else {
      setMood('excited');
    }
    const flying = s.junkCount ? launchFlyers(s.sample, s.junkCount, 18, mouthPoint, eatArrive) : sleep(600);
    const res = await api.usbPrepare(vol.path, { blockSpotlight: $('#usbSpotlight').checked, eject });
    await flying;
    stopProgress();
    if (!res.ok) { usbVol = null; return fail(res.error); }
    applyStats(res.stats, true);
    const removed = res.result.removed;
    if (removed) {
      setMood('burp');
      sfx.play('burp');
      say(S('burp'));
      setTimeout(() => voice('pardon', { force: true }), 650);
      await sleep(1600);
    }
    setMood('happy');
    sfx.play('fanfare');
    confetti();
    voice('tada');
    say(res.ejected ? S('usbEjected') : S('usbDone'));
    doneState = { type: 'usb', removed, ejected: res.ejected, ejectError: res.ejectError };
    usbVol = null;
    renderDone();
    showView('done');
    setWorking(false);
    checkAchievements({ results: [res.result], kind: 'usb', removed });
    await celebrateLevel(crumbsBefore);
    calmDown('happy', 4000);
  }

  $('#btnUsbGo').addEventListener('click', () => { sfx.play('squeak'); doUsb(true); });
  $('#btnUsbAlt').addEventListener('click', () => { sfx.play('squeak'); doUsb(false); });
  $('#btnUsbLater').addEventListener('click', () => {
    sfx.play('slideDown');
    usbVol = null;
    showView(OVERLAYS.includes(viewBefore) || viewBefore === 'usb' ? 'empty' : viewBefore);
    if (view === 'scanned') renderList(true);
    setMood('idle');
  });

  // ---------- Mini-jeu caché : attrape les miettes ----------

  const GAME_CRUMBS = ['.DS_Store', '._photo.jpg', '__MACOSX', 'Icon⏎', '.Spotlight-V100', '.fseventsd', '._budget.xlsx', '.Trashes', '.localized'];
  const GAME_REAL = {
    fr: ['vacances.jpg', 'facture.pdf', 'budget.xlsx', 'CV.docx', 'musique.mp3', 'devis.pdf', 'mémoire.pages'],
    en: ['holiday.jpg', 'invoice.pdf', 'budget.xlsx', 'resume.docx', 'song.mp3', 'quote.pdf', 'thesis.pages'],
  };
  let game = null;

  function startGame() {
    if (gameOn || working) return;
    if (mood === 'sleep') wakeUp(true);
    gameOn = true;
    game = { score: 0, combo: 0, left: 30, best: settings.bestGame || 0, spawnT: null, clockT: null, falling: new Set() };
    $('#gScore').textContent = '0';
    $('#gTime').textContent = '30';
    $('#gBest').textContent = num(game.best);
    $('#game').hidden = false;
    setMood('excited');
    sfx.play('boing');
    voice('game', { force: true });
    say(S('gameStart'));
    let delay = 700;
    const spawnLoop = () => {
      if (!gameOn) return;
      spawnFall();
      delay = Math.max(330, delay - 12);
      game.spawnT = setTimeout(spawnLoop, delay);
    };
    game.spawnT = setTimeout(spawnLoop, 600);
    game.clockT = setInterval(() => {
      game.left--;
      $('#gTime').textContent = String(game.left);
      if (game.left <= 5 && game.left > 0) sfx.play('tick');
      if (game.left <= 0) endGame();
    }, 1000);
  }

  function spawnFall() {
    const real = Math.random() < 0.3;
    const el = document.createElement('button');
    el.className = 'fall' + (real ? ' real' : '');
    el.innerHTML = DOC_ICON;
    const label = document.createElement('span');
    const pool = real ? GAME_REAL[L.lang] : GAME_CRUMBS;
    label.textContent = pool[Math.floor(Math.random() * pool.length)];
    el.appendChild(label);
    $('#game').appendChild(el);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const x = rand(16, W - el.offsetWidth - 16);
    const drift = rand(-60, 60);
    const progress = 1 - game.left / 30;
    const anim = el.animate([
      { transform: `translate(${x}px, 40px) rotate(${rand(-20, 20)}deg)` },
      { transform: `translate(${x + drift}px, ${H + 20}px) rotate(${rand(-60, 60)}deg)` },
    ], { duration: rand(3300, 3900) - progress * 1300, easing: 'linear', fill: 'forwards' });
    game.falling.add(el);
    anim.onfinish = () => { el.remove(); game && game.falling.delete(el); };
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (!gameOn || el.dataset.hit) return;
      el.dataset.hit = '1';
      const r = el.getBoundingClientRect();
      anim.pause();
      if (real) {
        game.score = Math.max(0, game.score - 3);
        game.combo = 0;
        sfx.play('buzz');
        voice('yuck');
        setMood('yuck');
        say(S('gameYuck'));
        calmDown('yuck', 800);
        scorePop(r, '−3', true);
        el.animate([{ transform: getComputedStyle(el).transform }, { transform: `translate(${r.left}px, ${H + 40}px) rotate(200deg)` }], { duration: 600, easing: 'ease-in', fill: 'forwards' })
          .onfinish = () => el.remove();
      } else {
        game.combo++;
        const pts = 1 + Math.floor(game.combo / 5);
        game.score += pts;
        sfx.play('catch', game.combo);
        scorePop(r, '+' + pts, false);
        const m = mouthPoint();
        setMood('eating');
        el.animate([
          { transform: `translate(${r.left}px, ${r.top}px) scale(1)` },
          { transform: `translate(${m.x - r.width / 2}px, ${m.y - r.height / 2}px) scale(.2)` },
        ], { duration: 380, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' }).onfinish = () => {
          el.remove();
          sfx.play('chomp');
          crumbs(m);
          if (gameOn && mood === 'eating') setTimeout(() => { if (gameOn && mood === 'eating') setMood('excited'); }, 250);
        };
      }
      $('#gScore').textContent = num(game.score);
    });
  }

  function scorePop(r, text, bad) {
    const p = document.createElement('div');
    p.className = 'score-pop' + (bad ? ' bad' : '');
    p.textContent = text;
    fx.appendChild(p);
    p.animate([
      { transform: `translate(${r.left + r.width / 2}px, ${r.top}px) scale(.6)`, opacity: 1 },
      { transform: `translate(${r.left + r.width / 2}px, ${r.top - 50}px) scale(1.3)`, opacity: 0 },
    ], { duration: 700, easing: 'ease-out' }).onfinish = () => p.remove();
  }

  async function endGame() {
    if (!gameOn) return;
    gameOn = false;
    const g = game;
    clearTimeout(g.spawnT);
    clearInterval(g.clockT);
    $$('#game .fall').forEach((el) => el.remove());
    $('#game').hidden = true;
    const best = await api.saveBestGame(g.score);
    settings.bestGame = best;
    const record = g.score > g.best;
    if (record && g.score > 0) { confetti(120); sfx.play('levelup'); setMood('happy'); } else { sfx.play('ding'); setMood('excited'); }
    say(S('gameEnd', g.score, g.best));
    if (g.score >= ACH_GOAL.gamer) unlock('gamer');
    calmDown(mood, 2500);
    game = null;
  }
  $('#gStop').addEventListener('click', endGame);

  let typed = '';
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (gameOn) { endGame(); return; }
      if (view === 's3') { s3Back(); return; }
      if (view === 'send' && !working) { cancelSend(); return; }
      if (OVERLAYS.includes(view)) { back(); return; }
    }
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-6);
    if (/(miam|yum)$/.test(typed)) { typed = ''; startGame(); }
  });

  // ---------- Boutons ----------

  async function pickSources() {
    if (working) return;
    sfx.play('squeak');
    const paths = await api.pickSources();
    if (paths && paths.length) addPaths(paths);
  }

  function reset() {
    if (working) return;
    items = [];
    doneState = null;
    sendJob = null;
    hidePackage();
    machineOut();
    launchOut();
    showView('empty');
    setMood('idle');
    changeBackground(false);
    say(S('again'));
  }

  $('#btnPick').addEventListener('click', pickSources);
  $('#btnAdd').addEventListener('click', pickSources);
  $('#btnClear').addEventListener('click', () => { sfx.play('squeak'); reset(); });
  $('#btnClean').addEventListener('click', () => { sfx.play('squeak'); doClean(); });
  $('#btnZip').addEventListener('click', () => { sfx.play('squeak'); doZip(); });
  $('#btnAgain').addEventListener('click', () => { sfx.play('squeak'); reset(); });
  $('#btnShare').addEventListener('click', () => share(zipPaths));
  $('#btnSend').addEventListener('click', () => openSend({
    files: items.filter((it) => it.kind !== 'dir').map((it) => ({ path: it.path, name: it.name, size: it.size || 0 })),
    dirs: items.filter((it) => it.kind === 'dir'),
    from: 'scanned',
  }));
  $('#btnDoneSend').addEventListener('click', () => {
    if (!doneState || doneState.type !== 'zip') return;
    openSend({ files: doneState.results.map((r) => ({ path: r.zipPath, name: r.zipFile, size: r.zipSize })), dirs: [], from: 'done' });
  });
  $('#btnDest').addEventListener('click', async () => {
    sfx.play('squeak');
    applySettings(await api.pickDest());
    if (settings.destLabel) say(S('destNoted', settings.destLabel));
  });
  $('#statsBadge').addEventListener('click', () => showOverlay('stats'));
  $('#btnHistory').addEventListener('click', () => showOverlay('history'));
  $('#btnHelp').addEventListener('click', () => showOverlay('help'));
  $('#btnHelp2').addEventListener('click', () => showOverlay('help'));
  $('#btnSettings').addEventListener('click', () => showOverlay('settings'));
  $('#btnFinderTip').addEventListener('click', () => toggleFinder(true));
  $('#btnSite').addEventListener('click', () => { sfx.play('squeak'); api.openSite(); });

  // ---------- Glisser-déposer ----------

  let dragDepth = 0;
  let before = null;
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    if (working) return;
    lastActivity = Date.now();
    dragDepth++;
    if (dragDepth === 1) {
      if (mood === 'sleep') wakeUp(true);
      before = { mood };
      document.body.classList.add('dragging');
      setMood('hungry');
      say(items.length && (view === 'scanned' || OVERLAYS.includes(view)) ? S('dragMore') : S('dragNew'));
      sfx.play('hungry');
      voice('hungry');
    }
  });
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = working ? 'none' : 'copy';
  });
  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    if (working) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      document.body.classList.remove('dragging');
      if (before) { setMood(before.mood === 'sleep' ? 'idle' : before.mood); sfx.play('slideDown'); say(S('dragLeave')); }
    }
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('dragging');
    if (working) return;
    const paths = [...e.dataTransfer.files].map((f) => api.pathForFile(f)).filter(Boolean);
    if (!paths.length) { setMood('idle'); return; }
    addPaths(paths);
  });

  // ---------- Démarrage ----------

  api.onOpenPath((p) => addPaths([p]));
  api.onUsb((vol) => showUsb(vol));
  api.onMenu('open', () => pickSources());
  api.onMenu('background', () => changeBackground(true));
  api.onMenu('stats', () => { if (view !== 'stats') showOverlay('stats'); });
  api.onMenu('history', () => { if (view !== 'history') showOverlay('history'); });
  api.onMenu('help', () => { if (view !== 'help') showOverlay('help'); });
  api.onMenu('settings', () => { if (view !== 'settings') showOverlay('settings'); });
  /* ---------- Mises à jour (comme EBSoftFTP) ----------
     Au démarrage, sans le ralentir : une seule annonce par version, puis la pastille sur le numéro suffit.
     À la demande : clic sur le numéro de version, ou menu EBSoft Packer → Rechercher les mises à jour. */
  let upd = null;
  let updBusy = false;

  function renderVersionTip() {
    $('#appVersion').title = upd ? t('updNew', upd.latest) : t('updCheck');
  }

  function renderUpdate() {
    if (!upd) return;
    $('#updLead').innerHTML = t('updLead', upd.latest, upd.size ? fmtSize(upd.size) : '', upd.current);
    const notes = (L.lang === 'en' && upd.notesEn) || upd.notes;
    $('#updNotes').textContent = notes || '';
    $('#updNotes').hidden = !notes;
  }

  async function checkUpdate(manual) {
    if (updBusy || (manual && (working || gameOn))) return;
    updBusy = true;
    try {
      if (manual) say(S('updLooking'));
      const r = await api.updateCheck();
      if (!r || !r.ok) {
        if (manual) { setMood('sad'); say(r ? r.error : ''); calmDown('sad', 2200); }
        return;
      }
      upd = r.newer ? r : null;
      document.body.classList.toggle('has-update', !!upd);
      renderVersionTip();
      if (!upd) { if (manual) say(S('updLatest', r.current)); return; }
      if (manual) { showOverlay('update'); return; }
      if (settings.updSeen === upd.latest) return;
      api.setSettings({ updSeen: upd.latest }).then((s) => { settings = s; }).catch(() => {});
      if (view === 'empty' && !working && !gameOn) { sfx.play('sparkle'); say(S('updAvailable', upd.latest)); }
    } finally {
      updBusy = false;
    }
  }

  // Le numéro de version rouvre la mise à jour déjà trouvée ; le menu redemande toujours au site.
  $('#appVersion').addEventListener('click', () => (upd ? (view !== 'update' && showOverlay('update')) : checkUpdate(true)));
  api.onMenu('update', () => checkUpdate(true));
  $('#btnUpdGo').addEventListener('click', async () => {
    if (!upd) return;
    const r = await api.updateOpen(upd.url);
    if (r && r.ok) { back(); setMood('happy'); say(S('updOpened')); calmDown('happy', 1800); }
    else { setMood('sad'); say(r ? r.error : ''); calmDown('sad', 2200); }
  });

  api.onSettingsChanged((s) => applySettings(s));
  api.onFinderChanged((r) => finderResult(r));
  api.onUploadsChanged((list) => { if (view === 'history' && historyTab === 'uploads') renderUploads(list); });

  (async () => {
    const s = await api.getSettings();
    applySettings(s);
    applyLang(s.langEffective || 'fr');
    showView('empty');
    setMood('idle');
    await changeBackground(false);
    say(S('hello', L.scene(currentBg())));
    const today = new Date().toDateString();
    try {
      if (localStorage.getItem('helloDay') !== today) {
        localStorage.setItem('helloDay', today);
        setTimeout(() => voice('hello'), 500);
      }
    } catch { /* pas de stockage local */ }
    const pending = await api.takePending();
    if (pending.paths && pending.paths.length) addPaths(pending.paths);
    if (pending.usb) showUsb(pending.usb);
    setTimeout(() => checkUpdate(false), 2500); // sans bloquer le démarrage
  })();
})();
