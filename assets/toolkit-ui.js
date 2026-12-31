/* ════════════════════════════════════════════════════════════════════
   TOOLKIT UI (v8.2) — quick search and the Build Lab
   ────────────────────────────────────────────────────────────────────
   Loaded by index.html after every engine script. It owns NO game rules:
   item stats come from iwParseGearStats, sets from iwActiveSetsForSlots,
   sockets from iwSlotSocketsFor, gems from CUT_GEM_EFFECT, "best for"
   builds from iwBuildGoalLoadout and boss resist from the Raid Guides.
   Suite AG pins that the lab's total for the worn gear equals
   iwReadEquippedSet()'s, so the two can never drift apart unnoticed.

   Controls here carry no ids on purpose: IWStore snapshots every
   input/select with an id, and none of this belongs in iw_state_v2.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = iwTipEsc;

  function calm() {
    return document.hidden || document.body.classList.contains('force-reduce-motion') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ══ BUILD LAB ═══════════════════════════════════════════════════ */
  var KEY = 'iwBuildLabV1';
  var SHARE = '#build=';
  var STATS = [
    ['atk', 'Attack', ''], ['atkPct', '% Attack', '%'], ['def', 'Defence', ''],
    ['xpPerTask', 'XP per task', ''], ['gather', '2x Gather', '%'], ['itemFind', 'Item Find', '%'],
    ['goldFind', 'Gold Find', '%'], ['fire', 'Fire Resist', ''], ['frost', 'Frost Resist', ''],
    ['lightning', 'Lightning Resist', ''], ['warfare', 'Warfare', '']
  ];
  var GOALS = [
    ['attack', 'Attack'], ['defence', 'Defence'], ['xptask', 'XP per task'], ['gather', '2x Gather'],
    ['itemfind', 'Item Find'], ['goldfind', 'Gold Find'], ['fire', 'Fire Resist'],
    ['frost', 'Frost Resist'], ['lightning', 'Lightning Resist'], ['zonecombat', 'Zone combat']
  ];
  // One slot order for both sides: armour down the left, the rest down the right.
  var LAB_SLOTS = ['helmet', 'weapon', 'chest', 'shield', 'legs', 'ring', 'gloves', 'amulet', 'boots', 'belt', 'cloak', 'trinket'];
  var STAT_LABEL = {}, STAT_UNIT = {};
  STATS.forEach(function (s) { STAT_LABEL[s[0]] = s[1]; STAT_UNIT[s[0]] = s[2]; });

  var state = null, undo = [], open = null, sheet = null, root = null;

  // ── Items ─────────────────────────────────────────────────────────
  var cache = { rev: null };
  function items() {
    var rev = iwItemDataRevision();
    if (cache.rev !== rev || !cache.byId) {
      cache = { rev: rev, byId: new Map(), bySlot: {}, stats: new Map() };
      iwGearPlannerItems().forEach(function (r) {
        var slot = r && r.cat === 'Equipment' && r.id ? iwItemSlotKey(r) : '';
        if (!slot) return;
        cache.byId.set(r.id, r);
        (cache.bySlot[slot] = cache.bySlot[slot] || []).push(r);
      });
    }
    return cache;
  }
  function rowOf(id) { return id ? items().byId.get(id) || null : null; }
  function itemStats(row) {
    var c = items(), s = c.stats.get(row.id);
    if (!s) {
      s = Object.assign({}, iwParseGearStats(row), { atkPct: iwItemAtkPct(row) });
      c.stats.set(row.id, s);
    }
    return s;
  }
  function socketsOf(entry, slot) {
    var row = rowOf(entry && entry.id);
    return row ? Math.max(0, iwSlotSocketsFor(row, slot) || 0) : 0;
  }
  function gemText(t) {
    var fx = CUT_GEM_EFFECT[t];
    return '+' + fx.value + STAT_UNIT[fx.stat] + ' ' + STAT_LABEL[fx.stat];
  }

  // ── The model: build → totals ─────────────────────────────────────
  function addStats(into, from) {
    STATS.forEach(function (s) { into[s[0]] += Number(from[s[0]]) || 0; });
  }
  function zero() { var t = {}; STATS.forEach(function (s) { t[s[0]] = 0; }); return t; }

  /** Gear + gems + set bonuses. `live` also counts entry.x: the enchants,
      plates and cloak upgrades that came with imported gear. */
  function evaluate(build, live) {
    var t = zero(), physical = {};
    SLOT_ORDER.forEach(function (slot) {
      var e = build.slots[slot];
      if (!e) return;
      var row = rowOf(e.id);
      if (row) {
        physical[slot] = { winner: row };
        addStats(t, itemStats(row));
        e.g.slice(0, socketsOf(e, slot)).forEach(function (g) {
          if (g) t[CUT_GEM_EFFECT[g].stat] += CUT_GEM_EFFECT[g].value;
        });
      }
      // An item the database does not know has nothing BUT its own numbers.
      if (e.x && (live || !row)) addStats(t, e.x);
    });
    var sets = iwActiveSetsForSlots(physical, 'balanced') || [];
    sets.forEach(function (s) { addStats(t, iwSetBonusStats(s.bonus)); });
    return { totals: t, sets: sets };
  }

  // ── Where builds come from ────────────────────────────────────────
  /** An equipped item (profile shape) → entry. `full` is its complete stat
      bundle; whatever gear + known gems do not explain is kept in x. */
  function entryFrom(item, row, sockets, full) {
    var e = { id: row ? row.id : null, n: row ? row.name : String(item.name || 'Unknown item'), g: [] };
    var known = row ? Object.assign({}, itemStats(row)) : zero();
    (sockets || []).forEach(function (s, i) {
      var fx = s && s.state === 'filled' && CUT_GEM_EFFECT[s.gemTier];
      e.g[i] = fx && fx.stat === s.stat && fx.value === Number(s.value) ? s.gemTier : 0;
      if (e.g[i]) known[fx.stat] += fx.value;
    });
    var x = {};
    STATS.forEach(function (s) {
      var d = (Number(full[s[0]]) || 0) - (known[s[0]] || 0);
      if (s[0] !== 'atkPct' && Math.abs(d) > 1e-9) x[s[0]] = d;
    });
    if (Object.keys(x).length) e.x = x;
    return e;
  }
  function wornBuild() {
    var w = iwReadEquippedSet();
    if (!w) return null;
    var b = { name: 'My gear', slots: {} };
    SLOT_ORDER.forEach(function (slot) {
      var c = w.slots[slot];
      if (!c) return;
      var full = Object.assign({}, c.stats);
      ((c.cloakUpgrade && c.cloakUpgrade.stats) || []).forEach(function (l) {
        if (l && l.stat) full[l.stat] = (full[l.stat] || 0) + (Number(l.value) || 0);
      });
      b.slots[slot] = entryFrom(c.item, rowOf(c.db && c.db.id), c.liveSockets, full);
    });
    return b;
  }
  function loadoutBuild(lo) {
    var b = { name: lo.name, slots: {} };
    SLOT_ORDER.forEach(function (slot) {
      var it = lo.equipped && lo.equipped[slot];
      if (!it) return;
      var db = iwResolveDbItem(it), row = rowOf(db && db.id);
      var base = row ? iwParseGearStats(row) : { atk: Number(it.atk) || 0, def: Number(it.def) || 0, xpPerTask: Number(it.xp) || 0 };
      var live = iwApplyLiveSocketEffects(base, it, slot);
      b.slots[slot] = entryFrom(it, row, live.statuses, live.stats);
    });
    return b;
  }
  function withGoal(goal, fn) {
    var saved = IW_GEAR_GOAL;
    IW_GEAR_GOAL = goal;
    try { return fn(); } finally { IW_GEAR_GOAL = saved; }
  }
  function goalBuild(goal, level) {
    var b = { name: 'Best ' + GOALS.filter(function (g) { return g[0] === goal; })[0][1], slots: {} };
    var lo = iwBuildGoalLoadout(level, goal);
    // Defence has no gem of its own: the engine falls back to Attack gems.
    var gem = withGoal(goal, iwRecommendSocketGem) || withGoal('attack', iwRecommendSocketGem);
    SLOT_ORDER.forEach(function (slot) {
      var row = rowOf(lo.slots[slot] && lo.slots[slot].winner && lo.slots[slot].winner.id);
      if (row) b.slots[slot] = newEntry(row, slot, gem ? gem.tier : 0);
    });
    return b;
  }
  function newEntry(row, slot, gem) {
    var e = { id: row.id, n: row.name, g: [] };
    for (var i = 0, n = socketsOf(e, slot); i < n; i++) e.g.push(gem || 0);
    return e;
  }
  function wearable(row, level) { return iwRaidItemReleased(row) && iwCanEquip(row, level); }
  function diceBuild(level) {
    var b = { name: 'Lucky roll', slots: {} };
    SLOT_ORDER.forEach(function (slot) {
      var pool = (items().bySlot[slot] || []).filter(function (r) { return wearable(r, level); })
        .sort(function (a, c) { return (c.tier || 0) - (a.tier || 0); });
      // The best third by tier: a roll should be silly, not useless.
      var row = pool[Math.floor(Math.random() * Math.ceil(pool.length / 3))];
      if (row) b.slots[slot] = newEntry(row, slot, 1 + Math.floor(Math.random() * iwGemSuggestCap()));
    });
    return b;
  }

  // ── Trust boundary: storage and share links ───────────────────────
  function clean(raw) {
    var b = { name: String((raw && raw.name) || 'Build').slice(0, 40), slots: {} };
    var slots = (raw && typeof raw.slots === 'object' && raw.slots) || {};
    SLOT_ORDER.forEach(function (slot) {
      var e = slots[slot];
      if (!e || typeof e !== 'object') return;
      var row = rowOf(typeof e.id === 'string' ? e.id : '');
      if (row && iwItemSlotKey(row) !== slot) return;
      if (!row && !e.x) return;
      var out = { id: row ? row.id : null, n: row ? row.name : String(e.n || 'Unknown item').slice(0, 80), g: [] };
      (Array.isArray(e.g) ? e.g : []).slice(0, 4).forEach(function (g) {
        out.g.push(CUT_GEM_EFFECT[g] ? Number(g) : 0);
      });
      if (e.x && typeof e.x === 'object') {
        var x = {};
        STATS.forEach(function (s) { if (isFinite(e.x[s[0]]) && Number(e.x[s[0]])) x[s[0]] = Number(e.x[s[0]]); });
        if (Object.keys(x).length) out.x = x;
      }
      b.slots[slot] = out;
    });
    return b;
  }
  function encode(build) {
    var s = {};
    SLOT_ORDER.forEach(function (slot) {
      var e = build.slots[slot];
      if (e && e.id) s[slot] = [e.id].concat(e.g);
    });
    var bytes = new TextEncoder().encode(JSON.stringify({ n: build.name, s: s }));
    return btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  /** Share code → build, or null for anything that is not one. */
  function decode(code) {
    try {
      var bin = atob(String(code).replace(/-/g, '+').replace(/_/g, '/'));
      var raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })));
      var slots = {};
      Object.keys(raw.s).forEach(function (k) { slots[k] = { id: raw.s[k][0], g: raw.s[k].slice(1) }; });
      var b = clean({ name: raw.n, slots: slots });
      return Object.keys(b.slots).length ? b : null;
    } catch (e) { return null; }
  }

  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    raw = raw || {};
    state = {
      a: raw.a ? clean(raw.a) : null, b: raw.b ? clean(raw.b) : null,
      saved: (Array.isArray(raw.saved) ? raw.saved : []).slice(0, 30).map(clean),
      live: !!raw.live, level: Number(raw.level) || 0,
      stat: STAT_LABEL[raw.stat] ? raw.stat : 'atk', plus: raw.plus >= 0 && raw.plus <= 4 ? Number(raw.plus) : 4,
      wear: raw.wear !== false
    };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function level() { return state.level || Number(appState.combatLevel) || 100; }

  function empty(name) { return { name: name, slots: {} }; }
  /** First visit: your gear against the best Attack build for your level. */
  function seed() {
    if (!state.a) state.a = wornBuild() || goalBuild('defence', level());
    if (!state.b) state.b = goalBuild('attack', level());
  }

  function commit(fn) {
    undo.push(JSON.stringify([state.a, state.b]));
    if (undo.length > 40) undo.shift();
    fn();
    save();
  }

  // ── Drawing ───────────────────────────────────────────────────────
  function shown(v) { return Math.round(v); }   // the character sheet's rounding
  function icon(name, slot) {
    // shortcut: belt art stops at Lv. 50, drop this line when the atlas has the rest.
    name = name.replace(/^(Enchanted Belt Lv\. )(\d+)$/, function (_, b, n) { return b + Math.min(50, n); });
    return IW_GEAR_SPRITES.markup(name, SLOT_META[slot].icon);
  }
  function sideName(side) { return 'Build ' + side.toUpperCase(); }

  function skeleton() {
    var embers = '';
    for (var i = 0; i < 14; i++)
      embers += '<i style="left:' + (4 + i * 7) + '%;animation-delay:-' + (i * 1.7 % 9).toFixed(1) + 's;animation-duration:' + (7 + i % 5) + 's"></i>';
    function side(k) {
      return '<section class="bl-side" data-bl-side="' + k + '" aria-label="' + sideName(k) + '">' +
        '<div class="bl-side-head"><span class="bl-badge" aria-hidden="true">' + k.toUpperCase() + '</span>' +
        '<select data-bl-source="' + k + '" aria-label="Load gear into ' + sideName(k) + '"></select></div>' +
        '<div class="bl-slots"></div><div class="bl-sets"></div></section>';
    }
    root.innerHTML =
      '<div class="bl-tools">' +
        '<label class="bl-level">Combat level <input type="number" min="1" max="200" data-bl="level"></label>' +
        '<label class="bl-check"><input type="checkbox" data-bl="live"> Count my live enchants and plates</label>' +
        '<span class="bl-gap"></span>' +
        '<button type="button" data-bl-do="undo">↶ Undo</button>' +
        '<button type="button" data-bl-do="swap">⇄ Swap sides</button>' +
        '<button type="button" data-bl-do="copy">Copy A to B</button>' +
        '<button type="button" data-bl-do="dice">🎲 Surprise me</button>' +
      '</div>' +
      '<div class="bl-arena"><div class="bl-embers" aria-hidden="true">' + embers + '</div>' + side('a') +
        '<section class="bl-duel" aria-label="Stat comparison">' +
          '<p class="bl-verdict" role="status"></p>' +
          '<div class="bl-legend"><span class="is-a">Build A</span><span class="is-b">Build B</span></div>' +
          '<div class="bl-rows">' + STATS.map(function (s) {
            return '<div class="bl-row" data-stat="' + s[0] + '"><b class="bl-val" data-v="a">0</b>' +
              '<span class="bl-bar is-a"><i></i></span><span class="bl-name">' + s[1] + '</span>' +
              '<span class="bl-bar is-b"><i></i></span><b class="bl-val" data-v="b">0</b><span class="bl-delta"></span></div>';
          }).join('') + '</div>' +
          '<div class="bl-actions"><button type="button" class="bl-primary" data-bl-do="share">Copy link to Build B</button>' +
          '<button type="button" data-bl-do="save">Save Build B</button></div>' +
        '</section>' + side('b') + '</div>' +
      '<section class="bl-raids"><h3>Ready for a raid?</h3>' +
        '<p>The gear resist and combat level each boss asks for, with Ward up. A minus shows how much resist a build is short.</p><div class="bl-bosses"></div></section>';
  }

  function paintSide(side) {
    var b = state[side], other = state[side === 'a' ? 'b' : 'a'], host = $('[data-bl-side="' + side + '"]', root);
    $('.bl-slots', host).innerHTML = LAB_SLOTS.map(function (slot) {
      var e = b.slots[slot], o = other.slots[slot], n = e ? socketsOf(e, slot) : 0, pips = '';
      for (var i = 0; i < n; i++) pips += '<i' + (e.g[i] ? ' data-gem="' + CUT_GEM_EFFECT[e.g[i]].stat + '"' : '') + '></i>';
      var same = (e && e.id) === (o && o.id);
      var on = open && open.side === side && open.slot === slot;
      return '<button type="button" class="bl-slot' + (e ? '' : ' is-empty') + (same ? '' : ' is-diff') + (on ? ' is-open' : '') +
        '" data-slot="' + slot + '" title="' + esc(e ? e.n : 'Empty ' + SLOT_META[slot].label.toLowerCase() + ' slot') +
        '" aria-label="' + esc(sideName(side) + ', ' + SLOT_META[slot].label + ': ' + (e ? e.n : 'empty')) + '">' +
        (e ? icon(e.n, slot) : '<span class="bl-ghost" aria-hidden="true">' + SLOT_META[slot].icon + '</span>') +
        '<span class="bl-pips" aria-hidden="true">' + pips + '</span></button>';
    }).join('');
  }

  function paintSources() {
    var saved = state.saved.map(function (b, i) { return ['saved:' + i, b.name]; });
    var loadouts = window.iwPlayerLoadouts.list().map(function (l) { return ['loadout:' + l.id, l.name]; });
    function group(label, rows) {
      return rows.length ? '<optgroup label="' + label + '">' + rows.map(function (r) {
        return '<option value="' + esc(r[0]) + '">' + esc(r[1]) + '</option>';
      }).join('') + '</optgroup>' : '';
    }
    ['a', 'b'].forEach(function (k) {
      $('[data-bl-source="' + k + '"]', root).innerHTML = '<option value="" selected>' + esc(state[k].name) + '</option>' +
        group('My character', window.IWProfile && window.IWProfile.equipped ? [['worn', 'My gear']] : []) +
        group('Saved builds', saved) + group('player.json loadouts', loadouts) +
        group('Best for my level', GOALS.map(function (g) { return ['goal:' + g[0], 'Best ' + g[1]]; })) +
        group('Other', [['empty', 'Start empty']]);
    });
  }

  function tween(el, to, unit) {
    var from = Number(el.dataset.now) || 0;
    el.dataset.now = to;
    var token = el._blTween = {};
    var done = function () { if (el._blTween === token) el.textContent = to.toLocaleString() + unit; };
    if (from === to || calm()) return done();
    var t0 = performance.now();
    (function step(t) {
      if (el._blTween !== token) return;
      var p = Math.min(1, Math.max(0, (t - t0) / 380));
      if (p >= 1) return done();
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))).toLocaleString() + unit;
      requestAnimationFrame(step);
    })(t0);
    setTimeout(done, 600);   // a throttled tab never finishes the frames
  }

  function verdict(a, b) {
    var gains = [], losses = [];
    STATS.forEach(function (s) {
      var x = shown(a[s[0]]), y = shown(b[s[0]]), d = y - x;
      if (d) (d > 0 ? gains : losses).push({ w: Math.abs(d) / Math.max(Math.abs(x), Math.abs(y)), t: '<b>' + Math.abs(d).toLocaleString() + s[2] + '</b> ' + s[1] });
    });
    function top(list) {
      return list.sort(function (p, q) { return q.w - p.w; }).slice(0, 2).map(function (l) { return l.t; }).join(' and ');
    }
    if (!gains.length && !losses.length) return 'Dead even. Pick any slot to change a piece.';
    if (!losses.length) return 'Build B is ahead across the board: ' + top(gains) + ' more.';
    if (!gains.length) return 'Build A is ahead across the board: ' + top(losses) + ' more.';
    return 'Build B gains ' + top(gains) + ', and gives up ' + top(losses) + '.';
  }

  /** `trial` = { side, build } while a piece in the armoury is hovered. */
  function paintDuel(trial) {
    var ev = {};
    ['a', 'b'].forEach(function (k) { ev[k] = evaluate(trial && trial.side === k ? trial.build : state[k], state.live); });
    var A = ev.a.totals, B = ev.b.totals;
    $('.bl-duel', root).classList.toggle('is-trial', !!trial);
    $('.bl-verdict', root).innerHTML = verdict(A, B);
    if (sheet) $('.bl-sheet-verdict', sheet).innerHTML = verdict(A, B);   // phones: the shelf covers the duel
    $$('.bl-row', root).forEach(function (row) {
      var k = row.dataset.stat, a = shown(A[k]), b = shown(B[k]), top = Math.max(a, b, 1), d = b - a;
      tween($('[data-v="a"]', row), a, STAT_UNIT[k]);
      tween($('[data-v="b"]', row), b, STAT_UNIT[k]);
      $('.is-a i', row).style.transform = 'scaleX(' + Math.max(0, a) / top + ')';
      $('.is-b i', row).style.transform = 'scaleX(' + Math.max(0, b) / top + ')';
      row.classList.toggle('is-zero', !a && !b);
      row.classList.toggle('a-wins', a > b);
      row.classList.toggle('b-wins', b > a);
      var chip = $('.bl-delta', row);
      chip.className = 'bl-delta' + (d > 0 ? ' up' : d < 0 ? ' down' : '');
      chip.textContent = d ? (d > 0 ? '▲ ' : '▼ ') + Math.abs(d).toLocaleString() : '';
    });
    ['a', 'b'].forEach(function (k) {
      $('[data-bl-side="' + k + '"] .bl-sets', root).innerHTML = ev[k].sets.map(function (s) {
        return '<span class="bl-set"><b>' + esc(s.label) + '</b> ' + esc((s.bonus && s.bonus.label) || '') + '</span>';
      }).join('') || '<span class="bl-set is-none">No set bonus</span>';
    });
    var raid = window.iwRaidGuide;
    $('.bl-bosses', root).innerHTML = raid.order.map(function (key) {
      var g = raid.guides[key], need = raid.gearResist(g).wardUp, lvl = level() >= g.combat;
      function mark(k) {
        var short = need - shown(ev[k].totals[g.element]);
        return '<span class="bl-mark is-' + k + (short <= 0 && lvl ? ' ok' : '') + '">' + k.toUpperCase() + ' ' +
          (short > 0 ? '−' + short : lvl ? '✓' : 'Lv') + '</span>';
      }
      return '<button type="button" class="bl-boss" data-element="' + g.element + '" data-bl-boss="' + esc(key) + '" title="Open the raid guide">' +
        '<b>' + esc(g.name.split(',')[0]) + (g.mode && g.mode !== 'Normal' ? ' ' + esc(g.mode) : '') + '</b>' +
        '<small>' + need + ' ' + STAT_LABEL[g.element] + ' · Lv ' + g.combat + '</small><span>' + mark('a') + mark('b') + '</span></button>';
    }).join('');
  }

  function paint() {
    $('[data-bl="level"]', root).value = level();
    $('[data-bl="live"]', root).checked = state.live;
    $('[data-bl-do="undo"]', root).disabled = !undo.length;
    paintSources();
    paintSide('a'); paintSide('b');
    paintDuel();
    if (open) paintSheet();
  }

  // ── The armoury: a shelf of gear along the foot of the screen ─────
  function withPiece(build, slot, row) {
    var b = { name: build.name, slots: Object.assign({}, build.slots) };
    if (!row) { delete b.slots[slot]; return b; }
    // Sockets the old piece had keep their gems; new ones take the build's own
    // gem, so passing through a piece with no sockets loses nothing.
    var old = b.slots[slot], gem = 0;
    SLOT_ORDER.forEach(function (k) { if (b.slots[k]) b.slots[k].g.forEach(function (g) { gem = gem || g; }); });
    var e = newEntry(row, slot, gem);
    if (old) e.g = e.g.map(function (g, i) { return i < old.g.length ? old.g[i] : g; });
    b.slots[slot] = e;
    return b;
  }
  function edited(build) {
    return / \(edited\)$/.test(build.name) ? build.name : build.name.slice(0, 31) + ' (edited)';
  }

  /** One card per item family, at the highest upgrade up to "+N". */
  function shelf() {
    var q = $('[data-bl="q"]', sheet).value.trim().toLowerCase(), fam = {}, lv = level();
    (items().bySlot[open.slot] || []).forEach(function (r) {
      var m = /\+(\d)$/.exec(r.name), plus = m ? Number(m[1]) : 0, base = r.name.replace(/\+\d$/, '');
      if (plus > state.plus || (q && r.name.toLowerCase().indexOf(q) < 0)) return;
      if (state.wear ? !wearable(r, lv) : !iwRaidItemReleased(r)) return;
      if (!fam[base] || plus > fam[base].plus) fam[base] = { row: r, plus: plus };
    });
    var k = state.stat;
    return Object.keys(fam).map(function (b) { var r = fam[b].row, s = itemStats(r); return { row: r, v: s[k], c: s.atk + s.def }; })
      .sort(function (a, b) { return b.v - a.v || b.c - a.c || (b.row.tier || 0) - (a.row.tier || 0); });
  }

  function buildSheet() {
    sheet = document.createElement('section');
    sheet.className = 'bl-sheet';
    sheet.hidden = true;
    sheet.setAttribute('aria-label', 'Armoury');
    sheet.innerHTML =
      '<div class="bl-sheet-head"><h3 tabindex="-1"></h3><div class="bl-gems"></div><span class="bl-gap"></span>' +
        '<button type="button" data-bl-do="remove">Remove</button>' +
        '<button type="button" data-bl-do="close" aria-label="Close the armoury">✕</button></div>' +
      '<p class="bl-sheet-verdict"></p>' +
      '<div class="bl-filters"><input type="search" data-bl="q" placeholder="Find a piece" aria-label="Find a piece">' +
        '<label>Sort by <select data-bl="stat">' + STATS.map(function (s) { return '<option value="' + s[0] + '">' + s[1] + '</option>'; }).join('') + '</select></label>' +
        '<label>Upgrades <select data-bl="plus">' + [0, 1, 2, 3, 4].map(function (n) { return '<option value="' + n + '">up to +' + n + '</option>'; }).join('') + '</select></label>' +
        '<label class="bl-check"><input type="checkbox" data-bl="wear"> Only what I can wear</label></div>' +
      '<div class="bl-shelf"></div>';
    document.body.appendChild(sheet);   // body, so no animated ancestor can trap it
    sheet.addEventListener('click', onClick);
    sheet.addEventListener('change', onChange);
    sheet.addEventListener('input', function (e) { if (e.target.dataset.bl === 'q') paintShelf(); });
    ['pointerover', 'focusin'].forEach(function (t) {
      sheet.addEventListener(t, function (e) {
        if (e.pointerType === 'touch') return;
        var c = e.target.closest('.bl-card');
        paintDuel(c ? { side: open.side, build: withPiece(state[open.side], open.slot, rowOf(c.dataset.id)) } : null);
      });
    });
    sheet.addEventListener('pointerleave', function () { if (open) paintDuel(); });
    // A mouse wheel moves the shelf sideways.
    $('.bl-shelf', sheet).addEventListener('wheel', function (e) {
      if (!e.deltaX && this.scrollWidth > this.clientWidth) { this.scrollLeft += e.deltaY; e.preventDefault(); }
    }, { passive: false });
  }

  function paintShelf() {
    var LIMIT = 60, list = shelf(), k = state.stat, cur = state[open.side].slots[open.slot];
    var row = rowOf(cur && cur.id), now = row ? itemStats(row)[k] : 0;
    $('.bl-shelf', sheet).innerHTML = list.slice(0, LIMIT).map(function (c) {
      var d = shown(c.v) - shown(now), mine = cur && cur.id === c.row.id;
      return '<button type="button" class="bl-card' + (mine ? ' is-on' : '') + '" data-id="' + esc(c.row.id) + '">' + icon(c.row.name, open.slot) +
        '<b>' + esc(c.row.name) + '</b><small>' + (c.row.tier ? 'Tier ' + c.row.tier : 'No tier') + '</small>' +
        '<span>' + shown(c.v).toLocaleString() + STAT_UNIT[k] + ' ' +
        (mine ? '<em>in build</em>' : d ? '<em class="' + (d > 0 ? 'up">▲ ' : 'down">▼ ') + Math.abs(d) + '</em>' : '') + '</span></button>';
    }).join('') + (list.length > LIMIT ? '<p>' + (list.length - LIMIT) + ' more. Search by name to find them.</p>' : '') ||
      '<p>Nothing fits. Clear the search, or allow gear above your level.</p>';
  }

  function paintSheet() {
    var e = state[open.side].slots[open.slot], n = e ? socketsOf(e, open.slot) : 0;
    sheet.dataset.side = open.side;
    $('h3', sheet).innerHTML = '<span class="bl-badge" aria-hidden="true">' + open.side.toUpperCase() + '</span>' +
      SLOT_META[open.slot].label + (e ? ' <small>' + esc(e.n) + '</small>' : '');
    var gems = '';
    for (var i = 0; i < n; i++)
      gems += '<select data-bl-gem="' + i + '" aria-label="Socket ' + (i + 1) + '"><option value="0">Empty socket</option>' +
        Object.keys(CUT_GEM_EFFECT).map(function (t) {
          return '<option value="' + t + '"' + (Number(t) === e.g[i] ? ' selected' : '') + '>' + gemText(t) + ' · ' + esc(cutGemName(t)) + '</option>';
        }).join('') + '</select>';
    if (n) gems += '<button type="button" data-bl-do="gem-all" title="Put the first gem in every socket of this build">Use in every socket</button>';
    $('.bl-gems', sheet).innerHTML = gems;
    $('[data-bl="stat"]', sheet).value = state.stat;
    $('[data-bl="plus"]', sheet).value = state.plus;
    $('[data-bl="wear"]', sheet).checked = state.wear;
    $('[data-bl-do="remove"]', sheet).hidden = !e;
    paintShelf();
  }

  function openSheet(side, slot) {
    if (!sheet) buildSheet();
    open = { side: side, slot: slot };
    $('[data-bl="q"]', sheet).value = '';
    sheet.hidden = false;
    document.body.classList.add('bl-sheet-open');
    paintSheet(); paintSide('a'); paintSide('b'); paintDuel();
    $('.bl-shelf', sheet).scrollLeft = 0;
    $('h3', sheet).focus({ preventScroll: true });
    // Keep the slot being changed in view above the shelf.
    var under = slotEl(side, slot).getBoundingClientRect().bottom + 16 - (innerHeight - sheet.offsetHeight - (parseFloat(getComputedStyle(sheet).bottom) || 0));
    if (under > 0) window.scrollBy({ top: under, behavior: calm() ? 'auto' : 'smooth' });
  }
  function closeSheet(refocus) {
    if (!open) return;
    var was = open;
    open = null;
    sheet.hidden = true;
    document.body.classList.remove('bl-sheet-open');
    paintSide('a'); paintSide('b'); paintDuel();
    if (refocus) slotEl(was.side, was.slot).focus();
  }
  function slotEl(side, slot) { return $('[data-bl-side="' + side + '"] [data-slot="' + slot + '"]', root); }

  /** The piece flies from the shelf to its slot, then the slot sparks. */
  function flyIn(card, side, slot) {
    var to = slotEl(side, slot);
    if (calm() || !card) return;
    var a = card.getBoundingClientRect(), b = to.getBoundingClientRect(), ghost = document.createElement('div');
    ghost.className = 'bl-fly';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.innerHTML = to.innerHTML;
    ghost.style.cssText = 'left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px';
    document.body.appendChild(ghost);
    var dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + 40 - b.top - b.height / 2;
    ghost.animate([
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1)' },
      { transform: 'translate(' + dx / 2 + 'px,' + (dy / 2 - 60) + 'px) scale(1.35)', offset: .55 },
      { transform: 'none' }
    ], { duration: 420, easing: 'cubic-bezier(.3,.7,.3,1)' });
    setTimeout(function () { ghost.remove(); spark(to, side); }, 400);
  }
  function spark(el, side) {
    var r = el.getBoundingClientRect();
    el.classList.add('is-struck');
    setTimeout(function () { el.classList.remove('is-struck'); }, 700);
    for (var i = 0; i < 12; i++) {
      var p = document.createElement('i'), ang = Math.PI * 2 * i / 12 + Math.random() * .4, far = 34 + Math.random() * 34;
      p.className = 'bl-spark is-' + side;
      p.style.cssText = 'left:' + (r.left + r.width / 2) + 'px;top:' + (r.top + r.height / 2) + 'px';
      document.body.appendChild(p);
      p.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: 'translate(' + Math.cos(ang) * far + 'px,' + (Math.sin(ang) * far + 14) + 'px) scale(0)', opacity: 0 }],
        { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(.1,.7,.3,1)' });
      setTimeout(p.remove.bind(p), 760);
    }
  }

  function toast(text) {
    var t = document.createElement('div');
    t.className = 'bl-toast';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    t.textContent = text;
    setTimeout(function () { t.remove(); }, 3200);
  }

  // ── Events ────────────────────────────────────────────────────────
  var DO = {
    undo: function () {
      var was = undo.pop();
      if (was) { was = JSON.parse(was); state.a = was[0]; state.b = was[1]; save(); paint(); }
    },
    swap: function () { commit(function () { var t = state.a; state.a = state.b; state.b = t; }); paint(); },
    copy: function () { commit(function () { state.b = clean(state.a); }); paint(); },
    dice: function () {
      commit(function () { state.b = diceBuild(level()); });
      paint();
      if (!calm()) $$('[data-bl-side="b"] .bl-slot', root).forEach(function (el, i) { setTimeout(spark, i * 45, el, 'b'); });
    },
    save: function () {
      var name = window.prompt('Name this build', state.b.name.replace(/ \(edited\)$/, ''));
      if (!name || !name.trim()) return;
      state.b.name = name.trim().slice(0, 40);
      state.saved = state.saved.filter(function (b) { return b.name !== state.b.name; });
      state.saved.unshift(clean(state.b));
      state.saved = state.saved.slice(0, 30);
      save(); paint(); toast('Saved on this device. Find it in either build menu.');
    },
    share: function () {
      var url = location.origin + location.pathname + SHARE + encode(state.b);
      navigator.clipboard.writeText(url).then(function () { toast('Link copied. Anyone who opens it sees Build B.'); },
        function () { window.prompt('Copy this link', url); });
    },
    remove: function () {
      commit(function () { state[open.side] = withPiece(state[open.side], open.slot, null); state[open.side].name = edited(state[open.side]); });
      paint();
    },
    close: function () { closeSheet(true); },
    'gem-all': function () {
      var g = state[open.side].slots[open.slot].g[0] || 0;
      commit(function () {
        SLOT_ORDER.forEach(function (slot) {
          var e = state[open.side].slots[slot];
          if (e) for (var i = 0, n = socketsOf(e, slot); i < n; i++) e.g[i] = g;
        });
        state[open.side].name = edited(state[open.side]);
      });
      paint();
    }
  };

  function onClick(e) {
    var act = e.target.closest('[data-bl-do]'), card = e.target.closest('.bl-card'),
        slot = e.target.closest('.bl-slot'), boss = e.target.closest('[data-bl-boss]');
    if (act) return DO[act.dataset.blDo]();
    if (card) {
      var at = open, row = rowOf(card.dataset.id), scroll = $('.bl-shelf', sheet).scrollLeft;
      commit(function () { state[at.side] = withPiece(state[at.side], at.slot, row); state[at.side].name = edited(state[at.side]); });
      var from = card.getBoundingClientRect();
      paint();
      $('.bl-shelf', sheet).scrollLeft = scroll;
      return flyIn({ getBoundingClientRect: function () { return from; } }, at.side, at.slot);
    }
    if (slot) {
      var side = slot.closest('[data-bl-side]').dataset.blSide;
      return open && open.side === side && open.slot === slot.dataset.slot ? closeSheet(true) : openSheet(side, slot.dataset.slot);
    }
    if (boss) {
      closeSheet();
      switchTab('raids');
      var pick = $('[data-rg-boss-pick="' + boss.dataset.blBoss + '"]');
      if (pick) pick.click();
    }
  }
  function onChange(e) {
    var el = e.target, k = el.dataset.bl;
    if (el.dataset.blSource) return source(el.dataset.blSource, el.value);
    if (el.dataset.blGem) {
      commit(function () { state[open.side].slots[open.slot].g[Number(el.dataset.blGem)] = Number(el.value); state[open.side].name = edited(state[open.side]); });
      return paint();
    }
    if (k === 'level') state.level = Math.min(200, Math.max(1, parseInt(el.value, 10) || 1));
    else if (k === 'live' || k === 'wear') state[k] = el.checked;
    else if (k === 'plus') state.plus = Number(el.value);
    else if (k === 'stat') state.stat = el.value;
    else return;
    save(); paint();
  }
  function source(side, v) {
    var kind = v.split(':')[0], id = v.slice(kind.length + 1), b = null;
    if (kind === 'worn') b = wornBuild();
    if (kind === 'goal') b = goalBuild(id, level());
    if (kind === 'saved') b = clean(state.saved[Number(id)]);
    if (kind === 'loadout') b = loadoutBuild(window.iwPlayerLoadouts.list().filter(function (l) { return String(l.id) === id; })[0]);
    if (kind === 'empty') b = empty('New build');
    if (b) commit(function () { state[side] = b; });
    paint();
  }

  function enter() {
    root = $('#bl-root');
    if (!state) load();
    seed();
    if (!root.firstChild) {
      skeleton();
      root.addEventListener('click', onClick);
      root.addEventListener('change', onChange);
    }
    paint();
  }
  /** "Try it" from anywhere: put one item into Build B. */
  function tryItem(id) {
    var row = rowOf(id);
    if (!row) return false;
    switchTab('build-lab');
    var slot = iwItemSlotKey(row);
    commit(function () { state.b = withPiece(state.b, slot, row); state.b.name = edited(state.b); });
    paint();
    if (!calm()) setTimeout(function () { spark(slotEl('b', slot), 'b'); }, 450);
    return true;
  }
  function openShared() {
    if (location.hash.indexOf(SHARE) !== 0) return;
    var b = decode(location.hash.slice(SHARE.length));
    history.replaceState(null, '', location.pathname + location.search);
    if (!b) return toast('That build link is damaged, so nothing was loaded.');
    switchTab('build-lab');
    commit(function () { state.b = b; });
    paint();
    toast('Loaded “' + b.name + '” as Build B. Undo brings yours back.');
  }

  window.iwBuildLabEnter = enter;
  window.iwBuildLabLeave = function () { closeSheet(); };
  window.iwBuildLab = { evaluate: evaluate, worn: wornBuild, goal: goalBuild, clean: clean, encode: encode, decode: decode, tryItem: tryItem, level: function () { return level(); } };

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && open && !$('.qs[open]')) closeSheet(true);
  });
  // A new import replaces what "My gear" means, but never an edited build.
  var profileTimer = 0;   // one import, one repaint
  window.addEventListener('iw:profile', function () {
    clearTimeout(profileTimer);
    profileTimer = setTimeout(function () {
      if (!state) load();
      if (state.a && state.a.name === 'My gear') { state.a = wornBuild() || state.a; save(); }
      if (root && $('#tab-build-lab').classList.contains('active')) paint();
    }, 0);
  });
  window.addEventListener('hashchange', openShared);

  /* ══ QUICK SEARCH ════════════════════════════════════════════════
     Ctrl+K (or the button in the top bar): every tool, boss and item. */
  var dlg = null, hits = [], at = 0;
  function tools() {
    return $$('.rail [data-tab]').map(function (b) {
      return { icon: $('.tab-icon', b).textContent.trim(), name: $('.tab-label', b).textContent.trim(), note: 'Tool', go: function () { switchTab(b.dataset.tab); } };
    }).concat(
      { icon: '⚙️', name: 'Settings', note: 'Tool', go: function () { switchTab('settings'); } },
      { icon: '⬇️', name: 'Import my character', note: 'Start', go: function () { switchTab('home'); window.iwFocusImport(); } },
      window.iwRaidGuide.order.map(function (k) {
        var g = window.iwRaidGuide.guides[k];
        return { icon: '🐉', name: g.name + (g.mode && g.mode !== 'Normal' ? ' (' + g.mode + ')' : ''), note: 'Raid guide', go: function () {
          switchTab('raids');
          var p = $('[data-rg-boss-pick="' + k + '"]');
          if (p) p.click();
        } };
      }));
  }
  function search(q) {
    q = q.trim().toLowerCase();
    var out = tools().filter(function (t) { return t.name.toLowerCase().indexOf(q) >= 0 && (q || t.note === 'Tool'); });
    if (q.length < 2) return out;
    var found = IDB_STATE.items.filter(function (i) { return i.name && i.name.toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) {
        var x = a.name.toLowerCase(), y = b.name.toLowerCase();
        return (y.indexOf(q) === 0) - (x.indexOf(q) === 0) || x.length - y.length || (a.tier || 0) - (b.tier || 0);
      }).slice(0, 12);
    return out.slice(0, 6).concat(found.map(function (i) {
      return { item: i, name: i.name, note: (i.tier ? 'Tier ' + i.tier + ' · ' : '') + i.category, lab: !!rowOf(i.id),
        go: function () { switchTab('database'); idbSelectItem(i.id); } };
    }));
  }
  function paintHits() {
    $('.qs-list', dlg).innerHTML = hits.map(function (h, i) {
      var art = !h.item ? '<span class="qs-icon" aria-hidden="true">' + h.icon + '</span>' : h.lab ? icon(h.name, iwItemSlotKey(rowOf(h.item.id))) : IW_ITEM_SPRITES.markup(h.item.id, h.name, '📦');
      return '<div class="qs-row" role="option" id="qs-' + i + '" aria-selected="' + (i === at) + '" data-i="' + i + '">' + art +
        '<span><b>' + esc(h.name) + '</b><small>' + esc(h.note) + '</small></span>' +
        (h.lab ? '<button type="button" tabindex="-1" data-lab>Try in Build Lab</button>' : '') + '</div>';
    }).join('') || '<p>No tool or item has that name.</p>';
    $('input', dlg).setAttribute('aria-activedescendant', hits.length ? 'qs-' + at : '');
    var on = $('[aria-selected="true"]', dlg);
    if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function run(i, lab) {
    var h = hits[i];
    if (!h) return;
    dlg.close();
    if (window.iwBuildLabLeave) window.iwBuildLabLeave();
    if (lab && h.lab) tryItem(h.item.id); else h.go();
  }
  window.iwQuickSearch = function () {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'qs';
      dlg.setAttribute('aria-label', 'Search the toolkit');
      dlg.innerHTML = '<input type="search" placeholder="Search tools, bosses and items" aria-label="Search tools, bosses and items" role="combobox" aria-expanded="true" aria-controls="qs-list" autocomplete="off" spellcheck="false">' +
        '<div class="qs-list" id="qs-list" role="listbox" aria-label="Results"></div>' +
        '<p class="qs-help"><kbd>↑</kbd><kbd>↓</kbd> move <kbd>Enter</kbd> open <kbd>Shift</kbd>+<kbd>Enter</kbd> try gear in the Build Lab</p>';
      document.body.appendChild(dlg);
      $('input', dlg).addEventListener('input', function () { hits = search(this.value); at = 0; paintHits(); });
      dlg.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          at = (at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % (hits.length || 1);
          paintHits();
        } else if (e.key === 'Enter') { e.preventDefault(); run(at, e.shiftKey); }
      });
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) return dlg.close();
        var r = e.target.closest('.qs-row');
        if (r) run(Number(r.dataset.i), !!e.target.closest('[data-lab]'));
      });
    }
    if (dlg.open) return;
    $('input', dlg).value = '';
    hits = search(''); at = 0;
    dlg.showModal();
    paintHits();
  };
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); window.iwQuickSearch(); }
  });

  /* ══ SUITE AG — the Build Lab ════════════════════════════════════ */
  window.iwBuildLabSelfCheck = function iwBuildLabSelfCheck() {
    var fail = [];
    function ok(label, cond) { if (!cond) fail.push(label); }
    function same(label, got, want) {
      STATS.forEach(function (s) {
        var a = Number(got[s[0]]) || 0, b = Number(want[s[0]]) || 0;
        if (Math.abs(a - b) > 1e-6) fail.push(label + ' ' + s[0] + ': ' + a + ', expected ' + b);
      });
    }
    var keep = window.IWProfile, goal = IW_GEAR_GOAL;
    try {
      // 1. Worn gear: the lab's totals are the Gear tab's totals.
      window.IWProfile = { id: 'build-lab-probe', displayName: 'build-lab-probe', equipped: {
        helmet: { key: 'bloodstone_helm_plus_4', name: 'Bloodstone Helm+4' },
        chest: { key: 'bloodstone_chest_plus_4', name: 'Bloodstone Chest+4', socketState: 'filled', socketEffectLine: '+4 ATK' },
        legs: { key: 'bloodstone_leggings_plus_4', name: 'Bloodstone Leggings+4' },
        boots: { key: 'bloodstone_boots_plus_4', name: 'Bloodstone Boots+4', enchantTier: 9, enchantExpiresAt: '2099-01-01T00:00:00.000Z' },
        shield: { key: 'bloodstone_shield_plus_4', name: 'Bloodstone Shield+4' },
        ring: { key: '__lab_unknown', name: '__lab_unknown', atk: 7, def: 3, xp: 2 } } };
      var gear = iwReadEquippedSet(), worn = wornBuild();
      var want = Object.assign({ atkPct: gear.atkPct }, gear.totals);
      same('worn gear', evaluate(worn, true).totals, want);
      ok('probe has real stats (' + want.atk + '/' + want.def + ')', want.atk > 50 && want.def > 50);
      ok('five Bloodstone pieces light the set', evaluate(worn, false).sets.length === 1);
      ok('unknown gear keeps its own numbers', worn.slots.ring && worn.slots.ring.x.atk === 7);
      // 2. A share link carries gear and gems, and nothing else.
      var best = goalBuild('attack', 62), back = decode(encode(best));
      ok('goal build fills 12 slots', Object.keys(best.slots).length === 12);
      same('share link round trip', evaluate(back, false).totals, evaluate(best, false).totals);
      ok('enchants are not shared', !decode(encode(worn)).slots.boots.x);
      // 3. Hostile links and storage are refused, not half-loaded.
      ok('garbage code', decode('%%%') === null && decode('') === null && decode(btoa('{"s":{}}')) === null);
      var bad = clean({ name: 'x', slots: { helmet: { id: best.slots.boots.id, g: [1] }, boots: { id: best.slots.boots.id, g: [99, '<b>'] }, evil: { id: 'x' } } });
      ok('wrong slot, bad gems and unknown slots dropped', !bad.slots.helmet && !bad.slots.evil && bad.slots.boots.g.join() === '0,0');
      // 4. Gems count once per real socket.
      var b1 = clean(best), sum = evaluate(b1, false).totals.atk, n = socketsOf(b1.slots.helmet, 'helmet');
      ok('helmet has a socket', n > 0);
      b1.slots.helmet.g = [34, 34, 34, 34].slice(0, 4);
      var gems0 = best.slots.helmet.g.reduce(function (t, g) { return t + (g ? CUT_GEM_EFFECT[g].value : 0); }, 0);
      ok('gems beyond the sockets are ignored', evaluate(b1, false).totals.atk === sum - gems0 + n * CUT_GEM_EFFECT[34].value);
      // 5. Swapping through a socketless piece keeps the gem.
      var weapon = rowOf(best.slots.weapon.id), bare = (items().bySlot.weapon || []).filter(function (r) { return !socketsOf({ id: r.id }, 'weapon'); })[0];
      var swapped = withPiece(best, 'weapon', bare);
      ok('socketless piece holds no gem', !!bare && swapped.slots.weapon.g.length === 0);
      ok('gem returns with the socket', withPiece(swapped, 'weapon', weapon).slots.weapon.g[0] === best.slots.helmet.g[0]);
      ok('goal is restored', IW_GEAR_GOAL === goal);
      ok('the live gem became a lab gem', worn.slots.chest.g[0] === 11);
      ok('tab and hook exist', !!$('#tab-build-lab #bl-root') && $$('[data-tab="build-lab"]').length === 2);
    } catch (e) { fail.push('suite threw: ' + (e && e.message ? e.message : String(e))); }
    finally { window.IWProfile = keep; }
    if (fail.length) console.warn('[Build Lab] FAILED:', fail.join(' | '));
    return fail;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openShared); else openShared();
})();
