// HNH Labs 홈: 언어, 필터, 첫 화면, 독
(function () {
  'use strict';
  var I18N = window.HNH_I18N, SAY = window.HNH_SAY, root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); }, all = function (s, p) { return [].slice.call((p || document).querySelectorAll(s)); };
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ICONS = { noiselog: 'assets/apps/noiselog.png?v=2', lazerpang: 'assets/apps/lazerpang.png?v=2' }; // 기본은 assets/apps/{id}.png. 아이콘을 바꾸면 ?v= 숫자를 올려 옛 그림이 캐시에 남지 않게 한다
  var KR_NAMES = { defectchecker: '셀프사전점검', breeze: 'Breeze', vinylwave: 'Vinyl Wave', remit: 'Remit', pockle: 'Pockle', brainypang: 'Brainy Pang', tailoop: 'Tailoop', liquidframe: 'Liquid Frame', schoolit: '스쿨릿', catchmungsil: 'Catch Mungsil' };
  var apps = all('#grid .app'), filterBtns = all('.filters button'), viewBtns = all('.view button');
  var cats = all('#grid .cat').map(function (h) { var c = { head: h, apps: [] }, e = h; while ((e = e.nextElementSibling) && !e.classList.contains('cat')) c.apps.push(e); return c; });
  var lang = 'ko', filter = 'all';
  function D() { return I18N[lang]; }
  function nameOf(id) { return D()[id + '.name'] || KR_NAMES[id]; }
  function iconOf(id) { return id === 'bannyeo' ? D()['bannyeo.icon'] : ICONS[id] || 'assets/apps/' + id + '.png'; }
  function away(a) { return lang !== 'ko' && a.dataset.region === 'kr'; }
  function has(a, f) { return !away(a) && (f === 'all' || a.dataset.tags.split(' ').indexOf(f) > -1); }

  /* ── 배치: 분류마다 한 줄에 둘(넓게) 또는 셋. 어떤 개수여도 빈칸이 없다 ── */
  function layout() { cats.forEach(arrange); dockSync(); }
  function arrange(c) {
    var on = c.apps.filter(function (a) { var y = has(a, filter); a.hidden = !y; return y; }), n = on.length, two = 0, rows = [], i = 0, flip = false;
    c.head.hidden = !n; c.head.lastElementChild.textContent = n; if (!n) return;
    if (n === 1) rows = [1];
    else {
      while ((n - two * 2) % 3) two++;
      if (!two && n > 6) two = 3; // 전부 세 칸짜리 줄이면 단조로워서 넓은 줄을 섞는다
      var three = (n - two * 2) / 3; if (two) { rows.push(2); two--; }
      while (three--) rows.push(3);
      while (two-- > 0) rows.push(2);
    }
    rows.forEach(function (r) {
      var w = r === 1 ? [12] : r === 3 ? [4, 4, 4] : flip ? [5, 7] : [7, 5]; if (r === 2) flip = !flip;
      w.forEach(function (c) { var a = on[i++]; a.style.gridColumn = 'span ' + c; a.classList.toggle('solo', i === n && n % 2 === 1); });
    });
  }
  function counts() {
    filterBtns.forEach(function (b) {
      var f = b.dataset.filter; b.hidden = lang !== 'ko' && (f === 'kr' || f === 'global');
      b.lastElementChild.textContent = apps.filter(function (a) { return has(a, f); }).length;
      if (b.hidden && filter === f) filter = 'all';
    });
    filterBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.filter === filter); });
  }
  function morph(fn) {
    if (!document.startViewTransition || still) return fn();
    apps.forEach(function (a) { a.style.viewTransitionName = a.id; });
    document.startViewTransition(fn).finished.finally(function () { apps.forEach(function (a) { a.style.viewTransitionName = ''; }); });
  }
  filterBtns.forEach(function (b) { b.addEventListener('click', function () { filter = b.dataset.filter; morph(function () { counts(); layout(); }); }); });
  function setView(v) { dock.hidden = v === 'list'; $('grid').classList.toggle('list', v === 'list'); viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.view === v); }); }
  viewBtns.forEach(function (b) { b.addEventListener('click', function () { morph(function () { setView(b.dataset.view); }); }); });

  /* ── 독 ── */
  var dock = $('dock'), fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  apps.forEach(function (a) { var l = document.createElement('a'); l.href = '#' + a.id; l.innerHTML = '<img alt="" width="44" height="44"><b></b>'; dock.appendChild(l); a._dock = l; });
  cats.forEach(function (c, i) { if (i) dock.insertBefore(document.createElement('i'), c.apps[0]._dock); });
  function dockSync() { all('i', dock).forEach(function (s, i) { s.hidden = cats[i + 1].head.hidden || cats.slice(0, i + 1).every(function (c) { return c.head.hidden; }); }); apps.forEach(function (a) { a._dock.hidden = a.hidden; a._dock.firstChild.src = iconOf(a.dataset.app); a._dock.lastChild.textContent = nameOf(a.dataset.app); a._dock.setAttribute('aria-label', nameOf(a.dataset.app)); }); }
  if (fine && !still) {
    dock.addEventListener('pointermove', function (e) { all('a', dock).forEach(function (l) { var r = l.getBoundingClientRect(), d = Math.abs(e.clientX - r.left - r.width / 2) / 120; l.style.setProperty('--s', d < 1 ? 1 + .55 * Math.pow(Math.cos(d * Math.PI / 2), 2) : 1); }); });
    dock.addEventListener('pointerleave', function () { all('a', dock).forEach(function (l) { l.style.removeProperty('--s'); }); });
  }
  var nav = $('nav'), hero = $('hero'), sect = $('apps'), cur = null;
  function onScroll() {
    nav.classList.toggle('solid', scrollY > hero.offsetHeight - 80);
    var r = sect.getBoundingClientRect(), vh = innerHeight; dock.classList.toggle('away', r.top > vh * .45 || r.bottom < vh * .7);
    var best = null, bd = 1e9; apps.forEach(function (a) { if (a.hidden) return; var q = a.getBoundingClientRect(), d = Math.abs(q.top + Math.min(q.height, 480) / 2 - vh / 2) + q.left * .01; if (d < bd) { bd = d; best = a; } });
    if (best !== cur) {
      if (cur) cur._dock.removeAttribute('aria-current'); cur = best;
      if (cur) { var l = cur._dock; l.setAttribute('aria-current', 'true'); if (dock.scrollWidth > dock.clientWidth) dock.scrollTo({ left: l.offsetLeft - dock.clientWidth / 2 + 22, behavior: still ? 'auto' : 'smooth' }); }
    }
  }
  var sq = 0; addEventListener('scroll', function () { if (!sq) sq = requestAnimationFrame(function () { sq = 0; onScroll(); }); }, { passive: true });

  /* ── 첫 화면: 커서가 문장을 쓰고, 그 커서가 앱 화면이 된다 ── */
  var WORLD = { vinylwave: ['#F2C14E', '#2A1A05'], noiselog: ['#FF7A2B', '#111114'], brainypang: ['#7FD0FF', '#13245C'], mungsil: ['#FFD9CF', '#4A1F1A'], defectchecker: ['#17644A', '#FFFFFF'], subwaytour: ['#1FC27B', '#06281A'], remit: ['#FF6B7D', '#2C060C'] };
  var SHOTS = { vinylwave: ['ko', 'en'], noiselog: ['ko', 'en', 'ja', 'de'], brainypang: ['ko', 'en', 'ja'], subwaytour: ['ko', 'en'], remit: ['ko'], defectchecker: ['ko'] };
  var line = $('say').firstElementChild, car = line.querySelector('.car'), txt = document.createTextNode(''), blk = $('blk'), pic = blk.firstElementChild, slot = $('slot'), now = $('now'), hold = $('hold');
  var run = 0, landed = false, seen = true;
  line.textContent = ''; line.appendChild(txt); line.appendChild(car);
  function shot(id) { var s = SHOTS[id]; return 'assets/home/screens/' + id + (s ? '-' + (s.indexOf(lang) > -1 ? lang : 'en') : '') + '.webp'; }
  function box(el) { var a = el.getBoundingClientRect(), h = hero.getBoundingClientRect(); return { left: a.left - h.left + 'px', top: a.top - h.top + 'px', width: a.width + 'px', height: a.height + 'px' }; }
  function put(b, r) { for (var k in b) blk.style[k] = b[k]; blk.style.borderRadius = r; }
  function radius() { return Math.round(slot.offsetWidth * .125) + 'px'; }
  function glide(to, r, ms) {
    var from = { left: blk.style.left, top: blk.style.top, width: blk.style.width, height: blk.style.height, borderRadius: blk.style.borderRadius || '0px' };
    put(to, r); if (still || !blk.animate) return wait(0);
    return blk.animate([from, Object.assign({}, to, { borderRadius: r })], { duration: ms, easing: 'cubic-bezier(.75,0,.12,1)' }).finished.catch(function () {});
  }
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  async function ready(me) { while (me === run && (!seen || document.hidden || hold.getAttribute('aria-pressed') === 'true')) await wait(250); return me === run; }
  function tint(id) { var w = WORLD[id]; if (w) { hero.style.setProperty('--hb', w[0]); hero.style.setProperty('--hc', w[1]); nav.style.setProperty('--navc', w[1]); } else { hero.style.removeProperty('--hb'); hero.style.removeProperty('--hc'); nav.style.removeProperty('--navc'); } }
  function write(s) { txt.data = s; if (!landed) put(box(car), '0px'); }
  async function land(id) {
    var img = new Image(); img.src = shot(id); try { await img.decode(); } catch (e) {}
    pic.src = img.src; blk.classList.remove('idle'); landed = true; tint(id);
    now.href = '#app-' + id; now.firstElementChild.src = iconOf(id); now.lastElementChild.textContent = nameOf(id);
    setTimeout(function () { if (landed) blk.classList.add('open'); }, still ? 0 : 480);
    await glide(box(slot), radius(), 950); now.classList.add('show');
  }
  async function show() {
    var me = ++run, ids = Object.keys(SAY[lang]), i = 0, s = SAY[lang][ids[0]];
    landed = false; blk.classList.remove('open'); now.classList.remove('show'); tint(); write(s); blk.classList.add('idle');
    if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, wait(1500)]);
    if (me !== run) return; write(s);
    if (still) { land(ids[0]); return; }
    await wait(900);
    while (await ready(me)) {
      await land(ids[i]); if (me !== run) return;
      await wait(4200); if (!await ready(me)) return;
      now.classList.remove('show'); blk.classList.remove('open'); tint(); await wait(180);
      await glide(box(car), '0px', 720); if (me !== run) return; landed = false;
      var a = Array.from(s); while (a.length) { a.pop(); write(a.join('')); await wait(22); if (me !== run) return; }
      i = (i + 1) % ids.length; s = SAY[lang][ids[i]]; a = Array.from(s); await wait(260);
      for (var k = 1; k <= a.length; k++) { write(a.slice(0, k).join('')); await wait(48 + Math.random() * 55); if (me !== run) return; }
      blk.classList.add('idle'); await wait(850);
    }
  }
  new ResizeObserver(function () { if (landed) put(box(slot), radius()); else put(box(car), '0px'); }).observe(hero);
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; }).observe(hero);
  hold.hidden = still; hold.addEventListener('click', function () { hold.setAttribute('aria-pressed', hold.getAttribute('aria-pressed') !== 'true'); });

  /* ── 언어 ── */
  function setLang(l, save) {
    lang = I18N[l] ? l : 'en'; l = lang; var d = D(); root.lang = l; document.title = d.title;
    document.querySelector('meta[name="description"]').content = d.desc;
    all('[data-i18n]').forEach(function (e) { var v = d[e.dataset.i18n]; if (v != null) e.innerHTML = v; });
    all('[data-i18n-aria]').forEach(function (e) { var v = d[e.dataset.i18nAria]; if (v != null) e.setAttribute('aria-label', v); });
    all('[data-i18n-src]').forEach(function (e) { e.src = d[e.dataset.i18nSrc]; });
    all('[data-detail]').forEach(function (a) { a.href = a.dataset.detail.replace('{lang}', l).replace('{lang3}', l === 'de' ? 'en' : l); });
    all('[data-appstore-base]').forEach(function (a) { a.href = a.dataset.appstoreBase.replace('{cc}', d.storeCountry); });
    all('.policy-list li[data-region="kr"]').forEach(function (li) { li.hidden = l !== 'ko'; });
    $('langSelect').value = l; counts(); layout(); window.HNHToys.lang(l); show();
    if (save) {
      try { localStorage.setItem('hnh-lang', l); } catch (e) {}
      try { var u = new URL(location.href); u.searchParams.set('lang', l); history.replaceState(null, '', u); } catch (e) {}
    }
  }
  $('langSelect').addEventListener('change', function (e) { setLang(e.target.value, true); });
  // 처음 언어: 주소의 ?lang → 지난 선택 → 브라우저 언어 → 영어
  var first = 'en';
  try {
    var q = new URLSearchParams(location.search).get('lang'), saved = localStorage.getItem('hnh-lang'), nl = (navigator.languages && navigator.languages[0] || navigator.language || '').slice(0, 2).toLowerCase();
    first = q && I18N[q] ? q : saved && I18N[saved] ? saved : I18N[nl] ? nl : 'en';
  } catch (e) {}

  /* ── 테마, 소리 ── */
  $('themeBtn').addEventListener('click', function () {
    var dark = (root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
    root.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('hnh-theme', root.dataset.theme); } catch (e) {}
  });
  $('soundBtn').addEventListener('click', function () { window.HNHToys.sound(!window.HNHToys.sound()); });

  window.HNHToys.mount(all('.stage'), still);
  setLang(first, false); onScroll();
  if (location.hash.indexOf('#app-') === 0) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
})();
