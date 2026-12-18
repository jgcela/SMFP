// Public header (step 9):
// 1. When a family is signed in, the "Family sign-in" button shows the
//    family's name and leads to "My family".
// 2. When the menu links and the buttons do not fit on one line (many links,
//    a long family name, a narrow window), the header switches to the
//    "Menu" button instead of breaking the links onto two lines.
// Who is signed in, asked once per page and shared by the header and the side menu.
window.portalMe = function (base) {
  if (!window.__portalMe) {
    window.__portalMe = fetch(base + '/api/me', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; });
  }
  return window.__portalMe;
};

(function () {
  var header = document.querySelector('.site-header');
  if (!header) return;
  var wrap = header.querySelector('.bar .wrap');
  var nav = header.querySelector('.main-nav');

  function fit() {
    if (!wrap || !nav) return;
    header.classList.remove('nav-collapsed', 'fam-compact');
    if (getComputedStyle(nav).display === 'none') return; // phones: already the Menu button
    // First try a shorter family name on the button; only then use the Menu button.
    if (!fits()) header.classList.add('fam-compact');
    if (!fits()) header.classList.add('nav-collapsed');
  }

  function fits() {
    var actions = header.querySelector('.bar-actions');
    var tooWide = wrap.scrollWidth > wrap.clientWidth + 1;
    var overlap = actions && nav.getBoundingClientRect().right > actions.getBoundingClientRect().left;
    var twoLines = Array.prototype.some.call(nav.querySelectorAll('a'), function (a) { return a.getBoundingClientRect().height > 50; });
    return !(tooWide || overlap || twoLines);
  }

  var t;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fit, 80); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  fit();

  var btns = document.querySelectorAll('.btn-family');
  if (!btns.length || !window.fetch) return;
  // Each school lives under /s/<code>/: ask that school who is signed in.
  var school = location.pathname.match(/^\/s\/[^\/]+/);
  window.portalMe(school ? school[0] : '')
    .then(function (me) {
      if (!me || !me.family) return;
      btns.forEach(function (b) {
        var label = b.querySelector('span');
        if (!label) return;
        label.textContent = me.family;
        label.className = 'fam-name';
        b.setAttribute('aria-label', 'My family: ' + me.family);
        b.setAttribute('title', me.family);
      });
      fit();
    })
    .catch(function () {});
})();

// Family portal as an app (lib/app-shell.ts):
// 1. The side menu's family card shows the signed-in family.
// 2. Home, Calendar and Documents are one page with one part shown, so a link to a
//    part that is hidden here ("#calendar", "#documents", "#cat-health"...) goes to
//    the page that shows it.
(function () {
  var side = document.querySelector('.ap-side');
  if (!side) return;
  var base = (location.pathname.match(/^\/s\/[^\/]+/) || [''])[0];
  var PAGE = { calendar: '/calendar', documents: '/documents' };

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var id = decodeURIComponent(a.getAttribute('href').slice(1));
    var el = id && document.getElementById(id);
    var key;
    if (el) {
      if (el.offsetParent !== null || el === document.body) return;
      // Hidden on this view: find the part of the portal it belongs to.
      var part = el.closest('#documents, #calendar, #top, #contact');
      key = part ? part.id : '';
    } else if (/^ev-/.test(id) && !document.querySelector('body[data-view="calendar"]')) {
      key = 'calendar'; // an event the calendar has not drawn yet
    } else return;
    e.preventDefault();
    e.stopPropagation();
    location.href = base + (PAGE[key] || '/') + (key === id ? '' : '#' + id);
  }, true); // before the page's own handlers (portal.js opens "#ev-" links in place)

  // Arriving on Calendar with an event in the address: show it, as a click on it would.
  if (/^#ev-\d+$/.test(location.hash) && document.querySelector('body[data-view="calendar"]')) {
    var go = document.createElement('a');
    go.href = location.hash;
    go.hidden = true;
    document.body.appendChild(go);
    setTimeout(function () { go.click(); go.remove(); }, 50);
  }

  var card = side.querySelector('[data-ap-fam]');
  if (!card || !window.fetch) return;
  window.portalMe(base)
    .then(function (me) {
      if (!me || !me.family) return;
      card.querySelector('b').textContent = me.family;
      card.querySelector('small').textContent = 'Signed in';
      card.setAttribute('aria-label', 'My family: ' + me.family);
    })
    .catch(function () {});
})();

// Side menu on a computer: it stops on top of the footer instead of running over it.
// While the footer is in view the menu ends where it starts (--ap-lift, used by spotlight.css);
// it tucks 32px behind the footer's rounded top so no gap shows at the corner.
(function () {
  var side = document.querySelector('.ap-side');
  var foot = document.querySelector('.site-footer');
  if (!side || !foot) return;
  var queued = false;
  function place() {
    queued = false;
    var top = foot.getBoundingClientRect().top;
    var lift = foot.offsetParent === null ? 0 : Math.max(0, window.innerHeight - top - 32);
    side.style.setProperty('--ap-lift', lift + 'px');
  }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(place); } }
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  place();
})();
