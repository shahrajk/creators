(() => {
  const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
  const moving = document.documentElement.classList.contains('motion');
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const mix = (a, b, t) => a + (b - a) * t;
  const soft = (t) => t * t * t * (t * (6 * t - 15) + 10);

  /* ---- The field of shapes ---- */
  const canvas = $('#field'), ctx = canvas.getContext('2d');
  const KINDS = ['#FF5233', '#3FA9F5', '#0C2B27', '#FF9DB8'];
  let seed = 11;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const COUNT = 232, GOLDEN = 2.39996;
  const bits = Array.from({ length: COUNT }, (_, i) => ({ kind: i % 4, nth: i >> 2, late: rnd(), turn: rnd() * 6.28, sway: rnd() * 6.28, sx: rnd(), sy: rnd(), size: .74 + rnd() * .5, dx: 0, dy: 0 }));
  let W = 0, H = 0, small = false, pointer = null;

  const draw = { 0: (r) => { ctx.arc(0, 0, r, 0, 6.3); }, 1: (r) => { ctx.rect(-r * .88, -r * .88, r * 1.76, r * 1.76); }, 2: (r) => { ctx.moveTo(0, -r * 1.15); ctx.lineTo(r * 1.08, r * .8); ctx.lineTo(-r * 1.08, r * .8); ctx.closePath(); }, 3: (r) => { const a = r * .4, b = r * 1.1; ctx.rect(-a, -b, a * 2, b * 2); ctx.rect(-b, -a, b - a, a * 2); ctx.rect(a, -a, b - a, a * 2); } };

  const place = () => {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    W = box.width; H = box.height; small = W < 801;
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const low = H < 480, short = small && !low && H < 680;
    const unit = low ? H * .78 : small ? Math.min(W * .84, H * (short ? .33 : .5)) : Math.min(W * .4, H * .78);
    const cx = W * (small && !low ? .52 : .755), cy = moving && small && !low ? H * (short ? .2 : .27) : H * .47;
    /* Play button: rows of shapes inside a triangle that points right */
    const spots = []; let step = unit / 22;
    do {
      spots.length = 0; step *= 1.012;
      for (let x = -unit * .42; x <= unit * .5; x += step) { const half = (unit * .5 - x) * .56; for (let y = -Math.floor(half / step) * step; y <= half; y += step) spots.push([x, y]); }
    } while (spots.length > COUNT);
    const r = step * .41, homes = small && !low ? [[.24, .17], [.76, .19], [.25, .83], [.75, .81]] : low ? [[.13, .3], [.87, .28], [.14, .76], [.86, .74]] : [[.15, .27], [.84, .24], [.17, .76], [.83, .75]];
    const order = bits.map((_, i) => i).sort((a, b) => bits[a].late - bits[b].late);
    const near = Math.min(small ? W * .04 : W * .0185, H * .033);
    order.forEach((id, i) => {
      const b = bits[id], s = spots[i % spots.length], a = b.nth * GOLDEN, d = Math.sqrt(b.nth + .5) * near * .88;
      b.play = [cx + s[0], cy + s[1]]; b.r = r; b.spare = i >= spots.length; /* Not needed for the button, so hidden until it breaks up */
      /* Scattered over the screen, but kept clear of the words in the middle */
      let x = b.sx * 1.1 - .05, y = b.sy * 1.1 - .05; const fx = (x - .5) / (small ? .6 : .37), fy = (y - .5) / (small ? .2 : .27), f = Math.hypot(fx, fy);
      if (f < 1) { if (small) y = .5 + Math.sign(fy || 1) * (.2 + b.sy * .26); else { x = .5 + fx / (f || 1) * .37 * (1.05 + b.late * .3); y = .5 + fy / (f || 1) * .27 * (1.05 + b.late * .5); } }
      b.free = [x * W, y * H]; b.home = [homes[b.kind][0] * W + Math.cos(a) * d, homes[b.kind][1] * H + Math.sin(a) * d]; b.hr = near * .6;
    });
  };

  const paint = (p, t, enter) => {
    ctx.clearRect(0, 0, W, H);
    bits.forEach((b) => {
      const go = soft(span(p, .08 + b.late * .1, .3 + b.late * .12)), join = soft(span(p, .5 + b.late * .1, .74 + b.late * .1)), born = soft(span(enter, b.late * .55, .45 + b.late * .55));
      const drift = go * (1 - join * .86), wx = Math.sin(t * .5 + b.sway) * 26 * drift, wy = Math.cos(t * .42 + b.sway * 2) * 22 * drift;
      let x = mix(mix(b.play[0], b.free[0], go), b.home[0], join) + wx, y = mix(mix(b.play[1], b.free[1], go), b.home[1], join) + wy;
      x = mix(b.free[0], x, born); y = mix(b.free[1], y, born);
      if (pointer) { const ax = x + b.dx - pointer[0], ay = y + b.dy - pointer[1], far = Math.hypot(ax, ay) || 1, push = Math.max(0, 1 - far / 110) * 46; b.dx += (ax / far * push - b.dx) * .14; b.dy += (ay / far * push - b.dy) * .14; } else { b.dx *= .9; b.dy *= .9; }
      const r = mix(mix(b.spare ? 0 : b.r, b.r * b.size * 1.25, go), b.hr, join) * (.25 + .75 * born);
      ctx.save(); ctx.translate(x + b.dx, y + b.dy); ctx.rotate((b.turn + t * .25) * drift + (1 - born) * 3); ctx.beginPath(); draw[b.kind](r); ctx.fillStyle = KINDS[b.kind]; ctx.fill(); ctx.restore();
    });
  };

  /* ---- The timeline at the bottom ---- */
  const parts = $$('[data-part]'), links = $$('.scrub a'), head = $('.scrub i');
  const scrub = (y) => {
    const tops = parts.map((el) => el.offsetTop), end = document.documentElement.scrollHeight - innerHeight; tops.push(Math.max(end, tops[3] + 1));
    let at = 0; while (at < 3 && y >= tops[at + 1] - innerHeight * .4) at++;
    const from = at ? tops[at] - innerHeight * .4 : 0, to = at < 3 ? tops[at + 1] - innerHeight * .4 : tops[4];
    head.style.transform = `translateX(${(at + clamp((y - from) / (to - from), 0, .995)) / 4 * innerWidth}px)`;
    links.forEach((a, i) => { if (i === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };

  if (!moving) {
    const still = () => { place(); paint(0, 0, 1); scrub(scrollY); };
    still(); addEventListener('resize', still); addEventListener('scroll', () => scrub(scrollY), { passive: true });
    return;
  }

  /* ---- Scenes ---- */
  const h1 = $('h1'), intro = $('.intro'), one = $('.say.one'), two = $('.say.two');
  const show = (el, v, lift) => { el.style.opacity = v; el.style.visibility = v > .01 ? 'visible' : 'hidden'; if (lift !== undefined) el.style.transform = lift; };
  const idea = (p, t, enter) => {
    paint(p, t, enter);
    const leave = span(p, .03, .17);
    h1.style.fontStretch = `${mix(mix(75, 104, soft(enter)), 75, leave)}%`;
    show(intro, 1 - span(p, .08, .17), `translateX(${-leave * 90}px)`);
    /* The words start narrow and open up as they arrive. */
    const a = soft(span(p, .26, .38)) * (1 - span(p, .5, .57)), b = soft(span(p, .66, .8));
    show(one, a); one.style.fontStretch = `${mix(75, 100, soft(span(p, .26, .42)))}%`;
    show(two, b); two.style.fontStretch = `${mix(75, 100, soft(span(p, .66, .84)))}%`;
  };

  const duo = $('.roles .pin'), sides = ['.reel', '.face'].map((c) => ({ box: $(`.role${c}`), title: $(`.role${c} h3`), more: $(`.role${c} .more`), tab: $(`.role${c} .tab`), body: $(`.role${c} .in`), art: $(`.role${c} .art`) }));
  const roles = (p) => {
    const a = mix(mix(.5, .84, soft(span(p, .1, .34))), .16, soft(span(p, .54, .8)));
    duo.style.setProperty('--a', a);
    cards.setAttribute('transform', `translate(0 ${-1040 * soft(span(p, .12, .56))})`);
    waves.forEach((w, i) => { w.style.transform = `scaleY(${.3 + .7 * Math.abs(Math.sin(p * 16 + i * 1.3))})`; });
    sides.forEach((s, i) => {
      const part = i ? 1 - a : a, open = span(part, .62, .8), shut = span(part, .36, .22);
      s.title.style.fontStretch = `${mix(75, small ? 92 : i ? 104 : 118, span(part, .5, .84))}%`;
      show(s.more, open, `translateY(${(1 - open) * 40}px)`); show(s.tab, shut); show(s.art, open, `translateY(${(1 - open) * 90}px)`); show(s.title, 1 - span(part, .42, .3));
      /* While closed, the title sits in the middle. It moves up to make room for the details. */
      s.body.style.transform = `translateY(${(1 - span(part, .5, .8)) * s.more.offsetHeight / 2}px)`;
    });
  };

  const cards = $('.cards'), waves = $$('.waves path');
  const marks = $$('mark');
  const about = (p) => marks.forEach((m, i) => m.style.setProperty('--open', soft(span(p, .02 + i * .15, .2 + i * .15))));

  const scenes = [[$('.idea'), idea], [$('.roles'), roles], [$('.about'), about]];
  let y = scrollY, last = 0, born = 0, raf = 0;
  const frame = (now) => {
    const dt = Math.min(50, now - last); last = now; born = born || now;
    y += (scrollY - y) * (1 - Math.exp(-dt / 80)); if (Math.abs(scrollY - y) < .4) y = scrollY;
    const view = duo.offsetHeight, enter = clamp((now - born) / 1500);
    scenes.forEach(([el, run]) => { const top = el.offsetTop, long = el.offsetHeight - view; if (y > top - view * 1.2 && y < top + long + view * 1.2) run(clamp((y - top) / long), now / 1000, enter); });
    scrub(y);
    /* The shapes drift on their own, so this keeps running only while they can be seen. */
    raf = y !== scrollY || y < $('.idea').offsetHeight && !document.hidden ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const fit = () => { place(); roles(clamp((y - $('.roles').offsetTop) / ($('.roles').offsetHeight - duo.offsetHeight))); wake(); };
  let size = '';
  addEventListener('resize', () => { const next = `${innerWidth}-${duo.offsetHeight}`; if (next !== size) { size = next; fit(); } });
  addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', wake); new ResizeObserver(wake).observe(document.body);
  if (matchMedia('(hover: hover)').matches) { const pin = $('.idea .pin'); pin.addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); pointer = [e.clientX - b.left, e.clientY - b.top]; }, { passive: true }); pin.addEventListener('pointerleave', () => { pointer = null; }); }
  fit(); document.fonts.ready.then(fit);
})();
