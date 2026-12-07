// BRIGHT DRESSAGE - Interactive JS

// Navbar scroll effect
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
if (window.scrollY > 60) {
navbar.style.background = 'rgba(10,10,10,0.98)';
navbar.style.borderBottom = '1px solid rgba(255,255,255,0.12)';
} else {
navbar.style.background = 'rgba(10,10,10,0.95)';
navbar.style.borderBottom = '1px solid rgba(255,255,255,0.08)';
}
});

// Smooth active nav link highlighting
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-links a');
window.addEventListener('scroll', () => {
let current = '';
sections.forEach(sec => {
if (window.scrollY >= sec.offsetTop - 100) current = sec.getAttribute('id');
});
navLinks.forEach(a => {
a.style.color = a.getAttribute('href') === '#' + current ? '#ffffff' : '';
});
});

// Hamburger mobile menu
const hamburger = document.getElementById('hamburger');
const mobileClose = document.getElementById('mobile-close');
const mobileNav = document.querySelector('.nav-links');

function openMenu() {
mobileNav.classList.add('open');
hamburger.innerHTML = '&#9776;';
document.body.style.overflow = 'hidden';
}

function closeMenu() {
mobileNav.classList.remove('open');
hamburger.innerHTML = '&#9776;';
document.body.style.overflow = '';
}

if (hamburger && mobileNav) {
hamburger.addEventListener('click', () => {
if (mobileNav.classList.contains('open')) {
closeMenu();
} else {
openMenu();
}
});
}

if (mobileClose) {
mobileClose.addEventListener('click', closeMenu);
}

document.querySelectorAll('.nav-links a').forEach(link => {
link.addEventListener('click', closeMenu);
});

// Animate elements on scroll (Intersection Observer)
const animateEls = document.querySelectorAll('.service-card, .testi-card, .pts-card, .coaching-card, .about-grid, .results-table');
const observer = new IntersectionObserver((entries) => {
entries.forEach(entry => {
if (entry.isIntersecting) {
entry.target.style.opacity = '1';
entry.target.style.transform = 'translateY(0)';
observer.unobserve(entry.target);
}
});
}, { threshold: 0.1 });

animateEls.forEach(el => {
el.style.opacity = '0';
el.style.transform = 'translateY(24px)';
el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
observer.observe(el);
});

// Stagger service cards
document.querySelectorAll('.service-card').forEach((card, i) => {
card.style.transitionDelay = (i * 0.08) + 's';
});

// Stagger points cards
document.querySelectorAll('.pts-card').forEach((card, i) => {
card.style.transitionDelay = (i * 0.05) + 's';
});

// Contact form submission handler (posts to Netlify Forms)
const form = document.querySelector('.contact-form form');
form && form.addEventListener('submit', (e) => {
e.preventDefault();
const btn = form.querySelector('.btn-submit');
const resetBtn = () => {
btn.disabled = false;
btn.textContent = 'Send Enquiry';
btn.style.background = '';
btn.style.color = '';
};
btn.disabled = true;
btn.textContent = 'Sending...';
fetch('/', {
method: 'POST',
headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
body: new URLSearchParams(new FormData(form)).toString()
}).then((res) => {
if (!res.ok) throw new Error('Request failed: ' + res.status);
btn.textContent = 'Message Sent ✓';
btn.style.background = '#2a7a2a';
btn.style.color = '#fff';
form.reset();
setTimeout(resetBtn, 4000);
}).catch(() => {
btn.textContent = 'Could Not Send, Try Again';
btn.style.background = '#8a2a2a';
btn.style.color = '#fff';
setTimeout(resetBtn, 4000);
});
});

// Animate hero stats counting up
function animateCount(el, target, duration) {
let start = 0;
const step = target / (duration / 16);
const timer = setInterval(() => {
start += step;
if (start >= target) { el.textContent = target.toLocaleString(); clearInterval(timer); return; }
el.textContent = Math.floor(start).toLocaleString();
}, 16);
}
setTimeout(() => {
const pointsEl = document.querySelector('.stat-num');
if (pointsEl && pointsEl.textContent.includes('2,922')) {
pointsEl.textContent = '0';
animateCount(pointsEl, 2922, 1800);
}
const resultsEl = document.querySelectorAll('.stat-num')[2];
if (resultsEl && resultsEl.textContent.includes('743')) {
resultsEl.textContent = '0';
animateCount(resultsEl, 743, 1600);
}
}, 600);

// INSTAGRAM FEED
(function () {
  var grid = document.getElementById('ig-grid');
  var section = document.getElementById('instagram');
  if (!grid || !section) return;
  fetch('/api/instagram')
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d.posts || !d.posts.length) return;
      d.posts.forEach(function (p) {
        var a = document.createElement('a');
        a.className = 'ig-tile'; a.href = p.link; a.target = '_blank'; a.rel = 'noopener';
        var img = document.createElement('img');
        img.src = p.image; img.alt = p.caption || 'Bright Dressage on Instagram'; img.loading = 'lazy';
        a.appendChild(img);
        if (p.video) { var v = document.createElement('span'); v.className = 'ig-play'; v.innerHTML = '&#9654;'; a.appendChild(v); }
        if (p.caption) { var c = document.createElement('span'); c.className = 'ig-caption'; c.textContent = p.caption; a.appendChild(c); }
        grid.appendChild(a);
      });
      section.hidden = false;
    })
    .catch(function () {});
})();

