(function () {
  "use strict";
  // Jump bar: fade the cut edge while more links sit off screen; keep anchors clear of the bar.
  var wrap = document.getElementById("jumpwrap");
  var nav = document.getElementById("jump");
  if (!wrap || !nav) return;
  var queued = false;
  function update() {
    queued = false;
    var max = nav.scrollWidth - nav.clientWidth;
    wrap.classList.toggle("more-l", max > 1 && nav.scrollLeft > 1);
    wrap.classList.toggle("more-r", max > 1 && nav.scrollLeft < max - 1);
    document.documentElement.style.setProperty("--jumph", wrap.offsetHeight + "px");
  }
  function queue() {
    if (!queued) { queued = true; window.requestAnimationFrame(update); }
  }
  nav.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  window.addEventListener("load", queue);
  update();
})();

(function () {
  "use strict";
  // Jump bar follows the reader: the section whose top last passed under the bar is current (Front at the very top,
  // the last section at the very bottom); the bar slides sideways to keep that link in view when it overflows.
  var wrap = document.getElementById("jumpwrap");
  var nav = document.getElementById("jump");
  if (!wrap || !nav) return;
  var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
  var secs = [];
  links.forEach(function (a) {
    var el = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
    if (el) secs.push({ a: a, el: el });
  });
  if (!secs.length) return;
  var motion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var current = null;
  var held = null;       // {link, until}: a tapped link wins while the smooth scroll runs
  var queued = false;

  function centre(a) {
    if (nav.scrollWidth <= nav.clientWidth + 1) return;
    var left = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
    left = Math.max(0, Math.min(left, nav.scrollWidth - nav.clientWidth));
    if (Math.abs(left - nav.scrollLeft) < 2) return;
    var still = !motion || motion.matches;
    try { nav.scrollTo({ left: left, behavior: still ? "auto" : "smooth" }); } catch (err) { nav.scrollLeft = left; }
  }
  function mark(a) {
    if (a === current) return;
    if (current) { current.classList.remove("on"); current.removeAttribute("aria-current"); }
    current = a;
    if (a) { a.classList.add("on"); a.setAttribute("aria-current", "location"); centre(a); }
  }
  function which() {
    var doc = document.documentElement;
    if (window.scrollY + window.innerHeight >= doc.scrollHeight - 2) return secs[secs.length - 1].a;
    var line = wrap.getBoundingClientRect().bottom + 8;
    var found = secs[0].a;
    for (var i = 0; i < secs.length; i++) {
      if (secs[i].el.getBoundingClientRect().top <= line) found = secs[i].a;
    }
    return found;
  }
  function update() {
    queued = false;
    if (document.documentElement.classList.contains("reading")) return;   // the story reader covers the bar
    var a = which();
    if (held) {
      // A tapped link stays marked through its scroll, and after it until the reader scrolls on
      // (so a short last section reached by its link is not handed to the section below it).
      if (!held.settled && Date.now() > held.until) settle();
      if (!held.settled || Math.abs(window.scrollY - held.y) <= 2) return;
      held = null;
    }
    mark(a);
  }
  function queue() {
    if (!queued) { queued = true; window.requestAnimationFrame(update); }
  }
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  window.addEventListener("load", queue);
  function settle() { if (held && !held.settled) { held.settled = true; held.y = window.scrollY; } }
  if ("onscrollend" in window) window.addEventListener("scrollend", settle);
  nav.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href^="#"]');
    if (!a) return;
    held = { link: a, until: Date.now() + 1500, settled: false, y: 0 };
    mark(a);
  });
  update();
})();

(function () {
  "use strict";
  // Almanac boxes open and close in place; each box's state is remembered across editions.
  function key(d) { return "tribune.box." + d.getAttribute("data-box"); }
  function save(d) {
    try {
      if (d.open) window.localStorage.setItem(key(d), "1");
      else window.localStorage.removeItem(key(d));
    } catch (err) { /* storage unavailable: boxes start closed */ }
  }
  var boxes = document.querySelectorAll("details.bx[data-box]");
  for (var i = 0; i < boxes.length; i++) {
    try { if (window.localStorage.getItem(key(boxes[i])) === "1") boxes[i].open = true; } catch (err) { break; }
  }
  document.addEventListener("toggle", function (ev) {
    var d = ev.target;
    if (d && d.classList && d.classList.contains("bx") && d.hasAttribute("data-box")) save(d);
  }, true);
  // The next tide moves on as the day passes.
  var tides = document.getElementById("tides");
  var g = tides && tides.querySelector(".glance");
  var rows = tides ? tides.querySelectorAll("tr[data-t]") : [];
  if (rows.length) {
    var now = Date.now(), next = "";
    for (var j = 0; j < rows.length; j++) {
      var t = Date.parse(rows[j].getAttribute("data-t"));
      if (!isNaN(t) && t >= now) { next = rows[j].getAttribute("data-g"); break; }
    }
    if (next) {
      if (!g) {
        g = document.createElement("span");
        g.className = "glance";
        var h = tides.querySelector(".bx-h");
        h.insertBefore(g, h.querySelector(".mark"));
      }
      g.textContent = next;
    } else if (g) {
      g.parentNode.removeChild(g);
    }
  }
})();

