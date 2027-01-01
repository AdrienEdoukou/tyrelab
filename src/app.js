// The page: controls, numbers, the grip curves, and one sentence that explains what is happening.
(() => {
  const S = Kit, {t, h, on, clamp, swipe, words} = S, main = document.querySelector('.lab'),
        C = ['soft', 'medium', 'hard'],
        DEF = {slip: 4, df: 85, speed: 240, temp: 94, camber: -2, pressure: 1.6, comp: 'soft'}, v = {...DEF};
  const RG =
            [
              ['slip', -16, 16, 'ty_1'], ['speed', 0, 340, 'lab_speed'], ['df', 0, 100, 'ty_2'],
              ['temp', 30, 150, 'lab_temp'], ['pressure', 1, 2.4, 'lab_pressure'], ['camber', -5, 5, 'lab_camber']
            ],
        SIT = {
          q_hair: {slip: 9, speed: 70, df: 85, temp: 88, comp: 'medium'},
          q_fast: {slip: -5.5, speed: 290, df: 90, temp: 99, comp: 'soft'},
          q_cold: {slip: 6, speed: 120, df: 60, temp: 40, comp: 'hard'},
          q_over: {slip: 15.5, speed: 250, df: 90, temp: 102, comp: 'soft'}
        };
  main.append(
      h(`<section class="scene"><div class="ttl"><h1 data-t="tyre_t"></h1><p data-t="lab_h"></p></div><canvas class="w3" role="img" data-label="ty_a"></canvas><p class="why" aria-live="polite"></p><div class="vw" role="group" data-label="lab_v">${
              ['side', 'face', 'front', 'below']
                  .map(k => `<button data-v="${k}" data-t="v_${k}" aria-pressed="${k == 'side'}"></button>`)
                  .join('')}<span data-t="lab_drag"></span></div></section>`),
      h(`<section class="side" id="controls" tabindex="-1"><div class="langs" role="group" aria-label="Language"></div><div class="sit"><h2 data-t="lab_try"></h2><div>${
          Object.keys(SIT)
              .map(k => `<button data-s="${k}" data-t="${k}"></button>`)
              .join('')}</div></div><div class="cmp" role="group" data-label="lab_c">${
          C.map(c => `<button data-c="${c}"><i></i><span data-t="ty_${c}"></span></button>`)
              .join('')}</div><p class="cd2"></p><div class="tyc">${
          RG.map(
                ([k, a, b, n]) => `<div class="${k}"><div class="r"><label for="l${k}" data-t="${
                    n}"></label><output for="l${k}"></output></div><input id="l${k}" data-k="${k}" type="range" min="${
                    a}" max="${b}" step="any"></div>`)
              .join(
                  '')}</div><button class="btn line rs" data-t="lab_reset"></button><details><summary data-t="lab_real"></summary><p data-t="lab_real_d"></p></details></section>`),
      h(`<section class="nums"><div class="n1"><h2 data-t="lab_push"></h2><p class="big"><b></b> kg</p><p class="rt"></p></div><div class="n2"><h2 data-t="lab_load"></h2><p class="big"><b></b> kg</p><div class="stk"><i class="c"></i><i class="a"></i></div><p class="sk"></p></div><figure><figcaption data-t="lab_curve"></figcaption><canvas class="cv" aria-hidden="true"></canvas><p class="sr"></p></figure><figure><figcaption data-t="ty_p"></figcaption><canvas class="typ" aria-hidden="true"></canvas><p class="ar"></p></figure></section>`));
  S.start();
  words(main);
  const q = s => main.querySelector(s), rs = [...main.querySelectorAll('input')], pc = q('.typ'), gc = q('.cv');
  let last, curves = [], ck = '', wy = '';
  const fit = c => {
    const d = Math.min(2, Math.max(1.5, devicePixelRatio || 1)), w = c.clientWidth * d | 0, H = c.clientHeight * d | 0;
    if (c.width != w || c.height != H) {
      c.width = w;
      c.height = H
    }
    return d
  };
  const lang = () => document.documentElement.lang,
        num = (x, d = 0) => x.toLocaleString(lang(), {minimumFractionDigits: d, maximumFractionDigits: d});
  const show = () => {
    rs.forEach(r => {
      const k = r.dataset.k, x = v[k], p = (x - r.min) / (r.max - r.min), mid = k == 'slip' || k == 'camber';
      if (+r.value != x) r.value = x;
      r.style.setProperty('--p', p);
      r.style.setProperty('--a', mid ? Math.min(.5, p) : 0);
      r.style.setProperty('--z', mid ? Math.max(.5, p) : p);
      const s = {
        slip: Math.abs(x) < .25 ? t('ty_0') : num(Math.abs(x), 1) + '° ' + t(x > 0 ? 'ty_L' : 'ty_R'),
        speed: num(x) + ' km/h',
        df: num(x) + '%',
        temp: num(x) + ' °C',
        pressure: num(x, 2) + ' bar',
        camber: num(x, 1) + '°'
      }[k];
      r.closest('div').querySelector('output').textContent = s;
      r.setAttribute('aria-valuetext', s)
    });
    main.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c == v.comp));
    q('.cd2').textContent = t('lab_' + v.comp)
  };
  function graph(st, c) {
    const d = fit(gc), g = gc.getContext('2d'), w = gc.clientWidth, H = gc.clientHeight, sg = c.slip < 0 ? -1 : 1,
          k = [c.speed, c.df, c.temp, c.pressure, c.camber].map(x => x.toFixed(1)).join() + sg;
    if (k != ck) {
      ck = k;
      curves = C.map(m => {
        const a = [];
        for (let s = 0; s <= 16; s++) a.push(Math.abs(Tyre.solve({...c, comp: m, slip: s * sg}, 18, 10).Fy));
        return a
      })
    }
    // The same curves, in words, for someone who cannot see them.
    q('.sr').textContent = C.map((m, i) => {
      const top = Math.max(...curves[i]);
      return t('lab_peak', {tire: t('ty_' + m), force: num(Math.round(top / 9.81)), angle: curves[i].indexOf(top)})
    }).join(' ');
    const mx = Math.max(2500, ...curves.flat()) * 1.1, X = s => 12 + s / 16 * (w - 52),
          Y = f => H - 10 - f / mx * (H - 18);
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, H);
    const dk = S.light.b < 62;
    g.strokeStyle = dk ? '#fff' : '#0F0D0B';
    g.globalAlpha = .3;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(12, H - 10);
    g.lineTo(w - 40, H - 10);
    g.stroke();
    g.globalAlpha = 1;
    g.lineCap = g.lineJoin = 'round';
    const at =
              (a, s) => {
                const i = clamp(s, 0, 15.999), n = i | 0, u = i - n;
                return a[n] * (1 - u) + a[n + 1] * u
              },
          ord = [0, 1, 2].sort((a, b) => (C[a] == c.comp) - (C[b] == c.comp)), ey = curves.map(a => Y(a[16])),
          so = [0, 1, 2].sort((a, b) => ey[a] - ey[b]);
    for (let i = 1; i < 3; i++) ey[so[i]] = Math.max(ey[so[i]], ey[so[i - 1]] + 17);
    for (const i of ord) {
      const me = C[i] == c.comp;
      g.beginPath();
      for (let s = 0; s <= 16; s += .25) g[s ? 'lineTo' : 'moveTo'](X(s), Y(at(curves[i], s)));
      g.strokeStyle = '#0F0D0B';
      g.lineWidth = me ? 8.5 : 6;
      g.stroke();
      g.strokeStyle = Tyre.css(Tyre.COMP[C[i]]);
      g.lineWidth = me ? 4.5 : 2.5;
      g.stroke();
      g.beginPath();
      g.arc(w - 17, ey[i], 8.5, 0, 7);
      g.fillStyle = '#0F0D0B';
      g.fill();
      g.fillStyle = Tyre.css(Tyre.COMP[C[i]]);
      g.font = '800 11.5px "Atkinson Hyperlegible Next",sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('SMH'[i], w - 17, ey[i] + .5)
    }
    const x = X(Math.abs(c.slip)), y = Y(Math.abs(st.Fy));
    g.beginPath();
    g.arc(x, y, 10, 0, 7);
    g.fillStyle = '#0F0D0B';
    g.fill();
    g.beginPath();
    g.arc(x, y, 5.5, 0, 7);
    g.fillStyle = Tyre.css(Tyre.COMP[c.comp]);
    g.fill()
  }
  const OPT = {soft: [99, 24], medium: [93, 30], hard: [88, 38]};
  const tell = (st, c, over) => {
    last = [st, c, over];
    const L = Tyre.load(c.speed, c.df), kg = x => Math.round(x * 1000 / 9.81);
    q('.n1 b').textContent = num(Math.round(Math.abs(st.Fy) / 9.81));
    q('.rt').textContent = t('lab_ratio', {n: num(Math.abs(st.Fy) / st.Fz, 2)});
    q('.n2 b').textContent = num(kg(L.car + L.aero));
    q('.stk .c').style.width = kg(L.car) / 8.4 + '%';
    q('.stk .a').style.width = kg(L.aero) / 8.4 + '%';
    q('.sk').textContent = t('lab_sk', {a: num(kg(L.car)), b: num(kg(L.aero))});
    q('.ar').textContent =
        t('lab_area', {n: num(Math.round(st.contactArea * 1e4)), p: Math.round(st.slidingFraction * 100)});
    const d = fit(pc);
    Tyre.print(pc, st.dots, d);
    graph(st, c);
    const [o, w] = OPT[c.comp],
              k = over             ? 'w_over' :
        c.temp < o - w * 1.15      ? 'w_cold' :
        c.temp > o + w * 1.15      ? 'w_hot' :
        st.slidingFraction > .8    ? 'w_slide' :
        Math.abs(c.slip) < .6      ? 'w_line' :
        L.aero > L.car             ? 'w_aero' :
        c.speed < 110 && c.df > 20 ? 'w_slow' :
                                     'w_ok',
              s = t(k, {n: num(Math.round(kg(L.aero) / 10) * 10)});
    if (s != wy) {
      wy = s;
      q('.why').textContent = s;
      main.dataset.why = k
    }
  };
  const W = Tyre.live(q('.w3'), v, tell, {fit: 1.3});
  if (!W.ready) q('.w3').hidden = true;
  const set = (k, x) => {
    const r = rs.find(r => r.dataset.k == k);
    v[k] = clamp(x, +r.min, +r.max);
    show()
  };
  rs.forEach(r => {
    r.oninput = () => set(r.dataset.k, +r.value);
    r.ondblclick = () => set(r.dataset.k, DEF[r.dataset.k]);
    swipe(r.closest('div'), d => set(r.dataset.k, v[r.dataset.k] - d / (r.clientWidth - 36) * (r.max - r.min)))
  });
  main.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.c)
      v.comp = b.dataset.c;
    else if (b.dataset.s)
      Object.assign(v, {pressure: 1.6, camber: -2}, SIT[b.dataset.s]);
    else if (b.dataset.v) {
      W.look(b.dataset.v);
      main.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x == b))
    } else if (b.classList.contains('rs'))
      Object.assign(v, DEF);
    else
      return;
    show()
  });
  const c = q('.w3');
  let dr = null;
  c.onpointerdown = e => {
    dr = [e.clientX, e.clientY];
    c.setPointerCapture(e.pointerId)
  };
  c.onpointermove = e => {
    if (!dr) return;
    W.orbit(-(e.clientX - dr[0]) * .008, e.pointerType == 'touch' ? 0 : (e.clientY - dr[1]) * .006);
    dr = [e.clientX, e.clientY]
  };
  c.onpointerup = c.onpointercancel = () => dr = null;
  swipe(c, d => W.orbit(d * .004, 0));
  on('lang', () => {
    show();
    wy = '';
    if (last) tell(...last)
  });
  on('light', () => {
    if (last) tell(...last)
  });
  new ResizeObserver(() => {
    if (last) tell(...last)
  }).observe(gc);
  show();
  window.lab = { v, W }
})();
