/* Joe's Register (/register): Buyers and Clients, each with a dated activity timeline.
   Data lives in Netlify Blobs via /api/register. Same password as the voucher tracker. */
(function () {
  var KEY = 'bd-admin-pw', DAY = 864e5;
  var pw = '', kind = 'buyer', data = { buyer: null, client: null }, sel = { buyer: null, client: null }, mode = 'view';
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function saved() { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function remember(v, keep) { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); if (v) (keep ? localStorage : sessionStorage).setItem(KEY, v); } catch (e) {} }
  function today() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }); }
  function ukIso(iso) { return iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function uk(t) { return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function ago(t) { var n = Math.floor((Date.now() - t) / DAY); return n < 1 ? 'Today' : n === 1 ? 'Yesterday' : n < 30 ? n + ' days ago' : n < 365 ? Math.round(n / 30) + (Math.round(n / 30) === 1 ? ' month ago' : ' months ago') : Math.round(n / 365) + (Math.round(n / 365) === 1 ? ' year ago' : ' years ago'); }
  function k(n) { return n >= 1000 ? '£' + (Math.round(n / 100) / 10) + 'k' : '£' + n; }

  var SOURCES = ['Website enquiry', 'Instagram', 'Facebook', 'WhatsApp', 'Phone', 'Referral', 'Event', 'Other'];
  var HORSES = (window.BD_HORSES || []);
  var CONTACT = [{ k: 'name', l: 'Name', req: 1 }, { k: 'phone', l: 'Phone', t: 'tel' }, { k: 'email', l: 'Email', t: 'email' }, { k: 'location', l: 'Location' },
    { k: 'source', l: 'Found us via', t: 'select', o: SOURCES }, { k: 'status', l: 'Status', t: 'select', o: 'statuses' }];
  function priceNum(h) { return parseInt(String(h.price || '').replace(/[^0-9]/g, ''), 10) || 0; }
  function hInfo(slug) { for (var i = 0; i < HORSES.length; i++) if (HORSES[i].slug === slug) return HORSES[i]; return null; }

  var CFG = {
    buyer: {
      title: 'Buyers', sub: 'Everyone interested in buying a horse from Joe: what they want, their budget and every conversation.',
      statuses: ['New', 'Contacted', 'Viewing booked', 'Offer made', 'Bought', 'Gone cold'],
      pills: { 'New': 'p-new', 'Contacted': 'p-contacted', 'Viewing booked': 'p-viewing', 'Offer made': 'p-offer', 'Bought': 'p-bought', 'Gone cold': 'p-cold' },
      closed: ['Bought', 'Gone cold'],
      logTypes: ['Note', 'Call', 'WhatsApp', 'Email', 'Viewing', 'Offer'],
      notesLabel: 'Must haves',
      fx: [['', 'Any budget'], ['b15', 'Up to £15k'], ['b30', '£15k to £30k'], ['b60', '£30k to £60k'], ['b999', '£60k plus'], ['match', 'Matches a horse for sale'], ['due', 'Follow-up due']],
      rowSub: function (p) { return [p.type, budget(p)].filter(Boolean).join(' · '); },
      groups: [
        { g: 'contact', l: 'Contact and status', f: CONTACT },
        { g: 'wants', l: 'What they are looking for', f: [
          { k: 'type', l: 'Looking for', t: 'dl', o: ['Young horse to produce', 'Schoolmaster', 'Competition horse', 'Allrounder'] },
          { k: 'breed', l: 'Breed', ph: 'e.g. Hanoverian or KWPN' },
          { k: 'sex', l: 'Sex', t: 'select', o: ['Any', 'Gelding', 'Mare', 'Mare or gelding', 'Stallion'] },
          { k: 'age', l: 'Age (years)', t: 'pair', a: 'ageMin', b: 'ageMax' },
          { k: 'height', l: 'Height (hh)', t: 'pair', a: 'heightMin', b: 'heightMax', ph: ['16.1', '17'] },
          { k: 'level', l: 'Level', t: 'dl', o: ['Unbacked', 'Backed', 'Intro / Prelim', 'Novice', 'Elementary', 'Medium', 'Advanced Medium', 'PSG and above'] },
          { k: 'budget', l: 'Budget (£)', t: 'pair', a: 'budgetMin', b: 'budgetMax', ph: ['10000', '20000'] },
          { k: 'when', l: 'Buying', t: 'select', o: ['', 'Now', 'Next 3 months', 'Next 6 months', 'Within a year', 'Just looking'] },
          { k: 'rider', l: 'Rider', ph: 'e.g. Amateur, competing Elementary', full: 1 },
          { k: 'notes', l: 'Must haves', t: 'textarea', full: 1 }] },
        { g: 'horses', l: 'Horses they are interested in', f: [{ k: 'horses', t: 'horses', full: 1 }] },
        { g: 'next', l: 'Next follow-up', f: [{ k: 'nextOn', l: 'Date', t: 'date' }, { k: 'nextWhat', l: 'About', ph: 'e.g. Call back after the vetting' }] }
      ]
    },
    client: {
      title: 'Clients', sub: 'Everyone Joe teaches: their horse, their goals, and when he last spoke to them.',
      statuses: ['Active', 'Occasional', 'Lapsed', 'Prospect'],
      pills: { 'Active': 'p-offer', 'Occasional': 'p-contacted', 'Lapsed': 'p-cold', 'Prospect': 'p-new' },
      closed: ['Lapsed'],
      logTypes: ['Lesson', 'Note', 'Call', 'WhatsApp', 'Email', 'Clinic', 'Competition'],
      notesLabel: 'Notes',
      fx: [['', 'All clients'], ['due', 'Due a check-in'], ['liv', 'On livery'], ['tr', 'Training package or rate']],
      rowSub: function (p) { return [p.horse, p.livOn ? 'Livery' : '', p.services].filter(Boolean).join(' · '); },
      groups: [
        { g: 'contact', l: 'Contact and status', f: CONTACT },
        { g: 'about', l: 'Horse and riding', f: [
          { k: 'horse', l: 'Horse(s)', ph: 'e.g. Bertie, 9yo KWPN' },
          { k: 'services', l: 'Trains with Joe', t: 'dl', o: ['Private lessons', 'Online coaching', 'Boot camp', 'Clinics', 'Lessons and clinics'] },
          { k: 'often', l: 'How often', t: 'select', o: ['', 'Weekly', 'Fortnightly', 'Monthly', 'Occasionally'] },
          { k: 'level', l: 'Level', t: 'dl', o: ['Intro / Prelim', 'Novice', 'Elementary', 'Medium', 'Advanced Medium', 'PSG and above', 'Not competing'] },
          { k: 'goals', l: 'Goals', ph: 'e.g. Elementary debut next season', full: 1 },
          { k: 'birthday', l: 'Birthday', ph: 'e.g. 14 March' }, { t: 'blank' },
          { k: 'notes', l: 'Notes', t: 'textarea', full: 1 }] },
        { g: 'livery', l: 'Livery package', toggle: 'livOn', tl: 'On livery at Cork Farm', f: [
          { k: 'livPkg', l: 'Package', t: 'select', o: ['Full livery', 'Holiday livery', 'Short stay', 'Other'] },
          { k: 'livSince', l: 'Started', t: 'date' },
          { k: 'livPrice', l: 'Price (£)', t: 'money' }, { k: 'livPer', l: 'Charged', t: 'select', o: ['per week', 'per month'] },
          { k: 'livExtras', l: 'Extras and notes', t: 'textarea', ph: 'e.g. Clipping, rugs changed twice daily, feed supplied by owner', full: 1 }] },
        { g: 'training', l: 'Training package and lesson rate', toggle: 'trOn', tl: 'Has a training package or set rate', f: [
          { k: 'trPkg', l: 'Package', t: 'select', o: ['Pay as you go', 'Weekly lessons', 'Lesson bundle', 'Boot camp', 'Online coaching', 'Other'] },
          { k: 'trLessons', l: 'Lessons included', ph: 'e.g. 4 a month' },
          { k: 'trPrice', l: 'Package price (£)', t: 'money' }, { k: 'trPer', l: 'Charged', t: 'select', o: ['per month', 'per week', 'per bundle', 'per session'] },
          { k: 'trRate', l: 'Lesson rate (£ per lesson)', t: 'money' }, { k: 'trLength', l: 'Lesson length', t: 'select', o: ['', '30 mins', '45 mins', '60 mins'] },
          { k: 'trNotes', l: 'Notes', t: 'textarea', ph: 'e.g. Agreed rate for Hannah, includes arena hire', full: 1 }] },
        { g: 'next', l: 'Next check-in', f: [{ k: 'nextOn', l: 'Date', t: 'date' }, { k: 'nextWhat', l: 'About', ph: 'e.g. Ask about the spring clinic' }] }
      ]
    }
  };
  function C() { return CFG[kind]; }
  function split() { return kind === 'buyer'; }
  function budget(p) { return p.budgetMin && p.budgetMax ? k(p.budgetMin) + ' to ' + k(p.budgetMax) : p.budgetMax ? 'Up to ' + k(p.budgetMax) : p.budgetMin ? 'From ' + k(p.budgetMin) : ''; }
  function last(p) { return (p.log || []).reduce(function (a, l) { return l.d > a ? l.d : a; }, p.created || 0); }
  function open(p) { return CFG[p._k || kind].closed.indexOf(p.status) < 0; }
  function due(p) { if (p.nextOn) return p.nextOn <= today(); return open(p) && p.status !== 'New' && p.status !== 'Prospect' && (Date.now() - last(p)) / DAY > 30; }
  function matches(p) {
    if (kind !== 'buyer' || (!p.budgetMin && !p.budgetMax)) return [];
    var yr = new Date().getFullYear();
    return HORSES.filter(function (h) {
      if (h.status !== 'available') return false;
      var pr = priceNum(h); if (!pr) return false;
      if (p.budgetMin && pr < p.budgetMin) return false;
      if (p.budgetMax && pr > p.budgetMax) return false;
      if (p.sex && !/any/i.test(p.sex) && p.sex.toLowerCase().indexOf(String(h.sex || '').toLowerCase()) < 0) return false;
      var age = h.born ? yr - h.born : null;
      if (age != null && p.ageMin && age < p.ageMin) return false;
      if (age != null && p.ageMax && age > p.ageMax) return false;
      var hh = parseFloat(h.height);
      if (hh && p.heightMin && hh < p.heightMin) return false;
      if (hh && p.heightMax && hh > p.heightMax) return false;
      return true;
    });
  }
  function pill(p) { return '<span class="br-pill ' + (C().pills[p.status] || '') + '">' + esc(p.status) + '</span>'; }
  function people() { return data[kind] || []; }
  function current() { var id = sel[kind]; return people().filter(function (p) { return p.id === id; })[0]; }

  function api(method, body, k2) {
    return fetch('/api/register?kind=' + (k2 || kind), { method: method, headers: { 'x-admin-password': pw, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { if (r.status === 401) throw 'pw'; if (!r.ok) throw 'err'; return r.json(); });
  }
  function load(k2) {
    return api('GET', null, k2).then(function (j) { data[k2] = j.people || []; });
  }
  function start() {
    $('br-login-msg').textContent = 'Opening...';
    Promise.all([load('buyer'), load('client')]).then(function () {
      $('br-login').hidden = true; $('br-app').hidden = false; draw();
    }).catch(function (e) {
      if (e === 'pw') remember('');
      $('br-login').hidden = false; $('br-app').hidden = true;
      $('br-login-msg').textContent = e === 'pw' ? 'Wrong password.' : 'Could not open the register. Please try again.';
    });
  }

  function setKind(k2) {
    kind = k2; mode = 'view'; sel.buyer = sel.client = null;
    try { history.replaceState(null, '', k2 === 'client' ? '#clients' : '#buyers'); } catch (e) {}
    $('br-q').value = '';
    $('br-fs').innerHTML = '<option value="">All statuses</option>' + C().statuses.map(function (s) { return '<option>' + s + '</option>'; }).join('');
    $('br-fx').innerHTML = C().fx.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('');
    $('br-new').textContent = '+ Add ' + (kind === 'buyer' ? 'buyer' : 'client');
    $('br-q').placeholder = kind === 'buyer' ? 'Search name, phone, email or notes' : 'Search name, horse, phone or notes';
    draw();
  }

  function filtered() {
    var q = $('br-q').value.toLowerCase(), fs = $('br-fs').value, fx = $('br-fx').value;
    return people().filter(function (p) {
      if (q) { var hay = [p.name, p.phone, p.email, p.location, p.horse, p.type, p.breed, p.notes, p.goals].concat((p.log || []).map(function (l) { return l.p; })).join(' ').toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      if (fs && p.status !== fs) return false;
      if (fx === 'due') return due(p);
      if (fx === 'liv') return !!p.livOn;
      if (fx === 'tr') return !!p.trOn;
      if (fx === 'match') return open(p) && matches(p).length > 0;
      if (fx && fx[0] === 'b') {
        var c = { b15: [0, 15000], b30: [15000, 30000], b60: [30000, 60000], b999: [60000, 1e9] }[fx];
        var lo = p.budgetMin || 0, hi = p.budgetMax || p.budgetMin || 0;
        if (!hi || hi < c[0] || lo > c[1]) return false;
      }
      return true;
    }).sort(function (a, b) { var da = due(a), db = due(b); if (da !== db) return da ? -1 : 1; return last(b) - last(a); });
  }

  function draw() {
    document.querySelectorAll('.br-toggle button').forEach(function (b) { b.classList.toggle('on', b.dataset.k === kind); b.setAttribute('aria-selected', b.dataset.k === kind); });
    $('n-buyer').textContent = data.buyer ? '(' + data.buyer.length + ')' : '';
    $('n-client').textContent = data.client ? '(' + data.client.length + ')' : '';
    $('br-sub').textContent = C().sub;
    var all = people();
    var stats = kind === 'buyer'
      ? [[all.length, 'Buyers on file'], [all.filter(open).length, 'Actively looking'], [all.filter(function (p) { return open(p) && matches(p).length; }).length, 'Match a horse for sale'], [all.filter(due).length, 'Follow-ups due']]
      : [[all.length, 'Clients on file'], [all.filter(function (p) { return p.status === 'Active'; }).length, 'Active'], [all.filter(due).length, 'Due a check-in'], [all.filter(function (p) { return p.status === 'Lapsed'; }).length, 'Lapsed']];
    $('br-stats').innerHTML = stats.map(function (s) { return '<div class="br-stat"><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('');
    var list = filtered();
    $('br-list').innerHTML = list.map(function (p) {
      var l = last(p), d = due(p);
      return '<div class="br-row' + (p.id === sel[kind] && mode !== 'new' ? ' on' : '') + '" data-id="' + esc(p.id) + '"><div><b>' + esc(p.name) + '</b><small>' + esc(C().rowSub(p) || p.location || '') + '</small></div>' +
        '<div class="r3"><small>' + (d && p.nextOn ? 'Follow up due' : 'Last contact') + '</small><small class="' + (d ? 'stale' : '') + '">' + (d && p.nextOn ? ukIso(p.nextOn) : ago(l)) + '</small></div>' +
        '<div style="text-align:right">' + pill(p) + '</div></div>';
    }).join('') || '<p class="br-empty">' + (all.length ? 'Nobody matches.' : 'No ' + (kind === 'buyer' ? 'buyers' : 'clients') + ' yet. Click + Add to start.') + '</p>';
    if (split() && !current() && list.length && mode === 'view') { sel[kind] = list[0].id; return draw(); }
    var detail = mode === 'new' || !!current();
    $('br-grid').classList.toggle('split', split());
    $('br-top').hidden = !split() && detail;
    $('br-list').hidden = !split() && detail;
    $('br-detail').hidden = !split() && !detail;
    $('br-back').hidden = split();
    $('br-back-l').textContent = 'All clients';
    if (!detail) { $('br-card').innerHTML = '<p class="br-empty" style="padding:0">Nobody here yet. Click + Add to start.</p>'; return; }
    if (mode === 'new' || mode === 'edit') form(mode === 'edit' ? current() : null); else card();
  }

  function card() {
    var p = current(), el = $('br-card');
    if (!p) { el.innerHTML = '<p class="br-empty" style="padding:0">Select someone from the list, or add someone new.</p>'; return; }
    var log = (p.log || []).slice().sort(function (a, b) { return b.d - a.d; });
    var contact = [p.phone ? '<a href="tel:' + esc(p.phone.replace(/\s/g, '')) + '">' + esc(p.phone) + '</a>' : '', p.phone ? '<a href="https://wa.me/' + esc(p.phone.replace(/[^0-9]/g, '').replace(/^0/, '44')) + '" target="_blank" rel="noopener">WhatsApp</a>' : '', p.email ? '<a href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a>' : ''].filter(Boolean).join(' · ');
    var tel = (p.phone || '').replace(/[^0-9+]/g, ''), wa = tel.replace(/^\+/, '').replace(/^0/, '44');
    var quick = (tel || p.email) ? '<div class="br-quick">' + (tel ? '<a class="br-btn" href="tel:' + esc(tel) + '">Call</a><a class="br-btn" href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + (p.email ? '<a class="br-btn o" href="mailto:' + esc(p.email) + '">Email</a>' : '') + '</div>' : '';
    var where = [p.location, p.source ? 'Found us via ' + p.source : '', 'Added ' + uk(p.created)].filter(Boolean).map(esc).join(' · ');
    var m = matches(p);
    var nx = p.nextOn ? '<div class="br-next' + (p.nextOn <= today() ? ' due' : '') + '"><b>' + (p.nextOn <= today() ? 'Follow-up due: ' : 'Next follow-up: ') + '</b>' + ukIso(p.nextOn) + (p.nextWhat ? ' · ' + esc(p.nextWhat) : '') + '</div>'
      : (due(p) ? '<div class="br-next due"><b>No contact for over 30 days.</b> Worth a quick message.</div>' : '');
    var body = '';
    if (kind === 'buyer') {
      body += sec('wants', 'What they are looking for', kvs([['Looking for', p.type], ['Breed', p.breed], ['Sex', p.sex], ['Age', range(p.ageMin, p.ageMax, ' years')], ['Height', range(p.heightMin, p.heightMax, 'hh')], ['Level', p.level], ['Budget', budget(p)], ['Buying', p.when], ['Rider', p.rider]]) +
        note('Must haves', p.notes) +
        (m.length ? '<div class="br-match"><b>Possible match:</b> ' + m.map(function (h) { return '<a href="/sales/' + esc(h.slug) + '" target="_blank" rel="noopener">' + esc(h.name) + '</a>, ' + esc([h.born ? (new Date().getFullYear() - h.born) + 'yo' : '', h.colour, h.studbook, h.sex].filter(Boolean).join(' ').toLowerCase()) + ', ' + esc(h.height || '') + ', ' + esc(h.price || ''); }).join('<br>') + '</div>' : ''));
      body += sec('horses', 'Horses they are interested in', (p.horses || []).length ? p.horses.map(function (h) {
        var hi = hInfo(h.slug), img = hi && hi.photos && hi.photos[0] ? hi.photos[0].src : '';
        return '<div class="br-horse">' + (img ? '<img src="' + esc(img) + '" alt="">' : '') + '<div><b>' + esc(h.name || (hi && hi.name)) + '</b><small>' + esc(h.note || '') + (hi && hi.status !== 'available' ? ' · ' + esc(hi.status.replace('-', ' ')) : '') + '</small></div>' + (hi ? '<a class="br-btn o sm" href="/sales/' + esc(h.slug) + '" target="_blank" rel="noopener">Open</a>' : '') + '</div>';
      }).join('') : '<p class="br-none">None linked yet.</p>');
    } else {
      var mo = monthly(p);
      if (mo) body += '<div class="br-value"><span>Roughly per month</span><b>' + money(mo) + '</b><small>' + [p.livOn && p.livPrice ? 'livery' : '', p.trOn && p.trPrice && /week|month/.test(p.trPer || '') ? 'training package' : ''].filter(Boolean).join(' + ') + '</small></div>';
      body += sec('about', 'Horse and riding', kvs([['Horse(s)', p.horse], ['Trains with Joe', p.services], ['How often', p.often], ['Level', p.level], ['Birthday', p.birthday], ['Goals', p.goals]]) + note('Notes', p.notes));
      body += sec('livery', 'Livery package', p.livOn ? kvs([['Package', p.livPkg], ['Price', p.livPrice ? money(p.livPrice) + ' ' + (p.livPer || '') : ''], ['Started', ukIso(p.livSince)]]) + note('Extras', p.livExtras) : '<p class="br-none">Not on livery. Click Edit to switch it on.</p>', !p.livOn);
      body += sec('training', 'Training package and lesson rate', p.trOn ? kvs([['Package', p.trPkg], ['Lessons included', p.trLessons], ['Package price', p.trPrice ? money(p.trPrice) + ' ' + (p.trPer || '') : ''], ['Lesson rate', p.trRate ? money(p.trRate) + ' per lesson' : ''], ['Lesson length', p.trLength], ['Lessons logged, last 30 days', String(lessons30(p))]]) + note('Notes', p.trNotes) : '<p class="br-none">No package or rate set. Click Edit to add one.</p>', !p.trOn);
    }
    $('br-card').innerHTML =
      '<div class="br-head"><div><h2>' + esc(p.name) + '</h2><div class="br-contact">' + ([p.phone ? esc(p.phone) : '', p.email ? '<a href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a>' : ''].filter(Boolean).join(' · ') || '') + (p.phone || p.email ? '<br>' : '') + where + '</div></div><div class="br-head-r">' + pill(p) + '<button type="button" class="br-btn o sm" data-edit="">Edit all</button></div></div>' + quick + nx +
      '<div class="br-sec br-add-sec"><h3>Add activity</h3><form class="br-add" id="br-add"><select id="br-at">' + C().logTypes.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select>' +
      (p.nextOn ? '<label class="br-done"><input type="checkbox" id="br-clear" checked> Follow-up done</label>' : '<span></span>') +
      '<textarea id="br-ap" placeholder="What was said, what happens next..."></textarea><div class="br-add-btns"><button class="br-btn" type="submit">Add to timeline</button>' + (SR ? '<button class="br-btn o" type="button" id="br-mic">Dictate</button>' : '') + '</div><p class="br-err" id="br-add-msg" style="grid-column:1/-1;margin:0"></p></form></div>' +
      body +
      '<div class="br-sec"><h3>Activity</h3>' + (log.length ? '<ul class="br-tl">' + log.map(function (l) {
        return '<li class="' + ((Date.now() - l.d) / DAY > 30 ? 'old' : '') + '"><div class="when"><b>' + esc(l.t) + '</b> · ' + uk(l.d) + ' · ' + ago(l.d) + '<button type="button" class="x" data-log="' + esc(l.id) + '" title="Delete this entry">Delete</button></div><p>' + esc(l.p) + '</p></li>';
      }).join('') + '</ul>' : '<p class="br-none">Nothing logged yet.</p>') + '</div>' +
      '<div class="br-actions" style="border-top:1px solid var(--light-grey);padding-top:14px"><button type="button" class="br-btn del sm" id="br-del">Delete ' + (kind === 'buyer' ? 'buyer' : 'client') + '</button></div>';

    el.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); mode = 'edit'; focusGroup = b.dataset.edit; draw(); scrollCard(); }; });
    el.querySelectorAll('details[data-sec]').forEach(function (d) { d.addEventListener('toggle', function () { try { localStorage.setItem('br-sec-' + kind + '-' + d.dataset.sec, d.open ? '1' : '0'); } catch (e) {} }); });
    $('br-del').onclick = function () {
      if (!confirm('Delete ' + p.name + ' and all their activity? This cannot be undone.')) return;
      api('POST', { action: 'delete', id: p.id }).then(function () { data[kind] = people().filter(function (x) { return x.id !== p.id; }); sel[kind] = null; mode = 'view'; draw(); toTop(); }).catch(function () { alert('Could not delete. Please try again.'); });
    };
    if ($('br-mic')) $('br-mic').onclick = function () { dictate($('br-ap'), $('br-mic')); };
    $('br-add').onsubmit = function (e) {
      e.preventDefault(); var t = $('br-ap').value.trim(), msg = $('br-add-msg'); if (!t) { msg.textContent = 'Write something first.'; return; }
      var btn = this.querySelector('button'); btn.disabled = true; msg.textContent = '';
      api('POST', { action: 'log', id: p.id, type: $('br-at').value, text: t, clearNext: !!($('br-clear') && $('br-clear').checked) })
        .then(function (j) { if (rec) rec.stop(); replace(j.person); draw(); }).catch(function () { msg.textContent = 'Could not save. Please try again.'; btn.disabled = false; });
    };
    el.querySelectorAll('[data-log]').forEach(function (b) {
      b.onclick = function () {
        if (!confirm('Delete this activity entry?')) return;
        api('POST', { action: 'unlog', id: p.id, logId: b.dataset.log }).then(function (j) { replace(j.person); draw(); });
      };
    });
  }
  var focusGroup = '';
  // Voice notes: speak and it types into the activity box (uses the phone or browser's own speech recognition)
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
  function dictate(box, btn) {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'en-GB'; rec.continuous = true; rec.interimResults = false;
    var start = box.value ? box.value.replace(/\s*$/, ' ') : '';
    rec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; box.value = start + t.trim().replace(/^./, function (c) { return c.toUpperCase(); }); };
    rec.onend = function () { rec = null; btn.textContent = 'Dictate'; btn.classList.remove('rec'); };
    rec.onerror = function () { if (rec) rec.stop(); };
    btn.textContent = 'Stop'; btn.classList.add('rec'); rec.start();
  }
  function sec(key, title, html, closedByDefault) {
    var st = null; try { st = localStorage.getItem('br-sec-' + kind + '-' + key); } catch (e) {}
    var isOpen = st === null ? !closedByDefault : st === '1';
    return '<details class="br-sec br-det" data-sec="' + key + '"' + (isOpen ? ' open' : '') + '><summary><h3>' + title + '</h3><button type="button" class="br-edit-sec" data-edit="' + key + '">Edit</button></summary><div class="br-det-b">' + html + '</div></details>';
  }
  function kvs(arr) { return '<div class="br-kv">' + arr.map(function (x) { return '<div><span>' + x[0] + '</span>' + (x[1] ? esc(x[1]) : '<em style="color:#bbb">Not set</em>') + '</div>'; }).join('') + '</div>'; }
  function note(l, v) { return v ? '<p class="br-note"><b>' + l + ':</b> ' + esc(v) + '</p>' : ''; }
  function money(n) { return '£' + Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 }); }
  function perMonth(price, per) { return !price ? 0 : per === 'per week' ? price * 52 / 12 : per === 'per month' ? price : 0; }
  function monthly(p) { return Math.round((p.livOn ? perMonth(p.livPrice, p.livPer || 'per week') : 0) + (p.trOn ? perMonth(p.trPrice, p.trPer || 'per month') : 0)); }
  function lessons30(p) { return (p.log || []).filter(function (l) { return l.t === 'Lesson' && Date.now() - l.d < 30 * DAY; }).length; }
  function range(a, b, u) { return a && b ? a + ' to ' + b + u : a ? a + u + '+' : b ? 'Up to ' + b + u : ''; }
  function replace(p) { var arr = people(), i = arr.map(function (x) { return x.id; }).indexOf(p.id); if (i < 0) arr.push(p); else arr[i] = p; data[kind] = arr; sel[kind] = p.id; }

  function form(p) {
    p = p || {};
    var c = C(), el = $('br-card');
    function input(f, v) {
      var nm = ' name="' + f.k + '"', val = v == null ? '' : v;
      if (f.t === 'select') { var o = f.o === 'statuses' ? c.statuses : f.o; return '<select' + nm + '>' + o.map(function (x) { return '<option' + (x === val ? ' selected' : '') + ' value="' + esc(x) + '">' + esc(x || 'Not set') + '</option>'; }).join('') + '</select>'; }
      if (f.t === 'textarea') return '<textarea' + nm + ' rows="3">' + esc(val) + '</textarea>';
      if (f.t === 'dl') return '<input' + nm + ' list="dl-' + f.k + '" value="' + esc(val) + '"><datalist id="dl-' + f.k + '">' + f.o.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>';
      return '<input' + nm + ' type="' + (f.t === 'date' ? 'date' : f.t === 'tel' ? 'tel' : f.t === 'email' ? 'email' : 'text') + '" value="' + esc(val) + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + (f.req ? ' required' : '') + '>';
    }
    function field(f) {
      if (f.t === 'blank') return '<span></span>';
      if (f.t === 'pair') { var ph = f.ph || ['From', 'To']; return '<label>' + f.l + '<span class="pair"><input name="' + f.a + '" inputmode="decimal" placeholder="' + (f.ph ? 'From ' + ph[0] : 'From') + '" value="' + esc(p[f.a] || '') + '"><input name="' + f.b + '" inputmode="decimal" placeholder="' + (f.ph ? 'To ' + ph[1] : 'To') + '" value="' + esc(p[f.b] || '') + '"></span></label>'; }
      if (f.t === 'horses') {
        if (!HORSES.length) return '<p class="br-none full">No horses listed for sale at the moment.</p>';
        var linked = {}; (p.horses || []).forEach(function (h) { linked[h.slug] = h; });
        return '<div class="full">' + HORSES.map(function (h) {
          var on = linked[h.slug];
          return '<span class="br-hchk"><input type="checkbox" data-hslug="' + esc(h.slug) + '" data-hname="' + esc(h.name) + '"' + (on ? ' checked' : '') + '> <span style="min-width:120px">' + esc(h.name) + '</span><input type="text" data-hnote="' + esc(h.slug) + '" placeholder="e.g. Viewing 6/12" value="' + esc(on ? on.note : '') + '"></span>';
        }).join('') + '</div>';
      }
      if (f.t === 'money') return '<label>' + f.l + '<input name="' + f.k + '" inputmode="decimal" placeholder="e.g. 150" value="' + esc(p[f.k] || '') + '"></label>';
      var v = p[f.k]; if (f.k === 'status' && v == null) v = c.statuses[0]; if (f.k === 'source' && v == null) v = 'Website enquiry';
      return '<label' + (f.full ? ' class="full"' : '') + '>' + f.l + (f.req ? ' *' : '') + input(f, v) + '</label>';
    }
    var fg = focusGroup; focusGroup = '';
    var html = c.groups.map(function (g, i) {
      var fields = '<div class="br-f">' + g.f.map(field).join('') + '</div>';
      if (g.toggle) {
        var on = !!p[g.toggle];
        return '<div class="br-grp br-tog' + (on ? ' on' : '') + '" data-g="' + g.g + '"><label class="br-switch"><input type="checkbox" name="' + g.toggle + '"' + (on ? ' checked' : '') + '><span class="sw"></span><span><b>' + g.l + '</b><small>' + g.tl + '</small></span></label><div class="br-tog-b">' + fields + '</div></div>';
      }
      var isOpen = fg ? fg === g.g : (mode === 'edit' || i === 0);
      return '<details class="br-grp" data-g="' + g.g + '"' + (isOpen ? ' open' : '') + '><summary>' + g.l + '</summary>' + fields + '</details>';
    }).join('');
    el.innerHTML = '<form class="br-form" id="br-form" novalidate><h2>' + (p.id ? 'Edit ' + esc(p.name) : 'Add a ' + (kind === 'buyer' ? 'buyer' : 'client')) + '</h2><p class="br-sub" style="margin-bottom:16px">Only the name is needed. Open a section to fill it in, close it when you are done.</p>' + html +
      '<p class="br-err" id="br-form-msg"></p><div class="br-actions"><button type="submit" class="br-btn">' + (p.id ? 'Save changes' : 'Add ' + (kind === 'buyer' ? 'buyer' : 'client')) + '</button><button type="button" class="br-btn o" id="br-cancel">Cancel</button></div></form>';
    el.querySelectorAll('.br-tog input[type=checkbox]').forEach(function (cb) { cb.onchange = function () { cb.closest('.br-tog').classList.toggle('on', cb.checked); }; });
    if (fg) { var t = el.querySelector('[data-g="' + fg + '"]'); if (t) setTimeout(function () { t.scrollIntoView({ block: 'center' }); }, 0); }
    $('br-cancel').onclick = function () { if (mode === 'new' && !split()) sel[kind] = null; mode = 'view'; draw(); scrollCard(); };
    $('br-form').onsubmit = function (e) {
      e.preventDefault();
      var f = this, o = {}, msg = $('br-form-msg');
      f.querySelectorAll('[name]').forEach(function (i) { o[i.name] = i.type === 'checkbox' ? (i.checked ? '1' : '') : i.value; });
      if (!String(o.name || '').trim()) { msg.textContent = 'Please add a name.'; return; }
      if (kind === 'buyer') o.horses = [].slice.call(f.querySelectorAll('[data-hslug]:checked')).map(function (c2) { return { slug: c2.dataset.hslug, name: c2.dataset.hname, note: (f.querySelector('[data-hnote="' + c2.dataset.hslug + '"]') || {}).value || '' }; });
      var btn = f.querySelector('button[type=submit]'); btn.disabled = true; msg.textContent = 'Saving...';
      api('POST', { action: 'save', id: p.id || '', person: o }).then(function (j) { replace(j.person); mode = 'view'; draw(); scrollCard(); })
        .catch(function () { msg.textContent = 'Could not save. Please try again.'; btn.disabled = false; });
    };
  }
  function scrollCard() { if (split()) { if (window.innerWidth <= 900) $('br-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); } else toTop(); }
  function toTop() { var y = $('br-app').getBoundingClientRect().top + window.pageYOffset - 90; window.scrollTo(0, Math.max(0, y)); }
  function openDetail() { if (!split()) { try { history.pushState({ br: 1 }, ''); } catch (e) {} } draw(); scrollCard(); }
  function closeDetail() { sel[kind] = null; mode = 'view'; draw(); toTop(); }

  // Events
  $('br-login').addEventListener('submit', function (e) { e.preventDefault(); pw = $('br-pw').value; remember(pw, $('br-keep').checked); start(); });
  $('br-out').addEventListener('click', function (e) { e.preventDefault(); remember(''); location.reload(); });
  document.querySelectorAll('.br-toggle button').forEach(function (b) { b.addEventListener('click', function () { setKind(b.dataset.k); }); });
  $('br-list').addEventListener('click', function (e) { var r = e.target.closest('.br-row'); if (!r) return; sel[kind] = r.dataset.id; mode = 'view'; openDetail(); });
  $('br-back').addEventListener('click', function () { if (history.state && history.state.br) history.back(); else closeDetail(); });
  window.addEventListener('popstate', function () { if (!split() && $('br-list').hidden) closeDetail(); });
  ['br-q', 'br-fs', 'br-fx'].forEach(function (id) { $(id).addEventListener('input', draw); });
  $('br-csv').addEventListener('click', function (e) {
    e.preventDefault(); var a = this; a.textContent = 'Preparing...';
    fetch('/api/register?kind=' + kind + '&format=csv', { headers: { 'x-admin-password': pw } }).then(function (r) {
      if (!r.ok) throw 0; var name = ((r.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/) || [])[1] || (kind + 's.csv');
      return r.blob().then(function (b) { var u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000); });
    }).catch(function () { alert('Could not download. Please try again.'); }).finally(function () { a.textContent = 'Export'; });
  });
  $('br-new').addEventListener('click', function () { sel[kind] = null; mode = 'new'; openDetail(); });

  kind = /client/.test(location.hash) ? 'client' : 'buyer';
  setKind(kind);
  pw = saved();
  if (pw) { $('br-keep').checked = true; start(); }
})();