(function () {
  "use strict";
  // Pictures: drop a story's pictures (grid thumbnail and reader figure) when they fail or turn out to be a pixel.
  function holdersOf(id) {
    var out = [];
    var all = document.querySelectorAll("article[data-story], .inner[data-story]");
    for (var i = 0; i < all.length; i++) if (all[i].getAttribute("data-story") === id) out.push(all[i]);
    return out;
  }
  function dropPictures(img) {
    var holder = img.closest && img.closest("article[data-story], .inner[data-story]");
    if (!holder) return;
    holdersOf(holder.getAttribute("data-story")).forEach(function (h) {
      var pics = h.querySelectorAll(".thumb, .pic");
      for (var j = 0; j < pics.length; j++) pics[j].parentNode.removeChild(pics[j]);
      h.classList.remove("has-pic");
    });
  }
  function isPic(t) {
    return t && t.tagName === "IMG" && t.closest && t.closest(".thumb, .pic");
  }
  document.addEventListener("error", function (ev) { if (isPic(ev.target)) dropPictures(ev.target); }, true);
  document.addEventListener("load", function (ev) {
    var t = ev.target;
    if (isPic(t) && (t.naturalWidth < 100 || t.naturalHeight < 100)) dropPictures(t);
  }, true);
  // A picture that failed before this script ran (currentSrc is empty for a lazy picture not yet requested).
  var imgs = document.querySelectorAll(".thumb img, .pic img");
  for (var k = 0; k < imgs.length; k++) {
    var im = imgs[k];
    if (im.complete && im.currentSrc && (im.naturalWidth < 100 || im.naturalHeight < 100)) dropPictures(im);
  }
})();

