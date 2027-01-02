/* SKILL GUIDES (v9.9): one tile per skill, and everything about the one you
   pick: how it works, what each zone holds and lets you make, the stats that
   count, XP, gear, village buildings and the small print.

   Lists are never typed in. Zones and drops come from the item data through
   iwWorldData (world.js), recipes and XP from getActions(), gear from
   IDB_STATE.items, buildings from buildingBuffs(), lends from IW_RAID_LENDS.
   Only the rules in GUIDES are written by hand, from the game's wiki (READ_ON).

   Nothing is stored and controls carry no ids, so IWStore never sees them.
   Suite AL (iwSkillGuidesSelfCheck) is at the foot of this file. */
(function () {
  'use strict';
  var W = window.iwWorldData, esc = iwTipEsc, READ_ON = '2 January 2027';
  var ORBS = ['Upgrade Orb', function (t) { return '1 in ' + (t >= 19 ? '40,000' : '20,000'); }, 'per action'];
  // Lost Hoard fragments: from Zone 21, 4% likelier with each tier above it.
  function fragment(base) { return function (t) { return t < 21 ? '' : '1 in ' + Math.round(base / (1 + .04 * (t - 21))).toLocaleString('en-US'); }; }
  // The four skills that gather share these rules.
  var GATHER_STATS = [
    ['2x Gather', 'A chance of one extra item, and its XP with it. Every full 100% is one sure extra; the rest is a chance of one more. 135% gives 1 extra and a 35% chance of a second.'],
    ['Item Find', 'Raises the chance of an Upgrade Orb: odds × (1 + Item Find).'],
    ['Orb Find', 'From the Artisan\'s Belt. Multiplies the Upgrade Orb chance again.'],
    ['XP per task', 'Flat XP on every action, added before your % bonuses.']];
  var GATHER_TIPS = [
    ['You are paid for your level, not for the zone', 'You get the XP of the best tier your own level unlocks, even on lower-tier resources. Going back for cheap materials costs no XP.'],
    ['+Level gear opens tiers but pays no extra', 'Gloves, trinkets and buildings let you gather a higher tier. The XP still follows your level without them, or the gathered tier if that is higher.'],
    ['The orb follows your gear', 'An Upgrade Orb comes in the tier of your highest-tier equipped item, not the tier of the zone.'],
    ['Zone boosts to 2x Gather', 'Your team holding the zone adds +10%. A Bountiful Camp there adds +20%. A server boost adds +25%.']];
  var COPY_TIP = ['Two kinds of bonus add up', 'The skill\'s own bonus stat and Bonus Craft (Artisan\'s Belt) are added together for the free copy. 100% is the most you can use.'];
  var SECOND_TIP = function (s) { return ['You need ' + s + ' too', 'A recipe asks for its own level in this skill, and 4 levels less in ' + s + ' (5 less from level 81 up).']; };

  var GUIDES = {
    combat: { kind: 'Fighting', leaves: ['combat'], tools: [['build-lab', 'Test a build'], ['raids', 'Raid guides']],
      titles: ['Deathless', 'Warchief', 'Unbroken'],
      sum: 'Win fights for XP, gold, monster drops and the rarest gear. Your Combat level also gives you Attack, Defense and Health.',
      how: [
        ['Choose a zone.', 'You can enter once your Attack and Defense meet its recommended numbers, or once any one skill is high enough.'],
        ['Fight in 3 rounds.', 'You hit, then the enemy hits back. If both still stand after 3 rounds, whoever has more Health left wins.'],
        ['Collect.', 'Each win pays XP, gold and a roll on every drop of that zone.'],
        ['Turn in drops.', 'Bounties take 100 of a zone\'s common drop for gold and Combat XP.'],
        ['Move on to special enemies.', 'From Zone 18 each zone has a second enemy with its own rare drops. It asks for a resist as well.']],
      stats: [
        ['Attack (ATK)', 'Your hit = ATK − enemy DEF × 0.55, plus 0 to 5. Never below 1.'],
        ['Defense (DEF)', 'Blocks 0.55 damage a point and raises your dodge by 0.3% a point. An enemy hit never drops below 2.'],
        ['Health', 'Decides fights that last all 3 rounds, and how much damage you can take.'],
        ['% ATK', 'Raises your whole Attack by that share.'],
        ['Weapon ATK', 'Each point also adds 0.8% critical hit chance, on top of 12%. Each ATK you are short of the zone\'s number takes 1% off. The floor is 2%.'],
        ['Fire, Frost, Lightning Resist', 'Needed against special enemies. If you are short, part of their hits ignores your Defense, and you dodge and crit less.'],
        ['Item Find', 'Raises every rare drop: odds × (1 + Item Find).'],
        ['Gold Find', 'More gold from each win, and from bounty turn-ins.'],
        ['Steal', 'Chance on a win for a second loot roll plus a gold pouch, an Arcane Cache or an Upgrade Orb. Stops at 1%.'],
        ['XP per task', 'Flat XP on every win, added before your % bonuses.']],
      finds: [['Random gem, Tier 1 to 17', function (t) { return t < 18 ? '' : W.secondGem; }, 'per win against the special enemy, before Item Find'],
        ['Warbound Fragment', fragment(50000), 'per win, before Item Find']],
      tips: [
        ['There are no +Combat items', 'Combat is the only skill no gear or building can raise. Only fighting does.'],
        ['Going over the recommended ATK adds no crits', 'It still adds damage, and makes the enemy dodge less.'],
        ['You do not need to win every fight', 'The game\'s own advice is a win rate of 70 to 80%. Check yours in the Build Lab.'],
        ['Bounties want your own drops', 'Copies you bought do not count. Turn-ins use your best Gold Find gear by themselves, so there is no need to change.'],
        ['Warbound Fragments', 'From Zone 21, 1 win in 50,000 gives one. Three of each Hoard fragment buy the Hoardseeker\'s Sigil trinket.'],
        ['Rare hunts', 'In Zones 10 and up, your wins also wear down a named beast for the whole server. Its loot is shared by work done.'],
        ['Warrior\'s Belt', 'Won in a Belt Trial from Combat level 10. Its charms count only in fights.']] },

    mining: { kind: 'Gathering', leaves: ['mining'], verb: 'mining', gather: true, family: ['Miners\' Guild', '+5% Mining XP'],
      tools: [['work-order', 'Work orders']], orders: ['Raw Materials'], titles: ['Deepstriker', 'Stonelord', 'Deep Delver'],
      sum: 'Dig the ore that Smithing, Jewelcrafting and Construction run on. One ore per zone.',
      how: [
        ['Mine a zone\'s ore.', 'Each of the 34 zones has one ore. Every action gives 1, plus extras from 2x Gather.'],
        ['Smelt it.', 'Smithing turns 2 to 8 ore into a bar.'],
        ['Or prospect it.', 'Jewelcrafting breaks 2 ore for a small chance of a gem, and Salvage Material otherwise.'],
        ['Or build with it.', 'Camps take 50 ore, and village buildings take a lot of it.']],
      stats: GATHER_STATS,
      tips: GATHER_TIPS.concat([
        ['It holds back two crafts', 'Smithing and Jewelcrafting recipes also need Mining: 4 levels below the recipe, 5 below from level 81.'],
        ['Building Parts need no ore', 'Since January 2027 a Part is 3 logs. Ore is only for Camps and finished buildings.']]) },

    gathering: { kind: 'Gathering', leaves: ['gather_herb', 'gather_fiber'], verb: 'gathering', gather: true, family: ['Green Circle', '+5% Gathering XP'],
      tools: [['work-order', 'Work orders']], orders: ['Raw Materials'], titles: ['Bloom Sage', 'The Thornwalker', 'Evergreen'],
      sum: 'Pick herbs for Alchemy and Spellcrafting, and fibre for Tailoring. The game also calls it Herbing.',
      how: [
        ['Choose herbs or fibre.', 'Every zone has one of each. They pay the same XP, so pick what you need.'],
        ['Brew with herbs.', 'Alchemy uses 3 herbs a potion. Spellcrafting enchants use 200.'],
        ['Weave with fibre.', 'Tailoring turns 2 to 8 fibre into a piece of cloth.']],
      stats: GATHER_STATS,
      tips: GATHER_TIPS.concat([
        ['It holds back two crafts', 'Alchemy and Tailoring recipes also need Gathering: 4 levels below the recipe, 5 below from level 81. Spellcrafting enchants ask for it from Tier 24.'],
        ['One skill, two names', 'Items and menus in the game say Herbing or Gathering. They are the same skill.']]) },

    woodcutting: { kind: 'Gathering', leaves: ['woodcutting'], verb: 'woodcutting', gather: true, family: ['Woodward', '+5% Woodcutting XP'],
      tools: [['construction-village', 'Plan a building'], ['work-order', 'Work orders']], orders: ['Wood'], titles: ['Timberfell', 'Timberlord', 'Heartwood'],
      sum: 'Chop the logs that Construction is built on. One kind of wood per zone.',
      how: [
        ['Chop a zone\'s wood.', 'Every action gives 1 log, plus extras from 2x Gather.'],
        ['Make Building Parts.', 'Construction uses 3 logs a Part, at every tier.'],
        ['Or go bigger.', 'A Camp takes 100 logs. Village buildings take thousands of raw logs on top of their Parts.']],
      stats: GATHER_STATS,
      tips: GATHER_TIPS.concat([
        ['It holds back Construction', 'A Construction recipe also needs Woodcutting: 4 levels below the recipe, 5 below from level 81.']]) },

    smithing: { kind: 'Crafting', second: 'Mining', family: ['Forgeborn', '+1% Bonus Craft in Smithing'],
      leaves: ['smelt', 'smith_sword', 'smith_shield', 'smith_boots', 'smith_chest', 'smith_legs', 'smith_plate', 'smith_warded', 'smith_core_upgrade'],
      tools: [['work-order', 'Work orders'], ['gear-new', 'Compare gear']], orders: ['Weapon', 'Shield', 'Helmet', 'Chest', 'Gloves', 'Leggings', 'Boots', 'Plate'],
      titles: ['Anvilborn', 'Grand Forgemaster', 'Living Forge'],
      sum: 'Turn ore into bars, and bars into weapons, shields and metal armour.',
      how: [
        ['Smelt ore into bars.', 'A bar takes 2 ore at Tier 1 and 8 from Tier 5 up.'],
        ['Forge gear.', 'The more bars a piece takes, the more XP it pays. Chests and Reinforcement Plates take the most.'],
        ['Hope for a lucky upgrade.', 'Every normal piece of gear can come out as +1 to +4.'],
        ['Collect Aegis Cores.', 'Gear crafts can drop one. Five Cores and a chest\'s worth of bars make a Warded Shield.'],
        ['Forge raid gear.', 'At level 77 raid Core Shards make Raidforged pieces. At level 81 Tempered Cores from Hard raids reforge them.']],
      stats: [
        ['Bonus Enhance', 'A chance of a free extra copy of the gear you craft. It also lifts the lucky upgrades: +1 is 5% × (1 + bonus), +2 is 1% × (1 + bonus). +3 and +4 need some Bonus Enhance to be possible at all.'],
        ['Bonus Craft', 'From the Artisan\'s Belt. Added to the free copy of gear, and the chance of a free extra bar.'],
        ['Guild Workshop', '+1% a level: a free extra bar, and Bonus Enhance on gear.'],
        ['Item Find', 'Raises Aegis Core finds: 1% on a helmet up to 2% on a chest, × (1 + Item Find).'],
        ['XP per task', 'Flat XP on every craft, added before your % bonuses.']],
      finds: [['Aegis Core', function () { return '1% to 2%'; }, 'per gear craft, more on pieces with more bars'],
        ['Lucky +1', function () { return '5%'; }, 'per gear craft, before Bonus Enhance'], ['Lucky +2', function () { return '1%'; }, 'per gear craft, before Bonus Enhance']],
      tips: [SECOND_TIP('Mining'), COPY_TIP,
        ['Only smiths make these', 'Metal helmets, gloves and boots never come out of Arcane Caches.'],
        ['Warded Shields are a gamble', 'You get a normal shield\'s DEF and 2 of 6 bonus stats at random. Bonus Enhance does nothing on them. Salvaging one returns 1 Core, and a second half of the time.'],
        ['Trade Cores up', '3 Cores and 1 Upgrade Orb make 1 Core of the next tier.'],
        ['Upgrade Orbs can destroy the piece', '+1 always works. +2 works 50 to 80% of the time, +3 33 to 67%, +4 25 to 50%. The better number needs an orb 10 tiers above the item. A failure destroys the orb and the item, gems included.'],
        ['Raidforged and reforged gear cannot be upgraded', 'Each has 1 gem socket instead. Bonus Enhance never copies a reforge.'],
        ['Work orders want your own bars', 'Gear counts only if you made its bars yourself. The ore can come from anyone.']] },

    tailoring: { kind: 'Crafting', second: 'Gathering', family: ['Loomhall', '+10% Thread for your belt'],
      leaves: ['tailor_weave', 'tailor_hood', 'tailor_robe', 'tailor_gloves', 'tailor_leggings', 'tailor_boots', 'tailor_cloak', 'tailor_thread_upgrade'],
      tools: [['gear-new', 'Compare gear']], titles: ['Threadbound', 'Grand Loomweaver', 'Silkmaster'],
      sum: 'Weave fibre into cloth, then sew robes, hoods and cloaks. Cloth gear is the pick for XP, finds and gathering.',
      how: [
        ['Weave cloth.', 'It takes as much fibre as a bar takes ore: 2 at Tier 1, up to 8.'],
        ['Sew armour.', 'Hood, robe, gloves, leggings and boots. Four pieces of a tier switch on its set bonus.'],
        ['Collect Silkbind Spools.', 'Armour crafts can drop one.'],
        ['Make cloaks.', '5 Spools and a robe\'s worth of cloth make a cloak with one of its stat pairs, at random.'],
        ['Upgrade the cloak.', 'Orbs graft random extra stats on it. Each success replaces the last roll.']],
      stats: [
        ['Bonus Enhance', 'A chance of a free extra copy of the armour you craft. It also lifts the lucky upgrades: +1 is 5% × (1 + bonus), +2 is 1% × (1 + bonus). +3 and +4 need some Bonus Enhance to be possible at all.'],
        ['Bonus Craft', 'From the Artisan\'s Belt. Added to the free copy of armour, and the chance of a free extra cloth.'],
        ['Guild Workshop', '+1% a level: a free extra cloth, and Bonus Enhance on armour.'],
        ['Item Find', 'Raises Silkbind Spool finds: 1% on a hood up to 2% on a robe, × (1 + Item Find).'],
        ['XP per task', 'Flat XP on every craft, added before your % bonuses.']],
      finds: [['Silkbind Spool', function () { return '1% to 2%'; }, 'per armour craft, more on pieces with more cloth'],
        ['Lucky +1', function () { return '5%'; }, 'per armour craft, before Bonus Enhance'], ['Lucky +2', function () { return '1%'; }, 'per armour craft, before Bonus Enhance']],
      tips: [SECOND_TIP('Gathering'), COPY_TIP,
        ['Spools are not Thread', 'Silkbind Spools make cloaks, and Item Find raises them. Thread is the Artisan\'s Belt currency.'],
        ['Every cloth piece has 2 sockets', 'Metal helmets, gloves, boots, weapons and shields have 1.'],
        ['Cloaks and Bonus Enhance', 'A cloak is a random roll, so Bonus Enhance gives no free copy and no lucky +1.'],
        ['A cloak you do not want', 'Salvage it for 1 Spool, and a second half of the time.'],
        ['No Gold Find cloaks from Tier 24', 'They cannot be made with it, and upgrades never roll it.'],
        ['Cloth gets better from Tier 22', 'Each piece gains XP per task of its own, beside its share of the set.'],
        ['Steady Hands', 'This belt charm finds Spools and Aegis Cores 30% more often.']] },

    alchemy: { kind: 'Crafting', second: 'Gathering', leaves: ['alchemy'], family: ['Alembic', '+1% Bonus Craft in Alchemy'],
      tools: [['work-order', 'Work orders']], orders: ['Potions'], titles: ['The Distilled', 'Arcane Distiller', 'Philosopher'],
      sum: 'Brew herbs into potions that raise Attack, Defense or XP per task for an hour.',
      how: [
        ['Gather 3 herbs.', 'Every potion takes 3 herbs of its tier, and nothing else.'],
        ['Brew.', 'ATK, DEF and XP potions cost the same and pay the same XP.'],
        ['Drink.', 'A potion lasts 1 hour and gives its tier: a Tier 20 ATK Potion is +20 ATK.'],
        ['Look out for Super potions.', 'About 1 brew in 100 comes out twice as strong.']],
      stats: [
        ['Bonus Brew', 'A chance of a free extra potion. It also lifts the Super potion: 1% × (1 + bonus).'],
        ['Bonus Craft', 'From the Artisan\'s Belt. Added to the free potion, not to the Super chance.'],
        ['Guild Workshop', '+1% Bonus Brew a level.'],
        ['XP per task', 'Flat XP on every brew, added before your % bonuses.']],
      finds: [['Super potion', function () { return '1%'; }, 'per brew, before Bonus Brew'], ['Upgrade Orb', function () { return '1 in 20,000'; }, 'per brew. Its tier is your highest-tier equipped item\'s']],
      tips: [SECOND_TIP('Gathering'), COPY_TIP,
        ['Potions pay double since January 2027', 'The XP below already counts it.'],
        ['An XP potion helps every skill', 'Its XP per task is added to any action, fights included.'],
        ['You cannot craft a Super potion on purpose', 'They only come from the 1% roll.'],
        ['Work orders want potions you brewed', 'Bought potions do not count. Bought herbs are fine.']] },

    jewelcrafting: { kind: 'Crafting', second: 'Mining', leaves: ['jewel_prospect', 'jewel_cutgem', 'jewel_ring', 'jewel_amulet'], family: ['Gemwright', '+5% Jewelcrafting XP'],
      tools: [['jewelry', 'Jewelry Calc']], titles: ['Gemcutter Supreme', 'Gem Sovereign', 'Prismwright'],
      sum: 'Search ore for gems. Cut them for sockets, or set them in rings and amulets.',
      how: [
        ['Prospect.', '2 ore a try. The chance of a gem is 1 in 100 × the tier. Otherwise you get 4 Salvage Material per tier.'],
        ['Cut gems.', '1 bar and 1 raw gem make a Cut Gem, which goes in a socket for good.'],
        ['Make rings and amulets.', 'A ring takes 1 of each gem in its chain: its own tier, then every 5 tiers below. An amulet takes 2 of each.'],
        ['Know the versions.', 'Each ring and amulet exists in three: Attack, Experience and Gathering.']],
      stats: [
        ['Item Find', 'Raises the gem chance: odds × (1 + Item Find). This is the stat that matters most here.'],
        ['Bonus Craft', 'From the Artisan\'s Belt. A chance of a free extra ring or amulet.'],
        ['Guild Workshop', '+1% a level: a free extra ring or amulet.'],
        ['XP per task', 'Flat XP on every action, prospecting included.']],
      finds: [['Gem', function (t) { return '1 in ' + (100 * t).toLocaleString('en-US'); }, 'per prospect, before Item Find'],
        ['Geode Fragment', fragment(50000), 'per prospect, before Item Find']],
      tips: [SECOND_TIP('Mining'),
        ['Nothing copies a cut gem or a prospect', 'Bonus Craft and the Workshop only work on rings and amulets.'],
        ['Prospecting pays for your level', 'Whichever ore you search, and whether or not you find a gem. The XP goes up every 4 levels. So from Tier 23, where a tier is only 2 levels, a new ore does not always pay more.'],
        ['Taking a gem out destroys it', 'So does a failed upgrade of the item it sits in.'],
        ['Gems drop in fights too', 'Special enemies from Zone 18 drop a random gem, Tier 1 to 17, about 1 win in 4,000.'],
        ['Sockets by piece', 'Weapon, shield, helmet, gloves, boots and belt: 1. Chest and legs: 2. Every cloth piece: 2. Most unique drops: none.'],
        ['No stat of its own', 'There is no Bonus Jewelry stat on gear. Only the belt and the Workshop give free copies.']] },

    spellcrafting: { kind: 'Gathering and crafting', second: 'Gathering', family: ['Arcanum', '+5% Spellcrafting XP'],
      leaves: ['spell_harvest', 'spell_weapon', 'spell_ring', 'spell_helm', 'spell_gloves', 'spell_boots', 'spell_cache', 'spell_lesser_cache'], verb: 'spellcrafting', gather: true,
      tools: [['runecrafting', 'Use the Dust']], titles: ['Runebinder', 'The Spellforged', 'Spellbinder'],
      sum: 'Harvest mana, then turn it into enchants for your gear and caches full of loot.',
      how: [
        ['Harvest mana.', 'Every zone has its own. It works like Mining: 2x Gather and orbs count.'],
        ['Write enchants.', '200 mana and 200 herbs make a scroll. It lasts 3 days on one item.'],
        ['Make Runic Caches.', '200 mana, nothing else. They are where Runic Dust and Runestones come from.'],
        ['Make Arcane Caches.', '1 Upgrade Orb and 100 mana. The richer loot table.'],
        ['Open them.', 'Any player can open any tier, but caches cannot be traded.']],
      stats: [
        ['2x Gather', 'Mana only: extra mana with its XP. Every full 100% is one sure extra.'],
        ['Bonus Enchant', 'A chance of a free extra scroll or cache.'],
        ['Bonus Craft', 'From the Artisan\'s Belt. Added to the free scroll or cache.'],
        ['Guild Workshop', '+1% Bonus Enchant a level.'],
        ['Item Find', 'Raises orbs while you harvest. While you craft Runic Caches it sets their grade, up to 400%.'],
        ['XP per task', 'Flat XP on every action, added before your % bonuses.']],
      finds: [['Runic Dust', function (t) { return 'about ' + (95 + 5 * t); }, 'per cache opened. 1 in 20 gives double'],
        ['Runestone', function (t) { return '1 in ' + Math.round(650 / t); }, 'per Normal Runic Cache'],
        ['Arcane Fragment', fragment(2000), 'per Normal Runic Cache']],
      tips: [
        ['Enchants ask for Gathering only from Tier 24', 'Before that, and for every cache, your Spellcrafting level is enough.'],
        COPY_TIP,
        ['Luck is set when you craft', 'A Runic Cache comes out Normal, Fine, Lucky or Radiant from your Item Find at that moment. Fine starts right away, Lucky above 150% Item Find, Radiant above 250%. Opening it in better gear changes nothing.'],
        ['Full Arcane Caches are different', 'There the Item Find of whoever opens the cache counts.'],
        ['One outfit per craft', 'Item Find and Bonus Enchant are read from the same outfit. Put it on before you start.'],
        ['Mana pays for your level', 'You get the XP of the best tier your own level unlocks, whichever mana you harvest.'],
        ['A Fortunate Camp helps', 'Pitched in the zone you craft in, its +20% Item Find counts for the grade.']] },

    construction: { kind: 'Crafting', second: 'Woodcutting', leaves: ['construct_parts', 'construct_camp', 'construct_assemble'], family: ['Masons\' Lodge', '+1% Bonus Craft in Construction'],
      tools: [['construction-village', 'Construction Planner'], ['housing-planner', 'Housing Planner']], orders: ['Construction'], titles: ['Cornerstone', 'Grand Architect', 'Worldbuilder'],
      sum: 'Turn logs into Building Parts, then into Camps and village buildings that make you stronger for good.',
      how: [
        ['Craft Building Parts.', '3 logs each, no ore. This is how you level.'],
        ['Pitch Camps.', '100 logs and 50 ore. A Camp boosts your whole guild in its zone for 24 hours.'],
        ['Assemble a building.', 'It takes Parts of its own and lower tiers, plus raw logs and ore.'],
        ['Place it in your village.', 'Each housing tier opens 1 add-on slot, up to 5. Buildings give Attack, Defense, finds, XP and +levels in a skill.']],
      stats: [
        ['Bonus Build', 'A chance of a free extra Part or Camp. On a building it cuts the raw logs and ore instead: cost ÷ (1 + bonus), up to half.'],
        ['Bonus Craft', 'From the Artisan\'s Belt. Added to Bonus Build.'],
        ['Guild Workshop', '+1% Bonus Build a level.'],
        ['XP per task', 'Flat XP on every craft. Parts are quick, so it adds up.']],
      tips: [SECOND_TIP('Woodcutting'),
        ['Cheap Parts still pay', 'A Part below your tier pays at least 95% of your best tier\'s XP.'],
        ['The three Camps', 'Scholar\'s: +10% XP. Fortunate: +20% Item Find. Bountiful: +20% 2x Gather. The same at every tier.'],
        ['Camps add time, not strength', 'A second one of the same kind adds 24 hours, up to a week. Different kinds stand side by side.'],
        ['Wait to assemble', 'Get your Bonus Build first. It saves raw materials on the biggest bills in the game.'],
        ['Work orders ask for 50 Parts', 'At every tier, and only Parts you made.']] },

    runecrafting: { kind: 'Crafting', leaves: ['runecrafting'], tools: [['runecrafting', 'Runecrafting planner']], titles: ['Glyphcarver', 'Runemaster', 'Runelord'],
      sum: 'Work one rune at a time with Runic Dust, then carve its stats square by square.',
      how: [
        ['Get Runic Dust and a Runestone.', 'Both come out of Spellcrafting caches, and both can be traded.'],
        ['Begin a rune.', 'It costs 1 Runestone. Vael goes in a weapon, Quill in a shield, Skarn in a belt.'],
        ['Work it.', 'Each action spends 1 Dust and moves the rune towards its next rank.'],
        ['Finish from rank 20.', 'You can stop there or push on to rank 100.'],
        ['Carve it.', 'On a 12 × 12 grid you take or refuse one square after another. A higher rank gives more squares and more refusals.'],
        ['Socket it.', 'It uses a gem socket: a gem or a rune, never both.']],
      stats: [
        ['Insight', 'Shows that share of the common squares when the grid opens. Stops at 10%.'],
        ['Focus', 'Each rare square has twice that chance to be shown. Stops at 15%.'],
        ['Arcana', 'Turns weak squares into rich ones. Stops at 30%.'],
        ['Resonance', 'Each action counts that much more towards the rank, so a rune needs less Dust. Stops at 30%.'],
        ['Bonus Craft', 'With the Guild Workshop: the chance an action spends no Dust. Stops at 50%.'],
        ['XP per task', 'Flat XP on every work action, added before your % bonuses.']],
      tips: [
        ['No second skill, no zone', 'Your Runecrafting level alone decides. For camps and team bonuses it counts as Zone 1.'],
        ['Your level when you finish is what counts', 'It sets how many squares are weak or rich. That stops improving at level 76.'],
        ['Wear rune stats the whole way', 'A rune keeps the average over all its work actions.'],
        ['Each rune lacks one stat', 'Vael never has 2x Gather, Quill never Item Find, Skarn never ATK.'],
        ['You always spend every square', 'The last way out cannot be refused, so a path can wall itself in.'],
        ['Salvage gives 20% of the Dust back', 'The Runestone is lost.'],
        ['Rune stats live on cache gear', 'The odd pieces from Arcane Caches carry Insight, Focus, Arcana and Resonance.']] }
  };
  var ORDER = ['combat', 'mining', 'gathering', 'woodcutting', 'smithing', 'tailoring', 'alchemy', 'jewelcrafting', 'spellcrafting', 'construction', 'runecrafting'];
  // The bonus stat of a craft that gear can carry.
  var PROC = { smithing: 'bonusEnhance', tailoring: 'bonusEnhance', alchemy: 'bonusBrew', spellcrafting: 'bonusEnchant', construction: 'bonusBuild' };

  var state = { skill: '', tier: 0 }, wired = false;
  function body() { return document.querySelector('#tab-skill-guides [data-sg="body"]'); }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function title(k) { return k.charAt(0).toUpperCase() + k.slice(1); }
  function feedKey(k) { return k === 'gathering' ? 'herbing' : k; }   // item data and village buildings say "herbing"
  function plain(t) { return String(t || '').replace(/\bHerbing\b/g, 'Gathering').replace(/\bherbing\b/g, 'gathering'); }

  /* ══ DATA ════════════════════════════════════════════════════════ */
  /** { base, now } of the imported character, or null. */
  function mine(k) {
    var base = window.IWProfile ? iwProfileBaseSkillLevel(k) : null;
    if (!base) return null;
    return { base: base, now: iwSkillLevels(k, { baseLevel: base }).effectiveLevel || base };
  }
  function secondLevel(t) { var l = TIER_LVL[t]; return Math.max(1, l - (l >= 81 ? 5 : 4)); }
  /** The second skill a leaf asks for at a tier, or ''. */
  function secondFor(k, leaf, t) {
    if (k === 'spellcrafting') return /^spell_(weapon|ring|helm|gloves|boots)$/.test(leaf) && t >= 24 ? 'Gathering' : '';
    return GUIDES[k].second || '';
  }
  // getActions() leaves the input's name out where the Calculator prints its own.
  function inputs(leaf, a, t) {
    if (a.costLabel) return a.costLabel.replace(/ \([^)]*\)/, '');   // drops the Calculator's remark on spool odds
    if (leaf === 'smelt') return a.cost + ' ' + ORE_NAMES[t];
    if (/^smith_/.test(leaf)) return a.cost + ' ' + TIER_NAMES[t] + ' Bar';
    if (leaf === 'alchemy') return a.cost + ' ' + HERB_NAMES[t];
    return '';
  }
  function copyStat(leaf) {
    if (/^(smelt|tailor_weave|jewel_ring|jewel_amulet)$/.test(leaf)) return 'Bonus Craft';
    if (/^smith_(sword|shield|boots|chest|legs)$|^tailor_(hood|robe|gloves|leggings|boots)$/.test(leaf)) return 'Bonus Enhance';
    if (leaf === 'alchemy') return 'Bonus Brew';
    if (/^spell_(?!harvest)/.test(leaf)) return 'Bonus Enchant';
    return /^construct_(parts|camp)$/.test(leaf) ? 'Bonus Build' : '';
  }
  function core(name) {
    return name.replace(/^(Craft|Forge|Smelt|Brew|Weave|Upgrade|Build|Assemble|Cut|Prospect) /, '').replace(/ (Scholar's|Fortunate|Bountiful) Camp$/, ' Camp').toLowerCase();
  }
  var made = { rev: null };
  /** Crafted items by 'skill|zone', then by recipe. Read once per item list. */
  function crafted(k, t) {
    var rev = iwItemDataRevision();
    if (made.rev !== rev) {
      made = { rev: rev, by: {} };
      IDB_STATE.items.forEach(function (i) {
        var m = i.craftSkill && /^Crafted: (.+?) \(/.exec(i.acqSummary || '');
        if (!m || i.id === 'salvage_material') return;
        var key = i.craftSkill + '|' + i.sourceZone, recipes = made.by[key] || (made.by[key] = {});
        (recipes[m[1]] || (recipes[m[1]] = [])).push(i);
      });
    }
    return made.by[k + '|' + t] || {};
  }
  // Raid forging is not in getActions(). [bars, Core Shards, Tempered Cores, needs an Upgrade Orb], the same for every element.
  var RAID_PIECES = { Blade: [30, 6, 3, 1], Breastplate: [40, 6, 3, 1], Bulwark: [30, 4, 2], Helm: [20, 4, 2], Gauntlets: [20, 4, 2], Greaves: [30, 4, 2], Sabatons: [20, 4, 2] };
  var SHARDS = { Cinderforged: 'Cindercore Fragment', Stormforged: 'Charged Core Shard', Hollowforged: 'Hollow Core Shard', Anchorforged: 'Anchor Core Shard', Rimeforged: 'Glacial Core Shard' };
  var TEMPERED = { Cinderforged: 'Tempered Cinder Core', Stormforged: 'Tempered Storm Core' };
  function raidRecipe(recipe, t) {
    var m = /^(Forge|Reforge) (\w+forged) (\w+)/.exec(recipe), p = m && RAID_PIECES[m[3]];
    if (!p) return null;
    var bars = p[0] + ' ' + TIER_NAMES[t] + ' Bar', re = m[1] === 'Reforge';
    return { xp: SMITH_BOOTS_XP[t] / SMITH_BOOTS_INPUTS[t] * p[0],   // the XP a bar pays in normal gear
      inputs: re ? [bars, '1 ' + m[2] + ' ' + m[3], p[2] + ' ' + TEMPERED[m[2]]].join(', ') : [bars, p[1] + ' ' + SHARDS[m[2]]].concat(p[3] ? '1 ' + TIER_NAMES[t] + ' Upgrade Orb' : []).join(', ') };
  }
  /** Every action of a skill at a tier: { leaf, label, xp, inputs, out, level, second, raid }. */
  function recipes(k, t) {
    var left = Object.assign({}, crafted(k, t)), rows = [];
    GUIDES[k].leaves.forEach(function (leaf) {
      getActions(t, leaf, TIER_LVL[t]).forEach(function (a) {
        var out = [];
        Object.keys(left).forEach(function (r) { if (core(r) === core(a.label)) { out = out.concat(left[r]); delete left[r]; } });
        rows.push({ leaf: leaf, label: a.label, xp: a.xp, inputs: inputs(leaf, a, t), out: out, level: k === 'combat' ? 0 : TIER_LVL[t], second: secondFor(k, leaf, t) });
      });
    });
    Object.keys(left).forEach(function (r) {
      var x = raidRecipe(r, t) || { xp: null, inputs: '' };
      rows.push({ leaf: 'raid', label: r, xp: x.xp, inputs: x.inputs, out: left[r], level: left[r][0].craftLevel, second: secondFor(k, 'raid', t), raid: true });
    });
    return rows;
  }
  function helps(k) {
    var fk = feedKey(k), proc = PROC[k];
    return function (i) {
      if (i.category !== 'Equipment' || i.acqType === 'Upgrade' || !i.obtainable) return false;
      if (i.skillBonusSkill === fk || i.reqSkill === fk) return true;
      if (k === 'runecrafting') return /% (Insight|Echo|Arcana|Focus|Resonance)\b/i.test(i.description);
      return !!proc && !i.skillBonusSkill && (!i.reqSkill || !GUIDES[i.reqSkill === 'herbing' ? 'gathering' : i.reqSkill] || i.reqSkill === 'combat') && iwParseGearStats(i)[proc] > 0;
    };
  }
  /** Gear made for a skill: +levels first, then by tier. */
  function gear(k) {
    if (k === 'combat') return [];
    return IDB_STATE.items.filter(helps(k)).sort(function (a, b) { return (b.skillBonusValue || 0) - (a.skillBonusValue || 0) || a.tier - b.tier || a.name.localeCompare(b.name); });
  }
  function gives(i) { return esc(plain(i.description).replace(/,? ?Requires [^,]+/g, '').replace(/^, /, '')); }
  function source(i) {
    var d = iwDropSources(i)[0];
    if (d) return esc(d.where) + ', <b>' + esc(d.chance) + '</b>';
    if (i.skillBonusValue === 4 && i.tier === 1) return 'World boss Ancient Treant: one of its 10 profession gloves';
    return esc(String(i.acqSummary || '').replace(/^Village trader: /, '').split(' | ')[0]) || 'The item data gives no source';
  }
  function buildings(k) {
    var out = [];
    for (var t = 1; t <= MAX_TIER; t++) { var b = buildingSkillBonus(t); if (b && b.skill === feedKey(k)) out.push({ tier: t, name: BUILDING_NAMES[t], amount: b.amount }); }
    return out;
  }

  /* ══ DRAWING ═════════════════════════════════════════════════════ */
  function panel(key, title, inner) { return '<section class="panel" data-sg-part="' + key + '"><div class="panel-head" role="heading" aria-level="3" tabindex="-1"><span class="dot"></span>' + title + '</div><div class="panel-body sg-stack">' + inner + '</div></section>'; }
  function table(head, rows, cls) {
    return '<div class="rp-scroll" tabindex="0" role="region" aria-label="Table"><table class="rp-table ' + (cls || '') + '"><thead><tr>' + head.map(function (h) { return '<th scope="col">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }
  function pairs(list) { return '<dl class="sg-pairs">' + list.map(function (p) { return '<div><dt>' + p[0] + '</dt><dd>' + p[1] + '</dd></div>'; }).join('') + '</dl>'; }
  function tile(label, big, small) { return '<div class="rp-tile"><span>' + label + '</span><strong>' + big + '</strong><small>' + small + '</small></div>'; }
  function item(i, note, right) {
    return '<li>' + idbIconMarkup(i, '📦') + '<span>' + iwItemRef(i) + '<small>' + note + '</small></span>' + (right ? '<em>' + right + '</em>' : '') + '</li>';
  }
  /** "200 Copper Mana, 1 Orb" with every known item clickable. */
  function bill(text) {
    return text.split(', ').map(function (p) { var m = /^([\d,]+) (.+)$/.exec(p); return m ? '<span class="sg-in">' + m[1] + ' × ' + iwItemRefIfKnown(m[2].replace(/ Supply Cache$/, ' Arcane Cache')) + '</span>' : esc(p); }).join(' ');
  }
  function makes(r) {
    if (!r.out.length) return '<b>' + esc(r.label) + '</b>';
    if (r.leaf === 'jewel_prospect') return 'A chance of ' + iwItemRef(r.out[0]);
    if (r.out.length <= 3) return r.out.map(function (i) { return iwItemRef(i); }).join('<br>');
    return '<details class="rp-more"><summary>' + esc(r.label) + ' <small>(' + r.out.length + ' versions, one at random)</small></summary>' + r.out.map(function (i) { return iwItemRef(i); }).join('<br>') + '</details>';
  }
  function recipeTable(rows) {
    return table(['You make', 'You need', 'Base XP', 'Free copy from'], rows.map(function (r) {
      return '<tr><td>' + makes(r) + '</td><td>' + bill(r.inputs) + '</td><td>' + (r.xp == null ? 'Not known' : num(r.xp)) + '</td><td>' + (copyStat(r.leaf) || 'None') + '</td></tr>';
    }), 'sg-wrap');
  }

  function usedFor(k, t, name) {
    var bar = TIER_NAMES[t] + ' Bar';
    if (k === 'mining') return 'Smelts into ' + bar + '. Prospects for ' + GEM_NAMES[t] + '. Also Camps and buildings.';
    if (k === 'woodcutting') return 'Building Parts, Camps and the ' + BUILDING_NAMES[t] + '.';
    if (k === 'spellcrafting') return 'Enchants, Arcane Caches and Runic Caches.';
    return name === HERB_NAMES[t] ? 'Potions and enchants.' : 'Weaves into ' + clothName(t) + '.';
  }
  function needs(k, t) {
    var lv = TIER_LVL[t], m = mine(k), f = window.iwBuildLab.fights[t], out = [];
    if (k === 'runecrafting') return '<p class="rp-note">Runecrafting has no zones. A tier here means two things: the level band that sets your XP, and the tier of the caches you open for Dust.</p>';
    if (k !== 'combat') {
      out.push('<b>' + title(k) + ' ' + lv + '</b>' + (m ? (m.now >= lv ? ' <span class="sg-ok">Unlocked</span>' : ' (you have ' + m.now + ')') : ''));
      if (GUIDES[k].second && (k !== 'spellcrafting' || t >= 24)) out.push('<b>' + GUIDES[k].second + ' ' + secondLevel(t) + '</b>' + (k === 'spellcrafting' ? ' for enchants' : ''));
    }
    return '<p class="rp-note">' + (out.length ? 'To work here: ' + out.join(' and ') + '. ' : '') + 'To enter the zone: <b>' + f.rec + ' ATK and ' + f.recDef + ' DEF</b>, or level ' + lv + ' in any profession' +
      (zoneBypassLevel(t) === lv ? ' or Combat' : ', or Combat ' + zoneBypassLevel(t)) + '.</p>';
  }
  function finds(k, t) {
    var list = (GUIDES[k].gather ? [ORBS] : []).concat(GUIDES[k].finds || []).filter(function (f) { return f[1](t); });
    return list.length ? '<h4>Lucky finds here</h4><ul class="sg-finds">' + list.map(function (f) { return '<li><b>' + f[0] + '</b> <em>' + f[1](t) + '</em> <small>' + f[2] + '</small></li>'; }).join('') + '</ul>' : '';
  }
  function dropList(list, notes) {
    return '<ul class="sg-items">' + list.map(function (d) { return item(d.item, notes(d), esc(d.rate)); }).join('') + '</ul>';
  }
  function zoneBody(k, t) {
    var z = W.zones()[t], g = GUIDES[k], rows = recipes(k, t), html = '';
    if (k === 'combat') {
      var s = window.iwBuildLab.fights[t + 's'];
      html += '<p class="rp-note">Enemies: <b>' + esc(z.foes.join(' and ')) + '</b>.' + (s ? ' The ' + esc(z.second) + ' also asks for <b>' + s.need + ' ' + title(s.el) + ' Resist</b>.' : '') + ' A win pays <b>' + num(rows[0].xp) + ' XP</b> before bonuses.</p>' +
        '<h4>Common drops <small>per win, before Item Find</small></h4>' + dropList(z.common, function (d) { return 'from ' + esc(d.who); }) +
        (z.rare.length ? '<h4>Rare drops <small>per win, before Item Find</small></h4>' + dropList(z.rare, function (d) { return d.who ? 'only from ' + esc(d.who) : 'from any fight here'; }) : '') + finds(k, t);
      return html;
    }
    if (k === 'runecrafting') {
      var find = GUIDES.spellcrafting.finds;
      return '<div class="rp-tiles">' + tile('Base XP per action', num(rows[0].xp), 'at levels ' + TIER_LVL[t] + (t < MAX_TIER ? ' to ' + (TIER_LVL[t + 1] - 1) : ' and up')) +
        tile('Dust per Tier ' + t + ' cache', find[0][1](t), find[0][2].replace('per cache opened. ', '')) + tile('Runestone', find[1][1](t), 'per Normal Tier ' + t + ' Runic Cache') + '</div>';
    }
    if (g.verb) {
      var got = z.gather.filter(function (d) { return W.verbs[d.who] === g.verb; }), xp = rows.filter(function (r) { return !r.out.length; })[0].xp;
      html += '<h4>Gather here</h4><ul class="sg-items">' + got.map(function (d) { return item(d.item, usedFor(k, t, d.item.name), num(xp) + ' XP'); }).join('') + '</ul>';
    }
    var normal = rows.filter(function (r) { return r.out.length && !r.raid; }), raid = rows.filter(function (r) { return r.raid; });
    if (normal.length) html += '<h4>Craft here</h4>' + recipeTable(normal);
    if (raid.length) html += '<details class="rp-more"><summary>' + (t === 20 ? 'Raidforged' : 'Reforged') + ' gear: ' + raid.length + ' more recipes</summary>' + recipeTable(raid) + '</details>';
    html += finds(k, t);
    if (k === 'construction') {
      var b = buildingBuffs(t), label = { atk: 'ATK', def: 'DEF', goldFind: '% Gold Find', itemFind: '% Item Find', doubleGather: '% 2x Gather', xp: 'XP per task' };
      html += '<p class="rp-note">In your village, the <b>' + esc(b.name) + '</b> gives ' + [b.primary].concat(b.secondary).map(function (x) { return '+' + x.value + (label[x.stat].charAt(0) === '%' ? '' : ' ') + label[x.stat]; }).join(', ') +
        (b.skill ? ' and +' + b.skill.amount + ' ' + title(b.skill.skill === 'herbing' ? 'gathering' : b.skill.skill) + ' levels' : '') + '.</p>';
    }
    if (g.orders) html += '<h4>Work orders at this tier</h4><p class="rp-note">' + g.orders.map(function (n) { var o = window.iwWorkOrderOrder(n, t, {}); return n + ': <b>' + num(o.qty) + '</b>'; }).join(' · ') + '. Only things you gathered or made yourself count.</p>';
    var local = z.rare.filter(function (d) { return helps(k)(d.item); });
    if (local.length) html += '<h4>Dropped by enemies here, good for ' + title(k) + ' <small>per win, before Item Find</small></h4>' + dropList(local, function (d) { return gives(d.item); });
    return html;
  }
  function zonePanel() {
    var k = state.skill, t = state.tier, rune = k === 'runecrafting', word = rune ? 'tier' : 'zone';
    return panel('zones', rune ? 'Tier by tier' : 'Zone by zone', '<div class="sg-zone" style="background-image:linear-gradient(90deg,rgba(6,8,12,.9),rgba(6,8,12,.35)),url(' + W.art(t, true) + ')">' +
      '<button type="button" class="rp-btn" data-sg-step="-1" aria-label="Previous ' + word + '"' + (t === 1 ? ' disabled' : '') + '>‹</button>' +
      '<label><span>' + (rune ? 'Tier' : 'Zone') + '</span><select data-sg-tier aria-label="Choose a ' + word + '">' + W.names.slice(1).map(function (n, i) {
        return '<option value="' + (i + 1) + '"' + (i + 1 === t ? ' selected' : '') + '>' + (rune ? 'Tier ' + (i + 1) + ', from level ' + TIER_LVL[i + 1] : (i + 1) + '. ' + n + ' (' + TIER_NAMES[i + 1] + ')') + '</option>'; }).join('') + '</select></label>' +
      '<button type="button" class="rp-btn" data-sg-step="1" aria-label="Next ' + word + '"' + (t === MAX_TIER ? ' disabled' : '') + '>›</button>' +
      (rune ? '' : '<button type="button" class="rp-btn" data-sg-atlas>Everything in this zone</button>') + '</div>' + needs(k, t) + '<div class="sg-stack">' + zoneBody(k, t) + '</div>');
  }

  /* One line per zone, with the columns that matter for the skill. */
  function ref(n) { return iwItemRefIfKnown(n); }
  function xpOf(leaf) { return function (t) { var a = getActions(t, leaf, TIER_LVL[t])[0]; return a ? num(a.xp) : ''; }; }
  var COLS = {
    combat: [['Enemies', function (t) { return esc(W.zones()[t].foes.join(', ')); }], ['ATK / DEF', function (t) { var f = window.iwBuildLab.fights[t]; return f.rec + ' / ' + f.recDef; }],
      ['Resist', function (t) { var s = window.iwBuildLab.fights[t + 's']; return s ? s.need + ' ' + title(s.el) : 'None'; }], ['XP per win', xpOf('combat')], ['Rare drops', function (t) { return W.zones()[t].rare.length; }]],
    mining: [['Ore', function (t) { return ref(ORE_NAMES[t]); }], ['Base XP', xpOf('mining')], ['Ore per bar', function (t) { return SMELT_INPUTS[t]; }], ['Gem inside', function (t) { return ref(GEM_NAMES[t]); }]],
    gathering: [['Herb', function (t) { return ref(HERB_NAMES[t]); }], ['Fibre', function (t) { return ref(FIBER_NAMES[t]); }], ['Base XP', xpOf('gather_herb')], ['Fibre per cloth', function (t) { return WEAVE_INPUTS[t]; }]],
    woodcutting: [['Wood', function (t) { return ref(WOOD_NAMES[t]); }], ['Base XP', xpOf('woodcutting')], ['Builds', function (t) { return ref(BUILDING_NAMES[t]); }]],
    smithing: [['Bar', function (t) { return ref(TIER_NAMES[t] + ' Bar'); }], ['Ore per bar', function (t) { return SMELT_INPUTS[t]; }], ['XP: bar', xpOf('smelt')], ['Helm, gloves, boots', xpOf('smith_boots')], ['Weapon, shield, legs', xpOf('smith_sword')], ['Chest', xpOf('smith_chest')], ['Bars per chest', function (t) { return SMITH_CHEST_INPUTS[t]; }]],
    tailoring: [['Cloth', function (t) { return ref(clothName(t)); }], ['Fibre per cloth', function (t) { return WEAVE_INPUTS[t]; }], ['XP: cloth', xpOf('tailor_weave')], ['Hood', xpOf('tailor_hood')], ['Robe', xpOf('tailor_robe')], ['Cloak', xpOf('tailor_cloak')], ['Cloth per robe', function (t) { return TAILOR_ROBE_INPUTS[t]; }]],
    alchemy: [['Herb', function (t) { return ref(HERB_NAMES[t]); }], ['Potion', function (t) { return ref(TIER_NAMES[t] + ' XP Potion'); }], ['Gives', function (t) { return '+' + t; }], ['Super', function (t) { return '+' + 2 * t; }], ['Base XP', xpOf('alchemy')]],
    jewelcrafting: [['Gem', function (t) { return ref(GEM_NAMES[t]); }], ['Gem chance', function (t) { return '1 in ' + num(100 * t); }], ['Cut gem gives', function (t) { return esc(cutGemEffectLabel(t)); }], ['XP: prospect', xpOf('jewel_prospect')], ['Cut', xpOf('jewel_cutgem')], ['Ring', xpOf('jewel_ring')], ['Amulet', xpOf('jewel_amulet')], ['Gems in a ring', function (t) { return esc(getGemChain(t).join(', ')); }]],
    spellcrafting: [['Mana', function (t) { return ref(SPELL_MANA[t]); }], ['XP: mana', xpOf('spell_harvest')], ['Enchant', xpOf('spell_weapon')], ['Runic Cache', xpOf('spell_lesser_cache')], ['Arcane Cache', xpOf('spell_cache')], ['Dust per cache', GUIDES.spellcrafting.finds[0][1]], ['Runestone', GUIDES.spellcrafting.finds[1][1]]],
    construction: [['Wood', function (t) { return ref(WOOD_NAMES[t]); }], ['XP: Part', xpOf('construct_parts')], ['Camp', xpOf('construct_camp')], ['Building', function (t) { return ref(BUILDING_NAMES[t]); }], ['Skill levels', function (t) { var b = buildingSkillBonus(t); return b ? '+' + b.amount + ' ' + title(b.skill === 'herbing' ? 'gathering' : b.skill) : 'None'; }]],
    runecrafting: [['Base XP', xpOf('runecrafting')], ['Dust per cache', GUIDES.spellcrafting.finds[0][1]], ['Runestone', GUIDES.spellcrafting.finds[1][1]]]
  };
  function allPanel() {
    var k = state.skill, m = mine(k), cols = COLS[k], second = GUIDES[k].second && k !== 'spellcrafting', rows = [];
    for (var t = 1; t <= MAX_TIER; t++) {
      var lv = k === 'combat' ? zoneBypassLevel(t) : TIER_LVL[t];
      rows.push('<tr' + (t === state.tier ? ' class="rp-best"' : '') + '><th scope="row"><button type="button" class="sg-link" data-sg-go="' + t + '">' + (k === 'runecrafting' ? 'Tier ' + t : t + '. ' + W.names[t]) + '</button></th><td>' + lv +
        (m && m.now >= lv ? ' <span class="sg-ok" role="img" aria-label="unlocked">✓</span>' : '') + '</td>' + (second ? '<td>' + secondLevel(t) + '</td>' : '') + cols.map(function (c) { return '<td>' + c[1](t) + '</td>'; }).join('') + '</tr>');
    }
    return panel('all', k === 'runecrafting' ? 'All 34 tiers' : 'All 34 zones', '<p class="rp-note">XP is before any bonus. ' + (k === 'combat' ? 'The level is the Combat level that opens the zone without the ATK and DEF.' : 'Press a name to open it above.') + '</p>' +
      table([k === 'runecrafting' ? 'Tier' : 'Zone', 'Level'].concat(second ? [GUIDES[k].second] : [], cols.map(function (c) { return c[0]; })), rows));
  }
  function xpPanel() {
    var k = state.skill, g = GUIDES[k], races = Object.keys(IW_RACE_BONUS).map(function (r) { return [title(r), iwRaceXpPct(r, k)]; }).filter(function (r) { return r[1] > 0; }), pct = window.IWProfile ? iwToolkitXpPercentFor(k) + (k === 'jewelcrafting' ? JEWELCRAFT_XP_EVENT_PCT : 0) : null;   // that helper leaves the event out
    return panel('xp', 'XP and speed', '<p class="rp-note"><b>XP per action = (base XP + XP per task) × (1 + all your % bonuses added up).</b>' + (pct == null ? '' : ' Your bonuses in the Calculator add up to <b>+' + Math.round(pct * 10) / 10 + '%</b> for ' + title(k) + '.') + '</p>' + pairs([
    ].concat(k === 'jewelcrafting' ? [['Jewelcrafting boost', '+' + JEWELCRAFT_XP_EVENT_PCT + '%, always on since August 2026. It adds to your other bonuses. The game\'s wiki prints XP with it, so its numbers are twice the ones here.']] : [], [
      ['Daily boost', '+20% for 3 random skills a day, from noon Eastern. A skill never comes up again within 2 days.'],
      ['Race', races.map(function (r) { return r[0] + ' +' + r[1] + '%'; }).join(', ') + '.'],
      ['Achievements', '+5% at level 70 and again at 80, in every skill, and they count for all your skills. Every 100 total levels adds +5% more, up to 1,000.'],
      ['Guild Hall', '+2% a level in every skill. Your guild\'s ' + title(IW_GUILD_SKILL_HALLS[feedKey(k)].replace(/_/g, ' ')) + ' adds +1% a level in ' + title(k) + '.'],
      ['Boosts you can buy or share', 'Server boost +25%, Skill Boost +25%, Supercharge +25%.'],
      ['Zone bonuses', 'Your team holding the zone: +10%. A Scholar\'s Camp there: +10%.' + (k === 'runecrafting' ? ' Runecrafting counts as Zone 1.' : '')]
    ], g.family ? [['Artisan\'s Belt family', 'Three ' + g.family[0] + ' charms: ' + g.family[1] + ', and all your charms work 10% better.']] : [], [
      ['Action time', '10 seconds. Each housing tier takes off 1: ' + [1, 2, 3, 4, 5].map(function (h) { return HOUSING_NAMES[h] + ' ' + effectiveDuration(10, h) + ' s'; }).join(', ') + '.'],
      ['Titles', 'Level 60: ' + g.titles[0] + '. Level 70: ' + g.titles[1] + '. Level 80: ' + g.titles[2] + '.']])));
  }
  function gearPanel() {
    var k = state.skill, list = gear(k), b = buildings(k);
    if (k === 'combat') return panel('gear', 'Gear', '<p class="rp-note">Nothing adds Combat levels. For fighting gear, the Build Lab finds the best set for your level, and shows its win chance in every zone.</p>');
    var plus = list.filter(function (i) { return i.skillBonusValue; }), top = function (sub) { return Math.max.apply(null, [0].concat(plus.filter(function (i) { return sub === (i.sub === 'Gloves slot'); }).map(function (i) { return i.skillBonusValue; }))); };
    var built = b.reduce(function (n, x) { return n + x.amount; }, 0);
    return panel('gear', '+Levels and gear', '<p class="rp-note">Gear and buildings can lift you up to <b>+' + (top(true) + top(false) + built) + ' ' + title(k) + ' levels</b>: gloves +' + top(true) + (top(false) ? ', a trinket +' + top(false) : '') + ', buildings +' + built +
      '. They open tiers, zones and a stronger raid lend.' + (GUIDES[k].gather ? ' They do not raise gathering XP.' : '') + '</p>' +
      '<p class="rp-note"><b>Buildings:</b> ' + b.map(function (x) { return ref(x.name) + ' +' + x.amount + ' (Tier ' + x.tier + ')'; }).join(', ') + '.</p>' +
      table(['Item', 'Slot', 'Gives', 'To wear', 'Where'], list.map(function (i) {
        return '<tr><td>' + iwItemRef(i) + '</td><td>' + esc(i.sub.replace(' slot', '')) + '</td><td>' + gives(i) + '</td><td>' + (esc(plain(i.requirements).replace(/^Requires /, '')) || 'Any level') + '</td><td>' + source(i) + '</td></tr>';
      }), 'sg-wrap sg-gear'));
  }

  function guide() {
    var k = state.skill, g = GUIDES[k], m = mine(k), lend = window.IW_RAID_LENDS[k], at = m ? W.tierAt(m.now) : 0;
    var nav = [['how', 'How it works'], ['zones', k === 'runecrafting' ? 'Tier by tier' : 'Zone by zone'], ['all', 'All 34'], ['stats', 'Stats'], ['xp', 'XP and speed'], ['gear', 'Gear'], ['tips', 'Good to know'], ['raid', 'In raids']];
    return '<section class="hq-card sg-top"><div class="sg-name">' + W.skillIcon(k) + '<div><small>' + g.kind + '</small><h3 tabindex="-1" data-sg-title>' + title(k) + '</h3></div></div><p>' + g.sum + '</p>' +
      (m ? '<p>You are level <b>' + m.base + '</b>' + (m.now > m.base ? ', and <b>' + m.now + '</b> with gear and buildings' : '') + '.' + (k === 'combat' ? '' : ' That opens <b>Tier ' + at + '</b>' + (at < MAX_TIER ? '; the next one needs level ' + TIER_LVL[at + 1] : '') + '.') + '</p>' : '') +
      '<div class="sg-go"><button type="button" class="rp-btn main" data-sg-calc>Calculate my XP</button><button type="button" class="rp-btn" data-sg-plan>Plan my levels</button>' + g.tools.map(function (x) { return '<button type="button" class="rp-btn" data-sg-tab="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></section>' +
      '<nav class="sg-nav" aria-label="Parts of this guide">' + nav.map(function (n) { return '<button type="button" data-sg-jump="' + n[0] + '">' + n[1] + '</button>'; }).join('') + '</nav>' +
      panel('how', 'How it works', '<ol class="rp-steps">' + g.how.map(function (h) { return '<li><b>' + h[0] + '</b> ' + h[1] + '</li>'; }).join('') + '</ol>') +
      '<div data-sg-zones class="sg-stack">' + zonePanel() + allPanel() + '</div>' +
      panel('stats', 'Stats that matter', pairs(g.stats)) + xpPanel() + gearPanel() +
      panel('tips', 'Good to know', pairs(g.tips)) +
      panel('raid', 'In raids', '<p class="rp-note"><b>' + lend.icon + ' ' + esc(lend.action) + '</b> (' + esc(lend.role) + '). ' + esc(lend.effect) + '</p><p class="rp-note">Numbers are for level 70. Your +levels count for the lend.</p>') +
      '<p class="rp-note sg-foot">Rules read from the game\'s wiki on ' + READ_ON + '. Zones, items, recipes and odds come from the toolkit\'s item data.</p>';
  }
  function tiles() {
    return '<div class="sg-tiles" role="group" aria-label="Choose a skill">' + ORDER.map(function (k) {
      var m = mine(k);
      return '<button type="button" data-sg-skill="' + k + '" aria-pressed="' + (k === state.skill) + '">' + W.skillIcon(k) + '<b>' + title(k) + '</b><small>' + (m ? 'Level ' + m.base : GUIDES[k].kind) + '</small></button>';
    }).join('') + '</div>';
  }
  function render() { var host = body(); if (host) host.innerHTML = tiles() + '<div class="sg-stack" data-sg-guide>' + guide() + '</div>'; }
  function renderZones(focus) {
    var box = body().querySelector('[data-sg-zones]');
    box.innerHTML = zonePanel() + allPanel();
    var to = focus && box.querySelector(focus);
    if (to) (to.disabled ? box.querySelector('[data-sg-tier]') : to).focus({ preventScroll: true });
  }
  function calm() { return document.body.classList.contains('force-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function jump(part) {
    var p = body().querySelector('[data-sg-part="' + part + '"]');
    p.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
    p.querySelector('.panel-head').focus({ preventScroll: true });
  }
  /** Opens a guide. A tile keeps the viewer's zone; a new visit starts at their own tier. */
  function open(k) {
    state.skill = k;
    var m = mine(k);
    if (!state.tier) state.tier = m ? W.tierAt(m.now) || 1 : 1;
    render();
  }
  function onClick(ev) {
    var b = ev.target.closest('button'); if (!b || b.disabled || b.classList.contains('iw-item-ref')) return;
    var d = b.dataset, k = state.skill;
    if (d.sgSkill) { open(d.sgSkill); body().querySelector('[data-sg-skill="' + d.sgSkill + '"]').focus({ preventScroll: true }); body().querySelector('.sg-top').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' }); }
    else if (d.sgStep) { state.tier = Math.max(1, Math.min(MAX_TIER, state.tier + Number(d.sgStep))); renderZones('[data-sg-step="' + d.sgStep + '"]'); }
    else if (d.sgGo) { state.tier = Number(d.sgGo); renderZones(); jump('zones'); }
    else if (d.sgJump) jump(d.sgJump);
    else if (d.sgTab) switchTab(d.sgTab);
    else if (b.hasAttribute('data-sg-atlas')) W.travel(state.tier);
    else if (b.hasAttribute('data-sg-calc')) window.iwUseSkill(k);
    else if (b.hasAttribute('data-sg-plan')) { window.iwUseSkill(k); switchTab('planner'); }
  }

  window.iwSkillGuidesEnter = function () {
    var host = body(); if (!host) return;
    if (!wired) {
      wired = true;
      host.addEventListener('click', onClick);
      host.addEventListener('change', function (ev) { if (ev.target.matches('[data-sg-tier]')) { state.tier = Number(ev.target.value); renderZones('[data-sg-tier]'); } });
      window.addEventListener('iw:profile', function () {
        state.tier = 0;
        if (document.getElementById('tab-skill-guides').classList.contains('active')) setTimeout(function () { open(state.skill); }, 0);
      });
    }
    open(state.skill || 'combat');
  };
  /** For quick search: one entry per skill. */
  window.iwSkillGuideList = ORDER.map(function (k) { return { icon: '📖', name: title(k) + ' guide', note: 'Skill', go: function () { state.skill = k; switchTab('skill-guides'); } }; });

  /* ═══════════════════════════════════════════════════════════════════
     SUITE AL — SKILL GUIDES. Every skill, zone and recipe draws; every
     crafted item in the data has its recipe; published XP and bills match.
     ═══════════════════════════════════════════════════════════════════ */
  window.iwSkillGuidesSelfCheck = function () {
    var fail = [], keep = Object.assign({}, state), host = body(), html = host && host.innerHTML;
    function ok(label, cond) { if (!cond) fail.push(label); }
    function eq(label, got, want) { if (JSON.stringify(got) !== JSON.stringify(want)) fail.push(label + ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); }
    try {
      eq('a guide for every skill', ORDER.slice().sort(), DAILY_SKILL_GROUPS.map(function (g) { return g.key; }).sort());

      // 1. Every crafted row of the item data is shown once, at its own level, with known XP and inputs.
      var want = IDB_STATE.items.filter(function (i) { return i.craftSkill && /^Crafted: /.test(i.acqSummary || '') && i.id !== 'salvage_material'; }).length, shown = 0, bad = [], empty = [], wrong = [];
      ORDER.forEach(function (k) {
        for (var t = 1; t <= MAX_TIER; t++) recipes(k, t).forEach(function (r) {
          shown += r.out.length;
          if (!(r.xp > 0)) bad.push(r.label);
          if (r.out.length && !r.inputs) empty.push(r.label);
          if (GUIDES[k].kind.indexOf('rafting') >= 0 && !r.out.length && r.leaf !== 'spell_harvest' && r.leaf !== 'runecrafting') empty.push(r.label + ' (no item)');
          r.out.forEach(function (i) { if (i.craftLevel !== r.level) wrong.push(i.name); });
        });
      });
      ok('crafted items found: ' + want, want > 2000);
      eq('every crafted item is shown once', shown, want);
      eq('recipes without XP', bad.slice(0, 5), []);
      eq('recipes without inputs or an item', empty.slice(0, 5), []);
      eq('items whose level is not their tier\'s', wrong.slice(0, 5), []);

      // 2. Published recipes (/wiki/recipes, 2027-01-02), including raid forging, which the Calculator does not have.
      function find(k, t, label) { var r = recipes(k, t).filter(function (x) { return x.label === label; })[0]; return r ? [Math.round(r.xp), r.inputs] : null; }
      eq('Cinderforged Blade', find('smithing', 20, 'Forge Cinderforged Blade'), [39852, '30 Astralium Bar, 6 Cindercore Fragment, 1 Astralium Upgrade Orb']);
      eq('Infernoforged Breastplate', find('smithing', 21, 'Reforge Cinderforged Breastplate into Infernoforged Breastplate'), [55728, '40 Gravite Bar, 1 Cinderforged Breastplate, 3 Tempered Cinder Core']);
      eq('Tier 20 bar', find('smithing', 20, 'Smelt Astralium Bars'), [1526, '8 Astralium Ore']);
      eq('cloak cost has no remark', find('tailoring', 1, 'Cotton Cloak (random variant)') || recipes('tailoring', 1).filter(function (x) { return x.leaf === 'tailor_cloak'; }).map(function (x) { return x.inputs; }), ['5 Cotton Silkbind Spool, 4 Cotton Cloth']);
      eq('Tier 1 potion', find('alchemy', 1, 'Copper ATK Potion'), [58, '3 Copperbloom']);
      ok('raid materials are real items', Object.keys(SHARDS).map(function (x) { return SHARDS[x]; }).concat(Object.keys(TEMPERED).map(function (x) { return TEMPERED[x]; })).every(function (n) { return iwTipFindItem({ name: n }); }));

      // 3. Levels.
      eq('second skill levels', [20, 21, 34].map(secondLevel), [73, 76, 104]);
      eq('enchants ask for Gathering from Tier 24, caches never', [secondFor('spellcrafting', 'spell_ring', 23), secondFor('spellcrafting', 'spell_ring', 24), secondFor('spellcrafting', 'spell_cache', 30)], ['', 'Gathering', '']);
      eq('buildings give every profession +5', ORDER.slice(1).map(function (k) { return buildings(k).reduce(function (n, b) { return n + b.amount; }, 0); }), [5, 5, 5, 5, 5, 5, 5, 5, 5, 5]);
      ok('every profession has +4 gloves', ORDER.slice(1).every(function (k) { return gear(k).some(function (i) { return i.skillBonusValue === 4 && i.sub === 'Gloves slot'; }); }));
      eq('zones with something to gather', [1, 2, 3, 4].map(function (n) { var k = ['', 'mining', 'gathering', 'woodcutting', 'spellcrafting'][n], c = 0; for (var t = 1; t <= MAX_TIER; t++) c += W.zones()[t].gather.filter(function (d) { return W.verbs[d.who] === k; }).length; return c; }), [34, 68, 34, 34]);

      // 4. Every guide draws in the first, a middle and the last zone.
      ok('pane missing', !!host);
      ORDER.forEach(function (k) {
        [1, 20, 21, 34].forEach(function (t) {
          state.skill = k; state.tier = t; render();
          var text = host.textContent;
          ok(k + ' zone ' + t + ' shows a broken value', !/NaN|undefined|Infinity|\[object|null/.test(text));
          ok(k + ' zone ' + t + ' table', host.querySelectorAll('[data-sg-part="all"] tbody tr').length === MAX_TIER);
          ok(k + ' parts', host.querySelectorAll('[data-sg-part]').length === host.querySelectorAll('[data-sg-jump]').length);
        });
      });
      eq('one tile per skill', host.querySelectorAll('[data-sg-skill]').length, 11);
      ok('controls carry no ids', !host.querySelector('[id]'));
      eq('both menus list it', document.querySelectorAll('[data-tab="skill-guides"]').length, 2);
      ok('tools named by the guides exist', ORDER.every(function (k) { return GUIDES[k].tools.every(function (x) { return document.getElementById('tab-' + x[0]); }); }));
    } catch (e) { fail.push('suite threw: ' + (e && e.message)); }
    state = keep;
    if (host) { if (state.skill) open(state.skill); else host.innerHTML = html; }
    if (fail.length && typeof console !== 'undefined') console.warn('[Skill Guides] self-check FAILED:', fail.join(' | '));
    return fail;
  };
  window.iwSkillGuideRecipes = recipes;
})();
