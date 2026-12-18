/* Motion layer of the portal design ("Spotlight", lib/theme.ts).
   Loads the Motion library (motion.dev, vendored) and adds movement on top of the
   existing pages without changing what they do: everything stays a real link,
   button or form, works with the keyboard, and nothing moves when the system asks
   for reduced motion. */
(() => {
  const root = document.documentElement;
  if (root.dataset.theme !== "spotlight") return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const isPanel = () => document.body && document.body.classList.contains("sp");

  function boot() {
    if (window.Motion) return start(window.Motion);
    const s = document.createElement("script");
    s.src = "/theme/vendor/motion-14.10.1.js";
    s.onload = () => start(window.Motion);
    document.head.appendChild(s);
  }
  // Let React hydrate and portal.js fill the lists first.
  if (document.readyState === "complete") setTimeout(boot, 60);
  else addEventListener("load", () => setTimeout(boot, 60), { once: true });

  function start(M) {
    const { animate, inView, stagger, scroll, spring } = M;
    root.classList.add("kit-on");
    const ease = [0.22, 1, 0.36, 1];

    /* ---------- 1. Reveal on scroll, staggered (60fps: Stagger, Reveal) ---------- */
    const seen = new WeakSet();
    function reveal(els, opts = {}) {
      els = els.filter((e) => e && !seen.has(e) && e.offsetParent !== null);
      if (!els.length) return;
      els.forEach((e) => seen.add(e));
      if (reduce) return;
      const { y = 16, delay = 0.06 } = opts;
      els.forEach((e) => { e.style.opacity = "0"; });
      // Watch each element (a tall parent may never be 5% visible on a phone);
      // the ones that enter together animate one after another.
      let batch = [], raf = 0;
      const flush = () => {
        const list = batch; batch = []; raf = 0;
        animate(list,
          { opacity: [0, 1], y: [y, 0] },
          { duration: 0.5, delay: stagger(delay), ease }
        ).then(() => list.forEach((e) => { e.style.transform = ""; }));
      };
      inView(els, (el) => {
        batch.push(el);
        if (!raf) raf = requestAnimationFrame(flush);
      }, { amount: "some", margin: "0px 0px -6% 0px" });
    }

    // One entrance only: the hero bento (or the panel title) on load. Content
    // further down (documents, calendar, contact) is visible at once, so it is
    // never blank while scrolling, printing or searching the page.
    const PUBLIC_GROUPS = [
      [".hero-sub, .week-panel, .kit-next", { y: 12, delay: 0.08 }],
    ];
    const PANEL_GROUPS = [
      [".sp-head", { y: 12 }],
    ];
    function scan() {
      (isPanel() ? PANEL_GROUPS : PUBLIC_GROUPS).forEach(([sel, o]) => reveal($$(sel), o));
    }

    /* ---------- 2. Kinetic titles: words rise in, one after another ---------- */
    function kinetic(h) {
      if (!h || h.dataset.kit || reduce) return;
      h.dataset.kit = "1";
      const text = h.textContent.trim();
      if (!text || h.children.length) return;
      h.setAttribute("aria-label", text);
      h.innerHTML = text.split(/(\s+)/).map((w) => /^\s+$/.test(w) ? w
        : `<span class="kit-w" aria-hidden="true"><span class="kit-wi">${w.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}</span></span>`).join("");
      animate($$(".kit-wi", h), { y: ["100%", "0%"], opacity: [0, 1] },
        { duration: 0.6, delay: stagger(0.06, { startDelay: 0.05 }), ease });
    }

    /* ---------- 3. Count-ups for numbers (60fps: Counter, Ticker) ---------- */
    function countUp(el) {
      if (!el || el.dataset.kitCount || reduce) return;
      const m = el.textContent.match(/^(\D*?)(\d{1,4})(\D.*)?$/s);
      if (!m) return;
      el.dataset.kitCount = "1";
      const to = +m[2], pre = m[1], post = m[3] || "";
      inView(el, () => {
        animate(0, to, { duration: 1.1, ease, onUpdate: (v) => { el.textContent = pre + Math.round(v) + post; } });
      });
    }

    /* ---------- 5. Press feedback on every button (60fps: Tap, Spring Physics) ---------- */
    if (!reduce) {
      document.addEventListener("pointerdown", (e) => {
        const b = e.target.closest(".btn, .chip-link, .fchip, .seg button, .sp-edit, .sp-more, .main-nav a, .most a, .ctile");
        if (!b) return;
        animate(b, { scale: 0.97 }, { duration: 0.1 });
        const up = () => { animate(b, { scale: 1 }, { duration: 0.15, ease }); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
        addEventListener("pointerup", up); addEventListener("pointercancel", up);
      });
    }

    /* ---------- 6. Header: shrinks on scroll + reading progress line ---------- */
    const header = $(".site-header");
    if (header) {
      const bar = document.createElement("div");
      bar.className = "kit-progress";
      bar.setAttribute("aria-hidden", "true");
      document.body.appendChild(bar);
      if (!reduce) scroll(animate(bar, { scaleX: [0, 1] }, { ease: "linear" }));
      const onScroll = () => root.classList.toggle("kit-scrolled", scrollY > 40);
      addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    /* ---------- 7. "Next up" tile with a live countdown (from the real calendar data) ---------- */
    function nextUp() {
      const P = window.__PORTAL__;
      if (!P || !Array.isArray(P.events) || $(".kit-next")) return;
      const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const list = P.events.map((e, i) => { const [y, m, d] = e[0].split("-").map(Number); return { i, d: new Date(y, m - 1, d), title: e[2], detail: e[3] }; })
        .filter((e) => e.d >= today).sort((a, b) => a.d - b.d || a.i - b.i);
      const ev = list[0];
      if (!ev) return;
      const days = Math.round((ev.d - today) / 864e5);
      const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const when = days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
      const a = document.createElement("a");
      a.className = "kit-next";
      a.href = `#ev-${ev.i}`;
      const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
      a.innerHTML = `<span class="kit-next-k">Next up</span>
        <span class="kit-next-n" aria-hidden="true"><span class="kit-next-num">${days}</span><span class="kit-next-u">${days === 1 ? "day" : "days"}</span></span>
        <span class="kit-next-t">${esc(ev.title)}</span>
        <span class="kit-next-d">${when} · ${DOW[ev.d.getDay()]}, ${MON[ev.d.getMonth()]} ${ev.d.getDate()}</span>
        <span class="kit-next-go" aria-hidden="true">→</span>`;
      a.setAttribute("aria-label", `Next up: ${ev.title}, ${when.toLowerCase()}, ${DOW[ev.d.getDay()]} ${MON[ev.d.getMonth()]} ${ev.d.getDate()}`);
      // Open the calendar list and jump to the event, like the week panel does.
      const target = $(".hero-grid");
      if (!target) return;
      target.insertBefore(a, $(".week-panel", target) || null);
      const num = $(".kit-next-num", a);
      if (!reduce && days > 0) animate(Math.min(days + 30, 99), days, { duration: 1.6, ease, onUpdate: (v) => { num.textContent = Math.round(v); } });
    }

    /* ---------- 8. Spotlight search (⌘K or "/"): the real search, lifted over the page ---------- */
    function searchPalette() {
      const actions = $(".bar-actions");
      if (!actions || $(".kit-k")) return;
      // On Calendar and Documents the search box is on a hidden part of the page: the button opens it on Home.
      const found = $("#site-search");
      const form = found && found.offsetParent !== null ? found : null;
      const base = (location.pathname.match(/^\/s\/[^/]+/) || [""])[0];
      const btn = document.createElement(form ? "button" : "a");
      btn.className = "kit-k";
      if (form) btn.type = "button"; else btn.href = `${base}/#search`;
      btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><span>Search</span><kbd aria-hidden="true">${/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"} K</kbd>`;
      btn.setAttribute("aria-label", "Search forms, events and policies");
      actions.insertBefore(btn, actions.firstChild);
      if (!form) return;
      const scrim = document.createElement("div");
      scrim.className = "kit-scrim";
      scrim.hidden = true;
      document.body.appendChild(scrim);
      const input = $("#q", form);
      let open = false;
      const show = () => {
        if (open) return; open = true;
        const r = form.getBoundingClientRect();
        root.classList.add("kit-palette");
        scrim.hidden = false;
        const r2 = form.getBoundingClientRect();
        if (!reduce) {
          animate(scrim, { opacity: [0, 1] }, { duration: 0.25 });
          animate(form, { x: [r.left - r2.left, 0], y: [r.top - r2.top, 0], scale: [r.width / r2.width, 1] }, { type: spring, stiffness: 260, damping: 26 });
        }
        input.focus();
      };
      const hide = () => {
        if (!open) return; open = false;
        root.classList.remove("kit-palette");
        scrim.hidden = true;
        form.style.transform = "";
        btn.focus();
      };
      btn.addEventListener("click", show);
      scrim.addEventListener("click", hide);
      addEventListener("keydown", (e) => {
        const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName);
        if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); open ? hide() : show(); }
        else if (e.key === "Escape" && open) hide();
      });
      form.addEventListener("click", (e) => { if (open && e.target.closest("#q-results a")) hide(); });
      if (location.hash === "#search") setTimeout(show, 300);
    }

    /* ---------- 9. Dock with magnification: the section links at the bottom, at thumb height ---------- */
    function dock() {
      const nav = $(".main-nav");
      if (!nav || nav.dataset.kitDock || !finePointer || reduce) return;
      nav.dataset.kitDock = "1";
      const items = $$("a", nav);
      nav.addEventListener("pointermove", (e) => {
        items.forEach((a) => {
          const r = a.getBoundingClientRect();
          const d = Math.abs(e.clientX - (r.left + r.width / 2));
          const s = 1 + Math.max(0, 1 - d / 160) * 0.28;
          animate(a, { scale: s, y: -(s - 1) * 26 }, { type: spring, stiffness: 400, damping: 24 });
        });
      });
      nav.addEventListener("pointerleave", () => animate(items, { scale: 1, y: 0 }, { type: spring, stiffness: 300, damping: 20 }));
    }

    /* ---------- 10. Panels: sliding pill under the current section ---------- */
    function panelPill() {
      // The pill lives in the box that holds the sections (.sp-card), which scrolls on its own.
      const side = $(".sp-side .sp-card") || $(".sp-side");
      if (!side) return;
      let pill = $(".kit-pill", side);
      if (!pill) { pill = document.createElement("span"); pill.className = "kit-pill"; pill.setAttribute("aria-hidden", "true"); side.appendChild(pill); }
      const place = (animateIt) => {
        const a = $('.sp-group a[aria-current="page"]', side);
        pill.style.opacity = "0";
        if (!a || !a.offsetParent) return;
        const rs = side.getBoundingClientRect(), ra = a.getBoundingClientRect();
        const to = { top: ra.top - rs.top + side.scrollTop, left: ra.left - rs.left, width: ra.width, height: ra.height };
        let prev = null;
        try { prev = JSON.parse(sessionStorage.getItem("kit-pill") || "null"); sessionStorage.setItem("kit-pill", JSON.stringify(to)); } catch {}
        if (!animateIt || !prev || reduce || prev.top === to.top) return;
        // Slide a copy from the previous section to this one, under the link's
        // own pill, then hide it: the link stays readable even if this fails.
        Object.assign(pill.style, { top: to.top + "px", left: to.left + "px", width: to.width + "px", height: to.height + "px", opacity: "1" });
        a.style.background = "transparent";
        const done = () => { a.style.background = ""; pill.style.opacity = "0"; };
        try {
          animate(pill, { y: [prev.top - to.top, 0], scaleY: [1.25, 1] }, { type: spring, stiffness: 320, damping: 26 }).then(done, done);
        } catch { done(); }
        setTimeout(done, 900);
      };
      place(true);
      new MutationObserver(() => place(true)).observe(side, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
      addEventListener("resize", () => place(false));
    }

    /* ---------- Wire it all, and keep watching for content that arrives later ---------- */
    function decorate() {
      if (isPanel()) {
        kinetic($(".sp-head h1"));
      } else {
        kinetic($("#hero-title") || $(".page-hero h1") || $(".hb-head h1"));
        $$(".site-footer h2, #contact-title").forEach((h) => h.classList.add("kit-big"));
        $$(".cat-top .caption").forEach(countUp);
        countUp($("#docs-intro"));
        dock();
      }
      scan();
    }
    if (!isPanel()) { nextUp(); searchPalette(); }
    if (isPanel()) panelPill();
    decorate();
    let t;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(decorate, 50); })
      .observe(document.body, { childList: true, subtree: true });
  }
})();
