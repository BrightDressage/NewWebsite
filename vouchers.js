/* GIFT VOUCHERS: designs, purchase form, thank-you download.
   Payment is taken by Stripe Checkout (netlify/functions/voucher-checkout.mjs).
   Every voucher is recorded on its Stripe payment, so Stripe is the record of what has been sold. */
(function () {
  var THEMES = {
    christmas: { name: 'Christmas', greeting: 'Merry Christmas' },
    birthday: { name: 'Birthday', greeting: 'Happy Birthday' },
    occasion: { name: 'Special Occasion', greeting: 'A Gift For You' }
  };
  var PRESETS = [
    { amount: 55, label: '1 Private Lesson', desc: 'One private lesson' },
    { amount: 110, label: '2 Private Lessons', desc: 'Two private lessons' },
    { amount: 165, label: '3 Private Lessons', desc: 'Three private lessons' },
    { amount: 220, label: '4 Private Lessons', desc: 'Four private lessons' },
    { amount: 495, label: '1 Week Boot Camp', desc: 'One week boot camp' }
  ];
  // Visitors in the Americas (device time zone) are offered online lessons at the US rate
  // (£75, about $95 each) and no Boot Camp. Everyone else sees the UK options above.
  var US = false;
  try { US = /^(America|US|Pacific\/Honolulu)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ''); } catch (e) {}
  if (US) PRESETS = [
    { amount: 75, usd: 95, label: '1 Online Lesson', desc: 'One online lesson' },
    { amount: 150, usd: 190, label: '2 Online Lessons', desc: 'Two online lessons' },
    { amount: 225, usd: 285, label: '3 Online Lessons', desc: 'Three online lessons' },
    { amount: 300, usd: 380, label: '4 Online Lessons', desc: 'Four online lessons' }
  ];
  var MIN = 25, MAX = 1000, CARD = 9.99, XMAS_CUTOFF = '2026-12-19';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtDate(d) { return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }

  /* The voucher itself: one design, colourway and artwork set by the occasion */
  function voucherHTML(v) {
    var th = THEMES[v.theme] ? v.theme : 'occasion', t = THEMES[th];
    return '<div class="gv gv-' + th + '"><div class="gv-band"></div>' +
      '<img src="/gift-vouchers/art-' + th + '.webp" alt="" class="gv-art">' +
      '<div class="gv-body">' +
        '<div class="gv-top"><img src="/logo-horse.png" alt="" class="gv-logo"><p class="gv-brand">BRIGHT<span>DRESSAGE</span></p></div>' +
        '<div><p class="gv-greeting">' + esc(t.greeting) + '</p>' +
        '<p class="gv-title">Gift Voucher</p>' +
        '<div class="gv-valrow"><p class="gv-value">£' + esc(v.amount) + '</p><p class="gv-desc">' + esc(v.desc) + '</p></div></div>' +
        '<div class="gv-names">' +
          '<p><span>To</span>' + esc(v.to || 'Recipient name') + '</p>' +
          '<p><span>From</span>' + esc(v.from || 'Your name') + '</p>' +
        '</div>' +
        (v.message ? '<p class="gv-message">&ldquo;' + esc(v.message) + '&rdquo;</p>' : '') +
        '<div><div class="gv-foot">' +
          '<p><span>Code</span><b>' + esc(v.code || 'BD-XXXX-XXXX') + '</b></p>' +
          '<p><span>Valid until</span><b>' + esc(v.expires || '12 months from purchase') + '</b></p>' +
        '</div>' +
        '<p class="gv-redeem">Redeem against lessons, boot camps, online coaching or clinics with Joseph Bright. Book at brightdressage.com/book or WhatsApp 07771 365693, quoting your code. Terms apply: brightdressage.com/gift-vouchers#terms</p></div>' +
      '</div></div>';
  }
  window.BDVoucher = { html: voucherHTML, themes: THEMES };

  /* PURCHASE PAGE */
  var form = document.getElementById('gv-form');
  if (US) {
    document.querySelectorAll('.gv-intro p, .gv-points li').forEach(function (el) {
      if (el.children.length) return;
      el.textContent = el.textContent.replace('lessons, boot camps, online coaching and clinics', 'online coaching and lessons').replace('private lessons, boot camps, online coaching or clinics', 'online coaching and lessons');
    });
  }
  if (form) {
    var state = { theme: 'christmas', design: 'ivory', amount: PRESETS[0].amount, desc: PRESETS[0].desc, custom: false };
    var preview = document.getElementById('gv-preview');
    var amountWrap = document.getElementById('gv-amounts');
    amountWrap.innerHTML = PRESETS.map(function (p, i) {
      return '<button type="button" class="gv-amt' + (i === 0 ? ' is-active' : '') + '" data-amt="' + p.amount + '"><b>£' + p.amount + '</b><span>' + esc(p.label) + (p.usd ? '<br>about $' + p.usd : '') + '</span></button>';
    }).join('') + '<button type="button" class="gv-amt" data-amt="custom"><b>Any amount</b><span>From £' + MIN + '</span></button>';
    var customRow = document.getElementById('gv-custom-row'), customIn = document.getElementById('gv-custom');
    function draw() {
      var f = new FormData(form);
      var bx = document.getElementById('gv-box'); if (bx) bx.src = '/gift-vouchers/box-' + state.theme + '.jpg';
      preview.innerHTML = voucherHTML({ theme: state.theme, amount: state.amount || '—', desc: state.desc, to: f.get('to'), from: f.get('from'), message: f.get('message') });
    }
    document.querySelectorAll('.gv-theme').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.gv-theme').forEach(function (x) { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', x === b); });
        state.theme = b.getAttribute('data-theme'); draw();
      });
    });
    amountWrap.addEventListener('click', function (e) {
      var b = e.target.closest('.gv-amt'); if (!b) return;
      amountWrap.querySelectorAll('.gv-amt').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      var a = b.getAttribute('data-amt');
      if (a === 'custom') { state.custom = true; customRow.hidden = false; customIn.focus(); setCustom(); }
      else { state.custom = false; customRow.hidden = true; var p = PRESETS.filter(function (x) { return String(x.amount) === a; })[0]; state.amount = p.amount; state.desc = p.desc; draw(); }
    });
    function setCustom() { var n = Math.round(Number(customIn.value)); state.amount = n || ''; state.desc = US ? 'Towards online coaching' : 'Towards lessons, boot camps or coaching'; draw(); }
    customIn.addEventListener('input', setCustom);
    form.addEventListener('input', draw);
    var posted = document.getElementById('gv-posted'), buy = document.getElementById('gv-buy'), hr = document.getElementById('gv-hour-row'), xp = document.getElementById('gv-xmas-post');
    function money(n) { return '£' + (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, ''); }
    function totals() {
      var a = Number(state.amount) || 0, t = a + (posted && posted.checked ? CARD : 0);
      if (buy && !buy.disabled) buy.textContent = a ? 'Buy Voucher · ' + money(t) : 'Buy Voucher';
      if (hr) hr.hidden = !form.querySelector('[name=send_on]').value;
      if (xp) { var today = new Date().toISOString().slice(0, 10); xp.textContent = today <= XMAS_CUTOFF ? 'For Christmas delivery, order by Saturday 19 December.' : (today <= '2026-12-25' ? 'Christmas posting has now closed, so cards will arrive after Christmas. Choose email for Christmas Day.' : ''); }
      var wa = document.getElementById('gv-wa'), f = new FormData(form);
      if (wa) wa.href = 'https://wa.me/447771365693?text=' + encodeURIComponent('Hi Joe, I\'d like to buy a ' + (THEMES[state.theme] || THEMES.occasion).name + ' gift voucher' + (a ? ' for £' + a : '') + (f.get('to') ? ' for ' + f.get('to') : '') + (posted && posted.checked ? ', with a printed card posted' : '') + ', paying by cash or bank transfer.');
    }
    form.addEventListener('input', totals); form.addEventListener('change', totals); form.addEventListener('click', function () { setTimeout(totals, 0); });
    var rr = document.getElementById('gv-recipient-row');
    var so = document.getElementById('gv-send-on'); if (so) { var d0 = new Date(); so.min = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0'); }
    form.querySelectorAll('input[name=send_to]').forEach(function (r) { r.addEventListener('change', function () { var on = form.querySelector('input[name=send_to]:checked').value === 'recipient'; rr.hidden = !on; rr.querySelector('input').required = on; }); });
    draw(); totals();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = document.getElementById('gv-error'); err.textContent = '';
      var amt = Number(state.amount);
      if (!amt || amt < MIN || amt > MAX || Math.round(amt) !== amt) { err.textContent = 'Please choose an amount between £' + MIN + ' and £' + MAX + ', in whole pounds.'; return; }
      var f = new FormData(form), ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!String(f.get('to') || '').trim()) { err.textContent = 'Please add who the voucher is for.'; return; }
      if (!ok.test(String(f.get('email') || '').trim())) { err.textContent = 'Please enter your email address, so we can send your receipt and voucher.'; return; }
      if (f.get('send_to') === 'recipient' && !ok.test(String(f.get('recipient_email') || '').trim())) { err.textContent = 'Please enter the recipient\'s email address, or choose "Email it to me".'; return; }
      var btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Taking you to secure payment...';
      fetch('/api/voucher-checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        theme: state.theme, design: state.design, amount: amt, preset: !state.custom, to: f.get('to'), from: f.get('from'), message: f.get('message'), email: String(f.get('email') || '').trim(),
        recipientEmail: f.get('send_to') === 'recipient' ? f.get('recipient_email') : '',
        sendOn: f.get('send_to') === 'recipient' ? (f.get('send_on') || '') : '',
        sendHour: f.get('send_hour') || 8,
        postedCard: !!(posted && posted.checked)
      }) }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.url) { location.href = j.url; return; }
        throw new Error(j.error || 'failed');
      }).catch(function () {
        err.textContent = 'Sorry, payment could not be started. Please try again or WhatsApp Joe on 07771 365693.';
        btn.disabled = false; totals();
      });
    });
  }

  /* THANK-YOU PAGE: fetch the paid voucher, show it, download as PDF */
  var done = document.getElementById('gv-done');
  if (done) {
    var qs = new URLSearchParams(location.search), sid = qs.get('session_id'), vcode = qs.get('code');
    var box = document.getElementById('gv-done-voucher'), msg = document.getElementById('gv-done-msg');
    if (!sid && !vcode) { msg.textContent = 'We could not find your voucher. Please check the email from Stripe, or WhatsApp Joe on 07771 365693.'; return; }
    fetch('/api/voucher?' + (vcode ? 'code=' + encodeURIComponent(vcode) : 'session_id=' + encodeURIComponent(sid))).then(function (r) { return r.json(); }).then(function (v) {
      if (!v.code) throw new Error('not paid');
      box.innerHTML = voucherHTML(v);
      var when = v.sendOn ? new Date(v.sendOn + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      msg.textContent = 'Thank you. Your voucher is ready to download.' +
        (v.emailed ? ' A copy has been emailed to you.' : '') +
        (v.recipientEmail ? (v.sendOn ? ' We\'ll email it to ' + v.recipientEmail + ' on ' + when + ' at ' + ((v.sendHour % 12) || 12) + (v.sendHour < 12 ? 'am' : 'pm') + '.' : (v.recipientEmailed ? ' It has also been emailed to ' + v.recipientEmail + '.' : '')) : '') +
        (v.postedCard ? ' Your printed card will be posted Royal Mail 1st Class' + (v.postTo ? ' to ' + v.postTo : '') + '.' : '');
      var link = location.origin + '/gift-vouchers/voucher?' + (vcode ? 'code=' + encodeURIComponent(vcode) : 'session_id=' + encodeURIComponent(sid));
      document.getElementById('gv-email').href = 'mailto:?subject=' + encodeURIComponent('A Bright Dressage gift voucher for you') + '&body=' + encodeURIComponent('You have been sent a Bright Dressage gift voucher. View and download it here: ' + link);
      document.getElementById('gv-done-actions').hidden = false;
      document.getElementById('gv-download').addEventListener('click', function () { downloadPDF(box.querySelector('.gv'), 'Bright-Dressage-Gift-Voucher-' + v.code + '-A5-card.pdf'); });
      var dl = document.getElementById('gv-download-letter'); if (dl) dl.addEventListener('click', function () { downloadLetter(v, 'Bright-Dressage-Gift-Voucher-' + v.code + '-A4-letter.pdf'); });
    }).catch(function () {
      msg.textContent = 'Your payment is being confirmed. Refresh this page in a moment, or WhatsApp Joe on 07771 365693 if your voucher does not appear.';
    });
  }

  /* PDF: renders the voucher at high resolution into an A5 landscape page */
  function downloadPDF(el, name) {
    if (!window.html2canvas || !window.jspdf) { preparePrint(); window.print(); return; }
    window.html2canvas(el, { scale: 2, backgroundColor: null, useCORS: true }).then(function (canvas) {
      var pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
      var w = 210, h = 148, ratio = canvas.height / canvas.width, iw = w, ih = w * ratio;
      if (ih > h) { ih = h; iw = h / ratio; }
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', (w - iw) / 2, (h - ih) / 2, iw, ih);
      pdf.save(name);
    });
  }
  window.BDVoucher.download = downloadPDF;

  /* A4 GIFT LETTER: the voucher plus how to use it and the key terms, on one A4 portrait page */
  function letterHTML(v) {
    return '<div class="gl">' +
      '<div class="gl-head"><div class="gl-brand"><img src="/logo-horse.png" alt="">BRIGHT<span>DRESSAGE</span></div><p>Gift Voucher</p></div>' +
      '<div class="gl-intro"><h1>Someone has given you the gift of training</h1><p>A gift for ' + esc(v.to || 'you') + (v.from ? ', from ' + esc(v.from) : '') + '. Enjoy dressage training with Grand Prix rider Joseph Bright at Cork Farm, near Canterbury in Kent, or online wherever you ride.</p></div>' +
      '<div class="gl-cut"><span class="gl-cut-note">&#9986; cut along the dotted line to keep as a card</span>' + voucherHTML(v) + '</div>' +
      '<div class="gl-cols"><div><h2>How to use your voucher</h2><ol class="gl-steps">' +
        '<li><span><b>Choose your session.</b> Lessons, boot camps, online coaching or clinics with Joe.</span></li>' +
        '<li><span><b>Book in advance</b> at brightdressage.com/book or WhatsApp Joe on 07771 365693.</span></li>' +
        '<li><span><b>Quote your voucher code</b> when you book. Any remaining balance stays on the voucher until it expires.</span></li>' +
      '</ol></div><div><h2>Good to know</h2><ul class="gl-terms">' +
        '<li>Valid for 12 months from the date of issue. Lessons must be booked and taken before the expiry date.</li>' +
        '<li>Non-refundable and cannot be exchanged for cash.</li>' +
        '<li>Please give 48 hours\' notice to reschedule a booked lesson.</li>' +
        '<li>Lessons depend on weather, arena conditions, and horse and rider fitness. If we cancel, we reschedule at no penalty.</li>' +
        '<li>Treat it like cash. Full terms at brightdressage.com/gift-vouchers</li>' +
      '</ul></div></div>' +
      '<div class="gl-foot"><span>Bright Dressage &middot; Cork Farm, Long Hill, Old Wives Lees, Canterbury, Kent CT4 8BN</span><span>brightdressage.com</span></div>' +
    '</div>';
  }
  function downloadLetter(v, name) {
    var holder = document.createElement('div'); holder.className = 'gl-holder'; holder.innerHTML = letterHTML(v);
    document.body.appendChild(holder);
    var el = holder.firstChild, imgs = [].slice.call(el.querySelectorAll('img'));
    Promise.all(imgs.map(function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); })).then(function () {
      if (!window.html2canvas || !window.jspdf) { holder.remove(); return; }
      return window.html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true }).then(function (canvas) {
        var pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
        pdf.save(name); holder.remove();
      });
    });
  }
  window.BDVoucher.letter = letterHTML;
  window.BDVoucher.downloadLetter = downloadLetter;

  /* PRINTING: print just the voucher, one A5 landscape page (see @page in vouchers.css) */
  function preparePrint() {
    var src = document.querySelector('#gv-done-voucher .gv, #gv-preview .gv'); if (!src) return;
    var holder = document.getElementById('gv-print');
    if (!holder) { holder = document.createElement('div'); holder.id = 'gv-print'; document.body.appendChild(holder); }
    holder.innerHTML = ''; holder.appendChild(src.cloneNode(true));
  }
  window.addEventListener('beforeprint', preparePrint);
  var mq = window.matchMedia && window.matchMedia('print'); if (mq && mq.addListener) mq.addListener(function (m) { if (m.matches) preparePrint(); });
})();