// SPONSORS: arrow controls for the manual scroll on mobile
(function () {
  var outer = document.querySelector('.sponsors-marquee-outer');
  var arrows = document.querySelectorAll('.sponsors-nav .sponsors-arrow');
  if (!outer || !arrows.length) return;
  function step() {
    var tile = outer.querySelector('.sponsor-tile');
    var gap = parseFloat(getComputedStyle(outer.querySelector('.sponsors-track')).columnGap) || 16;
    return tile.getBoundingClientRect().width + gap;
  }
  function update() {
    var max = outer.scrollWidth - outer.clientWidth - 2;
    arrows[0].disabled = outer.scrollLeft <= 2;
    arrows[1].disabled = outer.scrollLeft >= max;
  }
  arrows.forEach(function (b) {
    b.addEventListener('click', function () {
      outer.scrollBy({ left: step() * Number(b.getAttribute('data-sponsors-dir')), behavior: 'smooth' });
    });
  });
  outer.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// ENQUIRE links: pre-select the matching option in the enquiry form
document.querySelectorAll('[data-enquire]').forEach(function (a) {
  a.addEventListener('click', function () {
    var sel = document.querySelector('select[name="service"]');
    if (!sel) return;
    Array.prototype.forEach.call(sel.options, function (o) {
      if (o.text.trim() === a.getAttribute('data-enquire')) sel.value = o.value;
    });
  });
});

// Links from other sites (e.g. brightlivery.co.uk) can pre-select a service: ?enquire=Boot%20Camp#contact
(function () {
  var wanted;
  try { wanted = new URLSearchParams(location.search).get('enquire'); } catch (e) { return; }
  var sel = document.querySelector('select[name="service"]');
  if (!wanted || !sel) return;
  Array.prototype.forEach.call(sel.options, function (o) {
    if (o.text.trim().toLowerCase() === wanted.trim().toLowerCase()) sel.value = o.value;
  });
  // Land on the form itself, just below the fixed nav, and hold it there
  // while the page finishes loading (stops as soon as the visitor scrolls)
  var form = sel.closest('form');
  if (!form) return;
  var root = document.documentElement, stop = false;
  root.style.scrollBehavior = 'auto';
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { stop = true; }, { once: true, passive: true });
  });
  function toForm() {
    if (stop) return;
    var nav = document.getElementById('navbar');
    var off = (nav ? nav.offsetHeight : 0) + 16;
    window.scrollTo(0, form.getBoundingClientRect().top + window.pageYOffset - off);
  }
  toForm();
  window.addEventListener('load', toForm);
  [300, 800, 1500, 2500].forEach(function (t) { setTimeout(toForm, t); });
  setTimeout(function () { root.style.scrollBehavior = ''; }, 2600);
})();

// REVIEWS: arrow controls for the mobile carousel
(function () {
  var grid = document.querySelector('#testimonials .testi-grid');
  var arrows = document.querySelectorAll('.testi-nav .sponsors-arrow');
  if (!grid || !arrows.length) return;
  function update() {
    arrows[0].disabled = grid.scrollLeft <= 2;
    arrows[1].disabled = grid.scrollLeft >= grid.scrollWidth - grid.clientWidth - 2;
  }
  arrows.forEach(function (b) {
    b.addEventListener('click', function () {
      var card = grid.querySelector('.testi-card');
      grid.scrollBy({ left: (card.getBoundingClientRect().width + 16) * Number(b.getAttribute('data-testi-dir')), behavior: 'smooth' });
    });
  });
  grid.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// RESULTS: latest 3 on the home page, with a button to show the rest
(function () {
  var t = document.getElementById('results-table'), b = document.getElementById('results-more');
  if (!t || !b) return;
  b.addEventListener('click', function () {
    var open = t.classList.toggle('is-short') === false;
    b.textContent = open ? 'Show fewer results' : 'Show more results';
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
})();

// SERVICES on phones: swipe carousel with arrows
(function () {
  var grid = document.querySelector('#services .svc-main');
  var arrows = document.querySelectorAll('.services-nav .sponsors-arrow');
  if (!grid || !arrows.length) return;
  function update() {
    arrows[0].disabled = grid.scrollLeft <= 2;
    arrows[1].disabled = grid.scrollLeft >= grid.scrollWidth - grid.clientWidth - 2;
  }
  arrows.forEach(function (b) {
    b.addEventListener('click', function () {
      var card = grid.querySelector('.svc-card');
      grid.scrollBy({ left: (card.getBoundingClientRect().width + 16) * Number(b.getAttribute('data-svc-dir')), behavior: 'smooth' });
    });
  });
  grid.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// SERVICES: "Also available" is open on desktop, a tap-to-open drop-down on phones
(function () {
  var d = document.getElementById('svc-also');
  if (!d) return;
  var mq = window.matchMedia('(max-width: 900px)');
  function set() { d.open = !mq.matches; }
  set();
  if (mq.addEventListener) mq.addEventListener('change', set);
})();

// Test Review price: $55 for visitors in the Americas, £40 for everyone else
(function () {
  var usd = false;
  try { usd = /^(America|US|Pacific\/Honolulu)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ''); } catch (e) {}
  document.querySelectorAll('[data-tr-price]').forEach(function (el) { el.textContent = usd ? '$55' : '£40'; });
})();
