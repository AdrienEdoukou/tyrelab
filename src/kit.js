// The few helpers the page needs. No framework, no library.
const Kit = (() => {
  const LANGUAGES = ['en', 'fr', 'es'];
  const asked = new URLSearchParams(location.search).get('lang') || navigator.language.slice(0, 2);
  let language = Math.max(0, LANGUAGES.indexOf(asked));
  const on = (name, run) => document.addEventListener(name, run);
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

  const t = (key, values) => {
    let text = (WORDS[key] || [key])[language];
    for (const name in values) text = text.replace(`{${name}}`, values[name]);
    // French puts a space that never breaks before double punctuation.
    return language === 1 ? text.replace(/ ([:;?!»%])/g, '\u00a0$1') : text;
  };
  const h = html => {
    const box = document.createElement('template');
    box.innerHTML = html.trim();
    return box.content.firstElementChild;
  };
  const words = (root = document) => {
    root.querySelectorAll('[data-t]').forEach(element => { element.textContent = t(element.dataset.t); });
    root.querySelectorAll('[data-label]').forEach(element => element.setAttribute('aria-label', t(element.dataset.label)));
  };
  const setLanguage = index => {
    language = index;
    document.documentElement.lang = LANGUAGES[index];
    words();
    document.querySelectorAll('.langs button').forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    document.dispatchEvent(new CustomEvent('lang'));
  };

  // One animation loop for everything that moves.
  const loops = new Set();
  let last = 0;
  const loop = run => { loops.add(run); };
  requestAnimationFrame(function frame(now) {
    const elapsed = Math.min(0.05, (now - last) / 1000);
    last = now;
    loops.forEach(run => run(now, elapsed));
    requestAnimationFrame(frame);
  });
  const seen = (element, tell) => new IntersectionObserver(list => tell(list.at(-1).isIntersecting), { threshold: 0.05 }).observe(element);

  // Two fingers sideways on a trackpad move a slider. Up and down still scrolls the page.
  const swipe = (element, move) => {
    let sideways = false;
    let before = 0;
    element.addEventListener('wheel', event => {
      const now = performance.now();
      const x = Math.abs(event.deltaX);
      const y = Math.abs(event.deltaY);
      if (now - before > 180) sideways = x > y;
      else if (!sideways && x > y * 2) sideways = true;
      before = now;
      if (!sideways) return;
      event.preventDefault();
      move(event.deltaX * (event.deltaMode ? 16 : 1));
    }, { passive: false });
  };

  const start = () => {
    const box = document.querySelector('.langs');
    ['English', 'Français', 'Español'].forEach((name, index) => {
      const button = h(`<button lang="${LANGUAGES[index]}" aria-label="${name}">${LANGUAGES[index].toUpperCase()}</button>`);
      button.onclick = () => setLanguage(index);
      box.append(button);
    });
    setLanguage(language);
  };

  return {
    t, h, on, clamp, words, loop, seen, swipe, start,
    hex: color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16)),
    light: { b: 100, w: 0, ir: false },
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
})();
