/* Joe's Test Reviews (/test-reviews): watch a rider's test, upload a screen recording, send it. Same password as the Register. */
(function () {
  var KEY = 'bd-admin-pw', CHUNK = 4 * 1024 * 1024;
  var pw = '', all = [], sel = null, busy = false;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function saved() { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function remember(v, keep) { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); if (v) (keep ? localStorage : sessionStorage).setItem(KEY, v); } catch (e) {} }
  function uk(t) { return t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function workDaysSince(t) { var n = 0, d = new Date(t); d.setHours(0, 0, 0, 0); var now = new Date(); now.setHours(0, 0, 0, 0); while (d < now) { d.setDate(d.getDate() + 1); var w = d.getDay(); if (w && w < 6) n++; } return n; }
  function mb(n) { return n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB'; }
  function media(r, f) { return '/api/test-review-media?id=' + r.id + '&k=' + r.key + '&f=' + f; }
  var PILL = { 'To review': 'p-todo', 'Done': 'p-done', 'Awaiting payment': 'p-unpaid' };
  var LABEL = { 'To review': 'To review', 'Done': 'Sent', 'Awaiting payment': 'Not paid' };
  function pill(r) { return '<span class="br-pill ' + (PILL[r.status] || '') + '">' + esc(LABEL[r.status] || r.status) + '</span>'; }

  function api(method, body) {
    return fetch('/api/test-reviews', { method: method, headers: { 'x-admin-password': pw, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { if (r.status === 401) throw 'pw'; return r.json().then(function (j) { if (!r.ok) throw j.error || 'err'; return j; }); });
  }
  function start() {
    $('br-login-msg').textContent = 'Opening...';
    api('GET').then(function (j) {
      all = j.reviews || []; $('br-login').hidden = true; $('br-app').hidden = false;
      var h = location.hash.slice(1); if (h && all.some(function (r) { return r.id === h; })) { sel = h; var r = find(h); if (r) $('trv-f').value = r.status; }
      draw();
    }).catch(function (e) {
      if (e === 'pw') remember('');
      $('br-login').hidden = false; $('br-app').hidden = true;
      $('br-login-msg').textContent = e === 'pw' ? 'Wrong password.' : 'Could not open Test Reviews. Please try again.';
    });
  }
  function find(id) { return all.filter(function (r) { return r.id === id; })[0]; }
  function replace(r) { for (var i = 0; i < all.length; i++) if (all[i].id === r.id) { all[i] = r; return; } all.unshift(r); }

  function draw() {
    var todo = all.filter(function (r) { return r.status === 'To review'; });
    var late = todo.filter(function (r) { return workDaysSince(r.paidAt || r.created) >= 4; });
    $('trv-stats').innerHTML = [[todo.length, 'To review'], [late.length, 'Due in a day or overdue'], [all.filter(function (r) { return r.status === 'Done'; }).length, 'Sent'], [all.filter(function (r) { return r.status === 'Awaiting payment'; }).length, 'Not paid yet']]
      .map(function (s) { return '<div class="br-stat"><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('');
    var f = $('trv-f').value, list = all.filter(function (r) { return !f || r.status === f; });
    if (f === 'To review') list.sort(function (a, b) { return (a.paidAt || a.created) - (b.paidAt || b.created); });
    $('br-list').innerHTML = list.map(function (r) {
      var wd = r.status === 'To review' ? workDaysSince(r.paidAt || r.created) : -1;
      var when = r.status === 'Done' ? 'Sent ' + uk(r.sentAt) : r.status === 'To review' ? (wd >= 5 ? 'Overdue' : 'Day ' + wd + ' of 5') : 'Started ' + uk(r.created);
      return '<div class="br-row trv-row' + (r.id === sel ? ' on' : '') + '" data-id="' + r.id + '"><div><b>' + esc(r.name) + '</b><small>' + esc([r.test, r.horse].filter(Boolean).join(' · ')) + '</small></div>' +
        '<div class="r3"><small>' + uk(r.paidAt || r.created) + '</small><small class="' + (wd >= 4 ? 'stale' : '') + '">' + esc(when) + '</small></div><div style="text-align:right">' + pill(r) + '</div></div>';
    }).join('') || '<p class="br-empty">' + (f === 'To review' ? 'Nothing waiting. All caught up.' : 'Nothing here.') + '</p>';
    var mobile = window.innerWidth <= 900;
    $('br-back').hidden = !(mobile && sel);
    $('br-list').hidden = mobile && !!sel;
    $('br-detail').hidden = mobile && !sel;
    card();
  }

  function card() {
    var r = find(sel), el = $('br-card');
    if (!r) { el.innerHTML = '<p class="br-empty" style="padding:0">Select a review from the list.</p>'; return; }
    var contact = [r.email ? '<a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a>' : '', r.phone ? esc(r.phone) : '', r.country ? esc(r.country) : ''].filter(Boolean).join(' · ');
    var h = '<div class="br-head"><div><h2>' + esc(r.name) + '</h2><div class="br-contact">' + contact + '<br>' + esc([r.test, r.horse].filter(Boolean).join(' · ')) + '<br>' +
      (r.paidAt ? 'Paid ' + esc(r.paid || r.price || '') + ' on ' + uk(r.paidAt) : 'Not paid yet') + (r.sentAt ? ' · Sent ' + uk(r.sentAt) : '') + '</div></div><div class="br-head-r">' + pill(r) + '</div></div>';
    if (r.notes) h += '<div class="br-sec"><h3>What they want help with</h3><p class="br-note">' + esc(r.notes) + '</p></div>';
    h += '<div class="br-sec"><h3>Their test video</h3><video class="trv-video" controls playsinline preload="metadata" src="' + media(r, 'video') + '"></video>' +
      '<p class="br-sub" style="margin:8px 0 0;font-size:.82rem">Tap full screen, start your screen recording, then play the test and talk it through.</p>' +
      '<button type="button" class="br-btn o sm" data-dl="video" style="margin-top:10px">Download their video</button> <span class="br-sub" data-dl-msg="video" style="font-size:.82rem"></span></div>';
    if (r.sheet && r.sheet.parts) h += '<div class="br-sec trv-sheet"><h3>Score sheet</h3><a href="' + media(r, 'sheet') + '" target="_blank" rel="noopener"><img src="' + media(r, 'sheet') + '" alt="Score sheet"></a></div>';
    if (r.status === 'Awaiting payment') {
      h += '<div class="br-sec"><h3>Payment</h3><p class="br-none">The rider uploaded this but has not paid. It is deleted automatically after 3 days unless they pay. If they paid you another way, mark it as paid.</p><button class="br-btn o sm" id="trv-mp">Mark as paid</button></div>';
    } else {
      h += '<div class="br-sec"><h3>Your recorded review</h3>' +
        (r.feedback ? '<video class="trv-video" controls playsinline preload="metadata" src="' + media(r, 'feedback') + '"></video><p class="br-sub" style="margin:8px 0 0;font-size:.82rem">' + esc(r.feedback.name || 'Recording') + ' · ' + mb(r.feedback.size) + ' · <a href="#" data-dl="feedback">Download</a> <span data-dl-msg="feedback"></span></p>' : '') +
        '<div class="trv-up" id="trv-up"><input type="file" id="trv-file" accept="video/*"><b>' + (r.feedback ? 'Replace the recording' : 'Upload your screen recording') + '</b><br><small>From your Mac, iPad or phone</small></div>' +
        '<div class="trv-bar" id="trv-bar"><i></i></div><p class="br-err" id="trv-up-msg"></p></div>' +
        '<div class="br-sec"><h3>Message to the rider (optional)</h3><textarea id="trv-note" placeholder="e.g. Lovely test. Focus on the bend in your corners before the canter transitions.">' + esc(r.joeNote || '') + '</textarea>' +
        '<button class="br-btn trv-big" id="trv-send"' + (r.feedback ? '' : ' disabled') + '>' + (r.status === 'Done' ? 'Send again to ' : 'Send review to ') + esc((r.name || '').split(' ')[0]) + '</button>' +
        '<p class="br-err" id="trv-send-msg"></p>' + (r.status === 'Done' ? '<p class="br-sub" style="font-size:.82rem;margin:6px 0 0">Their private link: <a href="/feedback?id=' + r.id + '&k=' + r.key + '" target="_blank" rel="noopener">open the rider\'s page</a></p>' : '') + '</div>';
    }
    h += '<div class="br-actions" style="border-top:1px solid var(--light-grey);padding-top:14px;margin-top:20px">' +
      (r.status === 'Done' ? '<button class="br-btn o sm" id="trv-reopen">Move back to To review</button>' : '') + '<button class="br-btn del sm" id="trv-del">Delete review and videos</button></div>';
    el.innerHTML = h;

    if ($('trv-mp')) $('trv-mp').onclick = function () { if (!confirm('Mark ' + r.name + "'s review as paid? They'll be emailed a confirmation.")) return; api('POST', { action: 'mark-paid', id: r.id, paid: 'Paid separately' }).then(function (j) { replace(j.review); $('trv-f').value = 'To review'; draw(); }); };
    if ($('trv-reopen')) $('trv-reopen').onclick = function () { api('POST', { action: 'status', id: r.id, status: 'To review' }).then(function (j) { replace(j.review); draw(); }); };
    $('trv-del').onclick = function () {
      if (!confirm('Delete ' + r.name + "'s review, their video and your recording? This cannot be undone.")) return;
      api('POST', { action: 'delete', id: r.id }).then(function () { all = all.filter(function (x) { return x.id !== r.id; }); sel = null; draw(); });
    };
    el.querySelectorAll('[data-dl]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); download(r, b.dataset.dl, el.querySelector('[data-dl-msg="' + b.dataset.dl + '"]')); }; });
    if ($('trv-file')) $('trv-file').onchange = function () { var f = this.files[0]; if (f) uploadFeedback(r, f); };
    if ($('trv-send')) $('trv-send').onclick = function () {
      var b = this, msg = $('trv-send-msg');
      if (!confirm('Email ' + r.name + ' (' + r.email + ') their private link now?')) return;
      b.disabled = true; msg.textContent = 'Sending...';
      api('POST', { action: 'send', id: r.id, note: $('trv-note').value }).then(function (j) { replace(j.review); msg.textContent = ''; draw(); alert('Sent to ' + r.email); })
        .catch(function () { b.disabled = false; msg.textContent = 'Could not send. Please try again.'; });
    };
  }

  // Videos are stored in 4 MB pieces, so fetch them one by one and join them back into the original file
  function download(r, f, msg) {
    var info = r[f]; if (!info || !info.size) return;
    var parts = Math.ceil(info.size / CHUNK), pieces = [], n = 0;
    function next() {
      if (n >= parts) return Promise.resolve();
      var start = n * CHUNK, end = Math.min(info.size, start + CHUNK) - 1;
      return fetch(media(r, f), { headers: { Range: 'bytes=' + start + '-' + end } }).then(function (res) { if (!res.ok) throw 0; return res.arrayBuffer(); })
        .then(function (b) { pieces.push(b); n++; if (msg) msg.textContent = 'Downloading ' + Math.round(n / parts * 100) + '%'; return next(); });
    }
    if (msg) msg.textContent = 'Downloading...';
    next().then(function () {
      var blob = new Blob(pieces, { type: info.type || 'video/mp4' }), u = URL.createObjectURL(blob), a = document.createElement('a');
      var ext = (info.name || '').match(/\.[a-z0-9]+$/i), nm = (r.name || 'rider').replace(/[^a-z0-9]+/gi, '-') + '-' + (r.test || 'test').replace(/[^a-z0-9]+/gi, '-') + (f === 'feedback' ? '-review' : '') + (ext ? ext[0] : '.mp4');
      a.href = u; a.download = nm; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
      if (msg) msg.textContent = 'Saved';
    }).catch(function () { if (msg) msg.textContent = 'Could not download. Please try again.'; });
  }

  function uploadFeedback(r, file) {
    var msg = $('trv-up-msg'), bar = $('trv-bar'), fill = bar.querySelector('i');
    busy = true; msg.textContent = 'Starting upload...'; bar.classList.add('on'); $('trv-file').disabled = true;
    var parts = Math.ceil(file.size / CHUNK), next = 0, sent = 0;
    function part(n, tries) {
      return fetch('/api/test-review?a=part&id=' + r.id + '&f=feedback&n=' + n, { method: 'POST', headers: { 'x-admin-password': pw, 'Content-Type': 'application/octet-stream' }, body: file.slice(n * CHUNK, Math.min(file.size, (n + 1) * CHUNK)) })
        .then(function (res) { if (!res.ok) throw 0; sent++; var pc = Math.round(sent / parts * 100); fill.style.width = pc + '%'; msg.textContent = 'Uploading ' + pc + '%... keep this page open'; })
        .catch(function (e) { if (tries < 4) return new Promise(function (ok) { setTimeout(ok, 1500 * (tries + 1)); }).then(function () { return part(n, tries + 1); }); throw e; });
    }
    function worker() { if (next >= parts) return Promise.resolve(); var n = next++; return part(n, 0).then(worker); }
    api('POST', { action: 'feedback-start', id: r.id, size: file.size, type: file.type || 'video/mp4', name: file.name })
      .then(function () { return Promise.all([worker(), worker(), worker()]); })
      .then(function () { return api('POST', { action: 'feedback-done', id: r.id }); })
      .then(function (j) { busy = false; replace(j.review); draw(); })
      .catch(function () { busy = false; msg.textContent = 'The upload did not finish. Please try again.'; $('trv-file').disabled = false; bar.classList.remove('on'); });
  }

  window.addEventListener('beforeunload', function (e) { if (busy) { e.preventDefault(); e.returnValue = ''; } });
  $('br-login').addEventListener('submit', function (e) { e.preventDefault(); pw = $('br-pw').value; remember(pw, $('br-keep').checked); start(); });
  $('trv-f').addEventListener('change', function () { sel = null; draw(); });
  $('br-list').addEventListener('click', function (e) { var row = e.target.closest('.br-row'); if (!row) return; sel = row.dataset.id; try { history.replaceState(null, '', '#' + sel); } catch (x) {} draw(); if (window.innerWidth <= 900) window.scrollTo(0, $('br-app').offsetTop - 80); });
  $('br-back').addEventListener('click', function () { sel = null; draw(); });
  pw = saved();
  if (pw) { $('br-keep').checked = true; start(); }
})();
