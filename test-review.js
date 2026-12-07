/* Test Review page: checks the video, uploads it to the website in 4 MB pieces, then sends the rider to Stripe to pay. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var CHUNK = 4 * 1024 * 1024, MAX_SECS = 10.5 * 60, MAX_BYTES = 2 * 1024 * 1024 * 1024;
  var region = 'gbp';
  try { if (/^(America|US|Pacific\/Honolulu)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '')) region = 'usd'; } catch (e) {}
  var price = region === 'usd' ? '$55' : '£40';
  document.querySelectorAll('[data-tr-price]').forEach(function (el) { el.textContent = price; });

  var q = new URLSearchParams(location.search);
  if (q.get('paid') && q.get('session_id')) {
    document.body.classList.add('tr-paid');
    fetch('/api/test-review?a=paid&session_id=' + encodeURIComponent(q.get('session_id'))).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.name) $('tr-done-t').textContent = 'Thank you, ' + j.name + '. Your test is with Joe. He will send your recorded review within 5 working days, and we have emailed a confirmation to ' + j.email + '.';
    }).catch(function () {});
    setTimeout(function () { var s = $('start'); if (s) s.scrollIntoView(); }, 50);
    return;
  }
  if (!$('tr-form')) return;

  var video = null, duration = 0, sheet = null;
  function setBox(box, ok, title, sub) { box.classList.toggle('ok', ok === true); box.classList.toggle('bad', ok === false); box.querySelector('b').textContent = title; box.querySelector('small').textContent = sub; }
  function mb(n) { return n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB'; }
  function mins(s) { var m = Math.floor(s / 60), x = Math.round(s % 60); return m + ':' + (x < 10 ? '0' : '') + x; }

  $('tr-video').addEventListener('change', function () {
    var f = this.files[0]; video = null; duration = 0;
    if (!f) { setBox($('tr-vbox'), null, 'Choose your video', 'Up to 10 minutes'); return; }
    if (f.size > MAX_BYTES) { setBox($('tr-vbox'), false, 'That video is too large', 'Please choose a file under 2 GB'); return; }
    setBox($('tr-vbox'), null, f.name, 'Checking the length...');
    var v = document.createElement('video'), url = URL.createObjectURL(f), done = false;
    v.preload = 'metadata'; v.muted = true;
    function finish(secs) {
      if (done) return; done = true; URL.revokeObjectURL(url);
      if (secs && secs > MAX_SECS) { setBox($('tr-vbox'), false, 'That video is ' + mins(secs) + ' long', 'Tests up to 10 minutes only. Please trim it and try again.'); return; }
      video = f; duration = secs || 0;
      setBox($('tr-vbox'), true, f.name, (secs ? mins(secs) + ' · ' : '') + mb(f.size) + ' · tap to change');
    }
    v.onloadedmetadata = function () { finish(isFinite(v.duration) ? v.duration : 0); };
    v.onerror = function () { finish(0); }; // some phone formats cannot be previewed here, but still upload fine
    setTimeout(function () { finish(0); }, 8000);
    v.src = url;
  });
  $('tr-sheet').addEventListener('change', function () {
    var f = this.files[0]; sheet = null;
    if (!f) { setBox($('tr-sbox'), null, 'Add a photo of your score sheet', "Joe will talk through the judge's comments"); return; }
    if (f.size > 25e6) { setBox($('tr-sbox'), false, 'That file is too large', 'Please choose a photo under 25 MB'); return; }
    sheet = f; setBox($('tr-sbox'), true, f.name, mb(f.size) + ' · tap to change');
  });

  function sendPart(id, k, f, file, n, tries) {
    var blob = file.slice(n * CHUNK, Math.min(file.size, (n + 1) * CHUNK));
    return fetch('/api/test-review?a=part&id=' + id + '&k=' + k + '&f=' + f + '&n=' + n, { method: 'POST', body: blob, headers: { 'Content-Type': 'application/octet-stream' } })
      .then(function (r) { if (!r.ok) throw new Error('part'); })
      .catch(function (e) { if (tries < 4) return new Promise(function (res) { setTimeout(res, 1500 * (tries + 1)); }).then(function () { return sendPart(id, k, f, file, n, tries + 1); }); throw e; });
  }
  function upload(id, k, f, file, onPart) {
    var parts = Math.ceil(file.size / CHUNK), next = 0;
    function worker() { if (next >= parts) return Promise.resolve(); var n = next++; return sendPart(id, k, f, file, n, 0).then(function () { onPart(); return worker(); }); }
    return Promise.all([worker(), worker(), worker()]);
  }
  var busy = false;
  window.addEventListener('beforeunload', function (e) { if (busy) { e.preventDefault(); e.returnValue = ''; } });

  $('tr-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('tr-err'); err.textContent = '';
    var d = { name: $('tr-name').value.trim(), email: $('tr-email').value.trim(), phone: $('tr-phone').value.trim(), country: $('tr-country').value.trim(),
      test: $('tr-test').value.trim(), horse: $('tr-horse').value.trim(), notes: $('tr-notes').value.trim(), consent: $('tr-consent').checked, region: region };
    if (!d.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { err.textContent = 'Please add your name and a valid email address.'; return; }
    if (!d.test) { err.textContent = 'Please tell us which test it is.'; return; }
    if (!video) { err.textContent = 'Please choose your test video.'; return; }
    if (!d.consent) { err.textContent = 'Please tick the box to agree to the Privacy Policy.'; return; }
    d.video = { size: video.size, type: video.type, name: video.name, duration: duration };
    if (sheet) d.sheet = { size: sheet.size, type: sheet.type, name: sheet.name };
    var btn = $('tr-go'); btn.disabled = true; busy = true;
    $('tr-prog').classList.add('on'); $('tr-prog-t').textContent = 'Starting upload...';
    var total = Math.ceil(video.size / CHUNK) + (sheet ? Math.ceil(sheet.size / CHUNK) : 0), sent = 0;
    function tick() { sent++; var pc = Math.round(sent / total * 100); $('tr-bar').style.width = pc + '%'; $('tr-prog-t').textContent = 'Uploading your video... ' + pc + '%'; }
    var id, k;
    fetch('/api/test-review?a=create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'create'); return j; }); })
      .then(function (j) { id = j.id; k = j.k; return upload(id, k, 'video', video, tick); })
      .then(function () { return sheet ? upload(id, k, 'sheet', sheet, tick) : null; })
      .then(function () { $('tr-prog-t').textContent = 'Upload complete. Taking you to payment...'; return pay(id, k); })
      .catch(function (x) {
        busy = false; btn.disabled = false; $('tr-prog').classList.remove('on');
        err.textContent = x && x.message === 'length' ? 'Tests up to 10 minutes only. Please trim your video.' : 'The upload did not finish. Please check your signal and try again, or WhatsApp Joe on +44 7771 365693.';
      });
  });
  function pay(id, k) {
    return fetch('/api/test-review?a=done', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: id, k: k }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.url) throw new Error('pay'); busy = false; location.href = j.url; });
  }

  // Came back from Stripe without paying: the video is still saved for 3 days
  if (q.get('cancelled') && q.get('id') && q.get('k')) {
    var b = $('tr-go'); b.textContent = 'Your video is saved. Pay ' + price + ' to send it to Joe';
    $('tr-form').querySelectorAll('.tr-box, .tr-consent, .tr-note').forEach(function (el) { el.style.display = 'none'; });
    $('tr-form').onsubmit = null;
    var clone = b.cloneNode(true); b.parentNode.replaceChild(clone, b);
    clone.addEventListener('click', function (e) { e.preventDefault(); clone.disabled = true; pay(q.get('id'), q.get('k')).catch(function () { clone.disabled = false; $('tr-err').textContent = 'Could not open the payment page. Please try again.'; }); });
    setTimeout(function () { var s = $('start'); if (s) s.scrollIntoView(); }, 50);
  }
})();