(function () {
  "use strict";
  // Reader: a tap on a headline row opens that story over the whole page, grown from the row; closing shrinks it
  // back into the row of the story showing, with the page where it was. Back, Escape and the close mark all close.
  var reader = document.getElementById("reader");
  if (!reader) return;
  var root = document.documentElement;
  var slot = document.getElementById("reader-slot");
  var head = document.getElementById("reader-h");
  var when = document.getElementById("reader-when");
  var prev = document.getElementById("reader-prev");
  var next = document.getElementById("reader-next");
  var arts = Array.prototype.slice.call(document.querySelectorAll("main article[data-story]"));
  var behind = [document.querySelector(".mast"), document.getElementById("jumpwrap"), document.querySelector("main")];
  var motion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var cur = null;        // {art, inner}
  var openedFrom = null; // the story whose row was tapped
  var savedY = 0;
  var pushed = false;    // a history entry was pushed for the open reader
  var busy = false;
  if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";

  function jump(fn) {   // move the page without the smooth scrolling set on html
    var old = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    fn();
    root.style.scrollBehavior = old;
  }
  function still() { return !motion || motion.matches; }
  function inset(r) {
    var w = window.innerWidth, h = window.innerHeight;
    var t = Math.max(0, Math.min(h, r.top)), b = Math.max(0, Math.min(h, h - r.bottom));
    var l = Math.max(0, r.left), rr = Math.max(0, w - r.right);
    return "inset(" + t + "px " + rr + "px " + b + "px " + l + "px)";
  }
  function animate(from, to, ms, done) {
    if (still()) { reader.style.transition = ""; reader.style.clipPath = ""; done(); return; }
    var finished = false;
    function end() {
      if (finished) return;
      finished = true;
      reader.removeEventListener("transitionend", end);
      done();
    }
    reader.style.transition = "none";
    reader.style.clipPath = from;
    reader.getBoundingClientRect();
    reader.style.transition = "clip-path " + ms + "ms ease-out";
    reader.style.clipPath = to;
    reader.addEventListener("transitionend", end);
    window.setTimeout(end, ms + 80);
  }
  function setBehind(on) {
    behind.forEach(function (n) {
      if (!n) return;
      if (on) n.setAttribute("inert", ""); else n.removeAttribute("inert");
      if (on) n.setAttribute("aria-hidden", "true"); else n.removeAttribute("aria-hidden");
    });
  }
  function artFromHash() {
    var id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return null;
    var el = document.getElementById(id);
    return el && arts.indexOf(el) >= 0 ? el : null;
  }
  function fill(art) {
    if (cur) cur.art.appendChild(cur.inner);
    var inner = art.querySelector(".inner");
    head.textContent = art.querySelector("h3").textContent;
    var w = art.querySelector(".when");
    when.textContent = w ? w.textContent : "";
    when.hidden = !w;
    slot.appendChild(inner);
    cur = { art: art, inner: inner };
    var i = arts.indexOf(art);
    prev.disabled = i <= 0;
    next.disabled = i >= arts.length - 1;
    reader.scrollTop = 0;
  }
  function open(art) {
    if (cur) { fill(art); head.focus({ preventScroll: true }); return; }
    savedY = window.scrollY;
    openedFrom = art;
    var r = art.querySelector(".hed").getBoundingClientRect();
    fill(art);
    reader.hidden = false;
    root.classList.add("reading");
    setBehind(true);
    animate(inset(r), "inset(0px 0px 0px 0px)", 230, function () {
      reader.style.transition = "";
      reader.style.clipPath = "";
    });
    head.focus({ preventScroll: true });
  }
  function close() {
    if (!cur || busy) return;
    busy = true;
    var art = cur.art;
    root.classList.remove("reading");
    setBehind(false);
    if (art === openedFrom) {
      jump(function () { window.scrollTo(0, savedY); });
    } else {
      var jr = document.getElementById("jumpwrap");
      var top = jr ? jr.getBoundingClientRect().bottom : 0;
      var ar = art.getBoundingClientRect();
      if (ar.top < top || ar.bottom > window.innerHeight) jump(function () { art.scrollIntoView({ block: "center" }); });
    }
    var r = art.querySelector(".hed").getBoundingClientRect();
    animate("inset(0px 0px 0px 0px)", inset(r), 200, function () {
      reader.hidden = true;
      reader.style.transition = "";
      reader.style.clipPath = "";
      cur.art.appendChild(cur.inner);
      cur = null;
      openedFrom = null;
      pushed = false;
      busy = false;
      art.querySelector(".hed").focus({ preventScroll: true });
    });
  }
  function askClose() {
    if (!cur) return;
    if (pushed) { window.history.back(); return; }   // popstate closes
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    close();
  }
  function step(d) {
    if (!cur) return;
    var i = arts.indexOf(cur.art) + d;
    if (i < 0 || i >= arts.length) return;
    fill(arts[i]);
    window.history.replaceState(pushed ? { tribuneStory: arts[i].id } : null, "", "#" + arts[i].id);
    head.focus({ preventScroll: true });
  }

  document.addEventListener("click", function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target.closest && ev.target.closest("a.hed");
    if (!a || cur) return;
    var art = a.closest("article[data-story]");
    if (!art) return;
    ev.preventDefault();
    window.history.pushState({ tribuneStory: art.id }, "", "#" + art.id);
    pushed = true;
    open(art);
  });
  document.getElementById("reader-x").addEventListener("click", askClose);
  prev.addEventListener("click", function () { step(-1); });
  next.addEventListener("click", function () { step(1); });
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape" || !cur) return;
    var sheet = document.getElementById("sheet");
    if (sheet && !sheet.hidden) return;   // Escape closes the Ask sheet first
    askClose();
  });
  window.addEventListener("popstate", function (ev) {
    var art = artFromHash();
    if (art) {
      pushed = !!(ev.state && ev.state.tribuneStory);
      open(art);
    } else if (cur) {
      pushed = false;
      close();
    }
  });
  var first = artFromHash();
  if (first) { pushed = false; open(first); }
})();

