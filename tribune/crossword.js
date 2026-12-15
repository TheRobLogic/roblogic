(function () {
  "use strict";
  var P = JSON.parse(document.getElementById("puz").textContent);
  var N = P.size, G = P.grid;
  var KEY = "tribune-xw-" + P.date;

  // solution: base64 of bytes XOR a keystream seeded from the date
  function stream(len) {
    var h = 2166136261 >>> 0, i, out = [];
    for (i = 0; i < P.date.length; i++) { h ^= P.date.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    var s = h;
    for (i = 0; i < len; i++) {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      out.push(((t ^ (t >>> 14)) >>> 0) & 255);
    }
    return out;
  }
  var raw = atob(P.sol), ks = stream(raw.length), SOL = "";
  for (var q = 0; q < raw.length; q++) SOL += String.fromCharCode(raw.charCodeAt(q) ^ ks[q]);

  function isB(r, c) { return G[r][c] === "#"; }
  // Embedded in the paper (a #xw block inside a long page) or on its own page.
  var host = document.getElementById("xw");
  var embed = !!host;
  var root = host || document.documentElement;   // where --n and --cell live
  var cells = [], el = document.getElementById("grid");
  el.style.setProperty("--n", N);
  root.style.setProperty("--n", N);

  // numbering and words
  var nums = {}, across = [], down = [], wordOf = {};
  P.across.forEach(function (w) { across.push(w); nums[w.row * N + w.col] = w.n; });
  P.down.forEach(function (w) { down.push(w); nums[w.row * N + w.col] = w.n; });
  function cellsOf(w, dir) {
    var out = [];
    for (var k = 0; k < w.len; k++) out.push(dir === "a" ? w.row * N + w.col + k : (w.row + k) * N + w.col);
    return out;
  }
  across.forEach(function (w, i) { w.dir = "a"; w.i = i; w.cells = cellsOf(w, "a"); w.cells.forEach(function (x) { wordOf["a" + x] = w; }); });
  down.forEach(function (w, i) { w.dir = "d"; w.i = i; w.cells = cellsOf(w, "d"); w.cells.forEach(function (x) { wordOf["d" + x] = w; }); });
  var order = across.concat(down);

  // state
  var st = { v: [], bad: [], rev: [], ok: [], t: 0, done: false, hideT: false };
  for (var i = 0; i < N * N; i++) { st.v.push(""); st.bad.push(0); st.rev.push(0); st.ok.push(0); }
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && saved.v && saved.v.length === N * N) st = Object.assign(st, saved);
  } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  // build grid
  for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
    var d = document.createElement("div"), idx = r * N + c;
    d.className = "c" + (isB(r, c) ? " b" : "");
    d.dataset.i = idx;
    if (!isB(r, c)) {
      if (nums[idx]) { var s = document.createElement("span"); s.className = "num"; s.textContent = nums[idx]; d.appendChild(s); }
      var l = document.createElement("span"); l.className = "l"; d.appendChild(l);
    }
    el.appendChild(d); cells.push(d);
  }

  // clue lists
  function fillList(id, words) {
    var ol = document.getElementById(id);
    words.forEach(function (w) {
      var li = document.createElement("li");
      li.innerHTML = "<b></b><span></span>";
      li.firstChild.textContent = w.n; li.lastChild.textContent = w.clue;
      li.addEventListener("click", function () { cur = w.cells[firstEmpty(w)]; dir = w.dir; draw(); focusKb(); });
      ol.appendChild(li); w.li = li;
    });
  }
  fillList("la", across); fillList("ld", down);

  var cur = across.length ? across[0].cells[0] : 0, dir = "a";
  var kb = document.getElementById("kb");
  var bar = document.getElementById("bar"), barN = document.getElementById("barn"), barT = document.getElementById("bart");

  function word() { return wordOf[dir + cur] || wordOf[(dir === "a" ? "d" : "a") + cur]; }
  function firstEmpty(w) { for (var k = 0; k < w.cells.length; k++) if (!st.v[w.cells[k]]) return k; return 0; }

  function sizeGrid() {
    var wrap = document.querySelector(".play");
    var availW = (embed ? host.clientWidth : wrap.clientWidth) - 2 * parseFloat(getComputedStyle(wrap).paddingLeft);
    var wide = window.matchMedia("(min-width:1000px) and (min-aspect-ratio:1/1)").matches;
    var cell;
    if (wide) {
      var barh = parseFloat(getComputedStyle(root).getPropertyValue("--barh")) || 56;
      var top = embed ? (function () { var j = document.getElementById("jumpwrap"); return (j ? j.offsetHeight : 0) + 24; })()
        : el.getBoundingClientRect().top + window.scrollY;
      var availH = window.innerHeight - top - barh - 16;
      cell = Math.floor((Math.min(availW * 0.62, availH) - N - 3) / N);
    } else {
      cell = Math.floor((availW - N - 3) / N);
      cell = Math.min(cell, 64);
    }
    cell = Math.max(cell, 12);
    root.style.setProperty("--cell", cell + "px");
    root.dataset.cell = cell;
    placeKb();
  }

  function placeKb() {
    var d = cells[cur];
    kb.style.left = d.offsetLeft + "px"; kb.style.top = d.offsetTop + "px";
  }

  function draw() {
    var w = word(), ow = wordOf[(w && w.dir === "a" ? "d" : "a") + cur];
    if (w) dir = w.dir;
    var inW = {};
    if (w) w.cells.forEach(function (x) { inW[x] = 1; });
    for (var i = 0; i < N * N; i++) {
      var d = cells[i];
      if (d.classList.contains("b")) continue;
      d.className = "c" + (i === cur ? " s" : inW[i] ? " w" : "") + (st.bad[i] ? " bad" : "") + (st.rev[i] ? " rev" : "") + (st.ok[i] ? " ok" : "");
      d.lastChild.textContent = st.v[i];
    }
    order.forEach(function (x) {
      x.li.className = (x === w ? "cur" : x === ow ? "oth" : "") + (x.cells.every(function (k) { return st.v[k]; }) ? " full" : "");
    });
    if (w) {
      barN.textContent = w.n + (w.dir === "a" ? "A" : "D");
      barT.textContent = w.clue;
      scrollList(w.li); if (ow) scrollList(ow.li);
    }
    placeKb();
  }

  function scrollList(li) {
    var ol = li.parentNode;
    if (ol.scrollHeight <= ol.clientHeight + 1) return;
    var top = li.offsetTop - ol.offsetTop, want = top - (ol.clientHeight - li.offsetHeight) / 2;
    if (top < ol.scrollTop || top + li.offsetHeight > ol.scrollTop + ol.clientHeight) ol.scrollTop = Math.max(0, want);
  }

  function focusKb() {
    if (st.done) return;
    placeKb();
    kb.value = " ";
    try { kb.focus({ preventScroll: true }); } catch (e) { kb.focus(); }
  }

  // input
  function locked(i) { return st.ok[i] || st.rev[i] || st.done; }
  function setLetter(ch) {
    if (st.done) return;
    if (!locked(cur)) { st.v[cur] = ch; st.bad[cur] = 0; }
    var w = word(); if (!w) return;
    var k = w.cells.indexOf(cur);
    // next empty in word after k, else next cell, else stay
    for (var j = k + 1; j < w.cells.length; j++) if (!st.v[w.cells[j]]) { cur = w.cells[j]; return after(); }
    if (w.cells.every(function (x) { return st.v[x]; })) { if (k + 1 < w.cells.length) cur = w.cells[k + 1]; else nextWord(1, true); }
    else { for (j = 0; j < k; j++) if (!st.v[w.cells[j]]) { cur = w.cells[j]; break; } }
    after();
  }
  function back() {
    if (st.done) return;
    var w = word();
    if (st.v[cur] && !locked(cur)) { st.v[cur] = ""; st.bad[cur] = 0; return after(); }
    var k = w ? w.cells.indexOf(cur) : 0;
    if (w && k > 0) cur = w.cells[k - 1];
    else nextWord(-1, false, true);
    if (!locked(cur)) { st.v[cur] = ""; st.bad[cur] = 0; }
    after();
  }
  function after() { save(); draw(); checkDone(); }
  function nextWord(step, toEmpty, toEnd) {
    var w = word(), i = order.indexOf(w);
    for (var t = 1; t <= order.length; t++) {
      var x = order[(i + step * t + order.length * 2) % order.length];
      if (toEmpty && x.cells.every(function (k) { return st.v[k]; }) && t < order.length) continue;
      dir = x.dir; cur = toEnd ? x.cells[x.cells.length - 1] : x.cells[toEmpty ? firstEmpty(x) : 0];
      return;
    }
  }
  function move(dr, dc) {
    var want = dr ? "d" : "a";
    if (dir !== want && wordOf[want + cur]) { dir = want; return draw(); }
    var r = Math.floor(cur / N), c = cur % N;
    for (;;) {
      r += dr; c += dc;
      if (r < 0 || r >= N || c < 0 || c >= N) break;
      if (!isB(r, c)) { cur = r * N + c; break; }
    }
    if (!wordOf[dir + cur]) dir = dir === "a" ? "d" : "a";
    draw();
  }
  kb.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if (k === "ArrowLeft") { e.preventDefault(); move(0, -1); }
    else if (k === "ArrowRight") { e.preventDefault(); move(0, 1); }
    else if (k === "ArrowUp") { e.preventDefault(); move(-1, 0); }
    else if (k === "ArrowDown") { e.preventDefault(); move(1, 0); }
    else if (k === "Tab" || k === "Enter") { e.preventDefault(); nextWord(e.shiftKey ? -1 : 1, !e.shiftKey); draw(); }
    else if (k === "Backspace") { e.preventDefault(); back(); }
    else if (k === "Delete") { e.preventDefault(); if (!locked(cur)) { st.v[cur] = ""; after(); } }
    else if (k === " ") { e.preventDefault(); toggle(); }
    else if (/^[a-zA-Z]$/.test(k)) { e.preventDefault(); setLetter(k.toUpperCase()); }
  });
  kb.addEventListener("beforeinput", function (e) {
    e.preventDefault();
    if (e.inputType === "deleteContentBackward") back();
    else if (e.data) {
      var s = e.data.replace(/[^a-zA-Z]/g, "");
      for (var i = 0; i < s.length; i++) setLetter(s[i].toUpperCase());
    }
  });
  kb.addEventListener("input", function () {
    // fallback when beforeinput was not cancelable
    var s = kb.value.replace(/[^a-zA-Z]/g, "");
    for (var i = 0; i < s.length; i++) setLetter(s[i].toUpperCase());
    kb.value = " ";
  });
  function toggle() {
    var o = dir === "a" ? "d" : "a";
    if (wordOf[o + cur]) { dir = o; draw(); }
  }

  el.addEventListener("click", function (e) {
    var d = e.target.closest(".c");
    if (!d || d.classList.contains("b")) return;
    var i = +d.dataset.i;
    if (i === cur) toggle(); else { cur = i; if (!wordOf[dir + cur]) dir = dir === "a" ? "d" : "a"; draw(); }
    focusKb();
  });
  document.getElementById("prev").addEventListener("click", function () { nextWord(-1, false); draw(); focusKb(); });
  document.getElementById("next").addEventListener("click", function () { nextWord(1, true); draw(); focusKb(); });
  document.getElementById("barclue").addEventListener("click", function () { toggle(); focusKb(); });

  // checks
  function chk(list) {
    list.forEach(function (i) {
      if (!st.v[i]) return;
      if (st.v[i] === SOL[i]) { st.ok[i] = 1; st.bad[i] = 0; } else st.bad[i] = 1;
    });
    after();
  }
  function rev(list) {
    list.forEach(function (i) { if (st.v[i] !== SOL[i]) { st.v[i] = SOL[i]; st.rev[i] = 1; st.bad[i] = 0; } });
    after();
  }
  function all() { var o = []; for (var i = 0; i < N * N; i++) if (G[Math.floor(i / N)][i % N] !== "#") o.push(i); return o; }
  function on(id, f) { document.getElementById(id).addEventListener("click", function () { if (!st.done) f(); focusKb(); }); }
  on("cks", function () { chk([cur]); });
  on("ckw", function () { chk(word().cells); });
  on("ckp", function () { chk(all()); });
  on("rvs", function () { rev([cur]); });
  on("rvw", function () { rev(word().cells); });
  document.getElementById("clr").addEventListener("click", function () {
    if (!window.confirm("Clear the puzzle?")) return;
    st.v = st.v.map(function () { return ""; });
    st.bad = st.v.map(function () { return 0; }); st.rev = st.bad.slice(); st.ok = st.bad.slice();
    st.done = false; st.t = 0; showDone(); after(); focusKb();
  });

  // timer
  var tEl = document.getElementById("time"), tBtn = document.getElementById("thide"), last = Date.now();
  function fmt(s) { var m = Math.floor(s / 60), h = Math.floor(m / 60); s %= 60; m %= 60; return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (s < 10 ? "0" : "") + s; }
  function tick() {
    var now = Date.now();
    if (!st.done && !document.hidden) st.t += (now - last) / 1000;
    last = now;
    tEl.textContent = fmt(Math.floor(st.t));
  }
  setInterval(function () { tick(); }, 1000);
  setInterval(save, 5000);
  document.addEventListener("visibilitychange", function () { last = Date.now(); save(); });
  window.addEventListener("pagehide", save);
  function showT() { tEl.hidden = !!st.hideT; tBtn.textContent = st.hideT ? "Show timer" : "Hide timer"; }
  tBtn.addEventListener("click", function () { st.hideT = !st.hideT; showT(); save(); });

  var doneEl = document.getElementById("done");
  function showDone() {
    doneEl.hidden = !st.done;
    if (st.done) doneEl.textContent = "Solved in " + fmt(Math.floor(st.t));
    document.body.classList.toggle("solved", !!st.done);
  }
  function checkDone() {
    if (st.done) return;
    for (var i = 0; i < N * N; i++) if (G[Math.floor(i / N)][i % N] !== "#" && st.v[i] !== SOL[i]) return;
    tick(); st.done = true; save(); showDone(); kb.blur();
  }

  // In the paper: keys belong to the grid only while a square is selected (the hidden input has focus);
  // a tap anywhere outside the puzzle releases them, and the clue bar shows only while the puzzle is on
  // screen with a square selected and no story reader is open.
  var onScreen = !embed;
  function showBar() {
    if (!embed) return;
    var reading = document.documentElement.classList.contains("reading");
    bar.hidden = !(onScreen && document.activeElement === kb && !reading && !st.done);
  }
  if (embed) {
    kb.addEventListener("focus", showBar);
    kb.addEventListener("blur", function () { setTimeout(showBar, 0); });
    document.addEventListener("pointerdown", function (e) {
      if (document.activeElement !== kb) return;
      if (e.target.closest && e.target.closest("#xw .gridwrap, #xw .lists, #xw .bar, #xw .tools")) return;
      kb.blur();
    }, true);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { onScreen = es[es.length - 1].isIntersecting; showBar(); })
        .observe(host);
    } else { onScreen = true; }
    new MutationObserver(showBar).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  }

  // clue bar sits above the on-screen keyboard
  function placeBar() {
    var vv = window.visualViewport;
    if (!vv) return;
    var off = window.innerHeight - (vv.height + vv.offsetTop);
    bar.style.transform = off > 1 ? "translateY(" + (-off) + "px)" : "";
  }
  if (window.visualViewport) { visualViewport.addEventListener("resize", placeBar); visualViewport.addEventListener("scroll", placeBar); }

  window.addEventListener("resize", function () { sizeGrid(); placeBar(); });
  window.addEventListener("load", sizeGrid);
  if (embed && "ResizeObserver" in window) {
    var lastW = 0;
    new ResizeObserver(function () { if (host.clientWidth !== lastW) { lastW = host.clientWidth; sizeGrid(); } }).observe(host);
  }
  sizeGrid(); showT(); showDone(); draw(); tick();
})();
