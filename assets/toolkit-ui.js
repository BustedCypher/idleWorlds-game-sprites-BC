/* ════════════════════════════════════════════════════════════════════
   TOOLKIT UI (v8.2) — quick search and the Build Lab
   ────────────────────────────────────────────────────────────────────
   Loaded by index.html after every engine script. It owns ONE game rule, the
   zone fight (see "Win chance"); everything else is the engine's:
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
    ['atk', 'Attack', ''], ['atkPct', '% Attack', '%'], ['def', 'Defence', ''], ['hp', 'Health', ''],
    ['xpPerTask', 'XP per task', ''], ['gather', '2x Gather', '%'], ['itemFind', 'Item Find', '%'],
    ['goldFind', 'Gold Find', '%'], ['fire', 'Fire Resist', ''], ['frost', 'Frost Resist', ''],
    ['lightning', 'Lightning Resist', ''], ['poison', 'Poison Resist', ''], ['warfare', 'Warfare', '']
  ];
  // The rarer gear stats: compared only when a build has one, targets folded away.
  var EXTRA = Object.keys(IW_MORE_STATS).filter(function (k) { return k !== 'hp' && k !== 'atkPct'; });
  EXTRA.forEach(function (k) { STATS.push([k, IW_MORE_STATS[k].label, IW_MORE_STATS[k].pct ? '%' : '']); });
  function rare(k) { return EXTRA.indexOf(k) >= 0; }
  var GOALS = [
    ['attack', 'Attack'], ['defence', 'Defence'], ['xptask', 'XP per task'], ['gather', '2x Gather'],
    ['itemfind', 'Item Find'], ['goldfind', 'Gold Find'], ['fire', 'Fire Resist'],
    ['frost', 'Frost Resist'], ['lightning', 'Lightning Resist'], ['poison', 'Poison Resist'], ['zonecombat', 'Zone combat']
  ].concat(Object.keys(IW_MORE_STATS).map(function (k) { return [k, IW_MORE_STATS[k].label]; }));
  // One slot order for both sides: armour down the left, the rest down the right.
  var LAB_SLOTS = ['helmet', 'weapon', 'chest', 'shield', 'legs', 'ring', 'gloves', 'amulet', 'boots', 'belt', 'cloak', 'trinket'];
  var STAT_LABEL = {}, STAT_UNIT = {};
  STATS.forEach(function (s) { STAT_LABEL[s[0]] = s[1]; STAT_UNIT[s[0]] = s[2]; });

  var state = null, undo = [], open = null, sheet = null, root = null, refitTimer = 0;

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
  function gearStats(row) {
    var c = items(), s = c.stats.get(row.id);
    if (!s) {
      s = iwParseGearStats(row);
      c.stats.set(row.id, s);
    }
    return s;
  }
  var charms = iwCharmStats;
  /** Changes whenever the player's charms do (and, for a build from owned gear, with
      each player.json), so the lab's own builds can follow. */
  function charmMark(own) { return JSON.stringify([charms('combat'), charms('artisan')]) + (own ? '|' + (window.iwPlayerLoadouts.owned() || {}).at : ''); }
  /** An item's stats, with the player's charms on the two charm belts. Those are
      never cached: they change with the profile and the Belt Planner. */
  function itemStats(row) { return IW_CHARM_BELTS[row.id] ? iwGearStats(row) : gearStats(row); }
  function socketsOf(entry, slot) {
    var row = rowOf(entry && entry.id);
    return row ? Math.max(0, iwSlotSocketsFor(row, slot) || 0) : 0;
  }
  function gemText(t) {
    var fx = CUT_GEM_EFFECT[t];
    return '+' + fx.value + STAT_UNIT[fx.stat] + ' ' + STAT_LABEL[fx.stat];
  }

  /** What a slot can be finished with, one at a time: 'e12' is a tier 12
      enchant, 'p12' a tier 12 plate (a plate replaces the enchant in game). */
  function modsFor(slot) {
    var c = items(), out = c.mods && c.mods[slot];
    if (out) return out;
    out = [];
    var en = iwEnchantSlotMeta()[slot], plates = iwPlateMeta();
    for (var t = 1; t <= 34; t++) {
      if (en) out.push({ k: 'e' + t, tier: t, stat: en.stat, value: iwEnchantValue(slot, t) });
      if (plates[t] && plates[t].slots.indexOf(slot) >= 0) out.push({ k: 'p' + t, tier: t, stat: 'def', value: plates[t].def });
    }
    (c.mods = c.mods || {})[slot] = out;
    return out;
  }
  function modOf(slot, k) { return modsFor(slot).filter(function (m) { return m.k === k; })[0] || null; }
  // A cloak keeps its name when upgraded. +1 and +2 give that copy one random
  // stat, +3 and +4 two different ones (idleworlds.com/wiki/cloak-upgrade; the
  // numbers are the client's own, read 2026-12-31). A +3's second is still a +1.
  var GRAFT_STEP = [0, .15, .35, .55, .8];
  var GRAFTS = { atk: 3, def: 1.2, itemFind: 1, goldFind: 1, gather: 1, xpPerTask: 1, fire: .6, frost: .6, lightning: .6 };
  function graft(row, stat, up) { return Math.max(1, Math.round(GRAFT_STEP[up] * GRAFTS[stat] * row.tier)); }
  /** Stats a cloak can roll. Gold Find is sealed from Tier 24. */
  function graftPool(row) {
    return Object.keys(GRAFTS).filter(function (s) { return row.tier >= 1 && (s !== 'goldFind' || row.tier < 24); });
  }
  /** A cloak upgrade with the first stats of `wish` it can roll: 'c4:atk:def'. */
  function roll(row, up, wish) {
    var pool = graftPool(row), stats = wish.filter(function (s) { return pool.indexOf(s) >= 0; }).concat(pool);
    stats = stats.filter(function (s, i) { return stats.indexOf(s) === i; }).slice(0, up > 2 ? 2 : 1);
    return up && stats.length ? ['c' + up].concat(stats).join(':') : undefined;
  }
  /** What a finish gives a piece: [{ stat, value }], or null when the game does
      not allow it. A cloak's is 'c4:itemFind:atk': upgrade, first stat, second. */
  function finish(row, k) {
    var slot = iwItemSlotKey(row);
    if (slot !== 'cloak') { var m = modOf(slot, k); return m && [m]; }
    var p = String(k || '').split(':'), up = ['c1', 'c2', 'c3', 'c4'].indexOf(p[0]) + 1, stats = p.slice(1), pool = graftPool(row);
    if (!up || stats.length !== (up > 2 ? 2 : 1) || stats[0] === stats[1] || !stats.every(function (s) { return pool.indexOf(s) >= 0; })) return null;
    return stats.map(function (s, i) { return { stat: s, value: graft(row, s, i && up === 3 ? 1 : up) }; });
  }
  /** ATK and DEF potions by item id. XP potions change no stat shown here. */
  function potions() {
    var c = items();
    if (!c.pots) {
      c.pots = {};
      ITEM_DB.forEach(function (r) {
        var m = / (ATK|DEF) Potion$/.test(r.name) && /\+(\d+) (ATK|DEF) for/.exec(iwEffectText(r));
        if (m) c.pots[r.id] = { id: r.id, name: r.name, stat: m[2].toLowerCase(), value: Number(m[1]) };
      });
    }
    return c.pots;
  }

  // ── The model: build → totals ─────────────────────────────────────
  function addStats(into, from) {
    STATS.forEach(function (s) { into[s[0]] += Number(from[s[0]]) || 0; });
  }
  /** What the game counts of a total: never below 0, never above the stat's cap. */
  function held(k, v) { return Math.min((IW_MORE_STATS[k] || {}).cap || Infinity, Math.max(0, v)); }
  function zero() { var t = {}; STATS.forEach(function (s) { t[s[0]] = 0; }); return t; }

  /** What one piece gives beyond the item itself: gems, and its enchant, plate or upgrade. */
  function extras(e, slot, live) {
    var t = zero(), row = rowOf(e.id), mod = row && e.m && finish(row, e.m);
    if (row) e.g.slice(0, socketsOf(e, slot)).forEach(function (g) {
      if (g) t[CUT_GEM_EFFECT[g].stat] += CUT_GEM_EFFECT[g].value;
    });
    if (mod) mod.forEach(function (m) { t[m.stat] += m.value; });
    // An item the database does not know has nothing BUT its own numbers.
    else if (e.x && (live || !row)) addStats(t, e.x);
    return t;
  }
  /** Gear + gems + set bonuses + chosen enchants, plates and potions. `live`
      also counts entry.x: the enchants, plates and cloak upgrades that came
      with imported gear. A chosen enchant, plate or cloak upgrade (entry.m) replaces x. */
  function evaluate(build, live) {
    var t = zero(), physical = {};
    SLOT_ORDER.forEach(function (slot) {
      var e = build.slots[slot];
      if (!e) return;
      var row = rowOf(e.id);
      if (row) {
        physical[slot] = { winner: row };
        addStats(t, itemStats(row));
      }
      addStats(t, extras(e, slot, live));
    });
    ['atk', 'def'].forEach(function (k) {
      var p = build.pot && potions()[build.pot[k]];
      if (p) t[k] += p.value;
    });
    var sets = iwActiveSetsForSlots(physical, 'balanced') || [];
    sets.forEach(function (s) { addStats(t, iwSetBonusStats(s.bonus)); });
    STATS.forEach(function (s) { t[s[0]] = held(s[0], t[s[0]]); });
    return { totals: t, sets: sets };
  }

  // ── Where builds come from ────────────────────────────────────────
  /** An equipped item (profile shape) → entry. `full` is its complete stat
      bundle; whatever gear + known gems do not explain is kept in x. */
  function entryFrom(item, row, sockets, full) {
    var e = { id: row ? row.id : null, n: row ? row.name : String(item.name || 'Unknown item'), g: [] };
    var known = row ? Object.assign({}, itemStats(row)) : zero();   // charms are the belt's own, never x
    (sockets || []).forEach(function (s, i) {
      var fx = s && s.state === 'filled' && CUT_GEM_EFFECT[s.gemTier];
      e.g[i] = fx && fx.stat === s.stat && fx.value === Number(s.value) ? s.gemTier : 0;
      if (e.g[i]) known[fx.stat] += fx.value;
    });
    var x = {};
    STATS.forEach(function (s) {
      var d = (Number(full[s[0]]) || 0) - (known[s[0]] || 0);
      if (Math.abs(d) > 1e-9) x[s[0]] = d;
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
      if (it) b.slots[slot] = importedEntry(it, slot);
    });
    return b;
  }
  /** A piece from player.json (the importer's shape) → entry. */
  function importedEntry(it, slot) {
    var db = iwResolveDbItem(it), row = rowOf(db && db.id);
    var base = row ? iwGearStats(row) : { atk: Number(it.atk) || 0, def: Number(it.def) || 0, xpPerTask: Number(it.xp) || 0 };
    var live = iwApplyLiveSocketEffects(base, it, slot);
    [it.cloakUpgradeLine, it.cloakUpgradeLine2].map(iwParseCloakUpgradeLine).forEach(function (l) {
      if (l && l.stat) live.stats[l.stat] = (live.stats[l.stat] || 0) + l.value;
    });
    return entryFrom(it, row, live.statuses, live.stats);
  }
  /** The gear in the last player.json as [{ slot, row, e }], or null when there is none.
      A cloak's upgrade is its own for good, so it becomes e.m and always counts. */
  function ownedGear() {
    var held = window.iwPlayerLoadouts.owned();
    return held && held.items.map(function (it) {
      var row = rowOf((iwResolveDbItem(it) || {}).id), slot = row && iwItemSlotKey(row);
      if (!slot) return null;
      var e = importedEntry(it, slot), up = [it.cloakUpgradeLine, it.cloakUpgradeLine2].map(iwParseCloakUpgradeLine).filter(Boolean);
      var k = ['c' + it.cloakUpgradeTier].concat(up.map(function (l) { return l.stat; })).join(':'), made = up.length && slot === 'cloak' && finish(row, k);
      if (made && made.every(function (m, i) { return m.value === up[i].value; })) { e.m = k; delete e.x; }
      return { slot: slot, row: row, e: e };
    }).filter(Boolean);
  }
  var OWN_STAT = { attack: 'atk', defence: 'def', xptask: 'xpPerTask', itemfind: 'itemFind', goldfind: 'goldFind' };
  /** The best set for one goal from the gear in player.json, gems as they are. */
  function ownBuild(goal, lv) {
    var want = cleanWant({}), b;
    want[OWN_STAT[goal] || goal].w = 10;
    b = optimise(want, lv, 0, false, undefined, ownedGear()).build;
    b.name = 'Best ' + GOALS.filter(function (g) { return g[0] === goal; })[0][1] + ' I own';
    b.auto.of = 'own:goal:' + goal;
    return b;
  }
  function withGoal(goal, fn) {
    var saved = IW_GEAR_GOAL;
    IW_GEAR_GOAL = goal;
    try { return fn(); } finally { IW_GEAR_GOAL = saved; }
  }
  /** Roughly the Attack the best gear gives at this level, which % Attack is a
      share of while that gear is still being chosen. shortcut: no set bonuses. */
  function likelyAtk(level) {
    var rec = withGoal('attack', iwRecommendSocketGem), gem = rec ? CUT_GEM_EFFECT[rec.tier].value : 0;
    return SLOT_ORDER.reduce(function (sum, slot) {
      return sum + (items().bySlot[slot] || []).reduce(function (top, r) {
        return Math.max(top, wearable(r, level) ? gearStats(r).atk + socketsOf({ id: r.id }, slot) * gem : 0);
      }, 0);
    }, ownAtk(level));
  }
  function goalBuild(goal, level) {
    var b = { name: 'Best ' + GOALS.filter(function (g) { return g[0] === goal; })[0][1], slots: {}, auto: { of: 'goal:' + goal, lv: level, charms: charmMark() } };
    var lo = iwWithAttack(likelyAtk(level), function () { return iwWithoutCharms(function () { return iwBuildGoalLoadout(level, goal); }); });
    // Defence has no gem of its own: the engine falls back to Attack gems.
    var gem = withGoal(goal, iwRecommendSocketGem) || withGoal('attack', iwRecommendSocketGem);
    SLOT_ORDER.forEach(function (slot) {
      var row = rowOf(lo.slots[slot] && lo.slots[slot].winner && lo.slots[slot].winner.id);
      if (row) b.slots[slot] = newEntry(row, slot, gem ? gem.tier : 0);
    });
    var cloak = b.slots.cloak;
    if (cloak) {   // +4 like the rest of the build, on the stats this goal scores highest
      var row = rowOf(cloak.id), worth = {};
      graftPool(row).forEach(function (s) { var t = zero(); t[s] = graft(row, s, 4); worth[s] = withGoal(goal, function () { return iwGoalScore(t); }); });
      cloak.m = roll(row, 4, Object.keys(worth).sort(function (a, c) { return worth[c] - worth[a]; }));
    }
    b.slots = withCharms(b.slots, goal, level);
    return b;
  }
  /** Each charm belt is tried on the engine's finished build, which was made
      without charms: the engine scores one slot at a time. Attack is the character's own, so % Attack counts for what it is
      worth; ties go to Attack + Defence, as in the engine. */
  function withCharms(slots, goal, level) {
    function score(slots) {
      var t = Object.assign({}, evaluate({ slots: slots }, false).totals);
      t.atk = fighter({ slots: slots }, t, level).atk;
      return [withGoal(goal, function () { return iwGoalScore(t); }), t.atk + t.def];
    }
    var top = score(slots);
    Object.keys(IW_CHARM_BELTS).forEach(function (id) {
      if (!rowOf(id)) return;
      var next = Object.assign({}, slots, { belt: newEntry(rowOf(id), 'belt', slots.belt && slots.belt.g[0]) }), s = score(next);
      if (s[0] > top[0] || (s[0] === top[0] && s[1] > top[1])) { slots = next; top = s; }
    });
    return slots;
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

  // ── Win chance: the game client's own estimate, solved exactly ────
  // Rules from idleworlds.com/wiki/combat-formula; enemy stats and the
  // elemental penalty from the client bundle (read 2026-12-31). The client
  // rolls 400 fights for its "% win rate"; this adds up every outcome, so two
  // builds never differ by luck. Zone figures: idleworlds.com/wiki/zones.
  var ZONE_ATK = [7, 14, 21, 28, 35, 42, 53, 66, 79, 92, 105, 118, 131, 149, 167, 185, 208, 231, 244, 287, 325, 363, 401, 439, 477, 515, 553, 591, 629, 667, 705, 743, 781, 819];
  var ZONE_DEF = [3, 8, 13, 19, 25, 32, 42, 54, 66, 79, 92, 106, 120, 139, 158, 178, 203, 229, 245, 291, 332, 374, 416, 459, 502, 545, 588, 632, 676, 721, 766, 811, 856, 902];
  /** '20' is zone 20's ordinary enemy, '20s' its special one (zone 18 up). */
  var FIGHTS = {};
  ZONE_ATK.forEach(function (atk, i) {
    var zone = i + 1, def = ZONE_DEF[i], hard = zone >= 17 ? 1 + Math.min(.12, .03 + (zone - 17) * .015) : 1;
    var foe = {
      zone: zone, rec: atk, recDef: def, atk: Math.max(2, Math.round(atk * hard)), def: Math.max(1, Math.round(def * (zone >= 18 ? hard : 1))),
      hp: zone === 1 ? 28 : Math.round((24 + 8 * zone + 2 * def + Math.floor(.4 * atk)) * (1 + .85 * (hard - 1)))
    };
    FIGHTS[zone] = foe;
    if (zone >= 18) FIGHTS[zone + 's'] = Object.assign({
      el: ['fire', 'frost', 'lightning'][(zone - 18) % 3], need: zone < 21 ? 30 : zone < 24 ? 60 : 60 + 15 * Math.ceil((zone - 23) / 3)
    }, foe);
  });
  /** The Attack that is not gear: the level's own and the village buildings'. */
  function ownAtk(lv) { return 3 + Math.floor(1.55 * lv) + (window.iwVillageStats().atk || 0); }
  /** What pct % Attack adds to a build with totals t: its share of all the Attack. */
  function atkShare(t, pct, lv) { return (ownAtk(lv) + t.atk) * pct / 100; }
  /** A build's totals plus the level's own stats and the village buildings, as
      the game adds them. % Attack multiplies all of it. Guild buildings give no
      fight stat. */
  function fighter(build, t, lv) {
    var w = rowOf(build.slots.weapon && build.slots.weapon.id), v = window.iwVillageStats();
    return { atk: Math.round(ownAtk(lv) + t.atk + atkShare(t, t.atkPct, lv)), def: Math.round(2 + Math.floor(.7 * lv) + t.def + (v.def || 0)),
      hp: 34 + 7 * lv + t.hp, weapon: Number(w && w.atk) || 0, fire: t.fire, frost: t.frost, lightning: t.lightning };
  }
  /** Damage → chance for one swing: round(base + 0..5), dodge, double on a crit. */
  function swing(base, least, crit, dodge) {
    var out = new Map([[0, dodge]]);
    for (var k = Math.floor(base); k <= Math.ceil(base + 5); k++) {
      var p = Math.max(0, Math.min(base + 5, k + .5) - Math.max(base, k - .5)) / 5 * (1 - dodge), d = Math.max(least, k);
      out.set(d, (out.get(d) || 0) + p * (1 - crit));
      out.set(2 * d, (out.get(2 * d) || 0) + p * crit);
    }
    return out;
  }
  function winChance(me, foe) {
    var short = foe.need ? Math.max(0, foe.need - me[foe.el]) / foe.need : 0;
    var crit = Math.max(.02, .12 + .008 * me.weapon - .01 * Math.max(0, foe.rec - me.atk)) * (1 - .75 * short);
    var dodge = Math.max(.03, .1 + .003 * me.def - .002 * foe.atk) * (1 - .75 * short);
    var foeDodge = Math.min(.4, Math.max(.03, .08 + .002 * foe.def - .0015 * me.atk));
    var mine = swing(me.atk - .55 * foe.def, 1, Math.min(1, crit), foeDodge);
    var theirs = swing(foe.atk - .55 * me.def * (1 - .5 * short), 2, .08, Math.min(1, dodge));
    // Only fights still open are kept, so a map's sum is the chance to stand.
    function round(sum, hit, hp) {
      var out = new Map();
      sum.forEach(function (p, a) { hit.forEach(function (q, d) { if (a + d < hp) out.set(a + d, (out.get(a + d) || 0) + p * q); }); });
      return out;
    }
    function open(m) { var n = 0; m.forEach(function (p) { n += p; }); return n; }
    var dealt = new Map([[0, 1]]), taken = new Map([[0, 1]]), win = 0;
    for (var i = 0; i < 3; i++) {   // you swing first, so a kill needs only your last round survived
      var next = round(dealt, mine, foe.hp);
      win += (open(dealt) - open(next)) * open(taken);
      dealt = next;
      taken = round(taken, theirs, me.hp);
    }
    dealt.forEach(function (p, d) { taken.forEach(function (q, h) { if (me.hp - h > foe.hp - d) win += p * q; }); });
    return win < 1e-9 ? 0 : win > 1 - 1e-9 ? 1 : win;   // rounding dust
  }

  // ── Build to a target: minimums first, then the priorities ────────
  var WANTS = STATS.map(function (s) { return s[0]; }).filter(function (k) { return k !== 'atkPct'; });   // % Attack counts inside Attack
  function cleanWant(raw) {
    var out = {};
    WANTS.forEach(function (k) {
      var r = (raw && raw[k]) || {};
      out[k] = { min: Math.min(9999, Math.max(0, Math.round(Number(r.min)) || 0)), w: raw ? Math.min(10, Math.max(0, Math.round(Number(r.w)) || 0)) : k === 'atk' ? 10 : 0 };
    });
    return out;
  }
  /** The set ids a piece counts toward: ask the engine what a doll full of it lights. */
  function setsOf(row) {
    var c = items(), memo = c.sets = c.sets || new Map();
    if (!memo.has(row.id)) memo.set(row.id, setsAt(row, SLOT_ORDER.length).map(function (s) { return s.id; }));
    return memo.get(row.id);
  }
  function setsAt(row, count) {
    var doll = {};
    SLOT_ORDER.slice(0, count).forEach(function (s) { doll[s] = { winner: row }; });
    return iwActiveSetsForSlots(doll, 'balanced') || [];
  }

  /** want → { build, short: [stats under their minimum] }. `mods` is false, true
      (enchants and plates of the level's tier) or { e: tier, p: tier }, 0 for the
      level's. `mine` (ownedGear()) limits it to those pieces, gems as they are.
      shortcut: a local search (single swaps, whole-set swaps, then pairs), so
      the best mix is not proven. Replace with a solver if a better build turns up. */
  function optimise(want, lv, plus, addMods, pot, mine) {
    // A rare stat joins the search only when it is asked for.
    var KEYS = STATS.map(function (s) { return s[0]; }).filter(function (k) { return !rare(k) || want[k].min || want[k].w; }), PCT = KEYS.indexOf('atkPct'), ATK = KEYS.indexOf('atk'), base = ownAtk(lv);
    var min = KEYS.map(function (k) { return want[k] ? want[k].min : 0; }), weight = KEYS.map(function (k) { return want[k] ? want[k].w : 0; });
    var tier = Math.max(iwGemSuggestCap(), maxTierForLevel(lv)), modTier = maxTierForLevel(lv);
    function vec(o) { return KEYS.map(function (k) { return Number(o[k]) || 0; }); }

    var pool = SLOT_ORDER.map(function (slot) {
      if (mine) return mine.filter(function (o) { return o.slot === slot && wearable(o.row, lv); }).map(function (o) {
        var v = Object.assign({}, itemStats(o.row)), x = extras(o.e, slot, false);
        STATS.forEach(function (s) { v[s[0]] = (Number(v[s[0]]) || 0) + x[s[0]]; });
        return { row: o.row, e: o.e, v: vec(v), n: 0, sets: setsOf(o.row), up: [] };
      });
      return families(slot, plus, function (r) { return wearable(r, lv) && iwGearRecommendable(r); }).map(function (r) {
        var up = !plus || slot !== 'cloak' ? [] : graftPool(r).map(function (s) {
          return { i: KEYS.indexOf(s), k: s, value: graft(r, s, plus), second: graft(r, s, plus === 3 ? 1 : plus) };
        });
        return { row: r, v: vec(itemStats(r)), n: socketsOf({ id: r.id }, slot), sets: setsOf(r), up: up };
      });
    });
    // A slider compares like with like: each stat as a share of the most gear can hold.
    var norm = KEYS.map(function (_, i) {
      return held(KEYS[i], pool.reduce(function (n, list) { return n + list.reduce(function (m, c) { return Math.max(m, c.v[i]); }, 0); }, 0)) || 1;
    });
    function rest(v) { return v.reduce(function (n, x, i) { return n + x / norm[i]; }, 0); }
    /** A total as it counts: held at its cap, Attack with its % share. */
    function full(i, x, pct) { x = held(KEYS[i], x); return i === ATK ? x + (base + x) * pct / 100 : x; }
    function worth(i, x, pct) {
      if (i === PCT) return 0;
      x = full(i, x, pct);
      var gap = Math.max(0, min[i] - .5 - x);   // .5: totals are shown rounded
      return (weight[i] + 1e-4) * x / norm[i] - (gap ? 1000 * gap / min[i] : 0);
    }

    // Forget sets that give nothing asked for, then drop every piece another
    // beats at all that was.
    var asked = KEYS.map(function (_, i) { return i; }).filter(function (i) { return min[i] || weight[i] || (i === PCT && (min[ATK] || weight[ATK])); });
    var useful = {};
    function helps(row, id) {
      if (!(id in useful)) useful[id] = setsAt(row, SLOT_ORDER.length).some(function (s) {
        var v = vec(iwSetBonusStats(s.bonus));
        return s.id === id && asked.some(function (i) { return v[i] > 0; });
      });
      return useful[id];
    }
    pool = pool.map(function (list) {
      list.forEach(function (c) { c.rest = rest(c.v); c.sets = c.sets.filter(function (id) { return helps(c.row, id); }); });
      function beats(a, b) {
        return a.n >= b.n && a.rest >= b.rest && b.up.every(function (u) {
          return asked.indexOf(u.i) < 0 || a.up.some(function (o) { return o.i === u.i && o.value >= u.value; });
        }) && asked.every(function (i) { return a.v[i] >= b.v[i]; }) && b.sets.every(function (s) { return a.sets.indexOf(s) >= 0; });
      }
      return list.reduce(function (kept, c) {
        if (kept.some(function (k) { return beats(k, c); })) return kept;
        return kept.filter(function (k) { return !beats(c, k); }).concat(c);
      }, []);
    });

    var gems = {};   // the biggest gem per stat
    for (var g = 1; g <= tier; g++) { var fx = CUT_GEM_EFFECT[g], i = KEYS.indexOf(fx.stat); if (!gems[i] || fx.value > gems[i].value) gems[i] = { i: i, value: fx.value, k: g }; }
    gems = Object.keys(gems).map(function (k) { return gems[k]; });
    var mods = SLOT_ORDER.map(function (slot) {
      return !addMods ? [] : modsFor(slot).filter(function (m) { return m.tier === (addMods[m.k[0]] || modTier); })
        .map(function (m) { return { i: KEYS.indexOf(m.stat), value: m.value, k: m.k }; });
    });
    var drunk = vec(evaluate({ slots: {}, pot: pot }, false).totals), bonus = {};
    function setBonus(pick) {
      var n = {}, doll = {};
      pick.forEach(function (c) { if (c) c.sets.forEach(function (s) { n[s] = (n[s] || 0) + 1; }); });
      var sig = Object.keys(n).filter(function (s) { return n[s] > 1; }).sort().map(function (s) { return s + n[s]; }).join();
      if (!bonus[sig]) {
        pick.forEach(function (c, s) { if (c) doll[SLOT_ORDER[s]] = { winner: c.row }; });
        bonus[sig] = (sig ? iwActiveSetsForSlots(doll, 'balanced') : []).reduce(function (t, s) {
          return vec(iwSetBonusStats(s.bonus)).map(function (x, i) { return x + t[i]; });
        }, vec({}));
      }
      return bonus[sig];
    }
    /** Totals and score, with every socket and enchant filled where it helps most. */
    function judge(pick, detail) {
      var t = drunk.slice(), extra = setBonus(pick), sockets = 0, used = [], fitted = {};
      for (var i = 0; i < t.length; i++) {
        t[i] += extra[i];
        for (var s = 0; s < pick.length; s++) if (pick[s]) t[i] += pick[s].v[i];
      }
      function take(list) {
        var best = null, gain = 0;
        list.forEach(function (o) {
          var d = worth(o.i, t[o.i] + o.value, t[PCT]) - worth(o.i, t[o.i], t[PCT]);
          if (d > gain) { best = o; gain = d; }
        });
        if (best) t[best.i] += best.value;
        return best;
      }
      pick.forEach(function (c, s) {
        if (!c) return;
        sockets += c.n;
        var m = take(mods[s]);
        if (m) fitted[SLOT_ORDER[s]] = m.k;
        if (!c.up.length) return;
        var one = take(c.up), two = one && plus > 2 && take(c.up.filter(function (u) { return u !== one; }).map(function (u) { return { i: u.i, k: u.k, value: u.second }; }));
        fitted.cloak = roll(c.row, plus, [one, two].filter(Boolean).map(function (u) { return u.k; }));
      });
      while (sockets-- > 0) used.push((take(gems) || { k: 0 }).k);
      var score = t.reduce(function (n, x, i) { return n + worth(i, x, t[PCT]); }, 0);
      return detail ? { t: t, gems: used, mods: fitted, score: score } : score;
    }

    var EPS = 1e-9;
    function climb(pick) {
      for (var again = true, now = judge(pick); again;) {
        again = false;
        pool.forEach(function (list, s) {
          list.forEach(function (c) {
            var was = pick[s];
            if (c === was) return;
            pick[s] = c;
            var v = judge(pick);
            if (v > now + EPS) { now = v; again = true; } else pick[s] = was;
          });
        });
      }
      return { pick: pick, v: now };
    }
    // Every piece count at which some set turns on or grows.
    var steps = [], seen = {};
    pool.forEach(function (list) {
      list.forEach(function (c) {
        c.sets.forEach(function (id) {
          if (seen[id]) return;
          seen[id] = 1;
          for (var n = 1, last = ''; n <= SLOT_ORDER.length; n++) {
            var label = setsAt(c.row, n).filter(function (s) { return s.id === id; }).map(function (s) { return s.bonus.label; }).join();
            if (label !== last) { steps.push({ id: id, n: n }); last = label; }
          }
        });
      });
    });
    var best = climb(SLOT_ORDER.map(function () { return null; }));
    for (var grew = true; grew;) {
      grew = false;
      steps.forEach(function (step) {
        // Swap in the set's pieces where they cost least, then settle.
        var pick = best.pick.slice(), swaps = [];
        pool.forEach(function (list, s) {
          var top = null;
          list.forEach(function (c) {
            if (c.sets.indexOf(step.id) < 0) return;
            var p = best.pick.slice();
            p[s] = c;
            var v = judge(p);
            if (!top || v > top.v) top = { s: s, c: c, v: v };
          });
          if (top) swaps.push(top);
        });
        if (swaps.length < step.n) return;
        swaps.sort(function (a, b) { return b.v - a.v; }).slice(0, step.n).forEach(function (w) { pick[w.s] = w.c; });
        var tried = climb(pick);
        if (tried.v > best.v + EPS) { best = tried; grew = true; }
      });
      if (grew || !min.some(Boolean)) continue;
      // Two pieces at once: move a minimum from one slot to another.
      for (var a = 0; a < pool.length && !grew; a++) for (var b = a + 1; b < pool.length && !grew; b++) {
        pool[a].forEach(function (x) {
          pool[b].forEach(function (y) {
            var p = best.pick.slice();
            p[a] = x; p[b] = y;
            var v = judge(p);
            if (v > best.v + EPS) { best = { pick: p, v: v }; grew = true; }
          });
        });
      }
      if (grew) best = climb(best.pick);
    }

    var end = judge(best.pick, true), build = { name: 'My target', slots: {}, auto: { of: mine ? 'own:target' : 'target', lv: lv, charms: charmMark(mine) } };
    if (pot) build.pot = pot;
    best.pick.forEach(function (c, s) {
      if (!c) return;
      var slot = SLOT_ORDER[s], e = build.slots[slot] = c.e ? Object.assign({}, c.e, { g: c.e.g.slice() }) : newEntry(c.row, slot, 0);
      if (!c.e) e.g = e.g.map(function () { return end.gems.shift(); });
      if (end.mods[slot]) e.m = end.mods[slot];
    });
    return { build: build, short: KEYS.filter(function (k, i) { return min[i] && Math.round(full(i, end.t[i], end.t[PCT])) < min[i]; }) };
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
      if (row && finish(row, e.m)) out.m = String(e.m);
      b.slots[slot] = out;
    });
    ['atk', 'def'].forEach(function (k) {
      var id = raw && raw.pot && raw.pot[k], p = typeof id === 'string' && potions()[id];
      if (p && p.stat === k) (b.pot = b.pot || {})[k] = id;
    });
    var auto = raw && raw.auto;
    var of = auto && String(auto.of).replace(/^own:/, '');
    if (auto && auto.lv >= 1 && (of === 'target' || GOALS.some(function (g) { return 'goal:' + g[0] === of; })))
      b.auto = { of: auto.of, lv: Number(auto.lv), charms: String(auto.charms || '').slice(0, 2000) };
    return b;
  }
  function encode(build) {
    var s = {}, m = {};
    SLOT_ORDER.forEach(function (slot) {
      var e = build.slots[slot];
      if (e && e.id) s[slot] = [e.id].concat(e.g);
      if (e && e.id && e.m) m[slot] = e.m;
    });
    var bytes = new TextEncoder().encode(JSON.stringify({ n: build.name, s: s, m: m, p: build.pot }));
    return btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  /** Share code → build, or null for anything that is not one. */
  function decode(code) {
    try {
      var bin = atob(String(code).replace(/-/g, '+').replace(/_/g, '/'));
      var raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); })));
      var slots = {};
      Object.keys(raw.s).forEach(function (k) { slots[k] = { id: raw.s[k][0], g: raw.s[k].slice(1), m: raw.m && raw.m[k] }; });
      var b = clean({ name: raw.n, slots: slots, pot: raw.p });
      return Object.keys(b.slots).length ? b : null;
    } catch (e) { return null; }
  }

  function modTier(v) { return TIER_NAMES[v] ? Number(v) : 0; }   // 0: the best for the level
  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    raw = raw || {};
    state = {
      a: raw.a ? clean(raw.a) : null, b: raw.b ? clean(raw.b) : null,
      saved: (Array.isArray(raw.saved) ? raw.saved : []).slice(0, 30).map(clean),
      live: !!raw.live, mods: raw.mods !== false, own: !!raw.own, enchant: modTier(raw.enchant), plate: modTier(raw.plate), level: Number(raw.level) || 0,
      stat: STAT_LABEL[raw.stat] ? raw.stat : 'atk', plus: raw.plus >= 0 && raw.plus <= 4 ? Number(raw.plus) : 4,
      wear: raw.wear !== false, aside: raw.v >= 4 ? !!raw.aside : true, aim: raw.aim === 'a' ? 'a' : 'b', v: 4,   // v4: beside the build is the default
      fight: FIGHTS[raw.fight] ? raw.fight : '', want: cleanWant(raw.want)
    };
    // Before v2 a "Best ..." build did not record that the lab chose it.
    if (!(raw.v >= 2)) ['a', 'b'].forEach(function (k) {
      var b = state[k], g = b && GOALS.filter(function (g) { return b.name === 'Best ' + g[1]; })[0];
      if (g && !state.saved.some(function (s) { return s.name === b.name; })) b.auto = { of: 'goal:' + g[0], lv: 1 };
    });
    // Before v3 the lab's own builds had plain cloaks: rebuild them once.
    if (!(raw.v >= 3)) ['a', 'b'].forEach(function (k) { if (state[k] && state[k].auto) state[k].auto.lv = 0; });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function level() { return state.level || Number(appState.combatLevel) || 100; }

  function empty(name) { return { name: name, slots: {} }; }
  /** First visit: your gear against the best Attack build for your level. */
  function seed() {
    if (!state.a) state.a = wornBuild() || goalBuild('defence', level());
    if (!state.b) state.b = goalBuild('attack', level());
  }

  /** "Build to a target" as the panel is set now. */
  function target(pot, own) {
    return optimise(state.want, level(), state.plus, state.mods && { e: state.enchant, p: state.plate }, pot, own ? ownedGear() : null);
  }
  /** Builds the lab chose (build.auto) follow the combat level and your charms; gear you
      picked never moves. Returns the sides that were rebuilt. */
  function refit() {
    var lv = level();
    return ['a', 'b'].filter(function (k) {
      var b = state[k], own = b && b.auto && /^own:/.test(b.auto.of), of = b && b.auto && b.auto.of.replace(/^own:/, '');
      if (!of || (b.auto.lv === lv && b.auto.charms === charmMark(own)) || (own && !window.iwPlayerLoadouts.owned())) return false;
      state[k] = of === 'target' ? target(b.pot, own).build : (own ? ownBuild : goalBuild)(of.slice(5), lv);
      if (b.pot) state[k].pot = b.pot;
      return true;
    });
  }

  function commit(fn) {
    undo.push(JSON.stringify([state.a, state.b, state.level]));
    if (undo.length > 40) undo.shift();
    fn();
    save();
  }

  // ── Drawing ───────────────────────────────────────────────────────
  /** The character sheet's rounding. % Attack keeps a decimal: a charm gives +0.4%. */
  function shown(v, k) { return k === 'atkPct' ? Math.round(v * 10) / 10 : Math.round(v); }
  function icon(name, slot) {
    // shortcut: belt art stops at Lv. 50, drop this line when the atlas has the rest.
    name = name.replace(/^(Enchanted Belt Lv\. )(\d+)$/, function (_, b, n) { return b + Math.min(50, n); });
    return IW_GEAR_SPRITES.markup(name, SLOT_META[slot].icon);
  }
  /** Hover shows the toolkit's item tooltip; gear it has no record of shows its name. */
  function tip(id, name) {
    var hit = iwTipFindItem({ id: id, name: name });
    return hit ? ' data-iw-hover-item="' + esc(hit.id) + '"' : ' title="' + esc(name) + '"';
  }
  /** Adds the piece as this build wears it to that tooltip: the item's card alone
      knows nothing of its gems, cloak upgrade, enchant or plate. */
  function copyTip(e, slot) {
    var row = rowOf(e && e.id), up = slot === 'cloak' && e && e.m;
    if (!row) return '';
    var base = itemStats(row), add = extras(e, slot, true), rows = STATS.filter(function (s) { return add[s[0]]; }).map(function (s) {
      return [s[1], shown((Number(base[s[0]]) || 0) + add[s[0]], s[0]) + s[2], (add[s[0]] > 0 ? '+' : '') + shown(add[s[0]], s[0]) + s[2]];
    });
    return rows.length ? ' data-iw-copy="' + esc(JSON.stringify({ name: up ? e.n + '+' + up[1] : '', rows: rows,
      note: e.x && !e.m && !state.live ? 'The totals leave out its imported enchant, plate or upgrade. Tick “Count my live enchants and plates” to add them.' : '' })) + '"' : '';
  }
  function sideName(side) { return 'Build ' + side.toUpperCase(); }

  var TIER_OPTIONS = '<option value="0">Best for my level</option>' + Object.keys(TIER_NAMES).map(function (t) {
    return '<option value="' + t + '">Tier ' + t + ' · ' + esc(TIER_NAMES[t]) + '</option>';
  }).join('');
  var PLUS_OPTIONS = [0, 1, 2, 3, 4].map(function (n) { return '<option value="' + n + '">up to +' + n + '</option>'; }).join('');
  function skeleton() {
    var embers = '';
    for (var i = 0; i < 14; i++)
      embers += '<i style="left:' + (4 + i * 7) + '%;animation-delay:-' + (i * 1.7 % 9).toFixed(1) + 's;animation-duration:' + (7 + i % 5) + 's"></i>';
    function side(k) {
      return '<section class="bl-side" data-bl-side="' + k + '" aria-label="' + sideName(k) + '">' +
        '<div class="bl-side-head"><span class="bl-badge" aria-hidden="true">' + k.toUpperCase() + '</span>' +
        '<button type="button" data-bl-do="fav" data-side="' + k + '"></button></div>' +
        '<label class="bl-pick">Gear from <select data-bl-source="' + k + '" aria-label="Gear from, ' + sideName(k) + '"></select></label>' +
        '<div class="bl-slots"></div><div class="bl-pots">' + ['atk', 'def'].map(function (p) {
          return '<label class="bl-pick">' + STAT_LABEL[p] + ' potion <select data-bl-pot="' + k + '" data-stat="' + p + '" aria-label="' + STAT_LABEL[p] + ' potion, ' + sideName(k) + '"></select></label>';
        }).join('') + '</div><div class="bl-sets"></div></section>';
    }
    function wants(keys) {
      return '<div class="bl-wants">' + keys.map(function (k) {
        return '<div class="bl-want" data-want="' + k + '"><b>' + STAT_LABEL[k] + '</b>' +
          '<label>At least <input type="number" min="0" max="9999" inputmode="numeric" data-bl-min="' + k + '" aria-label="Minimum ' + STAT_LABEL[k] + '"></label>' +
          '<input type="range" min="0" max="10" data-bl-weight="' + k + '" aria-label="' + STAT_LABEL[k] + ' priority"><output></output><small></small></div>';
      }).join('') + '</div>';
    }
    root.innerHTML =
      '<div class="bl-tools">' +
        '<label class="bl-level">Combat level <input type="number" min="1" max="200" data-bl="level"></label>' +
        '<label class="bl-check"><input type="checkbox" data-bl="live"> Count my live enchants and plates</label>' +
        '<span class="bl-tool-set">' +
        '<button type="button" data-bl-do="fresh">Start Build B empty</button>' +
        '<button type="button" data-bl-do="undo">↶ Undo</button>' +
        '<button type="button" data-bl-do="swap">⇄ Swap sides</button>' +
        '<button type="button" data-bl-do="copy">Copy A to B</button>' +
        '<button type="button" data-bl-do="dice">🎲 Surprise me</button>' +
      '</span></div>' +
      '<details class="panel bl-import"><summary class="panel-head"><span class="dot"></span>Import your loadouts (player.json)</summary>' +
        '<div class="panel-body imp-part"></div></details>' +
      '<div class="bl-arena"><div class="bl-embers" aria-hidden="true">' + embers + '</div>' + side('a') +
        '<section class="bl-duel" aria-label="Stat comparison">' +
          '<p class="bl-verdict" role="status"></p>' +
          '<div class="bl-legend"><span class="is-a">Build A</span><span class="is-b">Build B</span></div>' +
          '<div class="bl-rows">' + STATS.map(function (s) {
            return '<div class="bl-row" data-stat="' + s[0] + '"><b class="bl-val" data-v="a">0</b>' +
              '<span class="bl-bar is-a"><i></i></span><span class="bl-name">' + s[1] + '</span>' +
              '<span class="bl-bar is-b"><i></i></span><b class="bl-val" data-v="b">0</b><span class="bl-delta"></span></div>';
          }).join('') + '</div>' +
          '<div class="bl-fight"><label>Win chance against <select data-bl="fight">' + Object.keys(FIGHTS).map(function (k) {
            var f = FIGHTS[k];
            return '<option value="' + k + '">Zone ' + f.zone + (f.el ? ' special enemy (' + f.need + ' ' + STAT_LABEL[f.el] + ')' : '') + '</option>';
          }).join('') + '</select></label>' +
            '<div class="bl-odds"><p class="is-a"><b></b><small></small></p><p class="is-b"><b></b><small></small></p></div>' +
            '<p class="bl-note">An estimate from the game\'s own fight formula, using the combat level above. It counts your village buildings, and your charms when the build wears your Warrior\'s Belt.</p></div>' +
          '<div class="bl-actions"><button type="button" class="bl-primary" data-bl-do="share">Copy link to Build B</button></div>' +
        '</section>' + side('b') + '</div>' +
      '<section class="panel bl-target"><h3 class="panel-head"><span class="dot"></span>Build to a target</h3><div class="panel-body">' +
        '<p>Set the least you will accept, then slide up what matters most. Minimums come first; the sliders share out what is left.</p>' +
        wants(WANTS.filter(function (k) { return !rare(k); })) +
        '<details class="bl-more"' + (EXTRA.some(function (k) { return state.want[k].min || state.want[k].w; }) ? ' open' : '') +
          '><summary>More stats: Steal, crafting, skill levels, runes</summary>' + wants(EXTRA) + '</details>' +
        '<div class="bl-actions"><label>Upgrades <select data-bl="plus">' + PLUS_OPTIONS + '</select></label>' +
          '<label class="bl-check"><input type="checkbox" data-bl="mods"> Add enchants and plates</label>' +
          '<label>Enchants <select data-bl="enchant">' + TIER_OPTIONS + '</select></label>' +
          '<label>Plates <select data-bl="plate">' + TIER_OPTIONS + '</select></label>' +
          '<label class="bl-check"><input type="checkbox" data-bl="own"> <span></span></label>' +
          ['a', 'b'].map(function (k) {
            return '<button type="button" class="bl-primary" data-bl-do="target" data-side="' + k + '">Find gear for ' + sideName(k) + '</button>';
          }).join('') +
          '<button type="button" data-bl-do="reset-target">Reset targets</button></div></div></section>' +
      '<section class="panel bl-raids"><h3 class="panel-head"><span class="dot"></span>Ready for a raid?</h3><div class="panel-body">' +
        '<p>The gear resist and combat level each boss asks for, with Ward up. A minus shows how much resist a build is short.</p><div class="bl-bosses"></div></div></section>';
  }

  /** Start's player.json controls again, for players who skipped them there. */
  function importBox(box, done) {
    box.setAttribute('data-pj-box', '');
    box.innerHTML = '<p>Adds the loadouts you saved in the game to both “Gear from” menus. Open <a href="https://idleworlds.com/api/player" target="_blank" rel="noopener">idleworlds.com/api/player</a> while signed in to the game, then save the page or copy all of it. It is read on this device only, and is the same import as Personal details on Start.</p>';
    ['[data-pj-ssf]', '.imp-row', '[data-pj-paste]', '[data-pj-status]'].forEach(function (sel) {
      box.appendChild($('#iw-import-private ' + sel).cloneNode(true));
    });
    $('[data-pj-paste]', box).hidden = true;
    $('[data-pj-paste]', box).style.display = 'none';
    $('[data-pj-action="toggle-paste"]', box).setAttribute('aria-expanded', 'false');
    window.iwWirePlayerJson(box, done);
  }

  /** Where this exact build sits in the favourites, or -1. */
  function favAt(build) {
    function key(b) { b = clean(b); delete b.auto; return JSON.stringify(b); }
    var k = key(build);
    return state.saved.findIndex(function (b) { return key(b) === k; });
  }
  function paintSide(side) {
    var b = state[side], other = state[side === 'a' ? 'b' : 'a'], host = $('[data-bl-side="' + side + '"]', root);
    $('.bl-slots', host).innerHTML = LAB_SLOTS.map(function (slot) {
      var e = b.slots[slot], o = other.slots[slot], n = e ? socketsOf(e, slot) : 0, pips = '';
      for (var i = 0; i < n; i++) pips += '<i' + (e.g[i] ? ' data-gem="' + CUT_GEM_EFFECT[e.g[i]].stat + '"' : '') + '></i>';
      var same = (e && e.id) === (o && o.id);
      var on = open && open.side === side && open.slot === slot, up = slot === 'cloak' && e && e.m;
      var name = e && e.n + (up ? '+' + up[1] : '');   // a cloak's own name never shows its upgrade
      return '<button type="button" class="bl-slot' + (e ? '' : ' is-empty') + (same ? '' : ' is-diff') + (on ? ' is-open' : '') +
        '" data-slot="' + slot + '"' + (e ? tip(e.id, e.n) + copyTip(e, slot) : ' title="Empty ' + SLOT_META[slot].label.toLowerCase() + ' slot"') +
        ' aria-label="' + esc(sideName(side) + ', ' + SLOT_META[slot].label + ': ' + (name || 'empty')) + '">' +
        (e ? icon(name, slot) : '<span class="bl-ghost" aria-hidden="true">' + SLOT_META[slot].icon + '</span>') +
        '<span class="bl-pips" aria-hidden="true">' + pips + '</span>' + (e && e.m && !up ? '<span class="bl-mod" aria-hidden="true">✦</span>' : '') + '</button>';
    }).join('');
    var fav = $('[data-bl-do="fav"]', host), on = favAt(b) >= 0;
    fav.textContent = (on ? '★' : '☆') + ' Favourite';
    fav.setAttribute('aria-pressed', on);
    fav.setAttribute('aria-label', 'Favourite ' + sideName(side));
    fav.title = on ? 'Remove from favourites' : 'Save to favourites on this device';
    $$('[data-bl-pot]', host).forEach(function (el) {
      var k = el.dataset.stat, list = potions(), on = b.pot && b.pot[k];
      el.innerHTML = '<option value="">None</option>' + Object.keys(list).filter(function (id) { return list[id].stat === k; })
        .sort(function (p, q) { return list[p].value - list[q].value; }).map(function (id) {
          return '<option value="' + esc(id) + '"' + (id === on ? ' selected' : '') + '>+' + list[id].value + ' · ' + esc(list[id].name) + '</option>';
        }).join('');
    });
  }
  function paintFight(ev, trial) {
    var key = state.fight || String(Math.min(34, maxTierForLevel(level())));
    $('[data-bl="fight"]', root).value = key;
    ['a', 'b'].forEach(function (k) {
      var me = fighter(trial && trial.side === k ? trial.build : state[k], ev[k].totals, level()), top = 34, host = $('.bl-odds .is-' + k, root);
      while (top && winChance(me, FIGHTS[top]) < .7) top--;
      $('b', host).textContent = percent(winChance(me, FIGHTS[key]));
      $('small', host).innerHTML = 'ATK ' + me.atk + ' · DEF ' + me.def + ' · HP ' + me.hp + '<br>' +
        (top ? 'Wins 70% or more up to zone ' + top : 'Under 70% in every zone');
    });
  }
  function percent(p) { return p > 0 && p < .01 ? 'under 1%' : Math.round(p * 100) >= 100 ? '99%+' : Math.round(p * 100) + '%'; }
  function paintTarget(totals) {
    $$('.bl-want', root).forEach(function (el) {
      var k = el.dataset.want, w = state.want[k], short = w.min - shown(totals[k]);
      $('[data-bl-min]', el).value = w.min || '';
      $('[data-bl-weight]', el).value = w.w;
      $('output', el).textContent = w.w || 'off';
      $('small', el).textContent = !w.min ? '' : short > 0 ? sideName(state.aim) + ' is ' + short + ' short' : sideName(state.aim) + ' has ' + shown(totals[k]);
      el.classList.toggle('is-short', !!w.min && short > 0);
    });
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
        group('Favourites', saved) + group('player.json loadouts', loadouts) +
        group('Best from gear I own', window.iwPlayerLoadouts.owned() ? GOALS.filter(function (g) { return WANTS.indexOf(OWN_STAT[g[0]] || g[0]) >= 0; })
          .map(function (g) { return ['own:' + g[0], 'Best ' + g[1] + ' I own']; }) : []) +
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
      var x = shown(a[s[0]], s[0]), y = shown(b[s[0]], s[0]), d = y - x;
      if (d) (d > 0 ? gains : losses).push({ w: Math.abs(d) / Math.max(Math.abs(x), Math.abs(y)), t: '<b>' + shown(Math.abs(d), s[0]).toLocaleString() + s[2] + '</b> ' + s[1].replace(/^% /, '') });
    });
    function top(list) {
      return list.sort(function (p, q) { return q.w - p.w; }).slice(0, 2).map(function (l) { return l.t; }).join(' and ');
    }
    if (!gains.length && !losses.length) return 'Dead even. Pick any slot to change a piece.';
    if (!losses.length) return 'Build B is ahead across the board: ' + top(gains) + ' more.';
    if (!gains.length) return 'Build A is ahead across the board: ' + top(losses) + ' more.';
    return 'Build B gains ' + top(gains) + ', and gives up ' + top(losses) + '.';
  }

  /** A build's sets and totals, and the totals as its rows show them. */
  function measured(build) {
    var ev = evaluate(build, state.live), t = ev.totals;
    ev.shown = Object.assign({}, t, { atk: t.atk + atkShare(t, t.atkPct, level()) });
    return ev;
  }
  /** What a row's arrow shows: Build B against Build A. While the armoury covers
      one of them, what the piece being tried changes in the other (`side`), which has `now`. */
  function arrow(a, b, side, now) { return side ? (side === 'a' ? a : b) - now : b - a; }
  /** `trial` = { side, build } while a piece in the armoury is hovered. */
  function paintDuel(trial) {
    var ev = {}, solo = open && berth(open.side, state.aside, ROOMY.matches) ? open.side : '';
    ['a', 'b'].forEach(function (k) { ev[k] = measured(trial && trial.side === k ? trial.build : state[k]); });
    var A = ev.a.shown, B = ev.b.shown, now = solo && trial ? measured(state[solo]).shown : solo && ev[solo].shown;
    $('.bl-duel', root).classList.toggle('is-trial', !!trial);
    $('.bl-verdict', root).innerHTML = verdict(A, B);
    if (sheet) $('.bl-sheet-verdict', sheet).innerHTML = verdict(A, B);   // phones: the shelf covers the duel
    $$('.bl-row', root).forEach(function (row) {
      var k = row.dataset.stat, a = shown(A[k], k), b = shown(B[k], k), top = Math.max(a, b, 1), d = arrow(a, b, solo, solo && shown(now[k], k));
      tween($('[data-v="a"]', row), a, STAT_UNIT[k]);
      tween($('[data-v="b"]', row), b, STAT_UNIT[k]);
      $('.is-a i', row).style.transform = 'scaleX(' + Math.max(0, a) / top + ')';
      $('.is-b i', row).style.transform = 'scaleX(' + Math.max(0, b) / top + ')';
      row.classList.toggle('is-zero', !a && !b);
      row.hidden = rare(k) && !a && !b;
      row.classList.toggle('a-wins', a > b);
      row.classList.toggle('b-wins', b > a);
      var chip = $('.bl-delta', row);
      chip.className = 'bl-delta' + (d > 0 ? ' up' : d < 0 ? ' down' : '');
      chip.textContent = d ? (d > 0 ? '▲ ' : '▼ ') + shown(Math.abs(d), k).toLocaleString() : '';
    });
    ['a', 'b'].forEach(function (k) {
      $('[data-bl-side="' + k + '"] .bl-sets', root).innerHTML = ev[k].sets.map(function (s) {
        return '<span class="bl-set"><b>' + esc(s.label) + '</b> ' + esc((s.bonus && s.bonus.label) || '') + '</span>';
      }).join('') || '<span class="bl-set is-none">No set bonus</span>';
    });
    paintFight(ev, trial);
    paintTarget(ev[state.aim].shown);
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
    $('[data-bl="mods"]', root).checked = state.mods;
    ['enchant', 'plate'].forEach(function (k) {
      var el = $('[data-bl="' + k + '"]', root);
      el.value = state[k];
      el.parentNode.hidden = !state.mods;
    });
    var has = !!window.iwPlayerLoadouts.owned(), own = $('[data-bl="own"]', root);
    own.checked = has && state.own;
    own.disabled = !has;
    own.nextElementSibling.textContent = has ? 'Only gear I own, with the gems it has' : 'Only gear I own (import your player.json above first)';
    $('.bl-target [data-bl="plus"]', root).value = state.plus;
    $('[data-bl-do="undo"]', root).disabled = !undo.length;
    paintSources();
    paintSide('a'); paintSide('b');
    paintDuel();
    if (open) paintSheet();
  }

  // ── The armoury: gear along the foot of the screen, or in the other build's column ─
  var ROOMY = window.matchMedia('(min-width: 800px)');   // narrower, the three columns do not fit
  /** The side whose column the armoury for `side` takes over, or '' for the foot of the screen. */
  function berth(side, aside, roomy) { return aside && roomy ? (side === 'a' ? 'b' : 'a') : ''; }
  function withPiece(build, slot, row) {
    var b = Object.assign({}, build, { slots: Object.assign({}, build.slots) });
    if (!row) { delete b.slots[slot]; return b; }
    // Sockets the old piece had keep their gems; new ones take the build's own
    // gem, so passing through a piece with no sockets loses nothing.
    var old = b.slots[slot], gem = 0;
    SLOT_ORDER.forEach(function (k) { if (b.slots[k]) b.slots[k].g.forEach(function (g) { gem = gem || g; }); });
    var e = newEntry(row, slot, gem);
    if (old) e.g = e.g.map(function (g, i) { return i < old.g.length ? old.g[i] : g; });
    if (slot === 'cloak') e.m = roll(row, state.plus, ((old && old.m) || '').split(':').slice(1).concat(state.stat));
    else if (old && finish(row, old.m)) e.m = old.m;
    b.slots[slot] = e;
    return b;
  }
  function edited(build) {
    return / \(edited\)$/.test(build.name) ? build.name : build.name.slice(0, 31) + ' (edited)';
  }
  function touched(side) { state[side].name = edited(state[side]); delete state[side].auto; }

  /** One row per item family, at the highest upgrade up to "+N". */
  function families(slot, maxPlus, test) {
    var fam = {};
    (items().bySlot[slot] || []).forEach(function (r) {
      var m = /\+(\d)$/.exec(r.name), plus = m ? Number(m[1]) : 0, base = r.name.replace(/\+\d$/, '');
      if (plus <= maxPlus && test(r) && (!fam[base] || plus > fam[base].plus)) fam[base] = { row: r, plus: plus };
    });
    return Object.keys(fam).map(function (b) { return fam[b].row; });
  }
  /** What a piece gives the open build in one stat; its % Attack counts as Attack. */
  function gives(row, k, t) { var s = itemStats(row); return s[k] + (k === 'atk' ? atkShare(t, s.atkPct, level()) : 0); }
  function shelf() {
    var t = evaluate(state[open.side], state.live).totals, q = $('[data-bl="q"]', sheet).value.trim().toLowerCase(), k = state.stat, lv = level();
    return families(open.slot, state.plus, function (r) {
      return (!q || r.name.toLowerCase().indexOf(q) >= 0) && (state.wear ? wearable(r, lv) : iwRaidItemReleased(r));
    }).map(function (r) { var s = itemStats(r); return { row: r, v: gives(r, k, t), c: s.atk + s.def }; })
      .sort(function (a, b) { return b.v - a.v || b.c - a.c || (b.row.tier || 0) - (a.row.tier || 0); });
  }

  function buildSheet() {
    sheet = document.createElement('section');
    sheet.className = 'bl-sheet';
    sheet.hidden = true;
    sheet.setAttribute('aria-label', 'Armoury');
    sheet.innerHTML =
      '<div class="bl-sheet-head"><h3 tabindex="-1"></h3><div class="bl-gems"></div><span class="bl-gap"></span>' +
        '<button type="button" data-bl-do="remove">Remove</button><button type="button" data-bl-do="dock"></button>' +
        '<button type="button" data-bl-do="close" aria-label="Close the armoury">✕</button></div>' +
      '<p class="bl-sheet-verdict"></p>' +
      '<div class="bl-filters"><input type="search" data-bl="q" placeholder="Find a piece" aria-label="Find a piece">' +
        '<label>Sort by <select data-bl="stat">' + STATS.map(function (s) { return '<option value="' + s[0] + '">' + s[1] + '</option>'; }).join('') + '</select></label>' +
        '<label>Upgrades <select data-bl="plus">' + PLUS_OPTIONS + '</select></label>' +
        '<label class="bl-check"><input type="checkbox" data-bl="wear"> Only what I can wear</label>' +
      '</div>' +
      '<div class="bl-shelf"></div>';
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
    var row = rowOf(cur && cur.id), now = row ? gives(row, k, evaluate(state[open.side], state.live).totals) : 0;
    $('.bl-shelf', sheet).innerHTML = list.slice(0, LIMIT).map(function (c) {
      var d = shown(shown(c.v, k) - shown(now, k), k), mine = cur && cur.id === c.row.id;
      return '<button type="button" class="bl-card' + (mine ? ' is-on' : '') + '" data-id="' + esc(c.row.id) + '"' + tip(c.row.id, c.row.name) +
        copyTip(mine ? cur : withPiece(state[open.side], open.slot, c.row).slots[open.slot], open.slot) + '>' + icon(c.row.name, open.slot) +
        '<b>' + esc(c.row.name) + '</b><small>' + (c.row.tier ? 'Tier ' + c.row.tier : 'No tier') + '</small>' +
        '<span>' + shown(c.v, k).toLocaleString() + STAT_UNIT[k] + ' ' +
        (mine ? '<em>in build</em>' : d ? '<em class="' + (d > 0 ? 'up">▲ ' : 'down">▼ ') + Math.abs(d) + '</em>' : '') + '</span></button>';
    }).join('') + (list.length > LIMIT ? '<p>' + (list.length - LIMIT) + ' more. Search by name to find them.</p>' : '') ||
      '<p>Nothing fits. Clear the search, or allow gear above your level.</p>';
  }

  /** A cloak's upgrade and the stats it rolled. */
  function graftPicks(e) {
    var row = rowOf(e.id), p = (e.m || '').split(':'), up = Number(p[0].slice(1));
    function pick(i) {
      return '<label class="bl-pick">' + (i ? 'Second stat' : 'First stat') + ' <select data-bl-graft>' + graftPool(row).map(function (s) {
        return s === p[2 - i] ? '' : '<option value="' + s + '"' + (s === p[i + 1] ? ' selected' : '') + '>+' + graft(row, s, i && up === 3 ? 1 : up) + STAT_UNIT[s] + ' ' + STAT_LABEL[s] + '</option>';
      }).join('') + '</select></label>';
    }
    return '<label class="bl-pick">Cloak upgrade <select data-bl-graft><option value="">' + (e.x ? 'As imported' : 'None') + '</option>' + [1, 2, 3, 4].map(function (n) {
      return '<option value="c' + n + '"' + (n === up ? ' selected' : '') + '>+' + n + '</option>'; }).join('') + '</select></label>' +
      (up ? pick(0) : '') + (up > 2 ? pick(1) : '') + (up ? '<small>These are examples: the game rolls them at random. Set yours.</small>' : '');
  }

  function placeSheet() {
    var to = berth(open.side, state.aside, ROOMY.matches);
    // body at the foot, so no animated ancestor can trap it
    var home = to ? $('[data-bl-side="' + to + '"]', root) : document.body;
    if (sheet.parentNode !== home) home.appendChild(sheet);
    document.body.classList.toggle('bl-sheet-open', !to);
    $('[data-bl-do="dock"]', sheet).textContent = to ? 'Move to bottom' : 'Move beside build';
    return to;
  }
  /** Keep both the slot being changed and the armoury in view. */
  function reveal() {
    var how = calm() ? 'auto' : 'smooth';
    if (sheet.parentNode !== document.body) return sheet.scrollIntoView({ block: 'nearest', behavior: how });
    var under = slotEl(open.side, open.slot).getBoundingClientRect().bottom + 16 - (innerHeight - sheet.offsetHeight - (parseFloat(getComputedStyle(sheet).bottom) || 0));
    if (under > 0) window.scrollBy({ top: under, behavior: how });
  }
  ROOMY.addEventListener('change', function () { if (open) { placeSheet(); paintDuel(); } });

  function paintSheet() {
    var e = state[open.side].slots[open.slot], n = e ? socketsOf(e, open.slot) : 0;
    sheet.dataset.side = open.side;
    $('h3', sheet).innerHTML = '<span class="bl-badge" aria-hidden="true">' + open.side.toUpperCase() + '</span>' +
      SLOT_META[open.slot].label + (e ? ' <small' + copyTip(e, open.slot) + '>' + iwItemRefIfKnown(e.n) + '</small>' : '');
    var gems = '';
    for (var i = 0; i < n; i++)
      gems += '<label class="bl-pick">Socket ' + (i + 1) + ' <select data-bl-gem="' + i + '"><option value="0">Empty</option>' +
        Object.keys(CUT_GEM_EFFECT).map(function (t) {
          return '<option value="' + t + '"' + (Number(t) === e.g[i] ? ' selected' : '') + '>' + gemText(t) + ' · ' + esc(cutGemName(t)) + '</option>';
        }).join('') + '</select></label>';
    if (n) gems += '<button type="button" data-bl-do="gem-all" title="Put the first gem in every socket of this build">Use in all</button>';
    var mods = e && e.id ? modsFor(open.slot) : [];
    if (mods.length) gems += '<label class="bl-pick">Enchant or plate <select data-bl-mod><option value="">' + (e.x ? 'As imported' : 'None') + '</option>' +
      [['e', 'Enchants'], ['p', 'Reinforcement plates']].map(function (g) {
        var rows = mods.filter(function (m) { return m.k[0] === g[0]; });
        return rows.length ? '<optgroup label="' + g[1] + '">' + rows.map(function (m) {
          return '<option value="' + m.k + '"' + (m.k === e.m ? ' selected' : '') + '>+' + m.value + STAT_UNIT[m.stat] + ' ' + STAT_LABEL[m.stat] + ' · ' + TIER_NAMES[m.tier] + '</option>';
        }).join('') + '</optgroup>' : '';
      }).join('') + '</select></label>';
    if (e && e.id && open.slot === 'cloak' && graftPool(rowOf(e.id)).length) gems += graftPicks(e);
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
    placeSheet();
    paintSheet(); paintSide('a'); paintSide('b'); paintDuel();
    $('.bl-shelf', sheet).scrollTo(0, 0);
    $('h3', sheet).focus({ preventScroll: true });
    reveal();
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
    if (!r.width) return;   // hidden behind the armoury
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
      if (was) { was = JSON.parse(was); state.a = was[0]; state.b = was[1]; state.level = was[2]; save(); paint(); }
    },
    swap: function () { commit(function () { var t = state.a; state.a = state.b; state.b = t; }); paint(); },
    copy: function () { commit(function () { state.b = clean(state.a); }); paint(); },
    fresh: function () { commit(function () { state.b = empty('New build'); }); paint(); },
    target: function (el) {
      var k = state.aim = el.dataset.side, r = target(state[k].pot, state.own && window.iwPlayerLoadouts.owned());
      commit(function () { state[k] = r.build; });
      paint();
      toast(r.short.length ? 'No gear reaches every minimum at this level. This is the closest found.' : sideName(k) + ' updated. Undo brings the old one back.');
    },
    'reset-target': function () { state.want = cleanWant(); save(); paint(); },
    dice: function () {
      commit(function () { state.b = diceBuild(level()); });
      paint();
      if (!calm()) $$('[data-bl-side="b"] .bl-slot', root).forEach(function (el, i) { setTimeout(spark, i * 45, el, 'b'); });
    },
    fav: function (el) {
      var b = state[el.dataset.side], at = favAt(b);
      if (at >= 0) {
        state.saved.splice(at, 1);
        save(); paint();
        return toast('Removed “' + b.name + '” from favourites.');
      }
      var name = (window.prompt('Name this favourite', b.name.replace(/ \(edited\)$/, '')) || '').trim().slice(0, 40);
      if (!name) return;
      var rest = state.saved.filter(function (s) { return s.name !== name; });
      if (rest.length >= 30) return toast('30 favourites is the limit. Remove one first.');
      b.name = name;
      delete b.auto;   // a named build is yours: the combat level leaves it alone
      state.saved = [clean(b)].concat(rest);
      save(); paint(); toast('Added to favourites. Load it from the “Gear from” menu of either build.');
    },
    dock: function (el) { state.aside = !state.aside; save(); placeSheet(); paintDuel(); reveal(); el.focus({ preventScroll: true }); },   // moving it drops the focus
    share: function () {
      var url = location.origin + location.pathname + SHARE + encode(state.b);
      navigator.clipboard.writeText(url).then(function () { toast('Link copied. Anyone who opens it sees Build B.'); },
        function () { window.prompt('Copy this link', url); });
    },
    remove: function () {
      commit(function () { state[open.side] = withPiece(state[open.side], open.slot, null); touched(open.side); });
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
        touched(open.side);
      });
      paint();
    }
  };

  /** Beside a build the armoury sits inside `root`, and its own listeners have already run. */
  function fromSheet(e) { return e.currentTarget === root && e.composedPath().indexOf(sheet) >= 0; }
  function onClick(e) {
    if (fromSheet(e)) return;
    var act = e.target.closest('[data-bl-do]'), card = e.target.closest('.bl-card'),
        slot = e.target.closest('.bl-slot'), boss = e.target.closest('[data-bl-boss]');
    if (act) return DO[act.dataset.blDo](act);
    if (card) {
      var at = open, row = rowOf(card.dataset.id), scroll = $('.bl-shelf', sheet).scrollLeft;
      commit(function () { state[at.side] = withPiece(state[at.side], at.slot, row); touched(at.side); });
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
    if (fromSheet(e)) return;
    var el = e.target, k = el.dataset.bl;
    if (el.dataset.blSource) return source(el.dataset.blSource, el.value);
    if (el.dataset.blGem) {
      commit(function () { state[open.side].slots[open.slot].g[Number(el.dataset.blGem)] = Number(el.value); touched(open.side); });
      return paint();
    }
    if (el.dataset.blGraft !== undefined) {
      commit(function () {
        var e = Object.assign({}, state[open.side].slots[open.slot]), v = $$('[data-bl-graft]', sheet).map(function (s) { return s.value; });
        if (v[0]) e.m = roll(rowOf(e.id), Number(v[0].slice(1)), v.slice(1).concat(state.stat)); else delete e.m;
        state[open.side].slots[open.slot] = e;
        touched(open.side);
      });
      return paint();
    }
    if (el.dataset.blMod !== undefined) {
      commit(function () {
        var e = Object.assign({}, state[open.side].slots[open.slot]);
        if (el.value) e.m = el.value; else delete e.m;
        state[open.side].slots[open.slot] = e;
        touched(open.side);
      });
      return paint();
    }
    if (el.dataset.blPot) {
      commit(function () {
        var b = state[el.dataset.blPot];
        b.pot = Object.assign({}, b.pot);
        if (el.value) b.pot[el.dataset.stat] = el.value; else delete b.pot[el.dataset.stat];
      });
      return paint();
    }
    if (k === 'level') {
      commit(function () { state.level = Math.min(200, Math.max(1, parseInt(el.value, 10) || 1)); });
      paint();
      clearTimeout(refitTimer);   // a rebuild takes up to a second a side, so quick steps share one
      refitTimer = setTimeout(function () {
        var moved = refit();
        save(); paint();
        toast('Level ' + level() + ': ' + (moved.length ? moved.map(sideName).join(' and ') + ' rebuilt. Undo brings the old gear back.' :
          'your gear stays as you picked it. “Best” and target builds follow the level.'));
      }, 250);
      return;
    }
    if (el.dataset.blMin) state.want[el.dataset.blMin].min = Math.min(9999, Math.max(0, parseInt(el.value, 10) || 0));
    else if (el.dataset.blWeight) state.want[el.dataset.blWeight].w = Number(el.value);
    else if (k === 'live' || k === 'wear' || k === 'mods' || k === 'own') state[k] = el.checked;
    else if (k === 'enchant' || k === 'plate') state[k] = modTier(el.value);
    else if (k === 'fight') state.fight = el.value;
    else if (k === 'plus') state.plus = Number(el.value);
    else if (k === 'stat') state.stat = el.value;
    else return;
    save(); paint();
  }
  function source(side, v) {
    var kind = v.split(':')[0], id = v.slice(kind.length + 1), b = null;
    if (kind === 'worn') b = wornBuild();
    if (kind === 'goal') b = goalBuild(id, level());
    if (kind === 'own') b = ownBuild(id, level());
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
    if (refit().length) save();   // the level and the planned charms can change on another tab
    if (!root.firstChild) {
      skeleton();
      importBox($('.bl-import .imp-part', root), paint);
      root.addEventListener('click', onClick);
      root.addEventListener('change', onChange);
      root.addEventListener('input', function (e) {
        if (e.target.dataset.blWeight) $('output', e.target.parentNode).textContent = Number(e.target.value) || 'off';
      });
    }
    // Open only while there is nothing from player.json to pick.
    $('.bl-import', root).open = !window.iwPlayerLoadouts.list().some(function (l) { return l.origin !== 'user'; });
    paint();
  }
  /** "Try it" from anywhere: put one item into Build B. */
  function tryItem(id) {
    var row = rowOf(id);
    if (!row) return false;
    switchTab('build-lab');
    var slot = iwItemSlotKey(row);
    commit(function () { state.b = withPiece(state.b, slot, row); touched('b'); });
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
  window.iwBuildLab = { evaluate: evaluate, worn: wornBuild, goal: goalBuild, clean: clean, winChance: winChance, fights: FIGHTS, optimise: optimise, encode: encode, decode: decode, tryItem: tryItem, level: function () { return level(); } };

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && open && !$('.qs[open]')) closeSheet(true);
  });
  // A new import replaces what "My gear" means, but never an edited build.
  var profileTimer = 0;   // one import, one repaint
  window.addEventListener('iw:profile', function () {
    clearTimeout(profileTimer);
    profileTimer = setTimeout(function () {
      if (!state) load();
      if (state.a && state.a.name === 'My gear') state.a = wornBuild() || state.a;
      refit(); save();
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
      window.iwSkillGuideList || [],
      window.iwWorldZones || [],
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
      // 6. Chosen enchants, plates and potions: counted once, shared, checked.
      var atk0 = evaluate(best, false).totals.atk, def0 = evaluate(best, false).totals.def, dressed = clean(best);
      dressed.slots.weapon.m = 'e12'; dressed.slots.chest.m = 'p9'; dressed.pot = { atk: 'iron_atk_potion_super', def: 'iron_atk_potion_super' };
      dressed = clean(dressed);
      ok('an ATK potion is refused in the DEF slot', dressed.pot && dressed.pot.atk && !dressed.pot.def);
      var on = evaluate(dressed, false).totals;
      ok('enchant +12 and potion +4 ATK (' + (on.atk - atk0) + ')', Math.abs(on.atk - atk0 - 16) < 1e-6);
      ok('plate +9 DEF (' + (on.def - def0) + ')', Math.abs(on.def - def0 - 9) < 1e-6);
      same('share link keeps enchants, plates and potions', evaluate(decode(encode(dressed)), false).totals, on);
      dressed.slots.chest.m = 'e9'; dressed.slots.weapon.m = 'e99';
      var refused = clean(dressed);
      ok('an enchant the slot cannot take is dropped', !refused.slots.chest.m && !refused.slots.weapon.m);
      // Cloak upgrades: every figure in the wiki's table, by tier, for +1 to +4.
      var tiers = {}, cloak = function (id, m) { return clean({ slots: { cloak: { id: id, m: m } } }); };
      items().bySlot.cloak.forEach(function (r) { if (/^cloak_tier_/.test(r.id) && !/goldFind/.test(r.id)) tiers[r.tier] = r; });
      [['atk', '1 1 2 2/5 10 17 24/9 21 33 48/15 36 56 82'], ['def', '1 1 1 1/2 4 7 10/4 8 13 19/6 14 22 33'], ['itemFind', '1 1 1 1/2 4 6 8/3 7 11 16/5 12 19 27'],
        ['frost', '1 1 1 1/1 2 3 5/2 4 7 10/3 7 11 16']].forEach(function (r) {
        var got = [1, 10, 20, 34].map(function (t) { return [1, 2, 3, 4].map(function (n) { return graft(tiers[t], r[0], n); }).join(' '); }).join('/');
        ok('cloak ' + r[0] + ' by tier: ' + got, got === r[1]);
      });
      var plain4 = evaluate(cloak(tiers[20].id), false).totals, up4 = cloak(tiers[20].id, 'c4:atk:frost'), got4 = evaluate(up4, false).totals, got3 = evaluate(cloak(tiers[20].id, 'c3:atk:frost'), false).totals;
      ok('a +4 cloak gives both stats in full', got4.atk - plain4.atk === 48 && got4.frost - plain4.frost === 10);
      ok('a +3 cloak\'s second stat is a +1 roll', got3.atk - plain4.atk === 33 && got3.frost - plain4.frost === 2);
      same('a cloak upgrade survives a share link', evaluate(decode(encode(up4)), false).totals, got4);
      ok('rolls the game cannot make are dropped', ['c4:atk', 'c4:atk:atk', 'c2:atk:def', 'c5:atk:def', 'c1:poison', 'c1:constructor', 'e9'].every(function (m) { return !cloak(tiers[20].id, m).slots.cloak.m; }));
      ok('no Gold Find roll from Tier 24', !cloak(tiers[24].id, 'c1:goldFind').slots.cloak.m && !!cloak(tiers[23].id, 'c1:goldFind').slots.cloak.m &&
        !/goldFind/.test(roll(tiers[24], 4, ['goldFind'])));
      var bestCloak = best.slots.cloak, rowC = rowOf(bestCloak.id), bare = clean(best), wishC = cleanWant();
      delete bare.slots.cloak.m;
      ok('Best Attack upgrades its cloak to +4, Attack first', /^c4:atk:/.test(bestCloak.m) &&
        evaluate(best, false).totals.atk - evaluate(bare, false).totals.atk === graft(rowC, 'atk', 4));
      ok('Best Frost Resist rolls Frost', /^c4:frost:/.test(goalBuild('frost', 62).slots.cloak.m));
      wishC.frost.min = 30;
      [4, 3, 1].forEach(function (n) {
        var b = optimise(wishC, 62, n, false).build, m = b.slots.cloak.m;
        ok('a target cloak is +' + n + ', first on a stat it asked for', m && m.indexOf('c' + n + ':') === 0 && /^(atk|frost)$/.test(m.split(':')[1]) && !!clean(b).slots.cloak.m);
      });
      ok('a target at +0 leaves the cloak plain', !optimise(wishC, 62, 0, false).build.slots.cloak.m);
      var heldC = state;
      try {
        state = { plus: 4, stat: 'itemFind' };
        ok('a picked cloak starts at the Upgrades level, on the sorted stat', withPiece(empty('x'), 'cloak', tiers[20]).slots.cloak.m === 'c4:itemFind:atk');
        ok('another cloak keeps the chosen stats', withPiece(cloak(tiers[20].id, 'c4:def:frost'), 'cloak', tiers[21]).slots.cloak.m === 'c4:def:frost');
        state = { plus: 0, stat: 'atk' };
        ok('+0 picks a plain cloak', !withPiece(empty('x'), 'cloak', tiers[20]).slots.cloak.m);
      } finally { state = heldC; }
      var hung = loadoutBuild({ name: 'x', equipped: { cloak: { key: tiers[20].id, name: tiers[20].name, cloakUpgradeTier: 4, cloakUpgradeLine: '+48 ATK (upgrade)', cloakUpgradeLine2: '+10 Frost Resist (upgrade)' } } });
      ok('a loadout keeps its cloak\'s upgrade', hung.slots.cloak.x && hung.slots.cloak.x.atk === 48 && hung.slots.cloak.x.frost === 10);
      var live = evaluate(worn, true).totals.gather, redone = clean(worn);
      redone.slots.boots.m = 'e3';
      ok('a chosen enchant replaces the imported one', Math.abs(evaluate(redone, true).totals.gather - live + 6) < 1e-6);
      // 7. Win chance. Pinned to the game client's own function, 400,000 rolls
      //    a row (2026-12-31): [fight, atk, def, hp, weapon, resist, chance].
      //    The last row turns on who strikes first.
      [['5', 33, 24, 174, 7, 0, .9573], ['5', 28, 20, 174, 7, 0, .7896], ['10', 92, 79, 314, 18, 0, .8336], ['14', 134, 125, 426, 30, 0, .1832],
        ['18s', 243, 251, 538, 46, 30, .5228], ['18s', 243, 251, 538, 46, 10, .0593], ['24s', 483, 565, 699, 88, 75, .3705],
        ['5', 60, 5, 60, 12, 0, .3747]].forEach(function (r) {
        var p = winChance({ atk: r[1], def: r[2], hp: r[3], weapon: r[4], fire: r[5], frost: r[5], lightning: r[5] }, FIGHTS[r[0]]);
        ok('zone ' + r[0] + ' win chance ' + p.toFixed(4) + ', the game gives ' + r[6], Math.abs(p - r[6]) < .004);
      });
      ok('a win chance never reads 100%, as in the game', percent(1) === '99%+' && percent(.996) === '99%+' && percent(.994) === '99%');
      ok('34 zones and 17 special enemies', Object.keys(FIGHTS).length === 51 && FIGHTS['34s'].el === 'frost' && FIGHTS['28s'].el === 'frost');
      ok('special enemies ask the resist the game client lists', [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34].map(function (n) { return FIGHTS[n + 's'].need; }).join() === '30,30,30,60,60,60,75,75,75,90,90,90,105,105,105,120,120');
      // 7b. What the game adds beyond gear. The first line is Curtis's own
      //     profile of 2026-12-31 (level 71, 204 gear ATK, 224 gear DEF, four
      //     buildings), where the game itself says 327 ATK, 281 DEF, 531 HP.
      var probe = window.IWProfile, bare = Object.assign(zero(), { atk: 204, def: 224 }), nums = { atk: 11.4, def: 4.2, hp: 11.4, atkPercent: 2, xpPerFight: 3, itemFind: 2.5, fireResist: 7.6 };
      function sheetOf(f) { return [f.atk, f.def, f.hp].join('/'); }
      window.IWProfile = { id: 'build-lab-probe', displayName: 'build-lab-probe', villageAddons: [{ tier: 11 }, { tier: 1 }, { tier: 13 }, { tier: 14 }, null, { tier: 99 }] };
      ok('village buildings: the game says 327/281/531, the lab ' + sheetOf(fighter({ slots: {} }, bare, 71)), sheetOf(fighter({ slots: {} }, bare, 71)) === '327/281/531');
      window.IWProfile = { id: 'build-lab-probe', displayName: 'build-lab-probe', villageAddons: [{ tier: 11 }], beltShowcase: { kind: 'combat', numbers: nums },
        equipped: { belt: { key: 'combat_belt', name: 'Warrior’s Belt' } } };
      var belted = wornBuild(), bt = evaluate(belted, true).totals;
      ok('the worn Warrior\'s Belt is recognised', belted.slots.belt.id === 'combat_belt' && !belted.slots.belt.x);
      ok('its charms count once', bt.atk === 11.4 && bt.def === 4.2 && bt.hp === 11 && bt.atkPct === 2 && bt.xpPerTask === 3 && bt.itemFind === 2.5 && bt.fire === 7.6);
      // (113 + 11.4 + 4) x 1.02 = 130.97; 51 + 4.2; 531 + 11.
      ok('% Attack multiplies level, charms and buildings', sheetOf(fighter(belted, bt, 71)) === '131/55/542');
      ok('another belt gets none of it', evaluate({ slots: { belt: { id: 'artisan_belt', g: [] } } }, true).totals.atk === 0);
      window.IWProfile = { id: 'build-lab-probe', displayName: 'build-lab-probe', beltShowcase: { kind: 'artisan', numbers: { atk: 3 } } };
      ok('an Echo charm counts through the Artisan\'s Belt', evaluate({ slots: { belt: { id: 'artisan_belt', g: [] } } }, true).totals.atk === 3);
      var saved = localStorage.getItem('iwBeltPlanV1'), planned = window.iwBeltPlan.blankBelt('combat'), other = { slots: { belt: { id: 'combat_belt', g: [] } } };
      planned.focus = 'duelist'; planned.level = 73;   // the wiki: +9.5 ATK, +1.0% ATK at tier 19
      try {
        localStorage.setItem('iwBeltPlanV1', JSON.stringify({ example: {}, belts: { combat: planned } }));
        var pt = evaluate(other, true).totals;
        ok('a belt not worn uses the Belt Planner (' + pt.atk + ', ' + pt.atkPct + '%)', Math.abs(pt.atk - 9.5) < .06 && Math.abs(pt.atkPct - 1) < .06);
        localStorage.setItem('iwBeltPlanV1', JSON.stringify({ example: { combat: true }, belts: { combat: planned } }));
        ok('the planner\'s example belt never counts', evaluate(other, true).totals.atk === 0);
        localStorage.setItem('iwBeltPlanV1', '{bad');
        ok('a broken plan counts as none', evaluate(other, true).totals.atk === 0);
        // 7c. One-click builds weigh the player's charms against every other belt.
        //     One engine build serves every goal here: only its belt is in question.
        window.IWProfile = { id: 'build-lab-probe', displayName: 'build-lab-probe' };
        var held0 = state, engine = goalBuild('attack', 71);
        function pick(goal, sc) {
          window.IWProfile = { id: 'build-lab-probe', displayName: 'build-lab-probe', beltShowcase: sc };
          return withCharms(engine.slots, goal, 71).belt.id;
        }
        ok('no charms: Best Attack wears an Enchanted Belt', /^enchanted_belt/.test(pick('attack')));
        ok('weak charms lose to it', /^enchanted_belt/.test(pick('attack', { kind: 'combat', numbers: { atk: 1 } })));
        ok('strong charms win', pick('attack', { kind: 'combat', numbers: { atk: 40 } }) === 'combat_belt');
        ok('% Attack is worth its share of all Attack', pick('attack', { kind: 'combat', numbers: { atkPercent: 10 } }) === 'combat_belt');
        ok('Best Fire Resist and Best % ATK count charms', pick('fire', { kind: 'combat', numbers: { fireResist: 8 } }) === 'combat_belt' && pick('atkPct', { kind: 'combat', numbers: { atkPercent: 1 } }) === 'combat_belt');
        var work = { kind: 'artisan', gatherNumbers: { doubleGather: 10.5 }, craftNumbers: { smithing: 6.9, construction: 6.9 } };
        ok('Best 2x Gather and Bonus Build count the Artisan\'s Belt', pick('gather', work) === 'artisan_belt' && pick('bonusBuild', work) === 'artisan_belt');
        ok('Best Attack leaves that belt off', /^enchanted_belt/.test(pick('attack', work)));
        planned = window.iwBeltPlan.blankBelt('artisan'); planned.focus = 'gatherer'; planned.level = 73;   // the wiki: +9.5% at tier 19
        localStorage.setItem('iwBeltPlanV1', JSON.stringify({ example: {}, belts: { artisan: planned } }));
        ok('a planned Artisan\'s Belt counts too', pick('gather') === 'artisan_belt' && Math.abs(charms('artisan').gather - 9.5) < .06);
        localStorage.setItem('iwBeltPlanV1', '{bad');
        try {
          pick('attack');
          state = { a: engine, b: null, saved: [], level: 71 };
          ok('nothing to rebuild while the charms stay', !refit().length);
          window.IWProfile = { id: 'build-lab-probe', displayName: 'build-lab-probe', beltShowcase: { kind: 'combat', numbers: { atk: 40 } } };
          ok('new charms rebuild the lab\'s own build, once', refit().join() === 'a' && state.a.slots.belt.id === 'combat_belt' && !refit().length);
          state.a = clean(JSON.parse(JSON.stringify(state.a)));
          ok('a saved build is not rebuilt on the next visit', !refit().length);
        } finally { state = held0; }
      } finally { if (saved === null) localStorage.removeItem('iwBeltPlanV1'); else localStorage.setItem('iwBeltPlanV1', saved); }
      window.IWProfile = probe;
      // 8. Targets: minimums hold, an impossible one is reported, and pure
      //    Attack is at least as good as the Gear tab's Attack loadout.
      function hit(b) { return fighter(b, evaluate(b, false).totals, 62).atk; }
      var wish = cleanWant(), pure = optimise(wish, 62, 4, false).build;
      ok('target Attack ' + hit(pure) + ' reaches the goal build\'s ' + hit(best), hit(pure) >= hit(best));
      ok('Best Attack wears % Attack gear', evaluate(goalBuild('attack', 85), false).totals.atkPct > 0);
      wish.atk.min = 100;
      wish.atk.w = 0;
      var hundred = optimise(wish, 62, 4, false), ht = evaluate(hundred.build, false).totals;
      ok('a minimum Attack counts the % share', !hundred.short.length && Math.round(ht.atk + atkShare(ht, ht.atkPct, 62)) >= 100);
      ok('3% of 300 Attack is 9', Math.abs(atkShare({ atk: 300 - ownAtk(62) }, 3, 62) - 9) < 1e-9);
      wish = cleanWant();
      wish.frost.min = 60;
      var safe = optimise(wish, 62, 4, false);
      ok('60 Frost Resist held', !safe.short.length && shown(evaluate(safe.build, false).totals.frost) >= 60 && evaluate(pure, false).totals.frost < 60);
      ok('a minimum costs Attack, never adds it', hit(safe.build) <= hit(pure) && hit(safe.build) > hit(pure) * .6);
      wish.frost.min = 9999;
      ok('an impossible minimum is reported', optimise(wish, 62, 4, false).short.join() === 'frost');
      var toxic = cleanWant();
      toxic.poison.min = 20;
      var immune = optimise(toxic, 200, 4, false);
      ok('20 Poison Resist held', !immune.short.length && evaluate(immune.build, false).totals.poison >= 20);
      var sly = cleanWant();
      sly.steal.min = 1;
      ok('1% Steal held', evaluate(optimise(sly, 200, 4, false).build, false).totals.steal === 1);
      sly.steal.min = 2;
      ok('Steal above its cap is reported short', optimise(sly, 200, 4, false).short.join() === 'steal');
      ok('every audited stat can be a target, % Attack inside Attack', Object.keys(IW_MORE_STATS).every(function (k) { return k === 'atkPct' || WANTS.indexOf(k) >= 0; }));
      ok('hostile targets are cleaned', cleanWant({ atk: { min: -5, w: 99 }, def: { min: 'x' } }).atk.w === 10 && cleanWant({ atk: { min: -5 } }).atk.min === 0);
      // 9. Builds the lab chose follow the level, on either side; picked gear stays.
      var real = state, plain = clean(best);
      delete plain.auto;
      try {
        state = { a: clean(best), b: plain, saved: [], level: 30, plus: 4, mods: false, want: cleanWant() };
        state.a.pot = { atk: 'iron_atk_potion_super' };
        var kept = JSON.stringify(plain);
        ok('only the lab\'s own build is rebuilt', refit().join() === 'a' && JSON.stringify(state.b) === kept);
        ok('rebuilt gear can be worn at the new level', best.slots.weapon.id !== state.a.slots.weapon.id &&
          SLOT_ORDER.every(function (k) { var e = state.a.slots[k]; return !e || iwCanEquip(rowOf(e.id), 30); }));
        ok('a rebuild keeps the potion and happens once', state.a.pot.atk === 'iron_atk_potion_super' && !refit().length);
        state.b = optimise(state.want, 62, 4, false).build;
        ok('a target build follows the level too', refit().join() === 'b' && state.b.auto.of === 'target' && state.b.auto.lv === 30);
        touched('a');
        state.level = 62;
        ok('an edited build stops following', refit().join() === 'b');
        state.saved = [clean(plain)];
        ok('a favourite is known by its gear', favAt(best) === 0 && favAt(state.a) === -1);
      } finally { state = real; }
      ok('a link never follows the level', !decode(encode(best)).auto);
      ok('a hostile marker is dropped', !clean({ auto: { of: 'goal:evil', lv: 5 } }).auto && !clean({ auto: { of: 'target', lv: 'x' } }).auto);
      // 10. player.json can be imported here, and lands on Start and in the menus.
      var hp = window.iwHousingPlannerState(), heldPj = hp.state.pj, heldGf = hp.state.opts.gfLoadout, box = document.createElement('div'), calls = 0;
      box.hidden = true;
      document.body.appendChild(box);
      try {
        importBox(box, function () { calls++; });
        var paste = function (text) { $('textarea', box).value = text; $('[data-pj-action="paste-import"]', box).click(); };
        var says = function (where) { return $('[data-pj-status]', where).textContent; }, start = $('#iw-import-private');
        paste('{"no":1}');
        ok('a wrong file is refused, not half-read', /^Import failed/.test(says(box)) && hp.state.pj === heldPj);
        paste(JSON.stringify({ renderedAt: Date.now(), player: { id: 'build-lab-probe', displayName: 'build-lab-probe', equippedHelmetKey: 'bloodstone_helm_plus_4',
          loadouts: [{ id: 'LAB1', name: 'Lab probe', slots: { helmet: { itemKey: 'bloodstone_helm_plus_4', variantId: null } } }] },
          skills: [{ key: 'combat', name: 'Combat', level: 62, xp: 1 }],
          inventory: [{ id: 'h', itemKey: 'bloodstone_helm_plus_4', variantId: null, item: { key: 'bloodstone_helm_plus_4', name: 'Bloodstone Helm+4', equipmentSlot: 'helmet' } }] }));
        ok('the import (worn gear and one loadout) is reported here and on Start (' + says(box) + ')', /^build-lab-probe: 2 loadouts,/.test(says(box)) && says(start) === says(box));
        ok('the lab repaints after each try', calls === 2);
        var got = window.iwPlayerLoadouts.list().filter(function (l) { return l.name === 'Lab probe'; })[0];
        ok('the loadout becomes a build', !!got && loadoutBuild(got).slots.helmet.id === 'bloodstone_helm_plus_4');
        ok('its controls carry no ids', !$('[id]', box));
        ok('the SSF steps come with the import box', !!$('[data-pj-ssf] a[href="https://idleworlds.com/ssf"]', box));
        // 11. Gear I own: only pieces in the bag, with the gems and the cloak upgrade they have.
        var bag = function (key, slot, extra) { return Object.assign({ id: key, itemKey: key, variantId: null, quantity: 1, item: { key: key, name: rowOf(key).name, equipmentSlot: slot } }, extra); };
        var locked = items().bySlot.chest.filter(function (r) { return r.tier === 21 && !iwCanEquip(r, 62); })[0];
        window.iwPlayerLoadouts._internal.storeImport(window.iwParsePlayerJson({ player: { id: 'build-lab-probe', leagueType: 'ssf', equippedHelmetKey: 'bloodstone_helm_plus_4' }, inventory: [
          bag('bloodstone_helm_plus_4', 'helmet', { variantId: 'h', socketedGemKey: 'cut_zircon', socketEffect: { stat: 'xpTaskBonus', value: 6 } }),
          bag('bloodstone_chest_plus_4', 'chest', { quantity: 0 }), bag('iron_chest', 'chest'), bag(locked.id, 'chest'),
          bag(tiers[10].id, 'cloak', { variantId: 'c', cloakUpgradeTier: 4, cloakUpgradeStatKey: 'attackBonus', cloakUpgradeStatValue: 24, cloakUpgradeStatKey2: 'frostResist', cloakUpgradeStatValue2: 5 })] }));
        var mineB = ownBuild('attack', 62), ms = mineB.slots;
        ok('owned gear only: ' + Object.keys(ms).sort().join(), Object.keys(ms).sort().join() === 'chest,cloak,helmet' && ms.chest.id === 'iron_chest' && ms.helmet.id === 'bloodstone_helm_plus_4');
        ok('an owned piece keeps its own gem and its empty socket stays empty', ms.helmet.g.filter(Boolean).length === 1 && evaluate({ slots: { helmet: ms.helmet } }, false).totals.xpPerTask >= 6);
        ok('an owned cloak counts its upgrade with the live box off', ms.cloak.m === 'c4:atk:frost' && !ms.cloak.x);
        ok('owned gear obeys the level', !ownBuild('attack', 1).slots.helmet);
        ok('an owned build follows the level and the next import', clean(mineB).auto.of === 'own:goal:attack' && mineB.auto.charms !== charmMark());
        var heldO = state;
        try {
          state = { a: mineB, b: null, saved: [], level: 62 };
          ok('nothing to rebuild while the bag stays', !refit().length);
          state.level = 1;
          ok('a lower level rebuilds it from the bag', refit().join() === 'a' && !state.a.slots.helmet);
          window.iwPlayerLoadouts.forget();
          state.level = 62;
          ok('no player.json: an owned build is left alone', !refit().length && !window.iwPlayerLoadouts.owned());
        } finally { state = heldO; }
      } finally {
        box.remove();
        hp.state.pj = heldPj; hp.state.opts.gfLoadout = heldGf;
        window.iwHousingPlan._clearCaches();
        hp.paint();
      }
      // 12. Enchants and plates of a chosen tier, each on its own.
      var fit = optimise(cleanWant(), 62, 4, { e: 5, p: 3 }).build.slots, auto12 = optimise(cleanWant(), 62, 4, { e: 0, p: 3 }).build.slots;
      var ends = SLOT_ORDER.map(function (k) { return k !== 'cloak' && fit[k] && fit[k].m; }).filter(Boolean);
      ok('target enchants are tier 5 and plates tier 3: ' + ends.join(), fit.weapon.m === 'e5' && ends.indexOf('p3') >= 0 && ends.every(function (m) { return m === 'e5' || m === 'p3'; }));
      ok('"Best for my level" still follows it', auto12.weapon.m === 'e' + maxTierForLevel(62));
      ok('a tier that does not exist is the level\'s', modTier('99') === 0 && modTier('<b>') === 0 && modTier('12') === 12);
      // 13. A combat level below the character's own plans a lower character.
      var own13 = window.IWProfile;
      try {
        window.IWProfile = { id: 'build-lab-probe', displayName: 'build-lab-probe', skills: [{ skillKey: 'combat', level: 71 }, { skillKey: 'mining', level: 80 }] };
        var any = { req: 'Requires Lv 65 (any skill)' }, pick13 = { req: 'Requires Mining Lv 65' };
        ok('own level: the best skill opens any-skill gear', iwCanEquip({ req: 'Requires Lv 79 (any skill)' }, 71) && iwCanEquip(pick13, 71));
        ok('a lower level closes it', !iwCanEquip(any, 30) && !iwCanEquip(pick13, 30) && iwCanEquip({ req: 'Requires Lv 29 (any skill)' }, 30));
        ok('a higher level opens more', iwCanEquip({ req: 'Requires Lv 90 (any skill)' }, 90) && iwCanEquip(pick13, 90));
        var low13 = goalBuild('xptask', 30).slots;
        ok('every piece of a lower build fits that level', SLOT_ORDER.every(function (k) {
          var e = low13[k], need = e && /Lv (\d+)/.exec(rowOf(e.id).req);
          return !need || Number(need[1]) <= 30;
        }));
      } finally { window.IWProfile = own13; }
      // 14. Tooltips: the real +N stats, and the piece as the build wears it.
      var card = function (html) { var d = document.createElement('div'); d.innerHTML = html; return $$('.iw-tip-stat', d).map(function (r) { return r.textContent; }).join('|'); };
      var ward = IDB_STATE.items.filter(function (i) { return /^warded_shield_tier_21_.*_plus_4$/.test(i.id); })[0], wardDef = /DEF \+(\d+)/.exec(ward.description)[1];
      ok('a +4 shield\'s card shows DEF ' + wardDef + ', not the column\'s ' + ward.def, Number(wardDef) > ward.def && new RegExp('DEF' + wardDef + '(\\||$)').test(card(iwTipRender(ward))));
      var heldT = state;
      try {
        state = { live: false };
        var host = document.createElement('div'), up14 = cloak(tiers[20].id, 'c4:atk:frost').slots.cloak;
        host.innerHTML = '<i' + copyTip(up14, 'cloak') + '></i>';
        var copy = JSON.parse(host.firstChild.getAttribute('data-iw-copy')), shownCard = iwTipRender(iwTipFindItem({ id: up14.id }), copy);
        ok('an upgraded cloak\'s card is named +4 and adds its stats', copy.name === up14.n + '+4' && shownCard.indexOf(esc(copy.name)) > 0 && /Attack\d+ \(\+48\)/.test(card(shownCard)) && /Frost Resist\d+ \(\+10\)/.test(card(shownCard)));
        ok('a plain piece adds nothing', copyTip({ id: 'iron_chest', g: [] }, 'chest') === '');
        ok('a plate shows on its piece', /\+9/.test(copyTip({ id: 'bloodstone_chest_plus_4', n: 'x', g: [], m: 'p9' }, 'chest')));
        ok('imported extras left out of the totals say so', /totals leave out/.test(copyTip(hung.slots.cloak, 'cloak')));
      } finally { state = heldT; }
      ok('goal is restored', IW_GEAR_GOAL === goal);
      ok('the live gem became a lab gem', worn.slots.chest.g[0] === 11);
      ok('known gear carries the standard tooltip', /data-iw-hover-item="bloodstone_helm_plus_4"/.test(tip('bloodstone_helm_plus_4', 'Bloodstone Helm+4')));
      ok('unknown gear falls back to its name', tip('', '__lab_"x') === ' title="__lab_&quot;x"');
      ok('beside a build, the armoury takes the other build\'s column; a narrow screen keeps it at the foot',
        [berth('a', true, true), berth('b', true, true), berth('a', false, true), berth('b', true, false)].join() === 'b,a,,');
      ok('the arrows compare the builds, or a tried piece with the gear it replaces',
        [arrow(60, 581, ''), arrow(45, 581, 'a', 60), arrow(60, 590, 'b', 581), arrow(60, 581, 'a', 60)].join() === '521,-15,9,0');
      var heldState = state, stored = localStorage.getItem(KEY);
      try {
        ok('beside the build is the default, once, and a later choice sticks', [null, { v: 3, aside: false }, { v: 4, aside: false }, { v: 4, aside: true }].map(function (raw) {
          localStorage.setItem(KEY, JSON.stringify(raw));
          load();
          return state.aside;
        }).join() === 'true,true,false,true');
      } finally {
        state = heldState;
        if (stored === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, stored);
      }
      ok('tab and hook exist', !!$('#tab-build-lab #bl-root') && $$('[data-tab="build-lab"]').length === 2);
    } catch (e) { fail.push('suite threw: ' + (e && e.message ? e.message : String(e))); }
    finally { window.IWProfile = keep; }
    if (fail.length) console.warn('[Build Lab] FAILED:', fail.join(' | '));
    return fail;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', openShared); else openShared();
})();
