// EBSoft Packer — site : la mascotte croque les miettes qui flottent quand on clique dessus.
(() => {
  const lang = document.documentElement.lang === 'en' ? 'en' : 'fr';
  const base = document.documentElement.dataset.base || '';
  const mascot = document.querySelector('.mascot');
  const bubble = document.querySelector('.bubble');
  if (!mascot || !bubble) return;

  const lines = {
    fr: ['Miam ! Une .DS_Store de moins.', 'Croc ! Les __MACOSX, c’est mon péché mignon.', 'Hihi, ça chatouille !', 'Encore des miettes ?', 'Burp. Pardon.'],
    en: ['Yum! One less .DS_Store.', 'Crunch! __MACOSX is my guilty pleasure.', 'Hehe, that tickles!', 'More crumbs?', 'Burp. Excuse me.'],
  }[lang];
  const voices = ['yum', 'nomnom', 'tickle'];
  let n = 0;

  mascot.addEventListener('click', () => {
    const i = n++ % lines.length;
    bubble.textContent = lines[i];
    const audio = new Audio(`${base}assets/audio/${voices[i % voices.length]}-${lang}.mp3`);
    audio.volume = 0.8;
    audio.play().catch(() => { /* lecture refusée : tant pis, la bulle suffit */ });

    // La miette la plus proche file dans la bouche
    const crumb = document.querySelector('.crumb:not(.eaten)');
    if (crumb) {
      const m = mascot.getBoundingClientRect();
      const c = crumb.getBoundingClientRect();
      crumb.style.setProperty('--dx', `${m.left + m.width / 2 - (c.left + c.width / 2)}px`);
      crumb.style.setProperty('--dy', `${m.top + m.height * 0.62 - (c.top + c.height / 2)}px`);
      crumb.classList.add('eaten');
      if (!document.querySelector('.crumb:not(.eaten)')) {
        // Plus rien à croquer : les miettes reviennent un peu plus tard
        setTimeout(() => document.querySelectorAll('.crumb').forEach((el) => el.classList.remove('eaten')), 2500);
      }
    }
  });
})();

// Un lien vers une question de la FAQ (#faq-b2…) l'ouvre directement.
(() => {
  const openFromHash = () => {
    const el = location.hash && document.getElementById(location.hash.slice(1));
    if (el && el.tagName === 'DETAILS') { el.open = true; el.scrollIntoView({ block: 'start' }); }
  };
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
})();
