/* COOKIE CONSENT
   Shows a small bar until the visitor chooses. The choice is remembered on their device.
   To switch on Google Analytics later, put the Measurement ID (starts with G-) in GA_ID below.
   Analytics only ever loads after the visitor taps Accept. */
(function () {
  var GA_ID = 'G-GW6NLDV094';
  var KEY = 'bd-cookie-consent';

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function loadAnalytics() {
    if (!GA_ID || window.__bdGa) return;
    window.__bdGa = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { anonymize_ip: true });
  }

  var bar;
  function hide() { if (bar) bar.hidden = true; }
  function show() {
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'cookie-bar';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Cookie choices');
      bar.innerHTML =
        '<p>We use cookies to run the booking calendar and, if you agree, to see how the site is used so we can improve it. <a href="/privacy#cookies">Cookie policy</a></p>' +
        '<div class="cookie-btns">' +
        '<button type="button" data-cookie="declined">Decline</button>' +
        '<button type="button" data-cookie="accepted">Accept</button>' +
        '</div>';
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cookie]');
        if (!b) return;
        var v = b.getAttribute('data-cookie');
        set(v);
        hide();
        if (v === 'accepted') loadAnalytics();
      });
      document.body.appendChild(bar);
    }
    bar.hidden = false;
  }

  document.addEventListener('click', function (e) {
    var l = e.target.closest('[data-cookie-settings]');
    if (!l) return;
    e.preventDefault();
    show();
  });

  var choice = get();
  if (choice === 'accepted') loadAnalytics();
  else if (choice !== 'declined') show();
})();

/* VISIT COUNTER
   Counts page views and where visitors came from (Facebook, Instagram, Google and so on).
   No cookies and nothing personal is stored, so it runs whatever the cookie choice. */
(function () {
  try {
    if (!/brightdressage\.com$/.test(location.hostname)) return;
    if (/^\/(register|vouchers-admin|stats|test-reviews|feedback)/.test(location.pathname)) return;
    var q = new URLSearchParams(location.search);
    var land = { r: document.referrer || '', u: q.get('utm_source') || '', c: q.get('utm_campaign') || '', f: q.get('fbclid') ? 1 : 0, g: q.get('gclid') ? 1 : 0 };
    // Remember how this visit started, so a later Book click is credited to the right post
    try { if (!sessionStorage.getItem('bd-land') || land.u) sessionStorage.setItem('bd-land', JSON.stringify(land)); } catch (e) {}
    window.bdTrack = function (kind, what) {
      try {
        var l = land; try { l = JSON.parse(sessionStorage.getItem('bd-land')) || land; } catch (e) {}
        var b = JSON.stringify({ p: location.pathname, k: kind, e: what, r: l.r, u: l.u, c: l.c, f: l.f, g: l.g });
        if (navigator.sendBeacon) navigator.sendBeacon('/api/track', new Blob([b], { type: 'text/plain' }));
        else fetch('/api/track', { method: 'POST', body: b, keepalive: true });
      } catch (e) {}
    };
    var body = JSON.stringify({ p: location.pathname, r: document.referrer || '', u: q.get('utm_source') || '', c: q.get('utm_campaign') || '', f: q.get('fbclid') ? 1 : 0, g: q.get('gclid') ? 1 : 0 });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/track', new Blob([body], { type: 'text/plain' }));
    else fetch('/api/track', { method: 'POST', body: body, keepalive: true });
  } catch (e) {}
})();


/* COPY PROTECTION
   Turns off right-click, image dragging and text selection on public pages.
   Forms still work normally. Admin pages (Register, vouchers, stats) are left alone. */
(function () {
  if (/^\/(register|vouchers-admin|stats|test-reviews|feedback)/.test(location.pathname)) return;
  var css = document.createElement('style');
  css.textContent = 'body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    'input,textarea,select,[contenteditable]{-webkit-user-select:text;user-select:text}' +
    'img{-webkit-user-drag:none;user-drag:none}';
  document.head.appendChild(css);
  function editable(t) { return t && t.closest && t.closest('input,textarea,select,[contenteditable]'); }
  document.addEventListener('contextmenu', function (e) { if (!editable(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', function (e) { if (e.target && e.target.tagName === 'IMG') e.preventDefault(); });
  document.addEventListener('copy', function (e) { if (!editable(e.target)) e.preventDefault(); });
})();

/* REGION LINKS: US and Canadian visitors only see the USA coaching link, European visitors only the Europe link,
   everyone else neither. (A Netlify edge function also keeps each page to its own region.) */
(function () {
  try {
    if (/[?&]preview=joe\b/.test(location.search)) document.cookie = 'bd_preview=1; Path=/; Max-Age=31536000; SameSite=Lax; Secure';
    if (/bd_preview=1/.test(document.cookie)) return;
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    var html = document.documentElement;
    if (!/^(America\/|US\/|Canada\/|Pacific\/Honolulu)/.test(tz)) html.classList.add('no-usa-link');
    if (!/^(Europe|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe))/.test(tz) || tz === 'Europe/London') html.classList.add('no-europe-link');
  } catch (e) {}
})();