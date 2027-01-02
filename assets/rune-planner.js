/* ═══════════════════════════════════════════════════════════════════
   RUNECRAFTING PLANNER (v9.6) — Skill Tools → Runecrafting
   ───────────────────────────────────────────────────────────────────
   Explains the skill, plans a route of runes (levels, Dust, time, what each
   one should give), and has a practice grid for carving.

   Sources, read 2027-01-01: /wiki/runecrafting, /wiki/runic-caches, the
   patch notes, items.json and the game client's rune rules. Rank costs,
   squares, refusals and the weak / rich shares are the wiki's own tables.

   MEASURED, not stated anywhere: XP per action,
     (base + XP per task) x (1 + bonus%), base = skillXpForTier(tier of level).
   It matched every gain of one public profile at levels 30 and 31. Not
   confirmed: levels past 85, and whether +Runecrafting gear raises the base
   (assumed not).

   Everything else comes from the engine: the XP curve (xpForLevel), the
   shared "Your bonuses" (iwToolkitXpPercentFor), housing (effectiveDuration)
   and cache grades (iwRunicOdds). Controls carry no ids, so IWStore never
   sees them. State: iwRunePlanV1. Suite AK (iwRunePlannerSelfCheck).
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ══ ENGINE ══════════════════════════════════════════════════════ */
  var SIDE = 12, MIN_RANK = 20, MAX_RANK = 100, BEST_LEVEL = 76, SALVAGE = 0.2;
  var TYPES = {
    vael:  { name: 'Vael',  glyph: 'ᚹ', slot: 'weapon', never: 'gather' },
    quill: { name: 'Quill', glyph: 'ᛩ', slot: 'shield', never: 'itemFind' },
    skarn: { name: 'Skarn', glyph: 'ᛋ', slot: 'belt',   never: 'atk' }
  };
  var COMMON = {
    atk:      { name: 'ATK',         unit: '',  value: 1, icon: '⚔️' },
    xpTask:   { name: 'XP per task', unit: '',  value: 2, icon: '✨' },
    gather:   { name: '2x Gather',   unit: '%', value: 4, icon: '🌿' },
    itemFind: { name: 'Item Find',   unit: '%', value: 2, icon: '🍀' }
  };
  var RARE = {
    skill: '+1 to a random skill', poison: '+10 Poison Resist', fire: '+10 Fire Resist', frost: '+10 Frost Resist',
    lightning: '+10 Lightning Resist', atkPct: '+1% ATK', brew: '+1% Bonus Brew', enhance: '+1% Bonus Enhance',
    enchant: '+1% Bonus Enchant', build: '+1% Bonus Build'
  };
  var RARE_KEYS = Object.keys(RARE);

  function goalsFor(type) { return Object.keys(COMMON).filter(function (k) { return k !== TYPES[type].never; }); }
  function rankCost(rank) { var n = 0; for (var r = 1; r <= rank; r++) n += Math.round(94 * Math.pow(r, 0.68)); return n; }
  function budget(rank) {
    var extra = Math.max(0, Math.floor((rank - 50) / 10));
    return { squares: 20 + extra, refusals: rank - 20 - extra };
  }
  /* Share of weak, normal and rich squares for a rune begun at this level. */
  function mix(level, arcana) {
    var up = Math.min(BEST_LEVEL, Math.max(1, level)) - 1, weak = 60 - 0.8 * up, rich = 5 + 0.6 * up, normal = 100 - weak - rich;
    var add = Math.max(0, Math.min(75 - rich, arcana || 0)), fromWeak = Math.min(weak, add);
    return { weak: weak - fromWeak, normal: normal - (add - fromWeak), rich: rich + add };
  }
  function tierAt(level) { var t = 1; while (t < 34 && TIER_LVL[t + 1] <= level) t++; return t; }
  function actionXp(level, flat, pct) { return (getActions(1, 'runecrafting', level)[0].xp + flat) * (1 + pct / 100); }

  function seeded(a) {   // mulberry32: the same plan always shows the same numbers
    return function () {
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var NEAR = [];
  for (var n = 0; n < SIDE * SIDE; n++) {
    NEAR.push([n % SIDE ? n - 1 : -1, n % SIDE < SIDE - 1 ? n + 1 : -1, n - SIDE, n + SIDE < SIDE * SIDE ? n + SIDE : -1]
      .filter(function (i) { return i >= 0; }));
  }

  /* One carving. The practice grid and every estimate use these same moves. */
  function newGame(type, rank, level, stats, rnd) {
    var m = mix(level, stats.arcana), pool = goalsFor(type), b = budget(rank), cells = [], rares = RARE_KEYS.slice(), i;
    for (i = 0; i < SIDE * SIDE; i++) {
      var q = rnd() * 100;
      cells.push({ stat: pool[Math.floor(rnd() * 3)], mult: q < m.weak ? 0.75 : q < m.weak + m.normal ? 1 : 1.25, shown: rnd() * 100 < stats.insight, state: '' });
    }
    for (var k = 0; k < 5; k++) {
      do { i = Math.floor(rnd() * cells.length); } while (cells[i].rare);
      cells[i] = { rare: rares.splice(Math.floor(rnd() * rares.length), 1)[0], shown: rnd() * 100 < 2 * stats.focus, state: '' };
    }
    var g = { type: type, rank: rank, level: level, cells: cells, left: b.squares, refusals: b.refusals, open: [] };
    take(g, Math.floor(rnd() * cells.length));
    return g;
  }
  function close(g, i, state) { g.cells[i].state = state; g.cells[i].shown = true; g.open = g.open.filter(function (o) { return o !== i; }); }
  function take(g, i) {
    close(g, i, 'taken'); g.left--;
    NEAR[i].forEach(function (j) { if (!g.cells[j].state && g.open.indexOf(j) < 0) g.open.push(j); });
  }
  function mustTake(g) { return g.refusals < 1 || g.open.length < 2; }
  function refuse(g, i) { if (mustTake(g)) return false; close(g, i, 'refused'); g.refusals--; return true; }
  /* Would refusing this leave fewer squares in reach than are left to take?
     The wiki says you always get to spend every square, but its own averages
     fit only if a path can be walled in like this (8 rule and order pairs
     tried, 2027-01-02). Avoiding it is worth about +1.4 ATK at rank 100. */
  function wallsIn(g, i) {
    var seen = {}, queue = g.open.filter(function (o) { return o !== i; });
    queue.concat(i).forEach(function (o) { seen[o] = 1; });
    for (var q = 0; q < queue.length && queue.length < g.left; q++) {
      NEAR[queue[q]].forEach(function (j) { if (!seen[j] && !g.cells[j].state) { seen[j] = 1; queue.push(j); } });
    }
    return queue.length < g.left;
  }
  function wanted(c, goal) { return !!c.rare || c.stat === goal; }
  /* The player the wiki simulates: takes the wanted stat and every rare, turns
     the rest down while refusals last. Shown squares come first. `careful` also
     never walls itself in. */
  function carve(g, goal, rnd, careful) {
    while (g.left > 0 && g.open.length) {
      var good = g.open.filter(function (i) { return g.cells[i].shown && wanted(g.cells[i], goal); });
      var dark = good.length ? good : g.open.filter(function (i) { return !g.cells[i].shown; });
      var from = dark.length ? dark : g.open, i = from[Math.floor(rnd() * from.length)];
      if (wanted(g.cells[i], goal) || (careful && wallsIn(g, i)) || !refuse(g, i)) take(g, i);
    }
    return g;
  }
  function totals(g) {
    var t = { rare: [] };
    g.cells.forEach(function (c) {
      if (c.state !== 'taken') return;
      if (c.rare) t.rare.push(c.rare); else t[c.stat] = (t[c.stat] || 0) + COMMON[c.stat].value * c.mult;
    });
    return t;
  }
  var memo = {};
  /* What a rune should give: the average, a good roll (1 in 10) and the rest. */
  function estimate(type, rank, level, goal, stats, runs) {
    level = Math.min(BEST_LEVEL, level); runs = runs || 600;
    var key = [type, rank, level, goal, stats.arcana, stats.insight, stats.focus, runs].join('|');
    if (memo[key]) return memo[key];
    var rnd = seeded(7), got = [], all = { rare: 0 };
    for (var r = 0; r < runs; r++) {
      var t = totals(carve(newGame(type, rank, level, stats, rnd), goal, rnd));
      got.push(t[goal] || 0);
      all.rare += t.rare.length / runs;
      goalsFor(type).forEach(function (k) { all[k] = (all[k] || 0) + (t[k] || 0) / runs; });
    }
    got.sort(function (a, b) { return a - b; });
    return memo[key] = { mean: all[goal], good: got[Math.floor(runs * 0.9)], all: all };
  }

  /* One Runic Cache craft: its Dust, its Runestones and the time behind it. */
  function supply(o) {
    var odds = iwRunicOdds(o.itemFind), copies = 1 + o.enchant / 100;
    return {
      dust: (100 + 5 * (o.cacheTier - 1)) * (1 + odds.richVein / 100) * copies,
      stones: odds.runestones / Math.round(650 / o.cacheTier) * copies,
      seconds: (200 / (1 + o.gather / 100) + 1) * o.sec
    };
  }
  function workActions(rank, o) { return Math.ceil(rankCost(rank) / (1 + o.resonance / 100)); }

  /* Walks the route in order. A later rune of the same type replaces the
     earlier one, whose Dust comes back at 20%. XP per task on a finished rune
     speeds up everything after it. `upTo` keeps working to that level. */
  function plan(route, o, upTo) {
    var level = o.level, into = 0, actions = 0, back = 0, worn = {}, reached = {}, perDust = 1 - o.craft / 100;
    function flat() { return Object.keys(worn).reduce(function (s, k) { return s + worn[k].xp; }, o.flat); }
    function work(count) {
      while (count > 0) {
        var xp = actionXp(level, flat(), o.pct), step = Math.min(count, Math.max(1, Math.ceil((xpForLevel(level) - into) / xp)));
        into += step * xp; actions += step; count -= step;
        while (into >= xpForLevel(level)) { into -= xpForLevel(level); level++; reached[level] = actions; }
      }
    }
    var rows = route.map(function (r) {
      var from = level, count = workActions(r.rank, o), est = estimate(r.type, r.rank, from, r.goal, o), dust = count * perDust;
      work(count);
      var returned = worn[r.type] ? Math.floor(worn[r.type].dust * SALVAGE) : 0;
      back += returned;
      worn[r.type] = { dust: dust, xp: est.all.xpTask || 0 };
      return { from: from, to: level, actions: count, dust: dust, returned: returned, est: est };
    });
    var end = { level: level, actions: actions, dust: actions * perDust, back: back, stones: route.length, rows: rows };
    while (level < (upTo || 0)) work(Math.ceil((xpForLevel(level) - into) / actionXp(level, flat(), o.pct)));
    end.reached = reached;
    return end;
  }
  /* A cheap starter first, unless the level is already past it; then one
     keeper per slot, XP per task first because it speeds up the rest. */
  function suggest(level) {
    var keepers = [{ type: 'skarn', goal: 'xpTask', rank: 40 }, { type: 'vael', goal: 'atk', rank: 40 }, { type: 'quill', goal: 'gather', rank: 40 }];
    return level < 45 ? [{ type: 'vael', goal: 'xpTask', rank: 20 }].concat(keepers) : keepers;
  }
  /* Storage is not trusted: unknown types, banned stats and odd ranks go. */
  function cleanRoute(list) {
    return (Array.isArray(list) ? list : []).filter(function (r) { return r && Object.prototype.hasOwnProperty.call(TYPES, r.type); }).slice(0, 30).map(function (r) {
      var rank = Math.round(Number(r.rank) / 10) * 10 || 40;
      return { type: r.type, goal: goalsFor(r.type).indexOf(r.goal) >= 0 ? r.goal : 'xpTask', rank: Math.min(MAX_RANK, Math.max(MIN_RANK, rank)) };
    });
  }

  /* ══ TAB ═════════════════════════════════════════════════════════ */
  var KEY = 'iwRunePlanV1', esc = iwTipEsc, state = null, game = null, pending = -1, wired = false;
  var RANKS = [20, 30, 40, 50, 60, 70, 80, 90, 100];
  var MILESTONES = { 10: '', 20: '', 30: '', 40: '', 50: '', 60: 'Glyphcarver title', 70: 'Runemaster: +5% XP', 76: 'Best squares', 80: 'Runelord: +5% XP' };

  function profile() { return window.IWProfile || {}; }
  function cs(key) { return Number((profile().combatStats || {})[key]) || 0; }
  function val(id) { var el = document.getElementById(id); return Number(el && el.value) || 0; }
  function runeStat(name) {
    var sent = (profile().combatStats || {})[IW_MORE_STATS['rune' + name].api];
    return sent != null ? Number(sent) || 0 : iwWornStat(profile().equipped, 'rune' + name);
  }
  // key, label, highest value, what a blank box means, unit
  var FIELDS = [
    ['level', 'Runecrafting level', 150, function () { return iwProfileBaseSkillLevel('runecrafting') || 1; }],
    ['flat', 'XP per task', 9999, function () { return val('xp-per-task') + getPotionFlat() + (iwChecked('boss-active') ? 24 : 0) + iwHollowRiderFlat(); }],
    ['pct', 'XP bonus %', 999, function () { return iwToolkitXpPercentFor('runecrafting'); }],
    ['house', 'House tier', 5, function () { return val('housing-tier'); }],
    ['craft', 'Bonus Craft %', 50, function () { return Math.min(50, iwBonusCraftPct('runecrafting') + iwGuildWorkshopPct()); }],
    ['resonance', 'Resonance %', 30, function () { return runeStat('Resonance'); }],
    ['arcana', 'Arcana %', 30, function () { return runeStat('Arcana'); }],
    ['insight', 'Insight %', 10, function () { return runeStat('Echo'); }],   // item data still says Echo
    ['focus', 'Focus %', 15, function () { return runeStat('Focus'); }],
    ['cacheTier', 'Runic Cache tier', 34, function () { return tierAt(iwProfileBaseSkillLevel('spellcrafting') || 1); }],
    ['itemFind', 'Item Find %', 9999, function () { return cs('itemFindPercent'); }],
    ['gather', '2x Gather %', 9999, function () { return iwWithGatherBoosts(cs('doubleGatherChancePercent')); }],
    ['enchant', 'Bonus Enchant %', 100, function () { return iwExtraCopyPct('Enchant', 'spellcrafting'); }],
    ['dust', 'Dust you have', 1e9, function () { return 0; }],
    ['stones', 'Runestones you have', 9999, function () { return 0; }]
  ];
  function lowest(key) { return key === 'level' || key === 'cacheTier' ? 1 : 0; }
  function options() {
    var o = {};
    FIELDS.forEach(function (f) {
      var v = state.you[f[0]];
      o[f[0]] = Math.min(f[2], Math.max(lowest(f[0]), v != null ? v : f[3]()));
    });
    o.level = Math.floor(o.level); o.cacheTier = Math.floor(o.cacheTier);
    o.sec = effectiveDuration(10, Math.floor(o.house));
    return o;
  }

  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    s = s && typeof s === 'object' ? s : {};
    var you = {}, look = cleanRoute([s.look])[0] || { type: 'vael', goal: 'atk', rank: 40 };
    FIELDS.forEach(function (f) { var v = (s.you || {})[f[0]]; if (typeof v === 'number' && isFinite(v)) you[f[0]] = v; });
    return { you: you, route: Array.isArray(s.route) ? cleanRoute(s.route) : null, look: look, shut: s.shut && typeof s.shut === 'object' ? s.shut : { rank: true, practice: true, more: true } };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  function num(v) { return Math.round(v).toLocaleString('en-US'); }
  function one(v) { return (Math.round(v * 10) / 10).toLocaleString('en-US'); }
  function dur(sec) { return formatTime(sec).parts.slice(0, 2).map(function (p) { return num(p.v) + p.u; }).join(' ') || '0m'; }
  function gives(key, v) { return '+' + one(v) + COMMON[key].unit + ' ' + COMMON[key].name; }
  function select(attrs, list, value) {
    return '<select ' + attrs + '>' + list.map(function (o) {
      return '<option value="' + o[0] + '"' + (String(o[0]) === String(value) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('') + '</select>';
  }
  function typeList() { return Object.keys(TYPES).map(function (k) { return [k, TYPES[k].name + ' (' + TYPES[k].slot + ')']; }); }
  function goalList(type) { return goalsFor(type).map(function (k) { return [k, COMMON[k].name]; }); }
  function rankList() { return RANKS.map(function (r) { return [r, 'Rank ' + r]; }); }
  function tile(label, value, sub) { return '<div class="rp-tile"><span>' + label + '</span><strong>' + value + '</strong><small>' + sub + '</small></div>'; }
  function panel(title, inner) { return '<section class="panel"><div class="panel-head"><span class="dot"></span>' + title + '</div><div class="panel-body rp-stack">' + inner + '</div></section>'; }
  function fold(key, title, inner) {
    return '<details class="panel rp-fold" data-rp-fold="' + key + '"' + (state.shut[key] ? '' : ' open') + '><summary class="panel-head" data-rp-k="fold-' + key + '">' + title + '</summary><div class="panel-body rp-stack">' + inner + '</div></details>';
  }
  function table(head, rows) {
    return '<div class="rp-scroll"><table class="rp-table"><thead><tr>' + head.map(function (h) { return '<th scope="col">' + h + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }

  function guide(o) {
    var m = mix(o.level, o.arcana), s = supply(o);
    return '<ol class="rp-steps">' +
      '<li><b>Get Runic Dust and a Runestone.</b> Craft and open Runic Caches with Spellcrafting. A Tier ' + o.cacheTier + ' craft gives about ' + num(s.dust) +
        ' Dust and has a 1 in ' + num(1 / s.stones) + ' chance of a Runestone. You can also trade for both.</li>' +
      '<li><b>Begin a rune.</b> It costs 1 Runestone. Your level at that moment decides its squares for good: at level ' + o.level + ', ' + one(m.rich) +
        '% are rich (+25%) and ' + one(m.weak) + '% are weak (−25%). This stops improving at level ' + BEST_LEVEL + '.</li>' +
      '<li><b>Work it.</b> An action takes ' + o.sec + ' seconds, uses 1 Dust and pays about ' + num(actionXp(o.level, o.flat, o.pct)) +
        ' XP. You can finish at any rank from 20 to 100, and each rank costs more than the last.</li>' +
      '<li><b>Carve it.</b> You start on a random square of a hidden 12 by 12 grid and step to a neighbour. Each step shows a square, which you take or refuse. Higher ranks give more refusals and a few more squares. Keep room around your path: too many refusals can wall you in with squares unspent.</li>' +
      '<li><b>Set it.</b> Upgrade the item to +4 first: an item with a rune can’t be upgraded, and the rune can’t come out. A new rune replaces the old one, which gives back 20% of its Dust.</li></ol>' +
      table(['Rune', 'Set in', 'Can give', 'Never gives'], Object.keys(TYPES).map(function (k) {
        var t = TYPES[k];
        return '<tr><th scope="row"><span class="rp-glyph" aria-hidden="true">' + t.glyph + '</span> ' + t.name + '</th><td>' + t.slot[0].toUpperCase() + t.slot.slice(1) + '</td><td>' +
          goalsFor(k).map(function (g) { return COMMON[g].name; }).join(', ') + '</td><td>' + COMMON[t.never].name + '</td></tr>';
      })) +
      '<p class="rp-note">A normal square gives +1 ATK, +2 XP per task, +4% 2x Gather or +2% Item Find. Each grid also hides 5 rare squares, such as +1% ATK or +1 to a random skill. You can wear one rune of each type.</p>';
  }

  function you(o) {
    function box(f) {
      var v = state.you[f[0]], auto = Math.min(f[2], f[3]());
      return '<label class="rp-field"><span>' + f[1] + '</span><input type="number" inputmode="decimal" min="' + lowest(f[0]) + '" max="' + f[2] + '" step="any" data-rp-you="' + f[0] + '" data-rp-k="you-' + f[0] +
        '" value="' + (v != null ? v : '') + '" placeholder="' + one(auto).replace(/,/g, '') + '"></label>';
    }
    var typed = Object.keys(state.you).length;
    return '<p class="rp-note">Grey numbers come from your imported character and the Calculator’s “Your bonuses”. Type over any of them.' +
      (iwProfileBaseSkillLevel('runecrafting') ? '' : ' No Runecrafting level was found in an import, so check yours.') + '</p>' +
      '<div class="rp-fields">' + FIELDS.slice(0, 5).map(box).join('') + '</div>' +
      '<details class="rp-more" data-rp-fold="more"' + (state.shut.more ? '' : ' open') + '><summary data-rp-k="fold-more">Rune gear and supplies</summary><div class="rp-fields">' + FIELDS.slice(5).map(box).join('') + '</div>' +
      '<p class="rp-note">Resonance makes each action count for more. Arcana adds rich squares. Insight shows common squares and Focus shows rare ones before you start; wear those three for the whole rune. Older items call Insight “Echo”.</p></details>' +
      (typed ? '<div><button type="button" class="rp-btn" data-rp-act="clear-you" data-rp-k="clear-you">Use my imported numbers</button></div>' : '');
  }

  function route(o, p) {
    var s = supply(o), need = Math.max(0, p.dust - p.back - o.dust), crafts = Math.ceil(need / s.dust), short = Math.max(0, p.stones - o.stones);
    var rows = p.rows.map(function (r, i) {
      var q = state.route[i], k = 'data-rp-row="' + i + '" data-rp-k="row-' + i + '-', label = 'Rune ' + (i + 1);
      return '<li class="rp-rune"><span class="rp-glyph" aria-hidden="true">' + TYPES[q.type].glyph + '</span><div class="rp-picks">' +
        select(k + 'type" data-rp-set="type" aria-label="' + label + ', type"', typeList(), q.type) +
        select(k + 'goal" data-rp-set="goal" aria-label="' + label + ', stat to hunt"', goalList(q.type), q.goal) +
        select(k + 'rank" data-rp-set="rank" aria-label="' + label + ', rank"', rankList(), q.rank) + '</div>' +
        '<div class="rp-give"><strong>' + gives(q.goal, r.est.mean) + '</strong><small>on average, ' + one(r.est.good) + COMMON[q.goal].unit + ' with luck</small></div>' +
        '<div class="rp-cost"><strong>Level ' + r.from + (r.to > r.from ? ' → ' + r.to : '') + '</strong><small>' + num(r.dust) + ' Dust, ' + dur(r.actions * o.sec) +
        (r.returned ? '; the rune it replaces gives back ' + num(r.returned) : '') + '</small></div>' +
        '<div class="rp-acts"><button type="button" class="rp-btn" ' + k + 'up" data-rp-act="up" aria-label="Move ' + label.toLowerCase() + ' up"' + (i ? '' : ' disabled') + '>↑</button>' +
        '<button type="button" class="rp-btn" ' + k + 'del" data-rp-act="del" aria-label="Remove ' + label.toLowerCase() + '">✕</button></div></li>';
    }).join('');
    return (rows ? '<ol class="rp-route">' + rows + '</ol>' : '<p class="rp-note">Your route is empty. Add a rune, or start from the suggested route.</p>') +
      '<div class="rp-bar"><button type="button" class="rp-btn" data-rp-act="add" data-rp-k="add"' + (state.route.length >= 30 ? ' disabled' : '') + '>Add a rune</button>' +
      '<button type="button" class="rp-btn" data-rp-act="suggest" data-rp-k="suggest">Use the suggested route</button></div>' +
      (rows ? '<div class="rp-tiles">' +
        tile('Level at the end', p.level, 'from level ' + o.level) +
        tile('Time working', dur(p.actions * o.sec), num(p.actions) + ' actions') +
        tile('Dust to get', num(need), num(p.dust) + ' used' + (p.back ? ', ' + num(p.back) + ' back' : '')) +
        tile('Runestones to get', short, 'one per rune') +
        tile('Time making caches', dur(crafts * s.seconds), num(crafts) + ' Tier ' + o.cacheTier + ' crafts, about ' + one(crafts * s.stones) + ' Runestones') + '</div>' : '') +
      '<p class="rp-note"><b>Why rank 40?</b> It gives about 80% of a rank 100 rune for 22% of the work. The starter at rank 20 is there to gain levels, because a rune begun at a higher level has better squares. Days with the daily boost go 20% faster; the plan leaves that out.</p>';
  }

  function levels(o, p) {
    var rows = Object.keys(MILESTONES).map(Number).filter(function (l) { return l > o.level; }).map(function (l) {
      var a = p.reached[l];
      return '<tr><th scope="row">' + l + '</th><td>' + num(a) + '</td><td>' + dur(a * o.sec) + '</td><td>' + num(a * (1 - o.craft / 100)) + '</td><td>' + one(mix(l, o.arcana).rich) + '%</td><td>' + MILESTONES[l] + '</td></tr>';
    });
    if (!rows.length) return '<p class="rp-note">You are past every milestone. Levels no longer improve your runes.</p>';
    return table(['Level', 'Actions', 'Time working', 'Dust used', 'Rich squares', 'Reward'], rows) +
      '<p class="rp-note">This follows your route, then keeps going with the same gear and runes. XP per action is measured from a real character at levels 30 and 31; the game does not publish it. Check yours on the game’s Work button.</p>';
  }

  function picker(o, name) {
    var q = state.look;
    return '<div class="rp-picks">' + select('data-rp-look="type" data-rp-k="' + name + '-type" aria-label="Rune type"', typeList(), q.type) +
      select('data-rp-look="goal" data-rp-k="' + name + '-goal" aria-label="Stat to hunt"', goalList(q.type), q.goal) +
      (name === 'practice' ? select('data-rp-look="rank" data-rp-k="practice-rank" aria-label="Rank"', rankList(), q.rank) : '') + '</div>';
  }
  function ranks(o) {
    var q = state.look, top = estimate(q.type, 100, o.level, q.goal, o).mean;
    return picker(o, 'ranks') + table(['Rank', 'Dust', 'Time', 'Squares', 'Refusals', 'Average', 'With luck', 'Of rank 100'], RANKS.map(function (r) {
      var e = estimate(q.type, r, o.level, q.goal, o), b = budget(r), a = workActions(r, o), u = COMMON[q.goal].unit;
      return '<tr' + (r === 40 ? ' class="rp-best"' : '') + '><th scope="row">' + r + '</th><td>' + num(a * (1 - o.craft / 100)) + '</td><td>' + dur(a * o.sec) + '</td><td>' + b.squares + '</td><td>' + b.refusals + '</td><td>+' +
        one(e.mean) + u + '</td><td>+' + one(e.good) + u + '</td><td>' + Math.round(e.mean / top * 100) + '%</td></tr>';
    })) + '<p class="rp-note">For a rune begun at level ' + o.level + '. “With luck” is what 1 rune in 10 beats or matches. The averages match the wiki’s: 600 simulated runes that refuse everything except the chosen stat and rare squares. Careful play that never gets walled in does a little better.</p>';
  }

  function cellName(c) { return c.rare ? RARE[c.rare] : (c.mult < 1 ? 'Weak: ' : c.mult > 1 ? 'Rich: ' : '') + gives(c.stat, COMMON[c.stat].value * c.mult).replace(/\+[\d.,]+/, '+' + COMMON[c.stat].value * c.mult); }
  function practice(o) {
    var h = '<p class="rp-note">A practice rune, free of charge. Pick a lit square next to your path, then take or refuse what it shows.</p><div class="rp-bar">' + picker(o, 'practice') +
      '<button type="button" class="rp-btn" data-rp-act="new" data-rp-k="new">' + (game ? 'New grid' : 'Start carving') + '</button></div>';
    if (!game) return h;
    var t = totals(game), done = game.left < 1 || !game.open.length, p = pending >= 0 ? game.cells[pending] : null, must = p && mustTake(game);
    var sum = Object.keys(COMMON).filter(function (k) { return t[k]; }).map(function (k) { return '+' + (Math.round(t[k] * 100) / 100) + COMMON[k].unit + ' ' + COMMON[k].name; })
      .concat(t.rare.map(function (r) { return RARE[r]; })).join(', ');
    h += '<p role="status" class="rp-status"><strong>' + (done ? 'Rune finished' : p ? cellName(p) : game.left + ' squares and ' + game.refusals + ' refusals left') + '</strong> <span>' + (sum || '') + '</span></p>';
    h += '<div class="rp-bar">' + (p
      ? '<button type="button" class="rp-btn main" data-rp-act="take" data-rp-k="take">Take it</button><button type="button" class="rp-btn" data-rp-act="refuse" data-rp-k="refuse"' + (must ? ' disabled' : '') + '>Refuse it (' + game.refusals + ' left)</button>' +
        (must ? '<span class="rp-note">' + (game.refusals < 1 ? 'No refusals left.' : 'This is your last way out.') + '</span>' : wallsIn(game, pending) ? '<span class="rp-note"><b>Careful:</b> refusing this leaves too little room for your other squares.</span>' : '')
      : done ? '' : '<button type="button" class="rp-btn" data-rp-act="auto" data-rp-k="auto">Finish it for me</button>') + '</div>';
    return h + '<div class="rp-grid" role="group" aria-label="Carving grid">' + game.cells.map(function (c, i) {
      var can = !done && !p && game.open.indexOf(i) >= 0, seen = c.shown || i === pending;
      var kind = (c.state || (can ? 'open' : 'dark')) + (seen && c.rare ? ' rare' : '') + (seen && c.mult > 1 ? ' rich' : '') + (seen && c.mult < 1 ? ' weak' : '') + (i === pending ? ' now' : '');
      var face = seen ? (c.rare ? '★' : COMMON[c.stat].icon) : '', where = 'Row ' + (Math.floor(i / SIDE) + 1) + ', column ' + (i % SIDE + 1);
      var tip = seen ? cellName(c) + (c.state ? ' (' + c.state + ')' : '') : 'Hidden';
      return can ? '<button type="button" class="rp-cell ' + kind + '" data-rp-cell="' + i + '" data-rp-k="cell-' + i + '" title="' + tip + '" aria-label="' + where + ': ' + tip + '">' + face + '</button>'
        : '<span class="rp-cell ' + kind + '" title="' + tip + '">' + face + '</span>';
    }).join('') + '</div>';
  }

  function body() { return document.querySelector('#tab-runecrafting [data-rp="body"]'); }
  function render(focusKey) {
    var host = body(); if (!host || !state) return;
    var o = options(), at = document.activeElement;
    if (!state.route) state.route = suggest(o.level);
    focusKey = focusKey || (at && host.contains(at) && at.getAttribute('data-rp-k'));
    var p = plan(state.route, o, 80);
    host.innerHTML = fold('guide', 'How Runecrafting works', guide(o)) + panel('You', you(o)) + panel('Your rune route', route(o, p)) +
      panel('Your levels', levels(o, p)) + fold('rank', 'What each rank buys', ranks(o)) + fold('practice', 'Practice carving', practice(o));
    var back = focusKey && host.querySelector('[data-rp-k="' + focusKey + '"]');
    if (back && !back.disabled) back.focus({ preventScroll: true });
  }
  // After the browser has moved focus, so Tab from a changed box lands where it should.
  function commit(focusKey) { save(); setTimeout(function () { render(focusKey); }, 0); }

  function onChange(ev) {
    var t = ev.target, key = t.getAttribute('data-rp-you'), set = t.getAttribute('data-rp-set'), look = t.getAttribute('data-rp-look');
    if (key) {
      var f = FIELDS.filter(function (x) { return x[0] === key; })[0], v = parseFloat(t.value);
      if (isFinite(v)) state.you[key] = Math.min(f[2], Math.max(lowest(key), v)); else delete state.you[key];
    } else if (set || look) {
      var list = look ? [state.look] : state.route, i = look ? 0 : Number(t.getAttribute('data-rp-row'));
      if (!list[i]) return;
      list[i][look || set] = t.value;
      var fixed = cleanRoute(list)[i];
      if (look) { state.look = fixed; game = null; pending = -1; } else state.route[i] = fixed;
    } else return;
    commit();
  }
  function settle(i) {   // a square was taken or refused: keep the keyboard on the grid
    pending = -1;
    var next = NEAR[i].filter(function (j) { return game.open.indexOf(j) >= 0; })[0];
    render(game.left < 1 ? 'new' : 'cell-' + (next != null ? next : game.open[0]));
  }
  function onClick(ev) {
    var b = ev.target.closest('[data-rp-act],[data-rp-cell]'); if (!b || b.disabled) return;
    var act = b.getAttribute('data-rp-act'), i = Number(b.getAttribute('data-rp-row')), r = state.route;
    if (!act) {
      pending = Number(b.getAttribute('data-rp-cell'));
      render('take');
    } else if (act === 'take') { var at = pending; take(game, at); settle(at); }
    else if (act === 'refuse') { var no = pending; if (refuse(game, no)) settle(no); }
    else if (act === 'auto') { carve(game, state.look.goal, Math.random, true); render('new'); }
    else if (act === 'new') { game = newGame(state.look.type, state.look.rank, options().level, options(), Math.random); pending = -1; render('cell-' + game.open[0]); }
    else if (act === 'add') { r.push({ type: 'vael', goal: 'atk', rank: 40 }); commit('row-' + (r.length - 1) + '-type'); }
    else if (act === 'suggest') { state.route = suggest(options().level); commit('suggest'); }
    else if (act === 'del') { r.splice(i, 1); commit(r.length ? 'row-' + Math.min(i, r.length - 1) + '-del' : 'add'); }
    else if (act === 'up') { r.splice(i - 1, 0, r.splice(i, 1)[0]); commit('row-' + (i - 1) + (i > 1 ? '-up' : '-type')); }
    else if (act === 'clear-you') { state.you = {}; commit('you-level'); }
  }

  window.iwRunePlannerEnter = function () {
    var host = body(); if (!host) return;
    if (!state) state = load();
    if (!wired) {
      wired = true;
      host.addEventListener('click', onClick);
      host.addEventListener('change', onChange);
      host.addEventListener('toggle', function (ev) {
        var k = ev.target.getAttribute && ev.target.getAttribute('data-rp-fold');
        if (k && !!state.shut[k] === ev.target.open) { state.shut[k] = !ev.target.open; save(); }
      }, true);
      window.addEventListener('iw:profile', function () {   // imported while this tab is open
        if (document.getElementById('tab-runecrafting').classList.contains('active')) setTimeout(render, 0);
      });
    }
    render();
  };

  /* ═══════════════════════════════════════════════════════════════════
     SUITE AK — RUNECRAFTING. Pins the wiki's tables (read 2027-01-01), the
     measured XP, the carving rules and the wiring.
     ═══════════════════════════════════════════════════════════════════ */
  window.iwRunePlannerSelfCheck = function () {
    var fail = [], none = { arcana: 0, insight: 0, focus: 0 };
    function ok(label, cond) { if (!cond) fail.push(label); }
    function eq(label, got, want) { if (JSON.stringify(got) !== JSON.stringify(want)) fail.push(label + ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); }
    var keep = [state, game, pending], host = body(), html = host && host.innerHTML;
    try {
      // 1. The wiki's own tables.
      eq('work to each rank', RANKS.map(rankCost), [8930, 17422, 28062, 40662, 55085, 71233, 89019, 108376, 129245]);
      eq('squares and refusals', [20, 50, 60, 70, 100].map(function (r) { var b = budget(r); return [b.squares, b.refusals]; }), [[20, 0], [20, 30], [21, 39], [22, 48], [25, 75]]);
      eq('weak and rich by level', [1, 76, 99].map(function (l) { var m = mix(l); return [m.weak, m.normal, m.rich].map(Math.round); }), [[60, 35, 5], [0, 50, 50], [0, 50, 50]]);
      eq('Arcana takes from weak first, rich stops at 75%', [mix(1, 30), mix(76, 30)].map(function (m) { return [m.weak, m.normal, m.rich].map(Math.round); }), [[30, 35, 35], [0, 25, 75]]);
      // Published averages for a Vael hunting ATK: rank, level, Arcana, ATK.
      [[20, 1, 0, 5.5], [20, 76, 0, 7.2], [50, 76, 0, 13.5], [100, 1, 0, 12.5], [100, 40, 0, 14.2], [100, 76, 0, 16.3], [100, 76, 30, 17.1]].forEach(function (c) {
        var got = estimate('vael', c[0], c[1], 'atk', { arcana: c[2], insight: 0, focus: 0 }, 2000).mean;
        ok('rank ' + c[0] + ' from level ' + c[1] + ' averages ' + got.toFixed(2) + ' ATK, wiki ' + c[3], Math.abs(got - c[3]) < 0.45);
      });

      // 2. XP per action, as seen on a real character (level 30, +166 flat, +183%).
      ok('measured XP per action', Math.abs(actionXp(30, 166, 183) - 560.34) < 0.01);
      eq('43 actions pay what was seen', Math.floor(43 * actionXp(30, 166, 183)), 24094);
      eq('base XP at level 1', actionXp(1, 0, 0), 4);

      // 3. Carving rules.
      var rnd = seeded(3), stuck = 0, banned = 0, dupes = 0, unspent = 0;
      for (var i = 0; i < 300; i++) {
        var type = Object.keys(TYPES)[i % 3], g = newGame(type, 100, 40, none, rnd);
        banned += g.cells.filter(function (c) { return c.stat === TYPES[type].never; }).length;
        var rares = g.cells.filter(function (c) { return c.rare; }).map(function (c) { return c.rare; });
        dupes += rares.length !== 5 || new Set(rares).size !== 5 ? 1 : 0;
        carve(g, goalsFor(type)[0], rnd, true);
        unspent += g.left;
        g.open = [0]; g.refusals = 5; stuck += refuse(g, 0) ? 1 : 0;
      }
      eq('no grid holds the stat its type never gives', banned, 0);
      eq('five different rare squares in every grid', dupes, 0);
      eq('careful carving spends every square', unspent, 0);
      eq('the last way out cannot be refused', stuck, 0);

      // 4. The route. Checked against one action at a time.
      var o = { level: 20, flat: 40, pct: 60, craft: 10, resonance: 20, arcana: 0, insight: 0, focus: 0, sec: 6 };
      var p = plan([{ type: 'vael', goal: 'atk', rank: 20 }], o), lv = 20, xp = 0;
      eq('Resonance cuts the actions', p.actions, Math.ceil(8930 / 1.2));
      for (var a = 0; a < p.actions; a++) { xp += actionXp(lv, 40, 60); while (xp >= xpForLevel(lv)) { xp -= xpForLevel(lv); lv++; } }
      eq('level after one rune', p.level, lv);
      ok('the plan gains levels here', lv > 21);
      eq('Bonus Craft saves Dust', Math.round(p.dust), Math.round(p.actions * 0.9));
      var two = plan([{ type: 'vael', goal: 'xpTask', rank: 20 }, { type: 'vael', goal: 'atk', rank: 40 }], o);
      eq('a replaced rune gives back 20%', two.back, Math.floor(two.rows[0].dust * 0.2));
      eq('another slot gives nothing back', plan([{ type: 'quill', goal: 'xpTask', rank: 20 }, { type: 'vael', goal: 'atk', rank: 40 }], o).back, 0);
      ok('XP per task on a rune speeds up the next', plan([{ type: 'skarn', goal: 'xpTask', rank: 50 }], o, 70).reached[70] < plan([{ type: 'skarn', goal: 'gather', rank: 50 }], o, 70).reached[70]);
      var s = supply({ itemFind: 0, enchant: 0, cacheTier: 13, gather: 100, sec: 5 });
      eq('a Tier 13 cache: Dust with Rich Vein, Runestone odds, seconds', [s.dust, Math.round(1 / s.stones), s.seconds], [168, 50, 505]);
      eq('saved routes are cleaned', cleanRoute([{ type: 'nope' }, null, { type: 'skarn', goal: 'atk', rank: 999 }, { type: '__proto__' }]), [{ type: 'skarn', goal: 'xpTask', rank: 100 }]);

      // 5. Shared XP data knows the skill.
      eq('Witch and Human help Runecrafting', [iwRaceXpPct('witch', 'runecrafting'), iwRaceXpPct('human', 'runecrafting'), iwRaceXpPct('orc', 'runecrafting')], [5, 1, 0]);
      eq('Guild Hall 2 and Rune Sanctum 3 give +7%', iwGuildHallPctFromLevels({ guild_hall: 2, rune_sanctum: 3 }, 'runecrafting'), 7);
      eq('a Skill Boost can be Runecrafting', iwParseSkillBoostList('runecrafting'), ['runecrafting']);
      ok('the daily draw has Runecrafting', DAILY_SKILL_GROUPS.some(function (x) { return x.key === 'runecrafting'; }) && wikiSkillToGroup('Runecrafting') === 'runecrafting');

      // 6. An ordinary skill outside this tab (v9.7): one XP rule, its own button, gear and items.
      eq('the Calculator pays what this tab says', [1, 30, 99].map(function (l) { return getActions(1, 'runecrafting', l)[0].xp; }), [1, 30, 99].map(function (l) { return actionXp(l, 0, 0); }));
      eq('the Planner takes the level, not gear', calculateBracketEfficiency('runecrafting', tierAt(30), 30)[0].baseXp, actionXp(30, 0, 0));
      ok('the Calculator, Planner and scroll tool offer it', iwResolveSkillKey('runecrafting') === 'runecrafting' && SKILL_GROUP_ACTIONS.runecrafting.length === 1 && !!document.querySelector('#hollow-skill option[value="runecrafting"]'));
      eq("Runecrafter's Gloves give +4", iwEquipmentSkillBonus('runecrafting', { equipped: { gloves: { name: "Runecrafter's Gloves" } } }), 4);
      eq('its level is a gear stat', iwParseGearStats({ name: 'x', desc: 'DEF +1, Runecrafting Level +4' }).levelRunecrafting, 4);
      eq('a Runecrafting scroll for every tier', iwEmbeddedItems().filter(function (r) { return /_xp_scroll_runecrafting$/.test(r.item_id); }).length, 34);
      var live = iwKeepCorrections([{ item_id: 'runestone', name: 'Runestone', effects_raw: 'Runecrafting (coming soon): awakens a rune' }, { item_id: 'x', name: 'x', effects_raw: 'XP +2/task, +1% Echo (Runecrafting: coming soon)' }]);
      eq('the feed’s old "coming soon" notes go', [live[0].effects_raw, live[1].effects_raw], ['Runecrafting: awakens a rune', 'XP +2/task, +1% Echo']);
      ok('no embedded item says "coming soon"', !iwEmbeddedItems().some(function (r) { return /coming soon|pending/i.test((r.effects_raw || '') + (r.acquisition_detail || '')); }));

      // 7. Wiring, and the tab draws without touching saved state.
      eq('both Skill Tools menus list it', document.querySelectorAll('.skill-tools-menu [data-tab="runecrafting"]').length, 2);
      ok('pane missing', !!host);
      state = { you: { level: 1 }, route: null, look: { type: 'vael', goal: 'atk', rank: 50 }, shut: {} };
      game = newGame('vael', 50, 1, none, seeded(5)); pending = -1;
      render();
      eq('a new player gets a starter and three keepers', state.route.map(function (r) { return r.rank; }), [20, 40, 40, 40]);
      eq('the tab draws each rune', host.querySelectorAll('.rp-rune').length, 4);
      eq('the grid has 144 squares', host.querySelectorAll('.rp-cell').length, 144);
      eq('only squares next to the path can be picked', host.querySelectorAll('button.rp-cell').length, game.open.length);
      ok('controls carry no ids', !host.querySelector('[id]'));
      ok('no broken numbers on screen', !/NaN|undefined|Infinity/.test(host.textContent));
    } catch (e) { fail.push('suite threw: ' + (e && e.message)); }
    state = keep[0]; game = keep[1]; pending = keep[2];
    if (host) { if (state) render(); else host.innerHTML = html; }
    if (fail.length && typeof console !== 'undefined') console.warn('[Runecrafting] self-check FAILED:', fail.join(' | '));
    return fail;
  };
})();
