/* WORLD (v9.0): the painted zone behind every page, the Start dashboard,
   Progress (snapshots and goals) and the World Atlas.

   No game rules live here. Levels, XP and tiers come from the engine
   (TIER_LVL, totalXPToReach, iwSkillLevels); zones, enemies and drop odds are
   read from the item data's own source lines, never typed in.

   Storage: iwProgressV1 (snapshots and goals), iwWorldSeenV1 (last "What's
   new" opened). Controls carry no ids, so IWStore never captures them, except the
   Atlas's Item Find row, which IWStore is meant to keep. */
(function () {
  'use strict';
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = iwTipEsc, root = document.documentElement;
  // index.html and the staging index2.html share this file, so the page says which version it is.
  var VERSION = $('.ver-pill').textContent.trim().slice(1), DAY = 864e5;
  function calm() { return document.body.classList.contains('force-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches; }
  var compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  function short(n) { return compact.format(Math.round(n)); }
  function when(t) { return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); }

  /* ══ ZONES ═══════════════════════════════════════════════════════
     Name, page tint (tools/build_zone_scenes.py) and weather. The number is
     both the zone and the tier of what it holds. */
  var ZONES = [null,
    ['Greenwake Den', '191 222 115', 'leaf'], ['Ironfang Trail', '205 178 132', 'dust'], ['Silverroot Hollow', '158 205 160', 'leaf'],
    ['Goldfire Pass', '222 184 115', 'dust'], ['Mythril Bastion', '137 172 200', 'snow'], ['Starsteel Frontier', '124 150 226', 'star'],
    ['Obsidian Depths', '128 164 216', 'ember'], ['Runic Barrens', '217 164 124', 'dust'], ['Dragonfall Ridge', '218 142 116', 'ember'],
    ['Aether Spires', '128 172 208', 'dust'], ['Voidiron Abyss', '160 136 230', 'star'], ['Celestial Crown', '214 192 128', 'star'],
    ['Bloodstone Scar', '224 134 126', 'ember'], ['Moonsteel Basin', '140 168 218', 'star'], ['Sunforge Expanse', '222 170 112', 'dust'],
    ['Nethergate Chasm', '226 138 112', 'ember'], ['Stormglass Reach', '118 182 212', 'rain'], ['Kingsfall Citadel', '218 182 120', 'leaf'],
    ['Eternium Verge', '138 164 220', 'star'], ['Astral Crucible', '176 142 224', 'star'], ['Gravite Maw', '122 200 200', 'star'],
    ['Frostiron Shelf', '130 172 218', 'snow'], ['Dusksteel Strand', '160 158 212', 'rain'], ['Titanium Wastes', '190 188 196', 'dust'],
    ['Skysteel Pinnacle', '134 172 208', 'snow'], ['Emberium Caldera', '226 146 108', 'ember'], ['Soulsteel Necropolis', '116 190 206', 'star'],
    ['Chronite Spiral', '214 194 122', 'leaf'], ['Worldforge Core', '226 164 108', 'ember'], ['Voidglass Sanctum', '166 134 228', 'star'],
    ['Thalassic Abyss', '110 178 222', 'bubble'], ['Ashspire Ruins', '218 152 118', 'ember'], ['Glacial Abyss', '115 186 224', 'snow'],
    ['Primordial Spire', '178 206 132', 'leaf']];
  var SCENES = { progress: 28, calculator: 6, planner: 25, 'gear-new': 5, 'build-lab': 29, 'work-order': 18, 'construction-village': 1,
    jewelry: 30, 'housing-planner': 12, 'belt-planner': 15, runecrafting: 8, 'skill-guides': 3, database: 7, settings: 14 };
  var BOSSES = { ashmaw: 26, thessaly: 17, morwenna: 32, grimjaw: 22, skarth: 33, ashmaw_hard: 16, thessaly_hard: 31 };
  function art(z, small) { return './assets/scenes/' + (z < 10 ? '0' : '') + z + (small ? '-s' : '') + '.webp'; }

  /** The highest tier a level opens in a skill (0 below the first). */
  function tierAt(level) { var t = 0; while (t < 34 && TIER_LVL[t + 1] <= level) t++; return t; }
  function skills() { return window.IWProfile ? window.iwProfileSkills(window.IWProfile).filter(function (s) { return s.calc && s.level > 0; }) : []; }
  function effective(s) {
    var e = window.iwSkillLevels(s.key, { profile: window.IWProfile, baseLevel: s.level });
    return Number(e && e.effectiveLevel) || s.level;
  }
  function homeZone() {
    var c = skills().filter(function (s) { return s.calc === 'combat'; })[0];
    return (c && tierAt(c.level)) || 20;
  }

  /* ══ SCENERY ═════════════════════════════════════════════════════ */
  var world = $('#world'), shown = 0, at = 0;
  function tabNow() { var p = $('.tab-pane.active'); return p ? p.id.slice(4) : 'home'; }
  function zoneFor(tab) {
    if (tab === 'home') return homeZone();
    if (tab === 'atlas') return at || (at = homeZone());
    if (tab === 'raids') return BOSSES[$('#tab-raids').getAttribute('data-rg-boss')] || 26;
    return SCENES[tab] || 20;
  }
  function show(z) {
    root.style.setProperty('--w-rgb', ZONES[z][1]);
    $$('.w-cap').forEach(function (c) { c.lastChild.textContent = ZONES[z][0]; c.title = 'Zone ' + z + ': open it in the World Atlas'; c.dataset.zone = z; });
    var on = root.getAttribute('data-scenery') !== 'off' && root.getAttribute('data-skin') === 'ashen';
    if (!on) { world.querySelectorAll('.w-img').forEach(function (n) { n.remove(); }); shown = 0; weather(null); return; }
    if (z === shown) return;
    shown = z;
    var img = new Image();
    img.onload = function () {
      if (shown !== z) return;   // the player has already moved on
      var old = $$('.w-img', world), next = document.createElement('div');
      next.className = 'w-img';
      next.style.backgroundImage = 'url("' + img.src + '")';
      world.insertBefore(next, $('canvas', world));
      next.getBoundingClientRect();
      next.classList.add('in');
      setTimeout(function () { old.forEach(function (n) { n.remove(); }); }, 1100);
      weather(ZONES[z]);
    };
    img.src = art(z);
  }

  /* Weather: a few dozen specks on one canvas, at 30 frames a second. */
  var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), specks = [], sky = null, frame = 0, last = 0;
  world.appendChild(canvas);
  function spawn(anywhere) {
    var k = sky[2], w = canvas.width, h = canvas.height, up = k === 'ember' || k === 'bubble', r = Math.random();
    return { x: Math.random() * w, y: anywhere || k === 'star' ? Math.random() * h : up ? h + 8 : -8, s: .6 + r * (k === 'snow' ? 2.2 : 1.6), p: Math.random() * 6.3,
      vx: k === 'dust' ? .5 + r : k === 'rain' ? -1.6 : (Math.random() - .5) * .5,
      vy: up ? -(.4 + r * 1.1) : k === 'star' || k === 'dust' ? (Math.random() - .5) * .12 : k === 'rain' ? 13 + r * 7 : .4 + r * .8 };
  }
  function weather(zone) {
    sky = zone; specks = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!zone || calm()) return;
    canvas.width = innerWidth; canvas.height = innerHeight;
    for (var i = Math.min(54, Math.round(innerWidth / 26)); i > 0; i--) specks.push(spawn(true));
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!specks.length || document.hidden || calm()) { frame = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
    frame = requestAnimationFrame(tick);
    if (now - last < 32) return;
    last = now;
    var k = sky[2], rgb = sky[1].split(' ').join(',');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    specks.forEach(function (o, i) {
      o.p += .03; o.x += o.vx + (k === 'leaf' || k === 'snow' || k === 'ember' ? Math.sin(o.p) * .4 : 0); o.y += o.vy;
      if (o.y < -12 || o.y > canvas.height + 12 || o.x < -12 || o.x > canvas.width + 12) { specks[i] = spawn(false); if (k === 'dust') { specks[i].x = -8; specks[i].y = Math.random() * canvas.height; } return; }
      var a = k === 'rain' ? .22 : (.35 + .35 * Math.sin(o.p)) * (k === 'star' ? 1 : .85);
      ctx.beginPath();
      if (k === 'rain') { ctx.strokeStyle = 'rgba(' + rgb + ',' + a + ')'; ctx.moveTo(o.x, o.y); ctx.lineTo(o.x - o.vx * 1.4, o.y - o.vy * 1.4); ctx.stroke(); return; }
      ctx.fillStyle = 'rgba(' + (k === 'snow' ? '236,244,255' : rgb) + ',' + a + ')';
      ctx.arc(o.x, o.y, o.s, 0, 6.3); ctx.fill();
    });
  }
  function wake() { if (specks.length && !frame && !document.hidden) frame = requestAnimationFrame(tick); }
  document.addEventListener('visibilitychange', wake);
  var sized = 0;
  addEventListener('resize', function () { clearTimeout(sized); sized = setTimeout(function () { if (sky) weather(sky); }, 200); });

  window.iwWorldEnter = function (tab) {
    var name = tab || tabNow();
    show(zoneFor(name));
    if (name === 'home') home();
    if (name === 'progress') progress();
    if (name === 'atlas') atlas();
    // The Items list ships as 20 baked-in cards without art; draw the real one.
    if (name === 'database' && !IDB_STATE._drawn && IDB_STATE.items.length) { IDB_STATE._drawn = true; idbRunSearch(); }
  };

  /* ══ SNAPSHOTS AND GOALS ═════════════════════════════════════════
     { cur, who: { key: { name, snaps: [{ t, s: { skill: [level, totalXp] } }],
                          goals: { skill: { to, from } } } } }
     Snapshots are read from the SAVED profile, not from window.IWProfile: the
     self-checks and the sample character swap that one, and are never saved. */
  var KEY = 'iwProgressV1', MAX = 400;
  function readBook() {
    try { var b = JSON.parse(localStorage.getItem(KEY)); if (b && typeof b.who === 'object' && b.who) return b; } catch (e) {}
    return { cur: null, who: {} };
  }
  function writeBook(b) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} }
  function total(level, xp) {
    var p = window.iwSkillProgress(level, xp);
    return p ? totalXPToReach(1, level) + p.into : Number(xp) || 0;
  }
  /** Adds one snapshot if the XP moved. Pure: takes and returns the book. */
  function addSnap(book, profile, t) {
    var s = {}, n = 0;
    window.iwProfileSkills(profile).forEach(function (k) {
      if (k.calc && k.level > 0 && k.xp != null) { s[k.calc] = [k.level, Math.round(total(k.level, k.xp))]; n++; }
    });
    var id = profile.id || profile.displayName;
    if (!n || !id || profile.__iwBundledTestProfile) return book;
    var key = String(id) + ':' + (profile.leagueType || 'standard');
    var me = book.who[key] || (book.who[key] = { snaps: [], goals: {} });
    me.name = String(profile.displayName || 'Your character').slice(0, 60);
    book.cur = key;
    var prev = me.snaps[me.snaps.length - 1];
    if (prev && (JSON.stringify(prev.s) === JSON.stringify(s) || t <= prev.t)) return book;
    me.snaps.push({ t: t, s: s });
    if (me.snaps.length > MAX) me.snaps.splice(1, 1);   // the first snapshot is the baseline: keep it
    return book;
  }
  function record() {
    try {
      var saved = JSON.parse(localStorage.getItem('iw_state_v2'));
      if (!saved || !saved.profile) return;
      writeBook(addSnap(readBook(), saved.profile, Number(saved.profileMeta && saved.profileMeta.at) || Date.now()));
    } catch (e) { if (window.IW_DEBUG) console.warn('[Progress] snapshot failed', e); }
  }
  function me() { var b = readBook(); return b.cur && b.who[b.cur] || null; }
  /** Gains between the snapshot at the start of the range and the newest. */
  function gains(snaps, days) {
    var end = snaps[snaps.length - 1], base = snaps[0];
    if (days) snaps.forEach(function (s) { if (s.t <= end.t - days * DAY) base = s; });
    var out = { base: base, end: end, days: (end.t - base.t) / DAY, xp: 0, levels: 0, by: {} };
    Object.keys(end.s).forEach(function (k) {
      var b = base.s[k] || end.s[k], g = { xp: end.s[k][1] - b[1], from: b[0], to: end.s[k][0] };
      out.by[k] = g; out.xp += g.xp; out.levels += g.to - g.from;
    });
    return out;
  }
  function goalState(goal, now, perDay) {
    var need = totalXPToReach(1, goal.to), left = Math.max(0, need - now);
    return { left: left, pct: left ? Math.max(0, Math.min(1, (now - goal.from) / Math.max(1, need - goal.from))) : 1, days: left && perDay > 0 ? left / perDay : null };
  }
  function setGoal(skill, to) {
    var b = readBook(), m = b.who[b.cur], end = m.snaps[m.snaps.length - 1].s[skill];
    if (to > end[0] && to <= 200) m.goals[skill] = { to: to, from: end[1] }; else delete m.goals[skill];
    writeBook(b);
  }
  var NAMES = { gathering: 'Herbing' };
  function skillName(k) { return NAMES[k] || k.charAt(0).toUpperCase() + k.slice(1); }
  function skillIcon(k) { return '<i class="w-skill" style="--ic:url(./ashen/skills/' + k + '.svg)" aria-hidden="true"></i>'; }

  function openCalc(skill, target) {
    window.iwUseSkill(skill);
    setTimeout(function () {
      var b = $('#lvl-b');
      if (!b) return;
      b.value = target;
      b.dispatchEvent(new Event('input', { bubbles: true }));
      b.dispatchEvent(new Event('change', { bubbles: true }));
    }, 120);
  }

  /* ══ START ═══════════════════════════════════════════════════════ */
  /** The skills closest to opening their next tier. Combat is left out: worn
      gear and zones do not follow the skill tier table. */
  function unlocks() {
    return skills().filter(function (s) { return s.calc !== 'combat' && s.xp != null; }).map(function (s) {
      var bonus = effective(s) - s.level, t = tierAt(s.level + bonus) + 1;
      if (t > 34) return null;
      var need = TIER_LVL[t] - bonus, now = total(s.level, s.xp), a = totalXPToReach(1, Math.max(1, (TIER_LVL[t - 1] || 1) - bonus)), z = totalXPToReach(1, need);
      return { skill: s.calc, level: s.level, tier: t, need: need, left: z - now, pct: Math.max(0, Math.min(1, (now - a) / (z - a))) };
    }).filter(Boolean).sort(function (a, b) { return a.left - b.left; });
  }
  function meter(pct) { return '<span class="hq-bar"><i style="--p:' + pct.toFixed(4) + '"></i></span>'; }
  function untilReset() {
    var t = new Intl.DateTimeFormat('en-GB', { timeZone: DAILY_BONUS_CONFIG.serverTimeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).split(':');
    var m = (DAILY_BONUS_CONFIG.resetHour * 60 - t[0] * 60 - t[1] + 2880) % 1440 || 1440;
    return Math.floor(m / 60) + 'h ' + m % 60 + 'm';
  }
  function countdown() { $$('.w-count').forEach(function (n) { n.textContent = 'New boost in ' + untilReset(); }); }

  var pitch = $('#tab-home .hero h2').innerHTML, pitchP = $('#tab-home .hero p').innerHTML;
  function home() {
    var p = window.IWProfile, list = skills(), hero = $('#tab-home .hero'), hq = $('#hq');
    if (!list.length) {
      if (hero.dataset.who) { hero.dataset.who = ''; $('h2', hero).innerHTML = pitch; $('p', hero).innerHTML = pitchP; }
      hq.innerHTML = '';
      return;
    }
    var name = String(p.displayName || p.name || 'traveller'), z = homeZone();
    hero.dataset.who = name;
    $('h2', hero).innerHTML = 'Welcome back, <em>' + esc(name) + '</em>';
    $('p', hero).innerHTML = '<b>' + list.reduce(function (n, s) { return n + s.level; }, 0) + '</b> total levels across ' + list.length + ' skills. Your combat level matches Tier ' + z + ', the tier of ' + ZONES[z][0] + '.';

    var boost = getActiveDailyBonus(), m = me(), g = m && m.snaps.length > 1 ? gains(m.snaps.slice(-2)) : null, goals = m ? Object.keys(m.goals) : [];
    var week = m && gains(m.snaps, 7), html = '<section class="hq-card hq-boost"><h3>Today\'s boost</h3>' +
      (boost.isUnknown || !boost.skills.length ? '<p>' + (boost.isUnknown ? 'Could not be read just now.' : 'No skill is boosted today.') + '</p>'
        : '<p><b>+' + boost.bonus + '% XP</b> ' + esc(boost.skills.map(skillName).join(', ')) + '</p>') + '<small class="w-count"></small></section>';
    html += '<section class="hq-card"><h3>Closest unlocks</h3>' + unlocks().slice(0, 3).map(function (u) {
      return '<button type="button" class="hq-row" data-skill="' + u.skill + '" data-to="' + u.need + '" title="Work it out in the Calculator">' + skillIcon(u.skill) +
        '<span><b>' + esc(TIER_NAMES[u.tier]) + '</b> ' + skillName(u.skill) + ' ' + u.level + ' to ' + u.need + '</span><em>' + short(u.left) + ' XP</em>' + meter(u.pct) + '</button>';
    }).join('') + '</section>';
    html += '<section class="hq-card"><h3>Your goals</h3>' + (goals.length ? goals.slice(0, 3).map(function (k) {
      var now = m.snaps[m.snaps.length - 1].s[k];
      if (!now) return '';
      var st = goalState(m.goals[k], now[1]);
      return '<button type="button" class="hq-row" data-skill="' + k + '" data-to="' + m.goals[k].to + '" title="Work it out in the Calculator">' + skillIcon(k) + '<span><b>' + skillName(k) + ' ' + m.goals[k].to + '</b> now ' + now[0] +
        '</span><em>' + (st.left ? short(st.left) + ' XP' : 'Done') + '</em>' + meter(st.pct) + '</button>';
    }).join('') : '<p>Pick a level to chase and watch the bar fill each time you import.</p>') +
      '<button type="button" class="hq-go" data-go="progress">' + (goals.length ? 'All progress' : 'Set a goal') + '</button></section>';
    html += '<section class="hq-card"><h3>Latest gains</h3>' + (g ? '<p class="hq-big">+' + short(g.xp) + ' XP</p><p>' + (g.levels ? g.levels + (g.levels === 1 ? ' level' : ' levels') + ', ' : '') +
      'from ' + when(g.base.t) + ' to ' + when(g.end.t) + '</p>' + (week.days >= 1 ? '<small>' + short(week.xp / week.days) + ' XP a day lately</small>' : '')
      : '<p>Your next import shows what you gained since this one.</p>') + '</section>';
    hq.innerHTML = html;
    countdown();
  }

  /* ══ PROGRESS ════════════════════════════════════════════════════ */
  var range = 30, focus = '';
  function chart(snaps, g) {
    var pts = snaps.filter(function (s) { return s.t >= g.base.t; }).map(function (s) {
      function xp(k) { return ((s.s[k] || g.base.s[k] || [0, 0])[1]) - ((g.base.s[k] || s.s[k] || [0, 0])[1]); }
      return { t: s.t, v: focus ? xp(focus) : Object.keys(g.end.s).reduce(function (n, k) { return n + xp(k); }, 0) };
    });
    var W = 1000, H = 240, top = Math.max.apply(null, pts.map(function (p) { return p.v; })) || 1, span = g.end.t - g.base.t || 1;
    pts.forEach(function (p) { p.x = (p.t - g.base.t) / span * W; p.y = H - 6 - p.v / top * (H - 26); });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join('');
    return { pts: pts, html: '<div class="pg-plot"><div class="pg-y"><span>' + short(top) + '</span><span>' + short(top / 2) + '</span><span>0</span></div>' +
      '<div class="pg-area"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      [20, (H + 14) / 2, H - 6].map(function (y) { return '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '"/>'; }).join('') +
      '<path class="pg-fill" d="' + line + 'L' + W + ' ' + (H - 6) + 'L0 ' + (H - 6) + 'Z"/><path class="pg-line" d="' + line + '"/></svg>' +
      '<i class="pg-dot" hidden></i><div class="pg-tip" hidden></div></div><div class="pg-x"><span>' + when(g.base.t) + '</span><span>' + when(g.end.t) + '</span></div></div>' };
  }
  function progress() {
    var host = $('#pg-root'), m = me();
    if (!m || !m.snaps.length) {
      host.innerHTML = '<section class="hq-card pg-empty"><h3>No snapshots yet</h3><p>' + (window.IWProfile && window.IWProfile.__iwBundledTestProfile ? 'The sample character is never recorded. ' : '') +
        'Import your character on the Start page. The first snapshot is saved right away, and each later import adds to it.</p><button type="button" class="hq-go" data-go="import">Import my character</button></section>';
      return;
    }
    var g = gains(m.snaps, range), pace = g.days >= .5, order = Object.keys(g.end.s).sort(function (a, b) { return g.by[b].xp - g.by[a].xp || g.end.s[b][1] - g.end.s[a][1]; });
    if (focus && !g.end.s[focus]) focus = '';
    function tile(label, value, note) { return '<div class="pg-tile"><small>' + label + '</small><b>' + value + '</b><span>' + note + '</span></div>'; }
    var c = m.snaps.length > 1 && g.days > 0 ? chart(m.snaps, g) : null;
    host.innerHTML = '<div class="pg-bar"><b>' + esc(m.name) + '</b><div class="pg-seg" role="group" aria-label="Period">' + [[7, '7 days'], [30, '30 days'], [0, 'All time']].map(function (r) {
      return '<button type="button" data-range="' + r[0] + '" aria-pressed="' + (r[0] === range) + '">' + r[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="pg-tiles">' + tile('XP gained', '+' + short(g.xp), 'since ' + when(g.base.t)) + tile('XP per day', pace ? short(g.xp / g.days) : 'n/a', pace ? 'average over ' + Math.max(1, Math.round(g.days)) + (Math.round(g.days) > 1 ? ' days' : ' day') : 'needs half a day of history') +
      tile('Levels gained', '+' + g.levels, 'across ' + order.length + ' skills') + tile('Snapshots', m.snaps.length, 'newest ' + when(g.end.t)) + '</div>' +
      '<section class="hq-card"><h3>' + (focus ? skillName(focus) : 'All skills') + ' <span>XP gained</span>' + (focus ? '<button type="button" class="hq-go" data-focus="">Show all skills</button>' : '') + '</h3>' +
      (c ? c.html : '<p>One snapshot so far, from ' + when(g.end.t) + '. Play, import again, and your XP draws itself here.</p>') + '</section>' +
      '<div class="pg-scroll"><table class="pg-table"><thead><tr><th>Skill</th><th>Level</th><th>XP gained</th><th>Per day</th><th>Goal level</th><th>Progress to goal</th></tr></thead><tbody>' + order.map(function (k) {
        var now = g.end.s[k], by = g.by[k], goal = m.goals[k], st = goal && goalState(goal, now[1], pace ? by.xp / g.days : 0);
        return '<tr' + (k === focus ? ' class="on"' : '') + '><th scope="row"><button type="button" data-focus="' + k + '" title="Chart ' + skillName(k) + '">' + skillIcon(k) + skillName(k) + '</button></th>' +
          '<td>' + (by.to > by.from ? by.from + ' → ' : '') + '<b>' + now[0] + '</b></td><td>' + (by.xp ? '+' + short(by.xp) : '0') + '</td><td>' + (pace ? short(by.xp / g.days) : 'n/a') + '</td>' +
          '<td><input type="number" min="' + (now[0] + 1) + '" max="200" value="' + (goal ? goal.to : '') + '" placeholder="Set" data-goal="' + k + '" aria-label="Goal level for ' + skillName(k) + '"></td>' +
          '<td>' + (st ? meter(st.pct) + '<small>' + (st.left ? short(st.left) + ' XP left' + (st.days ? ', about ' + (st.days < 1 ? 'a day' : Math.ceil(st.days) + ' days') + ' at this pace' : '') : 'Reached') + '</small>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div><div class="pg-foot"><button type="button" class="hq-go" data-go="csv">Download as CSV</button><button type="button" class="hq-go" data-go="clear">Delete history</button></div>';
    if (c) hover($('.pg-area', host), c.pts);
  }
  function hover(area, pts) {
    var dot = $('.pg-dot', area), tip = $('.pg-tip', area);
    area.onpointermove = function (e) {
      var r = area.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 1000;
      var p = pts.reduce(function (a, b) { return Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a; });
      dot.hidden = tip.hidden = false;
      dot.style.left = tip.style.left = p.x / 10 + '%';
      dot.style.top = p.y / 240 * 100 + '%';
      tip.classList.toggle('left', p.x > 700);
      tip.innerHTML = '<b>+' + short(p.v) + ' XP</b>' + new Date(p.t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    };
    area.onpointerleave = function () { dot.hidden = tip.hidden = true; };
  }
  function csv() {
    var m = me(), rows = ['time,skill,level,total_xp'];
    m.snaps.forEach(function (s) { Object.keys(s.s).forEach(function (k) { rows.push([new Date(s.t).toISOString(), k, s.s[k][0], s.s[k][1]].join(',')); }); });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
    a.download = 'idleworlds-progress.csv';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  /* ══ WORLD ATLAS ═════════════════════════════════════════════════ */
  var index = { rev: null }, VERBS = { Mine: 'mining', Chop: 'woodcutting', Gather: 'gathering', Harvest: 'spellcrafting' };
  // A second enemy (Zone 18 up) also drops a random gem: /wiki/item-stats and the game client, 2026-12-31.
  var SECOND_GEM = '1 in 4,000';
  /** One source line of an item: { zone, kind, who, rate }, or null. */
  function readSource(line) {
    var m = /^Gathered(?::| —) (\w+) .+ \(Zone (\d+)\)/.exec(line);
    if (m) return { zone: +m[2], kind: 'gather', who: m[1], rate: '' };
    m = /^Combat drop(?::| —) Fight (?:the )?(.+?) \(Zone (\d+)\) — (.+?) per win/.exec(line);
    if (m) return { zone: +m[2], kind: 'common', who: m[1], rate: m[3] };
    m = /^(?:Ultra-rare|Rare) zone drop — Fighting (?:the )?(.*?) ?(?:\(Zone (\d+)\)|in Zone (\d+)) — (1 in [\d,]+)(?:.*?so (1 in [\d,]+))?/.exec(line);
    if (m) return { zone: +(m[2] || m[3]), kind: 'rare', who: m[1], rate: m[5] || m[4] };
    return null;
  }
  function zones() {
    var rev = iwItemDataRevision();
    if (index.rev === rev) return index.z;
    var z = {};
    for (var i = 1; i <= 34; i++) z[i] = { gather: [], common: [], rare: [], foes: [], gem: null, second: '' };
    IDB_STATE.items.forEach(function (item) {
      var g = iwGemDropInfo(item);
      if (g) z[g.tier].gem = { item: item, rate: g.oneInText };
      String(item.acqDetail || item.acqSummary || '').split(' | ').forEach(function (line) {
        var s = readSource(line);
        if (!s || !z[s.zone]) return;
        if (s.kind === 'rare' && s.who) z[s.zone].second = s.who;   // only a second enemy has its own rare drops
        z[s.zone][s.kind].push({ item: item, who: s.who, rate: s.rate, n: Number((/1 in ([\d,]+)/.exec(s.rate) || [0, '0'])[1].replace(/,/g, '')) });
        if (s.kind !== 'gather' && s.who && z[s.zone].foes.indexOf(s.who) < 0) z[s.zone].foes.push(s.who);
      });
    });
    Object.keys(z).forEach(function (k) { z[k].rare.sort(function (a, b) { return a.n - b.n; }); });
    index = { rev: rev, z: z };
    return z;
  }
  /** A rate with Item Find applied: chance × (1 + Item Find / 100), the game's
      rule (/wiki/item-stats). A chance cannot pass 100%. */
  function boosted(rate, find) {
    var p = iwParseChance(rate);
    if (!p || !find) return rate;
    p *= 1 + find / 100;
    if (p >= 1) return 'Guaranteed';
    if (/%/.test(rate)) return parseFloat((p * 100).toFixed(1)) + '%';
    return '1 in ' + (1 / p >= 10 ? Math.round(1 / p).toLocaleString('en-US') : Math.round(10 / p) / 10);
  }
  function profileFind() { var c = window.IWProfile && window.IWProfile.combatStats; return Math.max(0, Number(c && c.itemFindPercent) || 0); }
  /** The Item Find the odds use: 0 when off, the typed number, or the imported character's. */
  function itemFind() {
    var typed = $('#at-if').value;
    return !$('#at-if-on').checked ? 0 : typed === '' ? profileFind() : Math.min(9999, Math.max(0, Number(typed) || 0));
  }
  function odds(rate, find) {
    var now = boosted(rate, find);
    return rate ? '<em' + (now !== rate ? ' title="' + esc(rate) + ' before Item Find"' : '') + '>' + esc(now) + '</em>' : '';
  }
  function drop(d, note, find) {
    return '<li>' + idbIconMarkup(d.item, '📦') + '<span>' + iwItemRef(d.item) + '<small>' + note + '</small></span>' +
      odds(d.rate, /Item Find/.test(d.item.dropBoostedBy) ? find : 0) + '</li>';
  }
  /** The game's recommended stats. A special enemy asks the same ATK and DEF, plus a resist. */
  function fightNeeds(zone, second) {
    var f = window.iwBuildLab.fights, s = f[zone + 's'];
    return '<p>Recommended: <b>' + f[zone].rec + ' ATK</b> and <b>' + f[zone].recDef + ' DEF</b>' +
      (s ? ', plus <b>' + s.need + ' ' + s.el[0].toUpperCase() + s.el.slice(1) + ' Resist</b> for the ' + esc(second) : '') + '.</p>';
  }
  function atlas() {
    var host = $('#at-root'), z = zones()[at], mine = skills().length ? homeZone() : 0;
    if (!$('.at-map', host)) {
      host.innerHTML = '<div class="at-top"></div><div class="at-stage"></div><h3 class="at-h">Travel to a zone</h3><div class="at-map">' + ZONES.slice(1).map(function (n, i) {
        return '<button type="button" data-zone="' + (i + 1) + '"><img src="' + art(i + 1, true) + '" alt="" loading="lazy" width="480" height="206"><span><small>Zone ' + (i + 1) + '</small>' + n[0] + '</span></button>'; }).join('') + '</div>';
      $('.at-top', host).after($('#at-luck'));
    }
    $$('.at-map button', host).forEach(function (b) {
      var n = Number(b.dataset.zone);
      if (n === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      b.classList.toggle('mine', n === mine);
    });
    $('.at-top', host).innerHTML = '<div class="at-title"><button type="button" data-step="-1" aria-label="Previous zone"' + (at === 1 ? ' disabled' : '') + '>‹</button><div><small>Zone ' + at + ' · ' + esc(TIER_NAMES[at]) + ' tier</small><h3 tabindex="-1">' + ZONES[at][0] + '</h3>' +
      '<p>' + (z.foes.length ? 'Home of ' + esc(z.foes.join(' and ')) + '.' : '') + '</p>' + fightNeeds(at, z.second) + '</div><button type="button" data-step="1" aria-label="Next zone"' + (at === 34 ? ' disabled' : '') + '>›</button></div>';
    stage();
  }
  /** The zone's lists. Redrawn alone while Item Find is typed. */
  function stage() {
    var z = zones()[at], levels = {}, find = itemFind(), on = $('#at-if-on').checked, box = $('#at-if'), own = profileFind();
    skills().forEach(function (s) { levels[s.calc] = effective(s); });
    box.disabled = !on;
    box.placeholder = Math.round(own * 10) / 10;
    $('#at-luck > span').textContent = !on ? '' : box.value !== '' ? 'Clear the number to use your character\'s.' : own ? 'From your imported character.' : 'Type your Item Find, or import your character.';
    var basis = on ? 'with +' + find.toLocaleString('en-US') + '% Item Find' : 'before Item Find';
    function need(k) {
      var lv = TIER_LVL[at], have = levels[k];
      return skillName(k) + ' ' + lv + (have ? have >= lv ? '. <b class="ok">Unlocked</b>' : '. You have ' + have : '');
    }
    $('.at-stage').innerHTML =
      '<div class="at-cols"><section class="hq-card"><h3>Gather here</h3><ul>' + z.gather.map(function (d) { return drop(d, need(VERBS[d.who]), 0); }).join('') +
      '</ul></section><div class="at-stack"><section class="hq-card"><h3>Common drops <span>per win, ' + basis + '</span></h3><ul>' + z.common.map(function (d) { return drop(d, 'from ' + esc(d.who), find); }).join('') +
      '</ul><button type="button" class="hq-go" data-tier="' + at + '">Every Tier ' + at + ' item</button></section>' +
      '<section class="hq-card"><h3>Gems <span>' + basis + '</span></h3><ul>' + (z.gem ? drop(z.gem, 'per prospect of ' + esc(GEM_SOURCE_ORE[at]) + '. ' + need('jewelcrafting'), find) : '') +
      (z.second ? '<li><i class="at-gem" aria-hidden="true">💎</i><span>Any gem, Tier 1 to 17<small>per win against ' + esc(z.second) + ', mostly low tiers</small></span>' + odds(SECOND_GEM, find) + '</li>' : '') + '</ul></section></div>' +
      '<section class="hq-card at-rare"><h3>Rare finds <span>per win, ' + basis + '</span></h3><ul>' + z.rare.map(function (d) { return drop(d, d.who ? 'only from ' + esc(d.who) : 'from any fight here', find); }).join('') + '</ul></section></div>';
  }
  function travel(z, focusTitle) {
    at = Math.max(1, Math.min(34, z));
    if (tabNow() !== 'atlas') return switchTab('atlas');
    show(at); atlas(); scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
    if (focusTitle) $('.at-title h3').focus({ preventScroll: true });
  }
  window.iwWorldZones = ZONES.map(function (z, i) { return z && { icon: '🗺️', name: z[0], note: 'Zone ' + i, go: function () { travel(i); } }; }).filter(Boolean);

  /** For the Skill Guides (skill-guides.js). `zones()` is the Atlas's own index. */
  window.iwWorldData = { names: ZONES.map(function (z) { return z && z[0]; }), zones: zones, verbs: VERBS, secondGem: SECOND_GEM, art: art, travel: travel, skillIcon: skillIcon, tierAt: tierAt };

  /* ══ WHAT'S NEW ══════════════════════════════════════════════════ */
  function whatsNew() {
    var d = $('.w-new') || document.body.appendChild(document.createElement('dialog'));
    if (!d.className) {
      d.className = 'w-new';
      d.setAttribute('aria-label', 'What is new');
      d.innerHTML = '<div class="w-new-top" style="background-image:url(' + art(20) + ')"><small>Toolkit ' + VERSION + '</small><h2>The world edition</h2></div><ul>' +
        '<li><b>New in 9.9.</b> Skill Guides: a page for every skill. How it works, what each of the 34 zones holds and lets you craft, the stats that count, XP bonuses, gear and the small print.</li>' +
        '<li><b>New in 9.8.1.</b> Skill Tools and Gear now start open in the sidebar. Click a heading to close it, and it stays closed.</li>' +
        '<li><b>New in 9.8.</b> Up to date with the game patches of 2 January. Potions pay double XP and runes 2.5 times as much. Every belt has a socket, for a gem or a Skarn rune, and work order turn-ins count your best Helm Enchant and belt gem. Belts, Warded Shields, Aegis Cores and event items now have the game’s own pictures.</li>' +
        '<li><b>New in 9.7.</b> Runecrafting is a full skill everywhere: the Calculator, the Leveling Planner, Progress, your skill bonuses and village buildings. Its scrolls and gloves are in the item list, and the Raids tab explains Rekindle, its raid lend.</li>' +
        '<li><b>New in 9.6.</b> The Runecrafting planner, in Skill Tools: a route of runes with levels, Dust and time, what each rank buys, and a practice grid for carving.</li>' +
        '<li><b>New in 9.5.1.</b> Up to date with the game patches of 31 December and 1 January. Building Parts take 3 logs and no ore. Bought items no longer count for work orders. Your Guild Workshop counts on bars, cloth, rings and amulets. The new Skyrime and Thunderdeep gear is in.</li>' +
        '<li><b>New in 9.5.</b> Build Lab: find the best set from the gear you own (import your player.json), choose the tier of enchants and plates, and see a cloak\'s upgrade, gems and enchants in its tooltip. A combat level below your own now limits the gear it picks. Upgraded shields and metal gear show their full stats. Start has the steps for loading an SSF character.</li>' +
        '<li><b>New in 9.4.4.</b> Fixed: tailoring armour from Tier 22 up now shows its full XP per task, on its card, in its Gear Score, in the Gear Tool and in the Build Lab. Some best XP picks change with it.</li>' +
        '<li><b>New in 9.4.3.</b> In the Build Lab, the gear picker now opens over the build you are not changing, so the one you are changing stays in view with its stats. The arrows show what each piece would change. Prefer the old place? Choose Move to bottom.</li>' +
        '<li><b>New in 9.4.2.</b> % ATK counts as a share of your Attack on every item. In the Build Lab, the gear picker can open beside the build you are changing, and the cloaks it picks come upgraded.</li>' +
        '<li><b>New in 9.4.</b> Every gear stat the game lists can be read, filtered and set as a gear goal, and items show their Gear Score. The Calculator spells out your whole 2x Gather. About a thousand items without a picture now borrow one. Build Lab cloaks can be upgraded to +4, and the World Atlas shows recommended stats, with the resist each special enemy asks for.</li>' +
        '<li><b>New in 9.3.1.</b> The Housing Planner counts your whole 2x Gather too: gear, belt and the boosts ticked in the Calculator.</li>' +
        '<li><b>New in 9.3.</b> Bonus Craft from your belt is read from your profile and counted wherever you craft: the Calculator, the Planner, Work Orders, the Jewelry Calc and the housing and construction planners. Work Orders and the Jewelry Calc also count your whole 2x Gather: gear, belt and boosts.</li>' +
        '<li><b>New in 9.2.</b> Start holds both imports side by side: your public profile, and your personal details (optional) with your loadouts and inventory.</li>' +
        '<li><b>New in 9.1.</b> Build Lab: favourites, targets for either build, gear that follows your combat level and an armoury you can move to the side. World Atlas: odds with your Item Find.</li>' +
        '<li><b>A world behind every page.</b> All 34 zones, painted, with weather. Raid guides move to the boss\'s own ground. You can turn it off in Settings.</li>' +
        '<li><b>Progress.</b> Each import is saved as a snapshot, so you see XP gained, your pace and how far your goals are.</li>' +
        '<li><b>World Atlas.</b> What you gather, who you fight and every rare drop with its odds, zone by zone.</li>' +
        '<li><b>Build Lab.</b> Build a loadout from nothing, with gems, enchants and potions. See its win chance in any zone, or set the stats you want and let it find the gear.</li>' +
        '<li><b>A Start page about you.</b> Closest tier unlocks, goals and latest gains.</li></ul><form method="dialog"><button class="bl-primary">Let\'s go</button></form>';
      var news = $$('li', d), own = news.findIndex(function (li) { return li.firstChild.textContent === 'New in ' + VERSION + '.'; });
      news.slice(0, Math.max(0, own)).forEach(function (li) { li.remove(); });
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    }
    d.showModal();
    try { localStorage.setItem('iwWorldSeenV1', VERSION); } catch (e) {}
    pill.classList.remove('is-new');
  }

  /* ══ WIRING ══════════════════════════════════════════════════════ */
  var pill = $('.ver-pill');
  pill.tabIndex = 0;
  pill.setAttribute('role', 'button');
  pill.title = 'What\'s new';
  try { pill.classList.toggle('is-new', localStorage.getItem('iwWorldSeenV1') !== VERSION); } catch (e) {}
  pill.addEventListener('click', whatsNew);
  pill.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); whatsNew(); } });

  $('.rail .quick-links').insertAdjacentHTML('beforeend', '<button type="button" class="quick-link-btn w-cap"><span class="ql-icon" aria-hidden="true">📍</span><span></span></button>');
  $('.rail .rail-mini').insertAdjacentHTML('beforeend', '<small class="w-count"></small>');
  $$('#goal-grid .goal-card').forEach(function (c) {
    var tab = (/switchTab\('([\w-]+)'\)/.exec(c.getAttribute('onclick')) || [])[1];
    c.style.setProperty('--art', 'url("' + new URL(art(tab === 'raids' ? 26 : tab === 'atlas' ? 34 : SCENES[tab === 'gear' ? 'gear-new' : tab] || 20, true), location.href) + '")');
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-whats-new], .w-cap, #hq button, #pg-root button, #at-root button');
    if (!t) return;
    if (t.hasAttribute('data-whats-new')) { e.preventDefault(); return whatsNew(); }
    if (t.classList.contains('iw-item-ref')) return;
    var d = t.dataset;
    if (d.to) return openCalc(d.skill, d.to);
    if (d.step) return travel(at + Number(d.step), true);
    if (d.zone) return travel(Number(d.zone), true);
    if (d.tier) { switchTab('database'); var sel = $('#idb-tier-select'); sel.value = d.tier; sel.dispatchEvent(new Event('change')); return; }
    if (d.range) { range = Number(d.range); return progress(); }
    if ('focus' in d) { focus = d.focus; return progress(); }
    if (d.go === 'progress') return switchTab('progress');
    if (d.go === 'import') { switchTab('home'); return window.iwFocusImport(); }
    if (d.go === 'csv') return csv();
    if (d.go === 'clear' && confirm('Delete every snapshot and goal for this character? This cannot be undone.')) { var b = readBook(); delete b.who[b.cur]; b.cur = null; writeBook(b); progress(); }
  });
  $('#at-luck').addEventListener('input', function () { if (tabNow() === 'atlas' && at) stage(); });
  document.addEventListener('change', function (e) {
    var k = e.target.dataset && e.target.dataset.goal;
    if (k) { setGoal(k, parseInt(e.target.value, 10) || 0); progress(); }
  });
  document.addEventListener('keydown', function (e) {
    if (tabNow() !== 'atlas' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || $('dialog[open]')) return;
    if (e.key === 'ArrowLeft') travel(at - 1); else if (e.key === 'ArrowRight') travel(at + 1);
  });
  // Raid guides mark the open boss on their pane; the scene follows it.
  new MutationObserver(function () { if (tabNow() === 'raids') show(zoneFor('raids')); }).observe($('#tab-raids'), { attributes: true, attributeFilter: ['data-rg-boss'] });
  // Fetch the next page's scene while the pointer is on its button.
  $$('.rail .tab-btn[data-tab]').forEach(function (b) {
    b.addEventListener('pointerenter', function () { if (shown) new Image().src = art(zoneFor(b.dataset.tab)); }, { once: true });
  });
  var timer = 0;   // one import, one snapshot, one repaint
  function settle() {
    clearTimeout(timer);
    timer = setTimeout(function () { record(); var t = tabNow(); if (t === 'atlas') atlas(); else if (t === 'home' || t === 'progress') { show(zoneFor(t)); if (t === 'home') home(); else progress(); } }, 450);
  }
  addEventListener('iw:profile', settle);
  addEventListener('iw:skinchange', function () { window.iwWorldEnter(); });
  setInterval(countdown, 60000);
  countdown();
  window.iwWorldEnter();
  settle();

  /* ══ SUITE AH ════════════════════════════════════════════════════
     Run on purpose against made-up snapshots; nothing is written. */
  window.iwWorldSelfCheck = function () {
    var fail = [], keep = localStorage.getItem(KEY);
    function ok(label, cond) { if (!cond) fail.push(label); }
    try {
      ok('34 zones with a tint and weather', ZONES.length === 35 && ZONES.slice(1).every(function (z) { return z[0] && /^\d+ \d+ \d+$/.test(z[1]) && /^(leaf|dust|snow|star|ember|rain|bubble)$/.test(z[2]); }));
      ok('every page has a scene', $$('.tab-pane').every(function (p) { var t = p.id.slice(4); return SCENES[t] || /^(home|atlas|raids)$/.test(t); }));
      ok('every raid guide has a scene', window.iwRaidGuide.order.every(function (k) { return BOSSES[k]; }));
      ok('every tab button has a pane', $$('.tab-btn[data-tab]').every(function (b) { return $('#tab-' + b.dataset.tab); }));
      // Atlas: every zone is filled, and no zone line in the data is lost.
      var z = zones(), lines = 0, read = 0;
      for (var i = 1; i <= 34; i++) ok('zone ' + i + ' has gathering and enemies', z[i].gather.length >= 4 && z[i].foes.length >= 1 && z[i].gather.every(function (d) { return VERBS[d.who]; }));
      IDB_STATE.items.forEach(function (it) {
        String(it.acqDetail || it.acqSummary || '').split(' | ').forEach(function (l) {
          if (!/^(Gathered(:| —) .+\(Zone \d+\)|Combat drop.+\(Zone \d+\)|(Ultra-r|R)are zone drop)/.test(l)) return;
          lines++; if (readSource(l)) read++;
        });
      });
      ok('all zone source lines read (' + read + ' of ' + lines + ')', lines > 500 && read === lines);
      var one = readSource('Rare zone drop — Fighting the Cinderthrone Warlord (Zone 18) — 1 in 20,000 per win for one of 8 possible pieces, so 1 in 160,000 for this exact piece');
      ok('exact-piece odds win over the shared roll', one && one.zone === 18 && one.who === 'Cinderthrone Warlord' && one.rate === '1 in 160,000');
      ok('the feed\'s dash wording is read too', (readSource('Gathered — Mine Copper (Zone 1)') || {}).who === 'Mine');
      ok('every zone has its gem, 1 in 100 x tier', Object.keys(z).every(function (t) { return z[t].gem && z[t].gem.rate === '1 in ' + (100 * t).toLocaleString('en-US'); }));
      ok('a second enemy lives in Zone 18 to 34 only', Object.keys(z).every(function (t) { return !!z[t].second === (t >= 18) && (!z[t].second || z[t].foes.indexOf(z[t].second) >= 0); }));
      ok('recommended stats, and the special enemy\'s resist', /591 ATK.*632 DEF.*90 Frost Resist.*Stilltime Revenant/.test(fightNeeds(28, z[28].second)) && /30 Fire/.test(fightNeeds(18, z[18].second)) && !/Resist/.test(fightNeeds(17, '')));
      ok('Item Find boosts every fight drop and gem, and nothing gathered', Object.keys(z).every(function (t) {
        function lucky(d) { return /Item Find/.test(d.item.dropBoostedBy); }
        return z[t].common.concat(z[t].rare, z[t].gem).every(lucky) && !z[t].gather.some(lucky); }));
      ok('Item Find maths', boosted('1 in 2,500', 150) === '1 in 1,000' && boosted('55%', 50) === '82.5%' && boosted('55%', 100) === 'Guaranteed' && boosted('1 in 100', 0) === '1 in 100' && boosted('', 50) === '');
      // Snapshots: total XP round trip, no duplicates, no sample, ordered.
      ok('total XP is cumulative', total(67, 209636086) === 209636086 || Math.abs(total(67, 209636086) - 209636086) < 2);
      ok('XP inside a level is lifted to a total', total(10, 5) === totalXPToReach(1, 10) + 5);
      var A = { id: 'x', displayName: 'X', skills: [{ skillKey: 'mining', level: 20, xp: Math.round(totalXPToReach(1, 20)) + 10 }] };
      var B = { id: 'x', displayName: 'X', skills: [{ skillKey: 'mining', level: 21, xp: Math.round(totalXPToReach(1, 21)) + 10 }] };
      var b = addSnap({ cur: null, who: {} }, A, 10 * DAY);
      addSnap(b, A, 11 * DAY); addSnap(b, B, 12 * DAY); addSnap(b, A, 5 * DAY);
      var s = b.who['x:standard'].snaps, g = gains(s, 0);
      ok('unchanged and out-of-order imports add nothing (' + s.length + ')', s.length === 2);
      ok('gains', g.levels === 1 && g.days === 2 && Math.abs(g.xp - xpForLevel(20)) < 2);
      ok('the sample character is never recorded', !Object.keys(addSnap({ who: {} }, Object.assign({ __iwBundledTestProfile: true }, A), 1).who).length);
      ok('a short range still has a baseline', gains(s, 1).base === s[0] && gains(s, 7).base === s[0]);
      var st = goalState({ to: 22, from: s[0].s.mining[1] }, s[1].s.mining[1], xpForLevel(21));
      ok('goal is part way, about a day out', st.pct > .4 && st.pct < .6 && st.days > .9 && st.days <= 1);
      ok('a reached goal reads as done', goalState({ to: 21, from: 0 }, s[1].s.mining[1], 1).pct === 1);
      ok('tiers follow TIER_LVL', tierAt(68) === 17 && tierAt(69) === 18 && tierAt(200) === 34 && tierAt(0) === 0);
      ok('nothing was written', localStorage.getItem(KEY) === keep);
    } catch (e) { fail.push('suite threw: ' + (e && e.message ? e.message : String(e))); }
    if (fail.length) console.warn('[World] FAILED:', fail.join(' | '));
    return fail;
  };
})();