(function () {
  "use strict";
  var cfgEl = document.getElementById("tribune-config");
  if (!cfgEl) return;
  var cfg;
  try { cfg = JSON.parse(cfgEl.textContent); } catch (err) { return; }
  if (!cfg || !cfg.ask) return;

  var sheet = document.getElementById("sheet");
  var scrim = document.getElementById("scrim");
  var head = document.getElementById("sheet-h");
  var field = document.getElementById("sheet-q");
  var send = document.getElementById("sheet-go");
  var current = null;   // {id, headline}
  var lastButton = null;
  var local = {};       // story_id -> [{question, status, answer}] sent this session, not yet seen from server
  var server = [];
  var timer = null;

  function find(sel, id) {
    var all = document.querySelectorAll(sel);
    for (var i = 0; i < all.length; i++) if (all[i].getAttribute("data-story") === id) return all[i];
    return null;
  }
  function answersBox(id) { return find(".answers[data-story]", id); }

  function openSheet(btn) {
    current = { id: btn.getAttribute("data-story"), headline: btn.getAttribute("data-headline") };
    lastButton = btn;
    head.textContent = current.headline;
    field.value = "";
    scrim.hidden = false;
    sheet.hidden = false;
    field.focus();
  }

  function closeSheet() {
    sheet.hidden = true;
    scrim.hidden = true;
    current = null;
    if (lastButton) lastButton.focus({ preventScroll: true });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function setFail(id, msg) {
    var box = answersBox(id);
    if (!box) return;
    var old = box.querySelector(".fail");
    if (old) old.remove();
    if (msg) box.appendChild(el("p", "fail", msg));
  }

  // The headline row of a story with answers shows how many.
  function setCount(id, n) {
    var art = find("article[data-story]", id);
    var hed = art && art.querySelector(".hed");
    if (!hed) return;
    var mark = hed.querySelector(".nans");
    if (!n) { if (mark) mark.remove(); return; }
    if (!mark) {
      mark = el("span", "nans");
      hed.insertBefore(mark, hed.querySelector(".thumb") || hed.querySelector(".mark"));
    }
    mark.textContent = n + (n === 1 ? " answer" : " answers");
  }

  function render() {
    var byStory = {};
    server.forEach(function (r) {
      if (!r || typeof r.story_id !== "string") return;
      (byStory[r.story_id] = byStory[r.story_id] || []).push(r);
    });
    Object.keys(local).forEach(function (id) {
      local[id] = local[id].filter(function (l) {
        return !(byStory[id] || []).some(function (r) { return r.question === l.question; });
      });
      (byStory[id] = byStory[id] || []).push.apply(byStory[id], local[id]);
    });
    Object.keys(byStory).forEach(function (id) {
      var box = answersBox(id);
      if (!box) return;
      var fail = box.querySelector(".fail");
      while (box.firstChild) box.removeChild(box.firstChild);
      byStory[id].forEach(function (r) {
        var qa = el("div", "qa");
        qa.appendChild(el("p", "q", String(r.question || "")));
        if (r.status === "done") qa.appendChild(el("p", "a", String(r.answer || "")));
        else if (r.status === "error") qa.appendChild(el("p", "wait", String(r.answer || "No answer.")));
        else qa.appendChild(el("p", "wait", "Waiting for an answer."));
        box.appendChild(qa);
      });
      if (fail) box.appendChild(fail);
      setCount(id, byStory[id].filter(function (r) { return r.status === "done"; }).length);
    });
    schedule();
  }

  function pending() {
    if (server.some(function (r) { return r && r.status === "pending"; })) return true;
    return Object.keys(local).some(function (id) { return local[id].length > 0; });
  }

  function schedule() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (pending()) timer = setTimeout(load, 15000);
  }

  function load() {
    timer = null;
    return fetch(cfg.ask + "/answers?edition=" + encodeURIComponent(cfg.edition), {
      headers: { "X-Tribune-Token": cfg.token },
      cache: "no-store"
    }).then(function (res) {
      if (!res.ok) throw new Error("http " + res.status);
      return res.json();
    }).then(function (rows) {
      server = Array.isArray(rows) ? rows : [];
      Object.keys(local).forEach(function (id) { setFail(id, ""); });
      render();
    }).catch(function () {
      var ids = Object.keys(local).filter(function (id) { return local[id].length; });
      ids.forEach(function (id) { setFail(id, "Could not reach the mini."); });
      schedule();
    });
  }

  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest && ev.target.closest("button.ask");
    if (btn) { ev.preventDefault(); openSheet(btn); }
  });
  scrim.addEventListener("click", closeSheet);
  document.getElementById("sheet-x").addEventListener("click", closeSheet);
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !sheet.hidden) closeSheet();
  });

  sheet.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!current) return;
    var q = field.value.trim();
    if (!q) { field.focus(); return; }
    var story = current;
    send.disabled = true;
    fetch(cfg.ask + "/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Tribune-Token": cfg.token },
      body: JSON.stringify({ edition: cfg.edition, story_id: story.id, headline: story.headline, question: q })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        closeSheet();
        if (res.ok && body && body.ok !== false) {
          (local[story.id] = local[story.id] || []).push({ question: q, status: "pending" });
          setFail(story.id, "");
          render();
        } else {
          setFail(story.id, (body && typeof body.error === "string" && body.error) ? body.error : "The mini did not take the question.");
        }
      });
    }).catch(function () {
      closeSheet();
      setFail(story.id, "Could not reach the mini.");
    }).then(function () { send.disabled = false; });
  });

  load();
})();

// visit beacon: every hit, skip bots, fail silent
try {
  const ua = navigator.userAgent.toLowerCase();
  if (!/bot|crawler|spider|preview|facebookexternal|slackbot|twitterbot|linkedinbot|whatsapp|discordbot/.test(ua)) {
    fetch('/beacon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: 'tribune', ref: document.referrer || 'direct', tag: 'newspaper' })
    }).catch(() => {});
  }
} catch (e) {}
