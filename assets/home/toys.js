// 앱마다 핵심 기능 하나를 직접 만져 보는 체험. 화면에 보일 때만 움직인다.
// 새 체험: TOYS.앱id = function (el, api) { ... return { text(T), size(w, h), tick(dt, t), sound() } } (모두 선택)
window.HNHToys = (function () {
  'use strict';
  var TOYS = {}, live = [], still = false, lang = 'ko', TAU = Math.PI * 2;
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, mix = function (a, b, t) { return a + (b - a) * t; }, rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[Math.random() * a.length | 0]; };
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) p.appendChild(arguments[i]); return p; }
  function canvas(el) { var c = h('canvas', 'fill'); c.setAttribute('aria-hidden', 'true'); el.appendChild(c); var g = c.getContext('2d'); g.canvasEl = c; return g; }
  function fit(g, w, hh) { var q = Math.min(devicePixelRatio || 1, 2); g.canvas.width = w * q; g.canvas.height = hh * q; g.setTransform(q, 0, 0, q, 0, 0); }
  function at(e, el) { var r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function again(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function press(el, fn) { el.addEventListener('click', fn); el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } }); }
  function clock(d, s) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + (s ? ':' + ('0' + d.getSeconds()).slice(-2) : ''); }
  function two(n) { return ('0' + n).slice(-2); }

  /* ── 소리: 기본은 꺼짐. 전부 그 자리에서 합성한다 ── */
  var S = { on: false, ac: null, out: null,
    set: function (v) {
      S.on = v;
      if (v && !S.ac) { var A = window.AudioContext || window.webkitAudioContext; if (!A) { S.on = false; return; } S.ac = new A(); S.out = S.ac.createGain(); S.out.connect(S.ac.destination); }
      if (S.ac) { if (v) S.ac.resume(); S.out.gain.setTargetAtTime(v ? .8 : 0, S.ac.currentTime, .05); }
      document.getElementById('soundBtn').setAttribute('aria-pressed', v); live.forEach(function (t) { if (t.sound) t.sound(); });
    },
    tone: function (f, d, o) {
      if (!S.on) return; o = o || {}; var a = S.ac, t = a.currentTime + (o.at || 0), n = a.createOscillator(), g = a.createGain(); n.type = o.type || 'sine';
      n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || .2, t + (o.a || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + d); n.connect(g); g.connect(S.out); n.start(t); n.stop(t + d + .05);
    },
    thud: function (v) { S.tone(120, .28, { to: 38, v: v || .7 }); S.tone(210, .07, { to: 70, v: .3, type: 'triangle' }); },
    tick: function () { S.tone(1500, .03, { v: .05, type: 'square' }); }
  };

  /* ───────── 층소일지: 두드리면 튀는 소음 그래프 ───────── */
  TOYS.noiselog = function (el) {
    el.classList.add('noise'); var g = canvas(el), T, W, H, hist = [], lvl = 34, peak = 0, shown = 34, acc = 0, rings = [], first = 0;
    var db = h('div', 'db', '34.0<small>dB</small>'), num = db.firstChild, ol = h('ol'), b = h('button', 'tb'); add(el, db, ol, b);
    function hit(x, y) {
      peak = rnd(58, 82); rings.push([x, y, 0]); if (rings.length > 6) rings.shift(); S.thud(); if (!still) again(el, 'shake');
      var li = h('li', '', '<b>' + clock(new Date(), 1) + '</b><b>' + peak.toFixed(1) + '</b><span>' + pick(T.kinds) + '</span>'); ol.prepend(li); while (ol.children.length > 3) ol.lastChild.remove(); if (still) draw(0);
    }
    el.addEventListener('pointerdown', function (e) { if (e.target !== b) { var p = at(e, el); first = 9; hit(p[0], p[1]); } });
    b.addEventListener('click', function () { first = 9; hit(W * .7, 8); });
    function draw(dt) {
      g.clearRect(0, 0, W, H); var base = H * .74, k = H * .0092, n = Math.ceil(W / 4) + 2, y = function (v) { return base - (v - 30) * k; };
      g.strokeStyle = 'rgba(255,235,221,.3)'; g.setLineDash([3, 7]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y(50)); g.lineTo(W, y(50)); g.stroke(); g.setLineDash([]);
      var s = hist.slice(-n), x0 = W - s.length * 4;
      var gr = g.createLinearGradient(0, y(80), 0, base + 10); gr.addColorStop(0, 'rgba(255,106,31,.75)'); gr.addColorStop(1, 'rgba(255,106,31,0)');
      g.beginPath(); g.moveTo(x0, base + 10); s.forEach(function (v, i) { g.lineTo(x0 + i * 4, y(v)); }); g.lineTo(W, base + 10); g.fillStyle = gr; g.fill();
      g.beginPath(); s.forEach(function (v, i) { g.lineTo(x0 + i * 4, y(v)); }); g.strokeStyle = '#FF8A3D'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
      rings = rings.filter(function (r) { r[2] += dt; var a = 1 - r[2] / .9; if (a <= 0) return false; for (var i = 0; i < 3; i++) { g.beginPath(); g.arc(r[0], r[1], Math.max(0, r[2] * 420 - i * 34), 0, TAU); g.strokeStyle = 'rgba(255,190,140,' + a * .6 + ')'; g.lineWidth = 3; g.stroke(); } return true; });
    }
    return { text: function (t) { T = t; b.textContent = t.btn; ol.textContent = ''; },
      size: function (w, hh) { W = w; H = hh; fit(g, w, hh); while (hist.length < 420) hist.push(33 + Math.random() * 4); draw(0); },
      tick: function (dt) {
        if (first < 9) { first += dt; if (first > 1.3) { first = 9; hit(W * .72, 0); } }
        acc += dt; while (acc > .03) { acc -= .03; lvl = peak > 40 ? mix(lvl, peak, .75) : mix(lvl, 33 + Math.random() * 5, .22); peak *= .72; hist.push(lvl); if (hist.length > 460) hist.shift(); }
        shown = Math.max(lvl, shown - dt * 24); num.data = shown.toFixed(1); draw(dt);
      } };
  };

  /* ───────── 셀프사전점검: 손전등으로 하자 찾기 ───────── */
  TOYS.defectchecker = function (el) {
    el.classList.add('defect'); var T, found = 0, touched = false, W, H, V = 'viewBox="0 0 600 420" preserveAspectRatio="xMidYMid slice"';
    var boards = ''; for (var i = 0; i < 11; i++) boards += '<path d="M' + (300 + (i - 5) * 62) + ' 322L' + (300 + (i - 5) * 128) + ' 420"/>';
    var spots = [[214, 62], [438, 128], [342, 270], [352, 366], [196, 214]];
    add(el, h('div', '', '<svg class="fill" ' + V + ' aria-hidden="true"><path fill="#D9D3C4" d="M0 0h600v330H0z"/><path fill="#EFEBE0" d="M0 0h600v34H0z"/><path fill="#fff" d="M0 34h600v9H0z"/><path fill="#B98D5E" d="M0 322h600v98H0z"/><g stroke="#8F6840" stroke-width="2" fill="none">' + boards + '<path d="M0 346h600M0 382h600"/></g><path fill="#fff" d="M0 308h600v14H0z"/>' +
      '<g><path fill="#F7F4EC" d="M96 92h104v230H96z"/><path fill="#8A6A48" d="M106 102h84v220h-84z"/><path fill="#7A5C3D" d="M118 118h60v82h-60zM118 218h60v88h-60z"/><circle cx="180" cy="212" r="6" fill="#E3C98C"/></g>' +
      '<g><path fill="#fff" d="M250 84h156v138H250z"/><path fill="#7FB4D6" d="M260 94h64v118h-64zM332 94h64v118h-64z"/><path fill="#5D8C9F" d="M260 178l28-22 20 14 16-12v54h-64zM332 170l22 12 20-26 22 18v38h-64z"/></g>' +
      '<g fill="none" stroke-linecap="round"><path d="M188 62l14 3 10-4 16 5 12-3" stroke="#3B3126" stroke-width="3.5"/><path d="M432 98l10 14-6 12 12 16-5 14" stroke="#6E624E" stroke-width="3"/><path d="M430 98l24 6-10 20z" fill="#A79C86" stroke="none"/><path d="M334 360l26 10M342 374l28-6M352 356l8 6" stroke="#4F3418" stroke-width="3.5"/><path d="M194 200l5 12M193 212l6 14" stroke="#7A4A2A" stroke-width="3.5"/></g>' +
      '<g transform="rotate(14 342 270)"><rect x="318" y="256" width="48" height="28" rx="4" fill="#fff" stroke="#A9A392" stroke-width="2"/><circle cx="332" cy="270" r="6" fill="#4A463C"/><circle cx="352" cy="270" r="6" fill="#4A463C"/></g><path fill="#fff" d="M430 262h34v46h-34z" opacity="0"/></svg>'));
    var torch = h('div', 'torch'), hits = h('div', 'hits', '<svg class="fill" ' + V + ' role="group"><g>' + spots.map(function (p, i) { return '<g role="button" tabindex="0"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="34" fill="transparent"/><g><path d="M' + p[0] + ' ' + p[1] + 'l-15-20a19 19 0 1 1 30 0z" fill="#FF4B3E"/><text x="' + p[0] + '" y="' + (p[1] - 26) + '" fill="#fff" font-size="19" font-weight="800" text-anchor="middle">' + (i + 1) + '</text></g></g>'; }).join('') + '</g></svg>');
    var bar = h('div', 'bar'), msg = h('p'), re = h('button', 'tb'); msg.setAttribute('aria-live', 'polite'); re.hidden = true; add(bar, msg, re); add(el, torch, hits, bar);
    var B = [].slice.call(hits.querySelectorAll('[role=button]'));
    function light(x, y) { torch.style.setProperty('--x', x + 'px'); torch.style.setProperty('--y', y + 'px'); }
    function scr(i) { var k = Math.max(W / 600, H / 420); return [(spots[i][0] - 300) * k + W / 2, (spots[i][1] - 210) * k + H / 2]; }
    function say(i) { msg.textContent = found >= 5 ? T.done : found ? found + '/5  ' + T.names[i] : T.start; re.hidden = found < 5; }
    B.forEach(function (b, i) { press(b, function () { if (b.classList.contains('hit')) return; b.classList.add('hit'); found++; S.tone(660 + found * 90, .18, { v: .16 }); say(i); if (found === 5) el.classList.add('done'); }); b.addEventListener('focus', function () { touched = true; var p = scr(i); light(p[0], p[1]); }); });
    re.addEventListener('click', function () { found = 0; el.classList.remove('done'); B.forEach(function (b) { b.classList.remove('hit'); }); say(); });
    function mv(e) { touched = true; var p = at(e, el); light(p[0], p[1]); } el.addEventListener('pointermove', mv); el.addEventListener('pointerdown', mv);
    return { text: function (t) { T = t; re.textContent = t.again; B.forEach(function (b, i) { b.setAttribute('aria-label', t.names[i]); }); say(0); }, size: function (w, hh) { W = w; H = hh; if (!touched) light(w * .42, hh * .4); }, tick: function (dt, t) { if (!touched) light(W * (.5 + .27 * Math.sin(t * .7)), H * (.42 + .2 * Math.sin(t * 1.1))); } };
  };

  /* ───────── Breeze: 창문을 밀어 환기 ───────── */
  TOYS.breeze = function (el) {
    el.classList.add('breeze'); var g = canvas(el), T, W, H, o = 0, to = 0, left = 900, P = [], drag = null, first = 0;
    var bar = h('div', 'bar', '<div><span></span><b></b></div>'), msg = bar.querySelector('span'), num = bar.querySelector('b'), r = h('input'); r.type = 'range'; r.min = 0; r.max = 100; r.value = 0; add(bar, r); add(el, bar);
    function set(v) { to = clamp(v, 0, 1); r.value = to * 100; r.style.setProperty('--p', to * 100 + '%'); if (to < .05 && left <= 0) left = 900; if (still) { o = to; draw(0); } }
    r.addEventListener('input', function () { first = 9; set(r.value / 100); });
    g.canvas.addEventListener('pointerdown', function (e) { first = 9; drag = [e.clientX, to]; g.canvas.setPointerCapture(e.pointerId); });
    g.canvas.addEventListener('pointermove', function (e) { if (drag) set(drag[1] - (e.clientX - drag[0]) / (W * .34)); }); ['pointerup', 'pointercancel'].forEach(function (n) { g.canvas.addEventListener(n, function () { drag = null; }); }); g.canvas.style.cursor = 'grab';
    function draw(t) {
      g.clearRect(0, 0, W, H); var ww = Math.min(W * .74, 430), hh = H * .47, x = (W - ww) / 2, y = H * .205, i;
      g.save(); g.beginPath(); g.rect(x, y, ww, hh); g.clip(); var s = g.createLinearGradient(0, y, 0, y + hh); s.addColorStop(0, '#5DB9E8'); s.addColorStop(1, '#D8F3EA'); g.fillStyle = s; g.fillRect(x, y, ww, hh);
      g.fillStyle = '#fff'; [[.2, .27, 1], [.72, .18, .8]].forEach(function (c) { var cx = x + ((c[0] * ww + t * 9) % (ww * 1.3)) - ww * .1, cy = y + c[1] * hh, q = c[2] * hh * .11; [[0, 0, 1], [1.2, -.4, 1.2], [2.4, 0, 1]].forEach(function (b) { g.beginPath(); g.arc(cx + b[0] * q, cy + b[1] * q, b[2] * q, 0, TAU); g.fill(); }); });
      [['#7CCFA0', .7, .09], ['#3FA57B', .84, .07]].forEach(function (m, k) { g.fillStyle = m[0]; g.beginPath(); g.moveTo(x, y + hh); for (i = 0; i <= 20; i++) g.lineTo(x + ww * i / 20, y + hh * (m[1] + Math.sin(i * .5 + k * 2.4) * m[2])); g.lineTo(x + ww, y + hh); g.fill(); });
      var half = ww / 2; function sash(sx) { g.fillStyle = 'rgba(206,240,240,.42)'; g.fillRect(sx, y, half, hh); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(sx + half * .2, y); g.lineTo(sx + half * .42, y); g.lineTo(sx + half * .16, y + hh); g.lineTo(sx - half * .06, y + hh); g.fill(); g.strokeStyle = '#F4FBF8'; g.lineWidth = 11; g.strokeRect(sx + 5, y + 5, half - 10, hh - 10); }
      sash(x); sash(x + half - o * half * .92); g.fillStyle = '#0E3038'; var kx = x + half - o * half * .92 + 3; g.fillRect(kx, y + hh * .42, 6, hh * .17); g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(x, y, ww, hh); g.fillStyle = '#fff'; g.fillRect(x - 16, y + hh, ww + 32, 13);
      // 커튼
      [-1, 1].forEach(function (d) { var bx = d < 0 ? x - 26 : x + ww + 26, wd = ww * .2; g.beginPath(); g.moveTo(bx, y - 22); var blow = o * (18 + Math.sin(t * 2.1 + d) * 12); g.lineTo(bx - d * wd * .8, y - 22); for (i = 1; i <= 10; i++) { var f = i / 10; g.lineTo(bx - d * (wd * (.8 - f * .1) + blow * f * f * 2.2 + Math.sin(t * 3 - f * 5) * o * 9 * f), y - 22 + f * (hh + 44)); } g.lineTo(bx + d * 4, y + hh + 22); g.closePath(); g.fillStyle = 'rgba(191,236,215,.93)'; g.fill(); g.strokeStyle = 'rgba(20,64,75,.18)'; g.lineWidth = 2; for (var q = 1; q < 4; q++) { g.beginPath(); g.moveTo(bx - d * wd * .2 * q, y - 20); g.quadraticCurveTo(bx - d * wd * .2 * q, y + hh * .6, bx - d * (wd * .18 * q + blow * q * .5), y + hh + 20); g.stroke(); } });
      g.fillStyle = '#0B2A32'; g.fillRect(x - 40, y - 28, ww + 80, 8);
      // 바람
      g.lineCap = 'round'; P.forEach(function (p) { var a = Math.sin(Math.PI * clamp(p.l / p.m, 0, 1)); g.strokeStyle = 'rgba(214,255,238,' + a * .85 + ')'; g.lineWidth = p.w; g.beginPath(); for (var k = 0; k <= 12; k++) { var u = p.l * p.v - k * 9; g.lineTo(p.x - u, p.y + Math.sin(u * .017 + p.s) * 15); } g.stroke(); });
    }
    return { text: function (t) { T = t; r.setAttribute('aria-label', t.label); }, size: function (w, hh) { W = w; H = hh; fit(g, w, hh); draw(0); msg.textContent = T.shut; num.textContent = '15:00'; },
      tick: function (dt, t) {
        if (first < 9) { first += dt; if (first > .8 && first < 2.2) set((first - .8) / 1.4 * .8); if (first > 2.2) first = 9; }
        o = mix(o, to, 1 - Math.exp(-dt * 9)); if (o > .06) { left = Math.max(0, left - dt * 40 * o); if (Math.random() < o * dt * 16) P.push({ x: W * rnd(.5, .95), y: H * rnd(.24, .72), l: 0, m: rnd(1.1, 2), v: rnd(170, 300), w: rnd(2, 5), s: rnd(0, 6) }); }
        P = P.filter(function (p) { p.l += dt; return p.l < p.m; }); var s = Math.ceil(left); num.textContent = two(s / 60 | 0) + ':' + two(s % 60); msg.textContent = left <= 0 ? T.done : o > .06 ? T.open : T.shut; draw(t);
      } };
  };

  /* ───────── 오늘도 반려: 핑계를 올리면 도장이 쾅 ───────── */
  TOYS.bannyeo = function (el) {
    el.classList.add('deny'); var T, n = 0, st = 0, paper = h('div', 'paper', '<h4></h4><q></q><p aria-live="polite"></p><span class="mark" aria-hidden="true"></span>'), bar = h('div', 'bar'), a = h('button', 'tb'), b = h('button', 'tb alt'); add(bar, a, b); add(el, paper, bar);
    var H4 = paper.children[0], Q = paper.children[1], P = paper.children[2], M = paper.children[3], first = 0;
    function draw() { H4.textContent = T.title; Q.textContent = T.list[n][0]; a.textContent = st ? T.next : T.send; b.textContent = T.did; b.hidden = st !== 1; }
    function slam(ok) { st = ok ? 2 : 1; P.textContent = ok ? T.praise : T.list[n][1]; P.style.color = ok ? '#1E50A0' : ''; M.textContent = ok ? T.ok : T.no; M.classList.toggle('ok', ok); again(paper, 'in'); draw(); setTimeout(function () { S.thud(.9); if (!still) again(el, 'shake'); }, still ? 0 : 270); }
    a.addEventListener('click', function () { first = 9; if (st) { st = 0; n = (n + 1) % T.list.length; paper.classList.remove('in'); draw(); } else slam(false); }); b.addEventListener('click', function () { slam(true); });
    return { text: function (t) { T = t; st = 0; paper.classList.remove('in'); draw(); }, tick: function (dt) { if (first < 9) { first += dt; if (first > 1.4) { first = 9; slam(false); } } } };
  };

  /* ───────── Vinyl Wave: 톤암을 끌어 재생 ───────── */
  TOYS.vinylwave = function (el) {
    el.classList.add('vinyl'); var g = canvas(el), T, W, H, R, cx, cy, disc, a = 90, to = 90, rot = 0, sp = 0, drag = false, spinDrag = null, bar = h('div', 'bar'), b = h('button', 'tb'), m = h('button', 'tb alt'); add(bar, b, m); add(el, bar);
    var beat = 0, next = 0, noise = null, RAD = Math.PI / 180;
    function on() { return to >= 108 && !drag; }
    function label() { b.textContent = to >= 108 ? T.stop : T.play; m.textContent = S.on ? T.mute : T.snd; }
    function piv() { return [cx + R * 1.22, cy - R * .72]; }
    b.addEventListener('click', function () { to = to >= 108 ? 90 : 110; label(); if (still) { a = to; draw(); } }); m.addEventListener('click', function () { api.set(!S.on); });
    var api = S, c = g.canvas;
    c.addEventListener('pointerdown', function (e) { var p = at(e, c), q = piv(), t = a * RAD, d = 1e9; for (var i = 2; i <= 10; i++) d = Math.min(d, Math.hypot(p[0] - q[0] - Math.cos(t) * R * .13 * i, p[1] - q[1] - Math.sin(t) * R * .13 * i)); if (d < 46) drag = true; else if (Math.hypot(p[0] - cx, p[1] - cy) < R) spinDrag = Math.atan2(p[1] - cy, p[0] - cx); else return; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', function (e) { var p = at(e, c), q = piv(); if (drag) { to = a = clamp(Math.atan2(p[1] - q[1], p[0] - q[0]) / RAD, 86, 134); if (still) draw(); } else if (spinDrag != null) { var n = Math.atan2(p[1] - cy, p[0] - cx), d = n - spinDrag; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; rot += d; sp = clamp(d * 50, -14, 14); spinDrag = n; if (still) draw(); } });
    ['pointerup', 'pointercancel'].forEach(function (n) { c.addEventListener(n, function () { if (drag) { drag = false; if (to < 107) to = 90; else { to = Math.max(to, 108.5); S.tone(90, .12, { v: .3 }); } label(); } spinDrag = null; }); });
    function press_() { // 음반은 한 번만 그려 두고 돌린다
      disc = document.createElement('canvas'); var q = Math.min(devicePixelRatio || 1, 2), s = disc.width = disc.height = Math.ceil(R * 2 * q), k = disc.getContext('2d'), r = s / 2; k.translate(r, r); k.fillStyle = '#121214'; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill();
      for (var i = r * .4; i < r * .97; i += 2.2 * q) { k.strokeStyle = 'rgba(255,255,255,' + (Math.random() * .08 + .015) + ')'; k.lineWidth = q * .8; k.beginPath(); k.arc(0, 0, i, 0, TAU); k.stroke(); }
      [.56, .74].forEach(function (f) { k.strokeStyle = '#070708'; k.lineWidth = 3 * q; k.beginPath(); k.arc(0, 0, r * f, 0, TAU); k.stroke(); });
      k.fillStyle = '#E0552E'; k.beginPath(); k.arc(0, 0, r * .35, 0, TAU); k.fill(); k.fillStyle = '#F6E9D6'; k.beginPath(); k.arc(0, 0, r * .35, -.5, Math.PI - .5); k.fill();
      k.fillStyle = '#2A120A'; k.font = '800 ' + r * .1 + 'px "JetBrains Mono",monospace'; k.textAlign = 'center'; k.fillText('hnh.labs', 0, -r * .13); k.font = '700 ' + r * .07 + 'px "JetBrains Mono",monospace'; k.fillText('33 RPM', 0, r * .2); k.fillStyle = '#D9DADF'; k.beginPath(); k.arc(0, 0, r * .025, 0, TAU); k.fill();
    }
    function draw() {
      g.clearRect(0, 0, W, H); g.save(); g.shadowColor = 'rgba(20,20,30,.45)'; g.shadowBlur = 30; g.shadowOffsetY = 16; g.fillStyle = '#A9ABB3'; g.beginPath(); g.arc(cx, cy, R * 1.045, 0, TAU); g.fill(); g.restore();
      g.save(); g.translate(cx, cy); g.rotate(rot); g.drawImage(disc, -R, -R, R * 2, R * 2); g.restore();
      if (g.createConicGradient) { var s = g.createConicGradient(.5, cx, cy); [[0, 0], [.07, .24], [.14, 0], [.5, 0], [.57, .2], [.64, 0], [1, 0]].forEach(function (q) { s.addColorStop(q[0], 'rgba(255,255,255,' + q[1] + ')'); }); g.fillStyle = s; g.beginPath(); g.arc(cx, cy, R * .98, 0, TAU); g.arc(cx, cy, R * .36, 0, TAU, true); g.fill(); }
      var p = piv(), t = a * RAD, L = R * 1.3; g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 10; g.shadowOffsetX = on() ? 3 : 8; g.shadowOffsetY = on() ? 5 : 14; g.lineCap = 'round';
      g.fillStyle = '#C6C8CF'; g.beginPath(); g.arc(p[0], p[1], R * .2, 0, TAU); g.fill(); g.translate(p[0], p[1]); g.rotate(t); g.strokeStyle = '#F5F6F8'; g.lineWidth = Math.max(6, R * .05); g.beginPath(); g.moveTo(-R * .27, 0); g.lineTo(L * .88, 0); g.stroke(); g.fillStyle = '#33343A'; g.fillRect(-R * .36, -R * .09, R * .16, R * .18); g.fillStyle = '#1B1B20'; g.fillRect(L * .84, -R * .06, R * .22, R * .12); g.fillStyle = '#E0552E'; g.fillRect(L * .97, -R * .06, R * .05, R * .12); g.restore();
      g.fillStyle = '#8D9099'; g.beginPath(); g.arc(p[0], p[1], R * .09, 0, TAU); g.fill();
    }
    // 네 마디짜리 느린 코드와 크래클
    var CH = [[174.6, 220, 261.6, 329.6], [164.8, 196, 246.9, 293.7], [146.8, 174.6, 220, 261.6], [130.8, 164.8, 196, 246.9]], ML = [523.3, 587.3, 659.3, 784, 880];
    function music() {
      var ac = S.ac; if (!S.on || !ac || !on() || sp < 2) { if (noise) { noise.stop(); noise = null; } next = 0; return; }
      if (!noise) { var bf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = bf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() - .5) * .012 + (Math.random() < .0005 ? (Math.random() - .5) * .8 : 0); noise = ac.createBufferSource(); noise.buffer = bf; noise.loop = true; var gg = ac.createGain(); gg.gain.value = .3; noise.connect(gg); gg.connect(S.out); noise.start(); }
      if (!next) next = ac.currentTime + .1;
      while (next < ac.currentTime + .25) { var w = next - ac.currentTime, c4 = CH[(beat >> 3) % 4]; if (beat % 8 === 0) c4.forEach(function (f, i) { S.tone(f, 3, { v: .055, at: w + i * .035, a: .05, type: 'triangle' }); }); if (beat % 4 === 0) S.tone(c4[0] / 2, .7, { v: .16, at: w, a: .02 }); if (Math.random() < .42) S.tone(pick(ML), .9, { v: .05, at: w, a: .01 }); if (beat % 4 === 2) S.tone(180, .1, { to: 60, v: .1, at: w }); beat++; next += .36; }
    }
    return { text: function (t) { T = t; label(); }, sound: function () { label(); music(); }, size: function (w, hh) { W = w; H = hh; fit(g, w, hh); R = Math.min(hh * .345, w * .335); cx = w / 2 - R * .24; cy = hh * .47; press_(); draw(); }, off: function () { if (noise) { noise.stop(); noise = null; } },
      tick: function (dt) { if (on()) { to += dt * .4; if (to > 133) { to = 90; label(); } } a = mix(a, to, 1 - Math.exp(-dt * 5)); if (spinDrag == null) sp = mix(sp, on() && a > 106 ? 3.5 : 0, 1 - Math.exp(-dt * 1.8)); if (spinDrag == null) rot += sp * dt; draw(); music(); } };
  };

  /* ───────── Remit: 다이얼 타이머 ───────── */
  TOYS.remit = function (el) {
    el.classList.add('remit'); var T, m = 25, run = false, drag = false, dial = h('div', 'dial'), bar = h('div', 'bar', '<span></span><b></b>'), lab = bar.firstChild, num = bar.lastChild; add(el, dial, bar);
    dial.tabIndex = 0; dial.setAttribute('role', 'slider'); dial.setAttribute('aria-valuemin', 0); dial.setAttribute('aria-valuemax', 60);
    function show() { dial.style.setProperty('--d', m * 6 + 'deg'); var s = Math.ceil(m * 60); num.textContent = two(s / 60 | 0) + ':' + two(s % 60); dial.setAttribute('aria-valuenow', Math.round(m)); if (T) lab.textContent = m <= 0 ? T.done : T.task; }
    var lastA = 0; function turn(e) { var p = at(e, dial), w = dial.offsetWidth / 2, a = (Math.atan2(p[0] - w, w - p[1]) / TAU * 60 + 60) % 60, o = Math.round(m); if (Math.abs(a - lastA) > 30 && e.type === 'pointermove') a = lastA > 30 ? 60 : 0; else lastA = a; m = Math.round(a) || (lastA > 30 ? 60 : 0); if (o !== m) S.tick(); show(); }
    dial.addEventListener('pointerdown', function (e) { drag = true; run = false; dial.setPointerCapture(e.pointerId); turn(e); }); dial.addEventListener('pointermove', function (e) { if (drag) turn(e); }); ['pointerup', 'pointercancel'].forEach(function (n) { dial.addEventListener(n, function () { drag = false; run = m > 0; }); });
    dial.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]; if (d) { e.preventDefault(); run = false; m = clamp(Math.round(m) + d, 0, 60); show(); } });
    return { text: function (t) { T = t; dial.setAttribute('aria-label', t.label); show(); }, tick: function (dt) { if (run) { m = Math.max(0, m - dt * 2.4); show(); if (m <= 0) { run = false; [0, .16, .32].forEach(function (q) { S.tone(1040, .14, { v: .16, at: q }); }); } } } };
  };

  /* ───────── Pockle: 공유하면 타임라인에 쌓인다 ───────── */
  TOYS.pockle = function (el) {
    el.classList.add('pock'); var T, IC = ['<path d="M9.5 14.5l5-5M8 12l-2.5 2.5a3.5 3.5 0 0 0 5 5L13 17M16 12l2.5-2.5a3.5 3.5 0 0 0-5-5L11 7"/>', '<path d="M4 6h16M4 12h16M4 18h9"/>', '<path d="M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17"/>', '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>'], ol = h('ol'), bar = h('div', 'bar'), n = [0, 0, 0, 0], t0; ol.setAttribute('aria-live', 'polite'); add(el, ol, bar);
    var B = IC.map(function (_, i) { var b = h('button', 'tb'); b.addEventListener('click', function () { put(i, b); }); bar.appendChild(b); return b; });
    function put(i, from) {
      var old = [].slice.call(ol.children).map(function (l) { return [l, l.getBoundingClientRect().top]; }), li = h('li', '', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[i] + '</svg><span></span><time></time>'); li.children[1].textContent = T.items[i][n[i]++ % 2]; li.children[2].textContent = clock(new Date(t0)); t0 += 1000 * 60 * 47; ol.appendChild(li); while (ol.children.length > 7) ol.firstChild.remove();
      if (!from) return; S.tone(520, .12, { to: 880, v: .14 }); if (still || !li.animate) return;
      var ease = 'cubic-bezier(.16,1,.3,1)'; old.forEach(function (o) { if (o[0].isConnected) o[0].animate([{ transform: 'translateY(' + (o[1] - o[0].getBoundingClientRect().top) + 'px)' }, { transform: 'none' }], { duration: 500, easing: ease }); });
      var a = from.getBoundingClientRect(), z = li.getBoundingClientRect(); li.animate([{ transform: 'translate(' + (a.left + a.width / 2 - z.left - z.width / 2) + 'px,' + (a.top - z.top) + 'px) scale(.25)', background: '#fff' }, { transform: 'none' }], { duration: 620, easing: ease });
    }
    return { text: function (t) { T = t; ol.textContent = ''; n = [0, 0, 0, 0]; t0 = new Date().setHours(8, 12, 0, 0); B.forEach(function (b, i) { b.textContent = t.kinds[i]; }); put(2); put(1); put(0); } };
  };

  /* ───────── Brainy Pang: 풀리는 3×3 퍼즐 ───────── */
  TOYS.brainypang = function (el) {
    el.classList.add('pang'); var T, bd = h('div', 'bd'), hand = h('div', 'hand'), sol, gaps, set, cards, sel; add(el, bd, hand);
    function make() { sol = []; for (var i = 0; i < 9; i++) sol.push(1 + (Math.random() * 9 | 0)); gaps = [[1, 3, 8], [0, 5, 7], [2, 4, 6], [2, 3, 7]][Math.random() * 4 | 0]; set = {}; cards = gaps.map(function (q) { return sol[q]; }).sort(function () { return Math.random() - .5; }); sel = gaps[0]; draw(); }
    function val(i) { return gaps.indexOf(i) < 0 ? sol[i] : set[i] == null ? null : cards[set[i]]; }
    function line(ix) { var v = ix.map(val); return v.indexOf(null) < 0 && v.reduce(function (a, b) { return a + b; }) === ix.reduce(function (a, b) { return a + sol[b]; }, 0); }
    function draw(p) {
      bd.textContent = ''; hand.textContent = ''; var mo = h('img', 'mo' + (p != null ? ' pop' : '')); mo.src = 'assets/apps/brainypang.png'; mo.alt = ''; bd.appendChild(mo); var ok = 0;
      function sum(ix) { var s = h('div', 'sum', ix.reduce(function (a, b) { return a + sol[b]; }, 0)); if (line(ix)) { s.classList.add('ok'); ok++; } bd.appendChild(s); }
      [0, 1, 2].forEach(function (c) { sum([c, c + 3, c + 6]); });
      [0, 1, 2].forEach(function (r) { sum([r * 3, r * 3 + 1, r * 3 + 2]); [0, 1, 2].forEach(function (c) { var i = r * 3 + c, v = val(i); if (gaps.indexOf(i) < 0) { bd.appendChild(h('div', 'fix', v)); return; } var b = h('button', 'gap' + (v != null ? ' set' : '') + (i === sel ? ' next' : '') + (p === i ? ' pop' : ''), v == null ? '' : v); b.setAttribute('aria-label', v == null ? T.cell : v); b.addEventListener('click', function () { if (set[i] != null) delete set[i]; sel = i; draw(); }); bd.appendChild(b); }); });
      cards.forEach(function (v, k) { var used = gaps.some(function (q) { return set[q] === k; }), b = h('button', '', v); b.disabled = used; b.setAttribute('aria-label', T.card + ' ' + v); b.addEventListener('click', function () { if (sel == null) return; var here = sel; set[here] = k; S.tone(480 + v * 40, .12, { v: .16, type: 'triangle' }); sel = gaps.filter(function (q) { return set[q] == null; })[0]; if (sel === undefined) sel = null; draw(here); }); hand.appendChild(b); });
      if (ok === 6) win();
    }
    function win() { [523, 659, 784, 1046].forEach(function (f, i) { S.tone(f, .3, { v: .14, at: i * .08, type: 'triangle' }); }); if (!still) { var w = el.clientWidth, hh = el.clientHeight; for (var i = 0; i < 46; i++) { var b = h('i', 'bit'); b.style.cssText = 'left:' + w / 2 + 'px;top:' + hh * .42 + 'px;background:' + pick(['#FF5C93', '#FFC93C', '#2B3F86', '#17A567', '#fff']); el.appendChild(b); var a = rnd(0, TAU), d = rnd(90, 330); b.animate([{ transform: 'none' }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + Math.sin(a) * d * .7 + 'px) rotate(200deg)', offset: .55, easing: 'ease-in' }, { transform: 'translate(' + Math.cos(a) * d * 1.15 + 'px,' + (Math.sin(a) * d * .7 + 260) + 'px) rotate(560deg)' }], { duration: rnd(1000, 1700), easing: 'cubic-bezier(.1,.8,.4,1)' }).onfinish = (function (x) { return function () { x.remove(); }; })(b); } } setTimeout(make, 1900); }
    return { text: function (t) { T = t; if (sol) draw(); else make(); } };
  };

  /* ───────── 뭉실: 소개 페이지와 같은 털 엔진(mungsil/pet.js)을 보일 때 불러온다 ───────── */
  TOYS.mungsil = function (el) {
    el.classList.add('fluff'); var c = h('canvas', 'fill'), im = h('img'), bar = h('div', 'bar'), A = null, W, H, q = Math.min(Math.max(devicePixelRatio || 1, 1.25), 2), slow = 0, n = 0, down = null, hot = false, demo = 0; im.src = 'mungsil/img/hero.jpg'; im.alt = ''; im.loading = 'lazy'; c.setAttribute('aria-hidden', 'true'); add(el, im, c, bar); bar.hidden = true;
    var F = [['cream', '#FBE8C9'], ['berry', '#FFC2D2'], ['soda', '#AEE2F8'], ['cloud', '#B9AEDD'], ['black', '#2B272E']], B = F.map(function (f, i) { var b = h('button'); b.style.setProperty('--f', f[1]); b.setAttribute('aria-pressed', !i); b.addEventListener('click', function () { B.forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); if (A) { A.set('fur', f[0]); A.S.jig = .6; if (still) A.frame(.016); } }); bar.appendChild(b); return b; });
    function size() { if (!A || !W) return; var k = Math.min(q, Math.sqrt(1300000 / (W * H))); A.resize(W * k | 0, H * k | 0); }
    function go() { try { A = window.Mungsil && window.Mungsil(c); } catch (e) { A = null; } if (!A) return; var d = new Date(), hr = d.getHours() + d.getMinutes() / 60; A.S.hour = hr; el.classList.toggle('dusk', hr >= 19.6 || hr < 5.4); size(); bar.hidden = false; if (still) { for (var i = 0; i < 40; i++) A.sim(.016); A.frame(.016); } requestAnimationFrame(function () { el.classList.add('live'); }); }
    function p(e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
    c.addEventListener('pointerdown', function (e) { if (!A) return; var a = p(e); demo = 9; down = [e.clientX, e.clientY, performance.now()]; A.down(a[0], a[1]); });
    c.addEventListener('pointermove', function (e) { if (!A || e.pointerType !== 'mouse' && !down) return; var a = p(e); demo = 9; if (!down && !hot) { hot = true; A.down(a[0], a[1]); } A.move(a[0], a[1]); if (still) A.frame(.03); });
    c.addEventListener('pointerup', function (e) { if (!A || !down) return; var a = p(e); if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 9 && performance.now() - down[2] < 350) { A.tapAt(a[0], a[1]); S.tone(700, .14, { to: 1100, v: .12 }); } down = null; if (e.pointerType !== 'mouse') A.up(); });
    ['pointercancel', 'pointerleave'].forEach(function (k) { c.addEventListener(k, function () { down = null; hot = false; if (A) A.up(); }); });
    return { text: function (t) { B.forEach(function (b, i) { b.setAttribute('aria-label', t.furs[i]); }); }, size: function (w, hh) { W = w; H = hh; size(); if (A && still) A.frame(.016); },
      see: function () { var s = document.createElement('script'); s.src = 'mungsil/pet.js'; s.onload = go; document.head.appendChild(s); },
      tick: function (dt) { if (!A) return; if (demo < 2.4) { demo += dt; if (demo > 1 && demo < 2.2) { var k = (demo - 1) / 1.2, x = .5 + (k - .5) * .3, y = .42 - Math.sin(k * 3) * .03; if (!hot) { hot = true; A.down(x, y); } else A.move(x, y); } else if (demo >= 2.2 && demo < 9) { A.up(); hot = false; demo = 9; } }
        A.frame(dt); n++; if (dt > .03) slow++; if (n === 50) { if (slow > 30 && q > .6) { q *= .75; size(); } n = slow = 0; } } };
  };

  /* ───────── Metrourist: 역을 누르면 열차가 간다 ───────── */
  TOYS.subwaytour = function (el) {
    el.classList.add('metro'); var T;
    var P = { hongdae: [70, 210, 0, 34], gbg: [138, 74, 0, -22], anguk: [262, 74, 6, -22], euljiro: [320, 210, -52, -20], chungmuro: [320, 272, 46, 24], express: [320, 356, 74, 6], seoul: [130, 330, 0, 34], myeongdong: [222, 272, 0, -20], ddp: [412, 210, 106, -18], hyehwa: [440, 90, 0, -22], jamsil: [540, 300, 0, 34] };
    var E = [['hongdae', 'euljiro', '#00A84D', []], ['euljiro', 'ddp', '#00A84D', []], ['ddp', 'jamsil', '#00A84D', [[450, 210]]], ['gbg', 'anguk', '#EF7C1C', []], ['anguk', 'euljiro', '#EF7C1C', [[320, 132]]], ['euljiro', 'chungmuro', '#EF7C1C', []], ['chungmuro', 'express', '#EF7C1C', []], ['seoul', 'myeongdong', '#00A5DE', [[188, 272]]], ['myeongdong', 'chungmuro', '#00A5DE', []], ['chungmuro', 'ddp', '#00A5DE', [[350, 272]]], ['ddp', 'hyehwa', '#00A5DE', [[440, 182]]]];
    var ids = Object.keys(P), d = function (e) { return 'M' + [P[e[0]].slice(0, 2)].concat(e[3], [P[e[1]].slice(0, 2)]).join('L'); };
    var box = h('div', '', '<svg class="fill" viewBox="10 26 590 370" role="group"><g fill="none" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">' + E.map(function (e) { return '<path d="' + d(e) + '" stroke="' + e[2] + '"/>'; }).join('') + '</g>' + ids.map(function (k) { var p = P[k]; return '<g role="button" tabindex="0" data-k="' + k + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="30" fill="transparent"/><circle class="n" cx="' + p[0] + '" cy="' + p[1] + '" r="11" fill="#fff" stroke="#15202B" stroke-width="5"/><g class="st"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="19" fill="#C1282E"/><path d="M' + (p[0] - 8) + ' ' + p[1] + 'l6 6 11-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g><text text-anchor="middle" x="' + (p[0] + p[2]) + '" y="' + (p[1] + p[3] + (p[3] > 25 ? 8 : 0)) + '"></text></g>'; }).join('') + '<g class="tr"><rect x="-23" y="-12" width="46" height="24" rx="9" fill="#15202B"/><path d="M-13-4h9v8h-9zM4-4h9v8H4z" fill="#FFE27A"/></g></svg>');
    var card = h('div', 'card', '<div><b></b><span></span></div><i></i>'); card.setAttribute('aria-live', 'polite'); add(el, box, card); var tr = box.querySelector('.tr'), N = {}, here = 'hongdae', way = [], ang = 0, pos = P.hongdae.slice(0, 2), goal = null, got = 0, first = 0; box.querySelectorAll('[role=button]').forEach(function (b) { N[b.dataset.k] = b; press(b, function () { first = 9; ride(b.dataset.k); }); });
    function place() { tr.setAttribute('transform', 'translate(' + pos + ') rotate(' + ang + ')'); }
    function show(k) { card.querySelector('b').textContent = k ? T.s[k][0] : T.idle; card.querySelector('span').textContent = k ? T.s[k][1] : ''; card.querySelector('i').textContent = got + '/' + ids.length; }
    function route(a, b) { var q = [[a, []]], v = {}; v[a] = 1; while (q.length) { var c = q.shift(); if (c[0] === b) return c[1]; E.forEach(function (e) { [[0, 1], [1, 0]].forEach(function (o) { if (e[o[0]] === c[0] && !v[e[o[1]]]) { v[e[o[1]]] = 1; var m = e[3].slice(); if (o[0]) m.reverse(); q.push([e[o[1]], c[1].concat(m.map(function (p) { return { p: p }; }), [{ p: P[e[o[1]]].slice(0, 2), k: e[o[1]] }])]); } }); }); } return []; }
    function arrive() { if (!goal) return; var k = goal; goal = null; if (!N[k].classList.contains('vis')) { N[k].classList.add('vis'); got++; S.thud(.35); } S.tone(880, .3, { v: .1 }); S.tone(660, .4, { v: .1, at: .16 }); show(k); }
    function ride(k) { if (way.length && way[0].k !== here) { var i = 0; while (i < way.length && !way[i].k) i++; var keep = way.slice(0, i + 1); way = keep.concat(route(keep[i].k, k)); } else way = route(here, k); goal = k; if (still || !way.length) { here = k; pos = P[k].slice(0, 2); way = []; place(); arrive(); } }
    return { text: function (t) { T = t; ids.forEach(function (k) { N[k].querySelector('text').textContent = t.s[k][0]; N[k].setAttribute('aria-label', t.s[k][0]); }); show(got ? here : null); place(); },
      tick: function (dt) { if (first < 9) { first += dt; if (first > 1.2) { first = 9; ride('anguk'); } } var s = dt * 250; while (way.length && s > 0) { var a = way[0], dx = a.p[0] - pos[0], dy = a.p[1] - pos[1], l = Math.hypot(dx, dy); if (l > .5) ang = Math.atan2(dy, dx) * 180 / Math.PI; if (l <= s) { pos = a.p.slice(); s -= l; if (a.k) here = a.k; way.shift(); if (!way.length) arrive(); } else { pos[0] += dx / l * s; pos[1] += dy / l * s; s = 0; } place(); } } };
  };

  /* ───────── Liquid Frame: 출렁이는 물 ───────── */
  TOYS.liquidframe = function (el) {
    el.classList.add('water'); var g = canvas(el), W, H, N = 72, y = new Float32Array(N), v = new Float32Array(N), tilt = 0, tv = 0, want = 0, last = null, D = { x: .5, y: 0, v: 0, a: 0, air: 0, vx: 0 }, BB = [], PR = [[.25, 13], [.34, 17], [.62, 12], [.7, 16]].map(function (p) { return { x: p[0], r: p[1], v: 0 }; }), DR = [], first = 0;
    function top_(x) { var f = clamp(x / W * (N - 1), 0, N - 1.001), i = f | 0; return H * .53 + mix(y[i], y[i + 1], f - i) + tilt * (x - W / 2); }
    function poke(x, f) { var c = x / W * N; for (var i = 0; i < N; i++) v[i] += f * Math.exp(-Math.pow((i - c) / 4, 2)); }
    function hop() { if (D.air) return; D.air = 1; D.v = -430; D.y = top_(D.x * W); poke(D.x * W, 260); S.tone(620, .12, { to: 1100, v: .16, type: 'triangle' }); S.tone(700, .12, { to: 1200, v: .14, type: 'triangle', at: .13 }); }
    el.addEventListener('pointerdown', function (e) { var p = at(e, el); first = 9; last = p; if (Math.hypot(p[0] - D.x * W, p[1] - (D.y - 34)) < 66) hop(); else { poke(p[0], 420); splash(p[0], 9); S.tone(300, .2, { to: 90, v: .16 }); } });
    el.addEventListener('pointermove', function (e) { var p = at(e, el); if (last) { first = 9; var dx = p[0] - last[0]; tv += dx * .012; if (p[1] > top_(p[0]) - 20) poke(p[0], clamp((p[1] - last[1]) * 9 + Math.abs(dx) * 5, -90, 90)); } last = p; }); el.addEventListener('pointerleave', function () { last = null; });
    addEventListener('deviceorientation', function (e) { if (e.gamma != null) want = clamp(e.gamma / 90, -.5, .5) * -.7; });
    function splash(x, n) { for (var i = 0; i < n; i++) DR.push({ x: x + rnd(-14, 14), y: top_(x) - 4, vx: rnd(-130, 130), vy: rnd(-330, -120), r: rnd(2, 6) }); }
    function wave(off, col, t, amp) { g.beginPath(); g.moveTo(0, H); for (var x = 0; x <= W + 8; x += 8) g.lineTo(x, top_(x) * 1 + off + Math.sin(x * .013 + t * 1.3 + off) * amp); g.lineTo(W, H); g.fillStyle = col; g.fill(); }
    function duck(x, yy, a) { var s = Math.min(1.25, H / 370); g.save(); g.translate(x, yy); g.rotate(a); g.scale(s, s); g.fillStyle = '#FFD02E'; g.beginPath(); g.moveTo(-56, -30); g.quadraticCurveTo(-44, -20, -28, -26); g.quadraticCurveTo(10, -40, 42, -20); g.quadraticCurveTo(48, 16, 6, 18); g.quadraticCurveTo(-46, 18, -56, -30); g.fill(); g.beginPath(); g.arc(24, -48, 25, 0, TAU); g.fill(); g.fillStyle = '#F5B614'; g.beginPath(); g.ellipse(-8, -8, 21, 12, -.2, 0, TAU); g.fill(); g.fillStyle = '#FF7A3D'; g.beginPath(); g.moveTo(45, -56); g.quadraticCurveTo(68, -52, 66, -45); g.quadraticCurveTo(54, -36, 44, -41); g.fill(); g.fillStyle = '#23160A'; g.beginPath(); g.arc(32, -54, 4, 0, TAU); g.fill(); g.restore(); }
    function draw(t) {
      g.clearRect(0, 0, W, H); g.fillStyle = '#FFF6F0'; g.beginPath(); g.arc(W * .8, H * .25, H * .1, 0, TAU); g.fill(); wave(-15, 'rgba(133,205,241,.75)', t, 7);
      duck(D.x * W, D.y + 6, D.a); var gr = g.createLinearGradient(0, H * .48, 0, H); gr.addColorStop(0, 'rgba(62,175,232,.9)'); gr.addColorStop(1, 'rgba(17,112,190,.97)'); wave(4, gr, t, 3);
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; g.beginPath(); for (var x = 0; x <= W + 8; x += 8) g.lineTo(x, top_(x) + 4 + Math.sin(x * .013 + t * 1.3 + 4) * 3); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 2; BB.forEach(function (b) { g.beginPath(); g.arc(b.x + Math.sin(t * 3 + b.r) * 4, b.y, b.r, 0, TAU); g.stroke(); });
      PR.forEach(function (p) { var px = p.x * W, py = H - p.r - 7, q = g.createRadialGradient(px - p.r * .35, py - p.r * .4, 1, px, py, p.r); q.addColorStop(0, '#fff'); q.addColorStop(1, '#F2D3DA'); g.fillStyle = q; g.beginPath(); g.arc(px, py, p.r, 0, TAU); g.fill(); });
      g.fillStyle = '#4DB6EA'; DR.forEach(function (d) { g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill(); });
    }
    return { size: function (w, hh) { W = w; H = hh; fit(g, w, hh); D.y = top_(D.x * w); draw(0); },
      tick: function (dt, t) {
        if (first < 9) { first += dt; if (first > .6) { first = 9; tv += 1.5; } }
        tv += (want - tilt) * 26 * dt; tv *= Math.exp(-dt * 1.1); tilt = clamp(tilt + tv * dt, -.42, .42); if (Math.abs(tilt) >= .42) { if (Math.abs(tv) > .5) splash(tilt > 0 ? W * .05 : W * .95, 5); tv *= -.35; }
        for (var s = 0; s < 3; s++) { for (var i = 0; i < N; i++) v[i] += ((y[i ? i - 1 : 0] + y[i < N - 1 ? i + 1 : i] - 2 * y[i]) * 900 - y[i] * 14) * dt / 3; for (i = 0; i < N; i++) { v[i] *= Math.exp(-dt * .5); y[i] = clamp(y[i] + v[i] * dt / 3, -H * .3, H * .3); } }
        var x = D.x * W, sl = (top_(x + 30) - top_(x - 30)) / 60; D.vx += sl * 420 * dt; D.vx += Math.sin(t * .4) * 5 * dt; D.vx *= Math.exp(-dt * .9); D.x += D.vx * dt / W; if (D.x < .14 || D.x > .86) { D.x = clamp(D.x, .14, .86); D.vx *= -.5; }
        if (D.air) { D.v += 1250 * dt; D.y += D.v * dt; D.a += dt * 7.2; if (D.v > 0 && D.y > top_(x)) { D.air = 0; D.a = 0; poke(x, 520); splash(x, 14); S.tone(260, .2, { to: 80, v: .2 }); } } else { D.y = mix(D.y, top_(x), 1 - Math.exp(-dt * 14)); D.a = mix(D.a, Math.atan(sl) * .9, 1 - Math.exp(-dt * 6)); }
        PR.forEach(function (p) { p.v += tilt * 1.4 * dt; p.v *= Math.exp(-dt * .8); p.x += p.v * dt; if (p.x < .04 || p.x > .96) { p.x = clamp(p.x, .04, .96); p.v *= -.5; } });
        if (Math.random() < dt * 1.6 && BB.length < 14) BB.push({ x: rnd(.05, .95) * W, y: H + 8, r: rnd(3, 9) }); BB = BB.filter(function (b) { b.y -= (26 + b.r * 6) * dt; return b.y > top_(b.x) + 10; }); DR = DR.filter(function (d) { d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; return d.y < top_(clamp(d.x, 0, W)) + 6; }); draw(t);
      } };
  };

  /* ───────── 스쿨릿: 요일을 넘기는 시간표 ───────── */
  TOYS.schoolit = function (el) {
    el.classList.add('school'); var D = '월화수목금', TT = ['국어 수학 영어 체육 과학 사회', '수학 음악 국어 역사 영어 미술', '과학 영어 수학 국어 기술 체육', '사회 국어 체육 수학 음악 영어', '영어 과학 수학 미술 국어 자율'], ML = ['차조밥, 미역국, 제육볶음, 배추김치, 귤', '카레라이스, 유부장국, 돈가스, 깍두기', '비빔밥, 콩나물국, 달걀프라이, 요구르트', '기장밥, 순두부찌개, 닭강정, 오이무침', '잔치국수, 김밥, 떡갈비, 단무지, 사과'];
    var days = h('div', 'days'), ol = h('ol'), meal = h('div', 'meal'), T, cur = new Date().getDay() - 1, B; if (cur < 0 || cur > 4) cur = 0; add(el, days, ol, meal);
    B = D.split('').map(function (d, i) { var b = h('button', '', d); b.setAttribute('aria-label', d + '요일'); b.addEventListener('click', function () { cur = i; show(true); S.tick(); }); days.appendChild(b); return b; });
    function show(f) { B.forEach(function (b, i) { b.setAttribute('aria-pressed', i === cur); }); ol.textContent = ''; TT[cur].split(' ').forEach(function (s, i) { var li = h('li', f ? 'flip' : '', '<small>' + (i + 1) + '</small>' + s); li.style.animationDelay = i * 45 + 'ms'; ol.appendChild(li); }); meal.innerHTML = '<b>' + T.meal + '</b>' + ML[cur]; if (f) again(meal, 'flip'); }
    return { text: function (t) { T = t; show(false); } };
  };

  /* 칸을 누르는 판: 방향키로 칸을 옮기고 Enter로 누른다 */
  function cells(cols, n, fn) {
    var p = h('div', 'cells'), B = [], cur = 0; p.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)'; p.setAttribute('role', 'group');
    function to(i) { B[cur].tabIndex = -1; cur = i; B[cur].tabIndex = 0; }
    for (var i = 0; i < n; i++) (function (i) { var b = h('button'); b.tabIndex = i ? -1 : 0; b.addEventListener('click', function () { to(i); fn(i); }); B.push(b); p.appendChild(b); })(i);
    p.addEventListener('keydown', function (e) { var x = cur % cols, y = cur / cols | 0, k = e.key; if (k === 'ArrowLeft') x--; else if (k === 'ArrowRight') x++; else if (k === 'ArrowUp') y--; else if (k === 'ArrowDown') y++; else return; e.preventDefault(); if (x < 0 || y < 0 || x >= cols || y * cols + x >= n) return; to(y * cols + x); B[cur].focus(); });
    return { el: p, B: B };
  }

  /* ───────── 레이저팡: 거울로 레이저를 꺾는다. 규칙과 문제(스테이지 1, 3, 7)는 앱과 같다 ───────── */
  TOYS.lazerpang = function (el) {
    el.classList.add('lazer');
    var LV = [{ g: '...A.|T....|.....|...R#|...#.|.#...', s: [3, 0, 6], inv: 1, r: '\\' }, { g: '.../..|A.gg.#|.\\.#.\\|.#..R.|......|.#...T', s: [0, 1, 0], inv: 3, r: '/' }, { g: '......|.#..T\\|..g.gA|#../.\\|....R#|.#....', s: [5, 2, 4], inv: 3, r: '\\' }];
    var DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, -1, -1, -1, 0, 1, 1, 1], PAL = [['#FF2D6B', '#5B2DFF'], ['#24F0B0', '#1478FF'], ['#A45CFF', '#18D8E8']];
    var tilt = h('div', 'tilt'), g = canvas(tilt), chip = h('p', 'chip'), T, n = 0, L, C, W, H, w, hh, c = 0, M = 44, base, put, turn, runs = [], total = 0, rev = 0, won = 0, sp = [], pulse = 0, spin = {}; add(el, tilt, chip);
    function load() { L = LV[n]; var rows = L.g.split('|'); w = rows[0].length; hh = rows.length; base = rows.join('').split(''); put = {}; turn = {}; spin = {}; base.forEach(function (q, i) { if (q === 'R') turn[i] = L.r; }); if (C) C.el.remove(); C = cells(w, w * hh, tap); tilt.appendChild(C.el); won = 0; runs = []; rev = 0; place(); trace(); name(); }
    function mir(i) { return put[i] || turn[i] || (base[i] === '/' || base[i] === '\\' ? base[i] : null); }
    function left() { return L.inv - Object.keys(put).length; }
    function name() { if (!T) return; chip.innerHTML = '<i></i>' + T.mirror + ' <b>' + left() + '</b>'; C.B.forEach(function (b, i) { var q = base[i], m = mir(i); b.setAttribute('aria-label', (m ? T.mirror + ' ' + m : q === '#' ? T.wall : q === 'g' ? T.glass : q === 'T' ? T.target : q === 'A' ? T.source : T.cell) + ', ' + ((i / w | 0) + 1) + '-' + (i % w + 1)); }); }
    function tap(i) {
      if (won) return;
      if (turn[i]) turn[i] = turn[i] === '/' ? '\\' : '/';
      else if (base[i] !== '.') { again(tilt, 'no'); S.tone(140, .1, { v: .15, type: 'square' }); return; }
      else if (!put[i]) { if (!left()) { again(chip, 'pop'); S.tone(140, .1, { v: .15, type: 'square' }); return; } put[i] = '/'; } else if (put[i] === '/') put[i] = '\\'; else delete put[i];
      spin[i] = 1; S.tone(put[i] || turn[i] ? 900 : 420, .09, { v: .12, type: 'triangle' }); trace(); name();
    }
    function trace() {
      var old = runs, x = L.s[0], y = L.s[1], d = L.s[2], sx = x, sy = y, seen = {}, out = [], at0 = 0, k;
      function flush(ex, ey, end) { var l = Math.hypot(ex - sx, ey - sy); if (l > .01) { out.push([sx, sy, ex, ey, at0, l, end]); at0 += l; } sx = ex; sy = ey; }
      for (k = 0; k < 400; k++) {
        var nx = x + DX[d], ny = y + DY[d], i = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= hh) { flush(x + DX[d] * .62, y + DY[d] * .62, 'edge'); break; }
        if (seen[i * 8 + d]) { flush(x, y, 'loop'); break; } seen[i * 8 + d] = 1; var q = base[i], m = mir(i);
        if (q === '#' || q === 'A') { flush(nx - DX[d] * .46, ny - DY[d] * .46, 'wall'); break; } x = nx; y = ny; if (q === 'T') { flush(x, y, 'target'); break; }
        if (m) { flush(x, y, 'bend'); d = (((m === '/' ? 2 : 6) - d) % 8 + 8) % 8; }
      }
      // 바뀐 곳까지는 그대로 두고, 거기서부터 다시 뻗는다
      var keep = 0; for (k = 0; k < out.length && old[k]; k++) { var a = out[k], b = old[k]; if (a[0] !== b[0] || a[1] !== b[1] || (a[2] - a[0]) * (b[2] - b[0]) < 0 || (a[3] - a[1]) * (b[3] - b[1]) < 0 || (a[2] !== a[0]) !== (b[2] !== b[0])) break; keep = a[4] + Math.min(a[5], b[5]); if (a[5] !== b[5]) break; }
      runs = out; total = at0; rev = still ? total : Math.min(rev, keep); if (still) { if (hit()) win(); draw(0, 0); } else S.tone(300, .22, { to: 1300, v: .07, type: 'sawtooth' });
    }
    function hit() { return runs.length && runs[runs.length - 1][6] === 'target' && rev >= total; }
    function win() { if (won) return; won = 1; pulse = 1; [523, 659, 784, 1046, 1318].forEach(function (f, i) { S.tone(f, .35, { v: .14, at: i * .06, type: 'triangle' }); }); var r = runs[runs.length - 1]; if (!still) for (var i = 0; i < 70; i++) spark(r[2], r[3], rnd(0, TAU), rnd(2, 9), rnd(.5, 1.1)); setTimeout(function () { n = (n + 1) % LV.length; load(); if (still) draw(0, 0); }, 1900); }
    function spark(x, y, a, v, l) { if (sp.length < 160) sp.push([x, y, Math.cos(a) * v, Math.sin(a) * v, l, l]); }
    function place() { if (!W) return; c = Math.min((W - 36) / w, (H - 84) / hh, 74); tilt.style.cssText = 'width:' + c * w + 'px;height:' + c * hh + 'px;left:' + (W - c * w) / 2 + 'px;top:' + (58 + (H - 80 - c * hh) / 2) + 'px'; g.canvasEl.style.cssText = 'inset:auto;left:' + -M + 'px;top:' + -M + 'px;width:' + (c * w + M * 2) + 'px;height:' + (c * hh + M * 2) + 'px'; fit(g, c * w + M * 2, c * hh + M * 2); }
    function rr(x, y, a, b, r) { g.beginPath(); g.roundRect(x, y, a, b, r); }
    function bar(m, i, col, ring) {
      var x = (i % w + .5) * c, y = ((i / w | 0) + .5) * c, a = (m === '/' ? -1 : 1) * Math.PI / 4, k = spin[i] || 0; g.save(); g.translate(x, y); if (ring) { g.strokeStyle = '#FFC93C'; g.lineWidth = 2.5; g.fillStyle = 'rgba(255,190,40,.16)'; g.beginPath(); g.arc(0, 0, c * .4, 0, TAU); g.fill(); g.stroke(); g.setLineDash([3, 5]); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, c * .31, 0, TAU); g.stroke(); g.setLineDash([]); }
      g.rotate(a - k * Math.PI / 2 * (still ? 0 : 1)); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; g.shadowOffsetY = 3; var q = g.createLinearGradient(0, -c * .08, 0, c * .08); q.addColorStop(0, '#fff'); q.addColorStop(.45, col); q.addColorStop(1, '#4B4663'); g.fillStyle = q; rr(-c * .36, -c * .075, c * .72, c * .15, c * .075); g.fill(); g.restore();
    }
    function draw(dt, t) {
      if (!c) return; var P = PAL[n], i, x, y; g.setTransform(g.canvas.width / (c * w + M * 2), 0, 0, g.canvas.height / (c * hh + M * 2), 0, 0); g.clearRect(0, 0, c * w + M * 2, c * hh + M * 2); g.translate(M, M);
      g.save(); g.shadowColor = P[0]; g.shadowBlur = 26; g.fillStyle = '#130C20'; rr(-7, -7, c * w + 14, c * hh + 14, 16); g.fill(); g.restore(); g.strokeStyle = P[0]; g.lineWidth = 2; rr(-7, -7, c * w + 14, c * hh + 14, 16); g.stroke();
      base.forEach(function (q, i) {
        x = (i % w) * c; y = (i / w | 0) * c; g.fillStyle = q === '#' ? '#4A435C' : '#251D35'; rr(x + 2, y + 2, c - 4, c - 4, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; g.stroke();
        if (q === '#') { g.strokeStyle = '#221B31'; g.lineWidth = 2.5; rr(x + c * .2, y + c * .2, c * .6, c * .6, 4); g.stroke(); g.beginPath(); g.moveTo(x + c * .28, y + c * .28); g.lineTo(x + c * .72, y + c * .72); g.moveTo(x + c * .72, y + c * .28); g.lineTo(x + c * .28, y + c * .72); g.stroke(); }
        if (q === 'g') { g.fillStyle = 'rgba(140,215,235,.2)'; g.strokeStyle = 'rgba(190,240,255,.75)'; g.lineWidth = 2; rr(x + 6, y + 6, c - 12, c - 12, 6); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + c * .36, y + c * .58); g.lineTo(x + c * .56, y + c * .34); g.moveTo(x + c * .48, y + c * .64); g.lineTo(x + c * .64, y + c * .44); g.stroke(); }
        if (q === 'T') { var on = won ? 1 : 0, cx = x + c / 2, cy = y + c / 2; g.strokeStyle = '#FF2D5B'; g.lineWidth = 3; g.setLineDash([c * .16, c * .06]); g.lineDashOffset = -t * 9; g.beginPath(); g.arc(cx, cy, c * .36, 0, TAU); g.stroke(); g.setLineDash([]); g.fillStyle = on ? '#fff' : '#FF2D5B'; g.beginPath(); g.arc(cx, cy, c * (.17 + .02 * Math.sin(t * 4)), 0, TAU); g.fill(); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, c * .26, 0, TAU); g.stroke(); }
      });
      // 빛
      g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round'; var fl = 1 + Math.sin(t * 31) * .05 + Math.sin(t * 17) * .04, tip = null;
      g.beginPath(); runs.forEach(function (r, k) { var l = Math.min(r[5], rev - r[4]); if (l <= 0) return; var f = l / r[5], ex = mix(r[0], r[2], f), ey = mix(r[1], r[3], f); if (!k) g.moveTo((r[0] + .5) * c, (r[1] + .5) * c); g.lineTo((ex + .5) * c, (ey + .5) * c); tip = [ex, ey, l >= r[5] ? r[6] : 'go', r]; });
      [[1.3, 'rgba(255,30,90,.03)'], [1.1, 'rgba(255,30,90,.035)'], [.92, 'rgba(255,30,90,.045)'], [.76, 'rgba(255,35,95,.055)'], [.62, 'rgba(255,40,100,.07)'], [.49, 'rgba(255,45,105,.1)'], [.38, 'rgba(255,55,115,.16)'], [.28, 'rgba(255,70,125,.32)'], [.17, 'rgba(255,110,160,.95)'], [.075, '#fff']].forEach(function (s) { g.lineWidth = s[0] * c * fl; g.strokeStyle = s[1]; g.stroke(); });
      function glow(x, y, r, a) { var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,235,242,' + a + ')'); q.addColorStop(.25, 'rgba(255,70,130,' + a * .6 + ')'); q.addColorStop(1, 'rgba(255,30,90,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
      runs.forEach(function (r) { if (r[6] === 'bend' && rev >= r[4] + r[5]) glow((r[2] + .5) * c, (r[3] + .5) * c, c * .62, .8); });
      if (tip) { glow((tip[0] + .5) * c, (tip[1] + .5) * c, c * (tip[2] === 'target' ? 1.5 : .8) * fl, .95); if (!still && tip[2] !== 'loop' && Math.random() < dt * 60) spark(tip[0], tip[1], Math.atan2(tip[3][1] - tip[3][3], tip[3][0] - tip[3][2]) + rnd(-1.2, 1.2), rnd(1.5, 5), rnd(.2, .5)); }
      sp = sp.filter(function (s) { s[4] -= dt; if (s[4] <= 0) return false; s[2] *= Math.exp(-dt * 2.4); s[3] = s[3] * Math.exp(-dt * 2.4) + dt * 3; var ox = s[0], oy = s[1]; s[0] += s[2] * dt; s[1] += s[3] * dt; g.globalAlpha = s[4] / s[5]; g.strokeStyle = '#FFB3CC'; g.lineWidth = 2.2; g.beginPath(); g.moveTo((ox + .5) * c, (oy + .5) * c); g.lineTo((s[0] + s[2] * .035 + .5) * c, (s[1] + s[3] * .035 + .5) * c); g.stroke(); return true; }); g.globalAlpha = 1;
      if (pulse > 0) { var r = runs[runs.length - 1], z = 1 - pulse; if (r) { g.strokeStyle = 'rgba(255,190,215,' + pulse + ')'; g.lineWidth = 10 * pulse; g.beginPath(); g.arc((r[2] + .5) * c, (r[3] + .5) * c, z * c * 5, 0, TAU); g.stroke(); } pulse = Math.max(0, pulse - dt * 1.3); }
      g.globalCompositeOperation = 'source-over';
      base.forEach(function (q, i) { var m = mir(i); if (m) bar(m, i, put[i] ? '#3BF0D0' : turn[i] ? '#FFE9A8' : '#C9C3E0', turn[i]); }); for (i in spin) { spin[i] -= dt * 6; if (spin[i] <= 0 || still) delete spin[i]; }
      var e = L.s, X = (e[0] + .5) * c, Y = (e[1] + .5) * c; g.fillStyle = '#E8E2F5'; rr(X - c * .28, Y - c * .28, c * .56, c * .56, 8); g.fill(); g.fillStyle = '#FF2D5B'; g.beginPath(); g.arc(X, Y, c * .16, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, c * .07, 0, TAU); g.fill();

    }
    if (!still) { el.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var p = at(e, el); tilt.style.transform = 'rotateX(' + (.5 - p[1] / H) * 12 + 'deg) rotateY(' + (p[0] / W - .5) * 14 + 'deg)'; }); el.addEventListener('pointerleave', function () { tilt.style.transform = ''; }); }
    load();
    return { text: function (t) { T = t; name(); }, size: function (a, b) { W = a; H = b; place(); draw(0, 0); }, tick: function (dt, t) { rev = Math.min(total, rev + dt * 22); if (hit()) win(); draw(dt, t); } };
  };

  /* ───────── Catch Mungsil: 울타리로 뭉실이를 가둔다. 규칙은 앱과 같고 풀밭만 작다 ───────── */
  TOYS.catchmungsil = function (el) {
    el.classList.add('catch');
    var w = 7, hh = 6, N = w * hh, FUR = [['#FFF6E6', '#EBCFA9', '#FF9FA8'], ['#FFC6D0', '#EE8FA3', '#FF7F98'], ['#BDE8FB', '#7DBEE2', '#FF9FB4'], ['#D3C6F4', '#9F8BD6', '#F79AC0'], ['#FFD58A', '#E79E3C', '#FF9A8A'], ['#FFE57A', '#E0A512', '#FF9A6A']], GOLD = 5;
    var g = canvas(el), box = h('p', 'score'), over = h('div', 'over'), msg = h('p'), re = h('button', 'tb'), C = cells(w, N, tap), T, W, H, c = 0, ox, oy, bg, spr = {}, G, B, id, t0 = 0, turnN, nx, score, combo, last, dead, now = 0, fl = [], pop = [], bump = {}; add(over, msg, re); add(el, C.el, box, over); over.hidden = true; re.addEventListener('click', function () { start(); if (still) draw(0); });
    function nb(i) { var x = i % w, r = []; if (x) r.push(i - 1); if (x < w - 1) r.push(i + 1); if (i >= w) r.push(i - w); if (i + w < N) r.push(i + w); return r; }
    function libs(b) { var o = []; b.cells.forEach(function (q) { nb(q).forEach(function (k) { if (!G[k] && o.indexOf(k) < 0) o.push(k); }); }); return o; }
    function marks() { B.forEach(function (b) { if (b.m < 0 || G[b.m]) { var l = libs(b); b.m = l.length ? pick(l) : -1; } }); }
    function blob(kind, list) { var b = { id: id++, kind: kind, cells: list, m: -1, born: {} }; list.forEach(function (q) { G[q] = b.id; b.born[q] = now; }); B.push(b); return b; }
    function spawn() { var e = []; G.forEach(function (v, i) { if (!v && !B.some(function (b) { return b.m === i; }) && nb(i).filter(function (k) { return !G[k]; }).length > 1) e.push(i); }); if (e.length) blob(id > 3 && Math.random() < .2 ? GOLD : (id - 1) % 5, [pick(e)]); }
    function start() { G = []; for (var i = 0; i < N; i++) G.push(0); B = []; id = 1; turnN = nx = score = combo = 0; last = -99; dead = false; pop = []; fl = []; over.hidden = true;
      // 첫 판: 발자국 하나만 막으면 네 칸짜리가 잡힌다
      [15, 22, 30, 31, 25, 18, 9, 10].forEach(function (q) { G[q] = -1; }); G[9] = 0; blob(0, [16, 17, 24, 23]).m = 9; name(); }
    function check() {
      var d = B.filter(function (b) { return !libs(b).length; }); if (!d.length) return; var f = []; d.forEach(function (b) { b.cells.forEach(function (q) { nb(q).forEach(function (k) { if (G[k] === -1 && f.indexOf(k) < 0) f.push(k); }); }); });
      if (last !== turnN) { combo = turnN - last <= 3 ? combo + 1 : 1; last = turnN; } var mul = 1 + .5 * (Math.min(5, combo) - 1);
      d.forEach(function (b) { var z = b.cells.length, p = Math.floor(z * z * 10 * d.length * mul * (b.kind === GOLD ? 3 : 1)); score += p; nx -= Math.min(3, Math.max(0, z - 5)); if (z <= 3) nx += 2; var mx = 0, my = 0; b.cells.forEach(function (q) { G[q] = 0; mx += q % w + .5; my += (q / w | 0) + .5; if (!still) for (var k = 0; k < 22; k++) { var a = rnd(0, TAU), v = rnd(1.5, 6); fl.push([q % w + .5, (q / w | 0) + .5, Math.cos(a) * v, Math.sin(a) * v - 1.5, rnd(.7, 1.3), rnd(0, TAU), Math.random() < .6 ? FUR[b.kind][0] : FUR[b.kind][1]]); } }); pop.push([mx / z, my / z, '+' + p + (combo > 1 ? '  ' + T.chain.replace('%', combo) : ''), 0]); });
      B = B.filter(function (b) { return d.indexOf(b) < 0; }); f.forEach(function (k) { G[k] = 0; }); [660, 880, 1320].forEach(function (q, i) { S.tone(q * (1 + combo * .06), .2, { v: .15, at: i * .06 }); });
    }
    function tap(i) {
      if (dead) return; if (G[i]) { bump[G[i] > 0 ? 'b' + G[i] : i] = 1; S.tone(520, .12, { to: 760, v: .1 }); if (still) draw(0); return; }
      G[i] = -1; bump[i] = 1; turnN++; S.tone(210, .09, { to: 120, v: .3, type: 'triangle' }); check();
      B.forEach(function (b) { if (b.m >= 0 && !G[b.m]) { G[b.m] = b.id; b.cells.push(b.m); b.born[b.m] = now; } b.m = -1; }); check();
      nx++; if (nx >= Math.max(2, 7 - (turnN / 12 | 0))) { spawn(); nx = 0; } else if (!B.length) spawn(); marks();
      var big = B.some(function (b) { return b.cells.length >= 12; }); if (big || G.indexOf(0) < 0) { dead = true; msg.textContent = big ? T.over : T.full; setTimeout(function () { over.hidden = false; }, still ? 0 : 700); } name(); if (still) draw(0);
    }
    function name() { if (!T) return; box.innerHTML = '<b>' + score.toLocaleString() + '</b> ' + T.pt; C.B.forEach(function (b, i) { b.setAttribute('aria-label', (G[i] === -1 ? T.fence : G[i] ? T.mung : B.some(function (q) { return q.m === i; }) ? T.paw : T.cell) + ', ' + ((i / w | 0) + 1) + '-' + (i % w + 1)); }); }
    /* 그림: 털 한 칸, 얼굴은 한 번만 그려 두고 찍는다 */
    function off(s, fn) { var q = Math.min(devicePixelRatio || 1, 2), e = document.createElement('canvas'), k; e.width = e.height = s * q; k = e.getContext('2d'); k.scale(q, q); k.translate(s / 2, s / 2); k.lineCap = 'round'; fn(k); return e; }
    function hairs(k, r, n, len, a, b) { for (var i = 0; i < n; i++) { var u = i / n, an = Math.random() * TAU, q = r * (1 - u * .95), l = len * rnd(.6, 1.15), d = an + rnd(-.45, .45); k.strokeStyle = Math.random() < .3 + u * .55 ? a : b; k.globalAlpha = .85; k.lineWidth = c * .028; k.beginPath(); k.moveTo(Math.cos(an) * q, Math.sin(an) * q); k.quadraticCurveTo(Math.cos(d) * (q + l * .5), Math.sin(d) * (q + l * .5), Math.cos(d + .16) * (q + l), Math.sin(d + .16) * (q + l) + l * .15); k.stroke(); } k.globalAlpha = 1; }
    function sprites(f) {
      if (spr[f]) return spr[f]; var F = FUR[f], s = c * 2;
      return spr[f] = { out: off(s, function (k) { k.fillStyle = F[1]; k.beginPath(); k.arc(0, 0, c * .47, 0, TAU); k.fill(); hairs(k, c * .46, 210, c * .17, F[0], F[1]); }),
        inn: off(s, function (k) { hairs(k, c * .42, 190, c * .15, F[0], F[0]); var q = k.createRadialGradient(-c * .08, -c * .12, 0, 0, 0, c * .55); q.addColorStop(0, F[0]); q.addColorStop(.55, F[0]); q.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = q; k.globalAlpha = .6; k.beginPath(); k.arc(0, 0, c * .55, 0, TAU); k.fill(); }),
        head: off(s, function (k) {
          [-1, 1].forEach(function (d) { k.save(); k.translate(d * c * .33, -c * .34); k.fillStyle = F[1]; k.beginPath(); k.arc(0, 0, c * .15, 0, TAU); k.fill(); hairs(k, c * .15, 80, c * .09, F[0], F[1]); k.fillStyle = F[2]; k.globalAlpha = .75; k.beginPath(); k.ellipse(0, c * .02, c * .08, c * .09, 0, 0, TAU); k.fill(); k.restore(); });
          k.fillStyle = F[1]; k.beginPath(); k.arc(0, 0, c * .45, 0, TAU); k.fill(); hairs(k, c * .45, 280, c * .15, F[0], F[1]); var q = k.createRadialGradient(0, 0, 0, 0, 0, c * .46); q.addColorStop(0, F[0]); q.addColorStop(.7, F[0]); q.addColorStop(1, 'rgba(255,255,255,0)'); k.globalAlpha = .85; k.fillStyle = q; k.beginPath(); k.arc(0, 0, c * .46, 0, TAU); k.fill();
          k.globalAlpha = .45; k.fillStyle = F[2]; [-1, 1].forEach(function (d) { k.beginPath(); k.ellipse(d * c * .3, c * .13, c * .09, c * .06, 0, 0, TAU); k.fill(); }); k.globalAlpha = 1; }) };
    }
    function face(x, y, lx, ly, shut) {
      g.save(); g.translate(x + lx * c * .05, y + ly * c * .05); [-1, 1].forEach(function (d) { var X = d * c * .17; g.fillStyle = g.strokeStyle = '#2E1712'; if (shut) { g.lineWidth = c * .035; g.lineCap = 'round'; g.beginPath(); g.arc(X, c * .02, c * .065, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); return; } g.beginPath(); g.ellipse(X, 0, c * .078, c * .095, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X - c * .02 + lx * c * .015, -c * .035, c * .03, 0, TAU); g.arc(X + c * .032, c * .035, c * .013, 0, TAU); g.fill(); });
      g.fillStyle = '#EE6A7C'; g.beginPath(); g.ellipse(0, c * .1, c * .042, c * .03, 0, 0, TAU); g.fill(); g.strokeStyle = '#4A2330'; g.lineWidth = c * .024; g.lineCap = 'round'; g.beginPath(); g.arc(-c * .04, c * .145, c * .04, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(c * .04, c * .145, c * .04, 0, Math.PI); g.stroke(); g.restore();
    }
    function lawn() {
      var q = Math.min(devicePixelRatio || 1, 2), k; bg = document.createElement('canvas'); bg.width = W * q; bg.height = H * q; k = bg.getContext('2d'); k.scale(q, q); k.fillStyle = '#A9D79C'; k.fillRect(0, 0, W, H); k.lineCap = 'round';
      for (var y = -2; y < hh + 2; y++) for (var x = -10; x < w + 10; x++) { var ins = x >= 0 && y >= 0 && x < w && y < hh, o = (x + y) & 1; k.fillStyle = ins ? o ? '#C9EBB9' : '#DDF4CE' : o ? '#9ACB8C' : '#A5D397'; k.fillRect(ox + x * c, oy + y * c, c + 1, c + 1); }
      for (var i = 0; i < W * H / 26; i++) { var X = Math.random() * W, Y = Math.random() * H, a = 1.25 + rnd(-.5, .5), l = rnd(4, 8); k.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,.2)' : 'rgba(96,158,84,.2)'; k.lineWidth = 1.1; k.beginPath(); k.moveTo(X, Y); k.lineTo(X + Math.cos(a) * l, Y - Math.sin(a) * l); k.stroke(); }
      for (i = 0; i < 16; i++) { X = rnd(0, W); Y = rnd(50, H); k.fillStyle = pick(['#fff', '#FFC2CE', '#FFE9A3']); for (var p = 0; p < 5; p++) { k.beginPath(); k.arc(X + Math.cos(p * 1.257) * 3.4, Y + Math.sin(p * 1.257) * 3.4, 2.5, 0, TAU); k.fill(); } k.fillStyle = '#F5B83D'; k.beginPath(); k.arc(X, Y, 2, 0, TAU); k.fill(); }
      // 풀밭 가장자리도 울타리다
      var e = c * .13; rail(k, ox - e, oy - e, ox + w * c + e, oy - e); rail(k, ox - e, oy + hh * c + e, ox + w * c + e, oy + hh * c + e); rail(k, ox - e, oy - e, ox - e, oy + hh * c + e); rail(k, ox + w * c + e, oy - e, ox + w * c + e, oy + hh * c + e);
      for (x = 0; x <= w; x++) { post(k, ox - e + x * (w * c + 2 * e) / w, oy - e, .52); post(k, ox - e + x * (w * c + 2 * e) / w, oy + hh * c + e, .52); } for (y = 1; y < hh; y++) { post(k, ox - e, oy - e + y * (hh * c + 2 * e) / hh, .52); post(k, ox + w * c + e, oy - e + y * (hh * c + 2 * e) / hh, .52); }
    }
    function rail(k, x1, y1, x2, y2) { k.lineCap = 'round'; k.strokeStyle = 'rgba(60,80,30,.25)'; k.lineWidth = c * .15; k.beginPath(); k.moveTo(x1, y1 + 3); k.lineTo(x2, y2 + 3); k.stroke(); k.strokeStyle = '#A8672F'; k.lineWidth = c * .13; k.beginPath(); k.moveTo(x1, y1); k.lineTo(x2, y2); k.stroke(); k.strokeStyle = '#D0904E'; k.lineWidth = c * .06; k.beginPath(); k.moveTo(x1, y1 - 1); k.lineTo(x2, y2 - 1); k.stroke(); }
    function post(k, x, y, s) { k.save(); k.translate(x, y); k.scale(s, s); k.fillStyle = 'rgba(60,80,30,.28)'; k.beginPath(); k.ellipse(0, c * .3, c * .25, c * .1, 0, 0, TAU); k.fill(); var q = k.createLinearGradient(-c * .17, 0, c * .17, 0); q.addColorStop(0, '#D89A58'); q.addColorStop(1, '#9A5B28'); k.fillStyle = q; k.beginPath(); k.roundRect(-c * .17, -c * .24, c * .34, c * .56, c * .08); k.fill(); k.fillStyle = '#F3E4D2'; for (var i = 0; i < 9; i++) { k.beginPath(); k.arc(Math.cos(i * .7) * c * .13, -c * .24 + Math.sin(i * .7) * c * .07, c * .09, 0, TAU); k.fill(); } k.fillStyle = '#FFFCF5'; k.beginPath(); k.ellipse(0, -c * .27, c * .17, c * .1, 0, 0, TAU); k.fill(); k.restore(); }
    function X(q) { return ox + (q % w + .5) * c; } function Y(q) { return oy + ((q / w | 0) + .5) * c; }
    function draw(dt) {
      if (!bg) return; g.drawImage(bg, 0, 0, W, H); var i, t = now;
      B.forEach(function (b) { if (b.m < 0 || dead) return; var x = X(b.m), y = Y(b.m), s = 1 + Math.sin(t * 4) * .05; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = 'rgba(255,255,255,.72)'; g.beginPath(); g.roundRect(-c * .38, -c * .38, c * .76, c * .76, c * .2); g.fill(); g.strokeStyle = '#E8788C'; g.lineWidth = 2.5; g.setLineDash([6, 5]); g.lineDashOffset = -t * 12; g.stroke(); g.setLineDash([]); g.fillStyle = '#E8788C'; g.beginPath(); g.ellipse(0, c * .09, c * .13, c * .105, 0, 0, TAU); g.fill(); [[-.17, -.03], [-.065, -.13], [.065, -.13], [.17, -.03]].forEach(function (p) { g.beginPath(); g.ellipse(p[0] * c, p[1] * c, c * .045, c * .06, 0, 0, TAU); g.fill(); }); g.restore(); });
      G.forEach(function (v, q) { if (v === -1) { if (G[q + 1] === -1 && q % w < w - 1) rail(g, X(q), Y(q) + c * .04, X(q + 1), Y(q) + c * .04); if (G[q + w] === -1) rail(g, X(q), Y(q), X(q), Y(q + w)); } });
      G.forEach(function (v, q) { if (v === -1) { var k = bump[q] || 0; post(g, X(q), Y(q) - k * k * c * .35, 1); } });
      B.forEach(function (b) {
        var P = sprites(b.kind), wob = bump['b' + b.id] || 0, pts = [], ss = c * 2; b.cells.forEach(function (q, n) { var a = still ? 1 : clamp((t - b.born[q]) / .38, 0, 1), s = a < 1 ? 1 - Math.pow(1 - a, 3) * Math.cos(a * 7) : 1; s *= 1 + Math.sin(t * 2.4 + n * .8 + b.id) * .018 + Math.sin(wob * 16) * wob * .09; pts.push([X(q), Y(q), s]); nb(q).forEach(function (k) { var j = b.cells.indexOf(k); if (j >= 0 && j < n) pts.push([(X(q) + X(k)) / 2, (Y(q) + Y(k)) / 2, s * .94]); }); });
        g.fillStyle = 'rgba(50,90,40,.2)'; pts.forEach(function (p) { g.beginPath(); g.ellipse(p[0], p[1] + c * .16, c * .5 * p[2], c * .44 * p[2], 0, 0, TAU); g.fill(); }); ['out', 'inn'].forEach(function (k) { pts.forEach(function (p) { var s = ss * p[2]; g.drawImage(P[k], p[0] - s / 2, p[1] - s / 2, s, s); }); });
        var h0 = pts[0], sz = ss * h0[2] * (b.cells.length > 1 ? 1.1 : 1), lx = 0, ly = 0; if (b.m >= 0) { lx = clamp(X(b.m) - h0[0], -1, 1); ly = clamp(Y(b.m) - h0[1], -1, 1); } g.drawImage(P.head, h0[0] - sz / 2, h0[1] - sz / 2, sz, sz); face(h0[0], h0[1], lx, ly, wob > 0 || (t + b.id * 1.7) % 3.4 < .13);
        if (b.cells.length > 8) { g.fillStyle = '#C5304C'; g.beginPath(); g.roundRect(h0[0] - c * .36, h0[1] - c * .78, c * .72, c * .32, c * .16); g.fill(); g.fillStyle = '#fff'; g.font = '800 ' + c * .22 + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.cells.length + '/12', h0[0], h0[1] - c * .61); }
      });
      for (i in bump) { bump[i] -= dt * 2.6; if (bump[i] <= 0 || still) delete bump[i]; }
      g.lineCap = 'round'; fl = fl.filter(function (f) { f[4] -= dt; if (f[4] <= 0) return false; f[2] *= Math.exp(-dt * 2.6); f[3] = f[3] * Math.exp(-dt * 2.6) + dt * 1.6; f[0] += f[2] * dt; f[1] += f[3] * dt; f[5] += dt * 3; g.globalAlpha = Math.min(1, f[4] * 2); g.strokeStyle = f[6]; g.lineWidth = c * .05; var x = ox + f[0] * c, y = oy + f[1] * c, a = Math.cos(f[5]) * c * .1, b = Math.sin(f[5]) * c * .1; g.beginPath(); g.moveTo(x - a, y - b); g.quadraticCurveTo(x + b * .6, y - a * .6, x + a, y + b); g.stroke(); return true; }); g.globalAlpha = 1;
      pop = pop.filter(function (p) { p[3] += still ? 2 : dt; if (p[3] > 1.4) return false; var s = Math.min(1, p[3] * 7), x, y, tw; g.font = '800 ' + c * .36 * s + 'px ' + getComputedStyle(el).fontFamily; tw = g.measureText(p[2]).width / 2 + c * .22 * s; x = clamp(ox + p[0] * c, tw + 6, W - tw - 6); y = oy + p[1] * c - p[3] * c * .5; g.globalAlpha = clamp((1.4 - p[3]) * 4, 0, 1); g.fillStyle = '#E9546E'; g.beginPath(); g.roundRect(x - tw, y - c * .3 * s, tw * 2, c * .6 * s, c * .3 * s); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p[2], x, y + 1); g.globalAlpha = 1; return true; });
    }
    start();
    return { text: function (t) { T = t; re.textContent = t.again; msg.textContent = t.over; name(); },
      size: function (a, b) { W = a; H = b; c = Math.min((W - 44) / w, (H - 92) / hh, 72); ox = (W - c * w) / 2; oy = 62 + (H - 80 - c * hh) / 2; spr = {}; fit(g, W, H); lawn(); C.el.style.cssText += ';left:' + ox + 'px;top:' + oy + 'px;width:' + c * w + 'px;height:' + c * hh + 'px'; draw(0); },
      tick: function (dt, t) { now = t; draw(dt); } };
  };

  /* ───────── 황금 잉어: 손끝으로 모여드는 잉어. 헤엄은 앱의 Koi.kt를 줄인 것이다 ───────── */
  TOYS.goldenkoi = function (el) {
    el.classList.add('koi'); var g = canvas(el), W = 0, H = 0, N = 26, pen = null, hold = 0, rings = [], dust = [], first = 0, K = [];
    var IM = [0, 1].map(function (i) { var m = new Image(); m.onload = function () { if (W && still) draw(); }; m.src = 'assets/home/toys/koi-' + i + '.webp'; return m; });
    [[.46, 1], [.38, 0], [.29, 1], [.25, 0], [.21, 0], [.18, 1]].forEach(function (p, i) { K.push({ i: i, l: p[0], im: p[1], a: i * 1.9, v: 40, ph: i * 1.4, tw: 0, x: [], y: [] }); });
    function call(p, n) { pen = p; hold = 2.6; first = 9; for (var i = 0; i < n; i++) { var a = rnd(0, TAU), v = rnd(20, 190); dust.push([p[0], p[1], Math.cos(a) * v, Math.sin(a) * v, 1, rnd(.8, 2.6)]); } if (dust.length > 160) dust.splice(0, dust.length - 160); }
    function ring(p) { rings.push([p[0], p[1], 0]); if (rings.length > 5) rings.shift(); S.tone(520, .5, { to: 260, v: .14 }); S.tone(1180, .3, { v: .05, at: .06 }); }
    el.addEventListener('pointerdown', function (e) { var p = at(e, el); call(p, 26); ring(p); });
    el.addEventListener('pointermove', function (e) { call(at(e, el), Math.random() < .35 ? 1 : 0); });
    function swim(f, dt) {
      var L = f.l * Math.min(H, W), x = f.x[0], y = f.y[0], want = 26 + f.i * 5, tx, ty, o;
      if (pen) { o = f.i * 1.05 + f.ph * .12; var r = 26 + f.i * 13; tx = pen[0] + Math.cos(o) * r; ty = pen[1] + Math.sin(o) * r; want = Math.hypot(tx - x, ty - y) < 34 ? 36 : 165; }
      else { f.tw -= dt; if (f.tw < 0) { f.tw = rnd(3, 6); f.tx = rnd(.12, .88); f.ty = rnd(.2, .8); } tx = f.tx * W; ty = f.ty * H; K.forEach(function (q) { if (q === f) return; var dx = x - q.x[6], dy = y - q.y[6], d = Math.hypot(dx, dy) || 1, m = L * .7; if (d < m) { tx += dx / d * (m - d) * 4; ty += dy / d * (m - d) * 4; } }); }
      var da = Math.atan2(ty - y, tx - x) - f.a; da = Math.atan2(Math.sin(da), Math.cos(da)); f.a += clamp(da, -1, 1) * dt * (.8 + f.v * .017); f.v += (want - f.v) * Math.min(1, dt * 1.8); f.ph += dt * (2.2 + f.v * .055);
      var a = f.a + Math.sin(f.ph) * (.06 + f.v * .0008), sl = L / (N - 1), X = f.x, Y = f.y; X[0] = x + Math.cos(a) * f.v * dt; Y[0] = y + Math.sin(a) * f.v * dt;
      for (var i = 1; i < N; i++) { var ex = X[i] - X[i - 1], ey = Y[i] - Y[i - 1], l = Math.hypot(ex, ey) || 1, ox, oy, k = i < 4 ? .6 : .4; ex /= l; ey /= l; if (i === 1) { ox = -Math.cos(a); oy = -Math.sin(a); } else { ox = (X[i - 1] - X[i - 2]) / sl; oy = (Y[i - 1] - Y[i - 2]) / sl; } ex = mix(ex, ox, k); ey = mix(ey, oy, k); l = Math.hypot(ex, ey) || 1; X[i] = X[i - 1] + ex / l * sl; Y[i] = Y[i - 1] + ey / l * sl; }
    }
    // 곧게 편 잉어 그림을 등뼈를 따라 잘게 잘라 휜다
    function fish(f) {
      var m = IM[f.im]; if (!m.complete || !m.naturalWidth) return; var w = m.naturalWidth, hh = m.naturalHeight, L = f.l * Math.min(H, W), n = N - 1, sw = w / n, sl = L / n, t = L * hh / w;
      for (var i = n - 1; i >= 0; i--) { var x1 = f.x[i], y1 = f.y[i], x2 = f.x[i + 1], y2 = f.y[i + 1], sx = w - (i + 1) * sw, ex = Math.min(1.2, sx); g.save(); g.translate(x2, y2); g.rotate(Math.atan2(y1 - y2, x1 - x2)); g.drawImage(m, sx - ex, 0, sw + ex, hh, -ex * sl / sw, -t / 2, sl + ex * sl / sw, t); g.restore(); }
    }
    function shade(f) { var L = f.l * Math.min(H, W); g.strokeStyle = 'rgba(40,0,0,.17)'; g.lineCap = 'round'; g.lineJoin = 'round'; [.17, .1].forEach(function (k) { g.lineWidth = L * k; g.beginPath(); for (var i = 1; i < N * .7; i++) g.lineTo(f.x[i] + L * .035, f.y[i] + L * .06); g.stroke(); }); }
    function draw() {
      g.clearRect(0, 0, W, H); K.forEach(shade); for (var i = K.length - 1; i >= 0; i--) fish(K[i]);
      rings.forEach(function (r) { for (var j = 0; j < 3; j++) { var q = r[2] * 150 - j * 26, a = (1 - r[2] / 1.7) * .5; if (q <= 0) continue; g.strokeStyle = 'rgba(255,236,200,' + a + ')'; g.lineWidth = 2; g.beginPath(); g.arc(r[0], r[1], q, 0, TAU); g.stroke(); } });
      dust.forEach(function (d) { g.globalAlpha = d[4]; g.fillStyle = '#FFD982'; g.beginPath(); g.arc(d[0], d[1], d[5], 0, TAU); g.fill(); }); g.globalAlpha = 1;
    }
    return { size: function (w, hh) {
        var a = W, b = H; W = w; H = hh; fit(g, w, hh); K.forEach(function (f, i) { if (a) { var dx = f.x[0] * (w / a - 1), dy = f.y[0] * (hh / b - 1); for (var j = 0; j < N; j++) { f.x[j] += dx; f.y[j] += dy; } return; } var o = i * 1.05, x = w * (.5 + Math.cos(o) * .26), y = hh * (.52 + Math.sin(o) * .22); f.a = o + 1.7; for (j = 0; j < N; j++) { f.x[j] = x - Math.cos(f.a) * j * 6; f.y[j] = y - Math.sin(f.a) * j * 6; } });
        for (var k = 0; !a && k < 90; k++) K.forEach(function (f) { swim(f, .016); }); draw(); },
      tick: function (dt) {
        if (first < 9) { first += dt; if (first > 1.4) { var p = [W * .56, H * .5]; call(p, 20); rings.push([p[0], p[1], 0]); } }
        if (pen && (hold -= dt) < 0) pen = null; K.forEach(function (f) { swim(f, dt); });
        rings = rings.filter(function (r) { return (r[2] += dt) < 1.7; }); dust = dust.filter(function (d) { d[2] *= Math.exp(-dt * 1.8); d[3] = d[3] * Math.exp(-dt * 1.8) + 14 * dt; d[0] += d[2] * dt; d[1] += d[3] * dt; return (d[4] -= dt * .6) > 0; }); draw(); } };
  };

  /* ───────── 금빛 해바라기: 손끝을 바라보고, 누르면 씨앗이 엽전이 된다 ───────── */
  TOYS.goldensunflowers = function (el) {
    el.classList.add('sunny'); var g = canvas(el), W, H, look = null, lean = [0, 0], coins = [], first = 0, now = 0;
    var F = [{ x: .19, y: .36, r: .25, n: 200 }, { x: .83, y: .42, r: .27, n: 200 }, { x: .5, y: .72, r: .47, n: 420 }]; F.forEach(function (f, i) { f.tx = f.ty = 0; f.ph = i * 2.1; f.gone = -9; });
    function sprite(w, hh, fn) { var c = document.createElement('canvas'); c.width = w; c.height = hh; fn(c.getContext('2d'), w, hh); return c; }
    // 붓결이 있는 꽃잎 세 장과 잎. 뿌리는 왼쪽, 끝은 오른쪽
    function blade(w, hh, cols, streak, bulge) { return sprite(w, hh, function (k) {
      var m = hh / 2; k.beginPath(); k.moveTo(0, m - hh * .13); k.bezierCurveTo(w * .25, -hh * bulge, w * .7, -hh * .04, w, m); k.bezierCurveTo(w * .7, hh * 1.04, w * .25, hh * (1 + bulge), 0, m + hh * .13); k.closePath(); k.clip(); var q = k.createLinearGradient(0, 0, w, 0); cols.forEach(function (c, i) { q.addColorStop(i / (cols.length - 1), c); }); k.fillStyle = q; k.fillRect(0, 0, w, hh);
      for (var i = 0; i < 46; i++) { var v = rnd(-1, 1), y = m + v * m; k.strokeStyle = pick(streak); k.lineWidth = rnd(1, 3.4); k.beginPath(); k.moveTo(rnd(-10, w * .35), m + v * m * .35); k.quadraticCurveTo(w * .5, y * 1.0, rnd(w * .7, w), m + v * m * .4); k.stroke(); }
      q = k.createLinearGradient(0, 0, 0, hh); q.addColorStop(0, 'rgba(255,255,255,.22)'); q.addColorStop(.5, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(110,40,0,.34)'); k.fillStyle = q; k.fillRect(0, 0, w, hh); }); }
    var PT = [0, 1, 2].map(function () { return blade(190, 74, ['#B4560A', '#EE9C12', '#FFC928', '#FFD84A'], ['rgba(255,240,150,.5)', 'rgba(255,222,90,.5)', 'rgba(196,98,8,.4)', 'rgba(226,132,10,.45)'], .02); });
    var LF = blade(220, 150, ['#1E5B2B', '#4E9A3C', '#8CC65A'], ['rgba(190,232,140,.4)', 'rgba(24,80,40,.4)', 'rgba(120,186,80,.4)'], .02);
    var SD = ['#F6CE6C', '#E2A93A', '#FFE7A0'].map(function (c) { return sprite(24, 24, function (k) { var q = k.createRadialGradient(9, 8, 1, 12, 12, 11); q.addColorStop(0, '#FFF6D2'); q.addColorStop(.35, c); q.addColorStop(1, '#7E4A0C'); k.fillStyle = q; k.beginPath(); k.ellipse(12, 12, 10, 8, 0, 0, TAU); k.fill(); }); });
    var CO = sprite(72, 72, function (k) { k.translate(36, 36); var q = k.createLinearGradient(-30, -30, 30, 30); q.addColorStop(0, '#FFE9A6'); q.addColorStop(.5, '#D9A23A'); q.addColorStop(1, '#8D5A12'); k.fillStyle = q; k.beginPath(); k.arc(0, 0, 34, 0, TAU); k.rect(9, -9, -18, 18); k.fill('evenodd'); k.strokeStyle = '#8A5A14'; k.lineWidth = 2.5; k.beginPath(); k.arc(0, 0, 28, 0, TAU); k.stroke(); k.strokeRect(-12, -12, 24, 24); k.fillStyle = '#8A5A14'; k.font = '700 14px serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; [['招', 0, -20], ['財', 0, 20], ['進', 20, 0], ['寶', -20, 0]].forEach(function (p) { k.fillText(p[0], p[1], p[2]); }); });
    F.forEach(function (f) { f.p = []; [[22, .92, .1, 0], [22, 1, .02, .5], [18, .84, .2, .25]].forEach(function (R, j) { for (var i = 0; i < R[0]; i++) f.p.push({ a: (i + R[3] + rnd(-.16, .16)) / R[0] * TAU, l: R[1] * rnd(.9, 1.04), z: R[2], w: rnd(.25, .31), s: PT[(i + j) % 3] }); });
      f.s = []; for (var i = 0; i < f.n; i++) { var r = Math.sqrt((i + .5) / f.n), a = i * 2.39996; f.s.push({ x: Math.cos(a) * r * .43, y: Math.sin(a) * r * .43, z: .13 * (1 - r * r), r: r, i: i % 3 }); } });
    function pour(f) {
      if (now - f.gone < 2.6) return; f.gone = now; var R = f.r * unit(), x = f.x * W, y = f.y * H; first = 9;
      for (var i = 0; i < 20; i++) { var a = rnd(0, TAU), q = Math.sqrt(Math.random()) * R * .38; coins.push({ x: x + Math.cos(a) * q, y: y + Math.sin(a) * q, vx: Math.cos(a) * rnd(20, 150), vy: rnd(-430, -170), a: rnd(0, TAU), b: rnd(0, TAU), w: rnd(-4, 4), v: rnd(5, 11), s: rnd(.75, 1.15) * Math.min(34, unit() * .08) }); }
      [0, .07, .13, .22, .3].forEach(function (t, i) { S.tone(1900 + i * 210 % 700, .22, { v: .07, type: 'triangle', at: t }); });
    }
    function unit() { return Math.min(H, W * .95); }
    el.addEventListener('pointerdown', function (e) { var p = at(e, el); look = p; for (var i = F.length - 1; i >= 0; i--) if (Math.hypot(p[0] - F[i].x * W, p[1] - F[i].y * H) < F[i].r * unit()) { pour(F[i]); return; } });
    el.addEventListener('pointermove', function (e) { look = at(e, el); }); el.addEventListener('pointerleave', function () { look = null; });
    addEventListener('deviceorientation', function (e) { if (e.gamma != null) lean = [clamp(e.gamma / 45, -1, 1) * -.5, clamp((e.beta - 45) / 45, -1, 1) * -.4]; });
    function bloom(f) {
      var R = f.r * unit(), cx = f.x * W + Math.sin(now * .9 + f.ph) * R * .025, cy = f.y * H + Math.sin(now * 1.3 + f.ph) * R * .015, ca = Math.cos(f.tx), sa = Math.sin(f.tx), cb = Math.cos(f.ty), sb = Math.sin(f.ty);
      function P(x, y, z) { var X = x * ca + z * sa, Z = z * ca - x * sa; return [cx + X * R, cy + (y * cb + Z * sb) * R]; }
      g.save(); g.fillStyle = 'rgba(0,25,20,.16)'; [1.0, .9].forEach(function (k) { g.beginPath(); g.ellipse(cx + R * .06, cy + R * .1, R * k * ca, R * k * cb, 0, 0, TAU); g.fill(); }); g.restore();
      f.p.forEach(function (p) { var c = Math.cos(p.a), s = Math.sin(p.a), o = P(c * .33, s * .33, 0), t = P(c * p.l, s * p.l, p.z), n = P(c * .33 - s * p.w, s * .33 + c * p.w, 0), w = p.s.width, h_ = p.s.height; g.save(); g.transform((t[0] - o[0]) / w, (t[1] - o[1]) / w, (n[0] - o[0]) / h_, (n[1] - o[1]) / h_, o[0], o[1]); g.drawImage(p.s, 0, -h_ / 2); g.restore(); });
      var o = P(0, 0, .03); g.save(); g.translate(o[0], o[1]); g.scale(ca, cb); var q = g.createRadialGradient(0, 0, R * .1, 0, 0, R * .5); q.addColorStop(0, '#2C3B12'); q.addColorStop(.45, '#3A1E08'); q.addColorStop(.86, '#2B1204'); q.addColorStop(1, 'rgba(60,24,4,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R * .5, 0, TAU); g.fill(); g.restore();
      var age = now - f.gone, z = R * .43 * 2.5 / Math.sqrt(f.n); f.s.forEach(function (s, i) { var k = clamp((age - .9 - s.r * 1.3) * 3, 0, 1); if (k <= 0) return; var p = P(s.x, s.y, s.z), tw = still ? 1 : .9 + .1 * Math.sin(now * 2 + i * 2.4 + f.tx * 9), d = z * k * tw; if (s.r < .24) { g.fillStyle = i & 1 ? '#5E7A24' : '#3F5A18'; g.beginPath(); g.arc(p[0], p[1], d * .4, 0, TAU); g.fill(); } else { if (s.r > .9) g.globalAlpha = .75; g.drawImage(SD[s.i], p[0] - d / 2, p[1] - d / 2, d, d); g.globalAlpha = 1; } });
    }
    function leaf(x, y, a, s) { g.save(); g.translate(x, y); g.rotate(a + (still ? 0 : Math.sin(now * .8 + x) * .03)); g.scale(s, s); g.drawImage(LF, 0, -75); g.restore(); }
    function draw() {
      g.clearRect(0, 0, W, H); var u = unit() / 420, cx = W / 2; leaf(cx - 40 * u, H * .52, -2.2, u); leaf(cx + 30 * u, H * .5, -1.05, u * .95); leaf(W * .2, H * .62, 2.3, u * .9); leaf(W * .84, H * .66, .8, u * .9); leaf(W * .3, H * .8, 2.7, u); leaf(W * .74, H * .86, .35, u);
      F.forEach(bloom); coins.forEach(function (c) { g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.scale(1, Math.max(.12, Math.abs(Math.cos(c.b)))); g.drawImage(CO, -c.s, -c.s, c.s * 2, c.s * 2); g.restore(); });
    }
    return { size: function (w, hh) { W = w; H = hh; fit(g, w, hh); draw(); },
      tick: function (dt, t) {
        now = t; if (first < 9) { first += dt; if (first > 1.5) pour(F[2]); }
        F.forEach(function (f) { var x = lean[0] + Math.sin(t * .5 + f.ph) * .16, y = lean[1] + Math.cos(t * .43 + f.ph) * .1, k = 1 - Math.exp(-dt * 3.2); if (look) { x = clamp((look[0] - f.x * W) / (W * .55), -1, 1) * .72; y = clamp((look[1] - f.y * H) / (H * .6), -1, 1) * .6; } f.tx += (x - f.tx) * k; f.ty += (y - f.ty) * k; });
        coins = coins.filter(function (c) { c.vy += 900 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt; c.b += c.v * dt; return c.y < H + 50; }); draw(); } };
  };

  TOYS.tailoop = function (el) {
    el.classList.add('loop'); el.tabIndex = 0; el.setAttribute('role', 'button');
    // 그림 한 장에 차례로: 빨간 고리 뒤, 앞, 흰 고리 뒤, 앞, 고양이
    var g = canvas(el), W = 0, H = 0, u = 1, im = new Image(), R = [], cat = null, q = 0, ph = 0, cam = [0, 0], idle = 0, bot = false, side = 1, sp = [], ROPE = 74, POW = .95;
    im.onload = function () { if (W) draw(); }; im.src = 'assets/home/toys/tailoop.webp';
    function more() { var a = R[R.length - 1]; side = -side; R.push({ x: a.x + side * rnd(120, 165), y: a.y - rnd(95, 125), pop: 0 }); }
    function pose() { var a = Math.sin(ph) * .95, r = R[0], l = ROPE + q * 16; return { x: r.x + Math.sin(a) * l, y: r.y + Math.cos(a) * l, a: a }; }
    function aim(p, k) { var v = 330 + k * 420; return [-Math.sin(p.a) * v, -Math.cos(p.a) * v]; }
    function lands(p, k) { var v = aim(p, k), x = p.x, y = p.y, n = R[1]; for (var i = 0; i < 90; i++) { v[1] += 620 / 60; x += v[0] / 60; y += v[1] / 60; if (Math.hypot(x - n.x, y - n.y) < 22) return true; } return false; }
    function hold() { if (cat || q) return; q = .001; S.tone(260, .5, { to: 520, v: .05 }); }
    function go() { if (!q || cat) return; var p = pose(), v = aim(p, Math.min(q, 1)); cat = { x: p.x, y: p.y, vx: v[0], vy: v[1], t: 0 }; q = 0; S.tone(420, .18, { to: 880, v: .12, type: 'triangle' }); }
    function caught() { R.shift(); more(); R[0].pop = 1; ph = clamp((cat.x - R[0].x) / 60, -1, 1); cat = null; for (var i = 0; i < 12; i++) { var a = i / 12 * TAU; sp.push([R[0].x, R[0].y, Math.cos(a) * 110, Math.sin(a) * 110, 1]); } [660, 990].forEach(function (f, i) { S.tone(f, .22, { v: .13, at: i * .07, type: 'triangle' }); }); }
    el.addEventListener('pointerdown', function () { if (bot) { bot = false; q = 0; } idle = 0; hold(); });
    addEventListener('pointerup', function () { if (!bot) go(); }); el.addEventListener('pointercancel', function () { if (!bot) q = 0; });
    el.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); idle = 0; if (bot) { bot = false; q = 0; } if (!e.repeat) hold(); } });
    el.addEventListener('keyup', function (e) { if (!bot && (e.key === ' ' || e.key === 'Enter')) go(); }); el.addEventListener('blur', function () { if (!bot) q = 0; });
    R.push({ x: 0, y: 0, pop: 0 }); more(); more(); more();
    function part(i, x, y, z) { z = z || 1; g.drawImage(im, i * 240, 0, 240, 240, x - 60 * z, y - 60 * z, 120 * z, 120 * z); }
    function draw() {
      if (!W || !im.complete) return; g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / H, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2, H * .6); g.scale(u, u); g.translate(-cam[0], -cam[1]);
      var p = cat || pose(), i, k; for (i = R.length - 1; i >= 0; i--) { g.globalAlpha = i > 2 ? .35 : i > 1 ? .7 : 1; part(i === 1 ? 0 : 2, R[i].x, R[i].y, 1 + R[i].pop * .16); part(i === 1 ? 1 : 3, R[i].x, R[i].y, 1 + R[i].pop * .16); } g.globalAlpha = 1;
      if (!cat) {
        g.strokeStyle = '#3B4646'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(R[0].x, R[0].y); g.lineTo(p.x, p.y); g.stroke(); g.fillStyle = '#3B4646'; g.beginPath(); g.arc(R[0].x, R[0].y, 3, 0, TAU); g.fill();
        if (q) { var v = aim(p, Math.min(q, 1)), x = p.x, y = p.y; g.fillStyle = lands(p, Math.min(q, 1)) ? '#D9432F' : '#8B9994'; for (i = 1; i < 60; i++) { v[1] += 620 / 60; x += v[0] / 60; y += v[1] / 60; if (i % 4 === 0) { k = 3 - i * .025; g.beginPath(); g.arc(x, y, k, 0, TAU); g.fill(); } } g.strokeStyle = '#D9432F'; g.lineWidth = 3.5; g.beginPath(); g.arc(p.x, p.y + 6, 36, -Math.PI / 2, -Math.PI / 2 + Math.min(q, 1) * TAU); g.stroke(); }
      }
      g.save(); g.translate(p.x, p.y); g.rotate(cat ? Math.atan2(cat.vx, -cat.vy) * .5 + Math.PI : -p.a); part(4, 0, 0, .8); g.restore();
      sp.forEach(function (s) { g.globalAlpha = s[4]; g.fillStyle = '#F2604A'; g.beginPath(); g.arc(s[0], s[1], 3, 0, TAU); g.fill(); }); g.globalAlpha = 1;
    }
    return { size: function (w, hh) { W = w; H = hh; u = Math.min(1.25, hh / 400, w / 380); fit(g, w, hh); draw(); },
      text: function (T) { el.setAttribute('aria-label', T.hint); }, off: function () { q = 0; bot = false; },
      tick: function (dt) {
        idle += dt; R.forEach(function (r) { r.pop = Math.max(0, r.pop - dt * 3); }); sp = sp.filter(function (s) { s[0] += s[2] * dt; s[1] += s[3] * dt; s[4] -= dt * 2; return s[4] > 0; });
        if (cat) {
          var n = R[1]; for (var i = 0; i < 3 && cat; i++) { cat.vy += 620 * dt / 3; cat.x += cat.vx * dt / 3; cat.y += cat.vy * dt / 3; if (Math.hypot(cat.x - n.x, cat.y - n.y) < 30) caught(); }
          if (cat && cat.y > R[0].y + 330) { cat = null; ph = 0; S.tone(200, .25, { to: 90, v: .14 }); }
        } else if (q) { q += dt / POW; if (bot ? lands(pose(), q) : q >= 1.25) { bot = false; go(); } else if (q > 1.2) { q = 0; bot = false; } }
        else { ph += dt * 2.6; if (idle > 2.5) { var p = pose(); for (var k = .15; k < 1; k += .05) if (lands(p, k)) { bot = true; hold(); break; } } }
        var c = [(R[0].x + R[1].x) / 2, R[0].y]; cam[0] += (c[0] - cam[0]) * Math.min(1, dt * 4); cam[1] += (c[1] - cam[1]) * Math.min(1, dt * 4); draw();
      } };
  };

  /* ── 공통 구동부 ── */
  var raf = 0, prev = 0;
  function loop(t) { raf = 0; var dt = prev ? Math.min((t - prev) / 1000, .05) : .016, any = false; prev = t; live.forEach(function (x) { if (x.seen && x.tick) { any = true; x.clock += dt; x.tick(dt, x.clock); } }); if (any && !document.hidden) raf = requestAnimationFrame(loop); else prev = 0; }
  function wake() { if (!raf && !still && !document.hidden) raf = requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); else if (S.on) S.set(false); });
  function mount(stages, reduced) {
    still = reduced;
    stages.forEach(function (el) {
      var id = el.dataset.toy, x; if (!TOYS[id]) { var im = h('img'); im.src = 'assets/apps/' + id + '.png'; im.alt = ''; im.style.cssText = 'position:absolute;inset:0;margin:auto;width:150px;border-radius:24%'; el.appendChild(im); return; }
      x = TOYS[id](el) || {}; x.id = id; x.el = el; x.clock = 0; x.hint = h('p', 'hint'); el.prepend(x.hint); live.push(x);
    });
    var ro = new ResizeObserver(function (es) { es.forEach(function (e) { var x = live.filter(function (q) { return q.el === e.target; })[0], w = e.contentRect.width, hh = e.contentRect.height; if (x && x.size && w && hh && x.T) x.size(w, hh); }); });
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { var x = live.filter(function (q) { return q.el === e.target; })[0]; x.seen = e.isIntersecting; if (x.seen && !x.once) { x.once = true; if (x.see) x.see(); } if (!x.seen && x.off) x.off(); }); wake(); }, { threshold: .12 });
    live.forEach(function (x) { x.start = function () { ro.observe(x.el); io.observe(x.el); }; });
  }
  function setLang(l) { lang = l; var all = window.HNH_TOY; live.forEach(function (x) { var T = all[l][x.id] || all.ko[x.id]; x.T = T; x.hint.textContent = T.hint; if (x.text) x.text(T); if (!x.up) { x.up = true; x.start(); } }); }
  return { mount: mount, lang: setLang, sound: function (v) { if (v == null) return S.on; S.set(v); } };
})();
