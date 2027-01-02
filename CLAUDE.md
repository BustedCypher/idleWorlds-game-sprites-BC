# IdleWorlds Toolkit

A single-file calculator, skill planner and gear optimiser for idleworlds.com,
plus the sprite atlases it loads at runtime. **`index.html` is the working
file** — 7.2 MB, ~49,700 lines, no build step, no dependencies, no package
manager. You edit the shipped artefact directly.

This repo is a different project from `idleworlds-fantasy-skin` (the Chrome
reskin extension). Nothing is shared between them.

## Commits

**Do not commit, push or stage anything unprompted.** Edit the working tree,
report what changed, and stop there. Offering is fine; doing it is not. Push
only on an explicit ask in that message; a past approval never carries over.

**Before every push, ask: `index.html` or `index2.html`?** Unless the message
already names one. Since 2026-10-15 a new patch goes live first as the
staging copy, `index2.html`, so Curtis can test it on the real deploy
(same-origin `items.json` and profile import only work there) before players
get it.

- **Staging push.** `index2.html` must be exactly `index.html` plus a staging
  header: the STAGING COPY comment and `<meta name="robots"
  content="noindex, nofollow">`, after the viewport meta. Rebuild it from
  `index.html` each time, never hand-edit it, and prove it with
  `diff <(sed '6,11d' index2.html) index.html`. Commit `index2.html` only;
  `index.html` and any test pins that follow it stay uncommitted, so the
  public page is untouched. Nothing links to index2, but it is public to
  anyone with the URL.
- **Staging-only behaviour** goes in `index.html`, keyed on the path:
  `/\/index2(\.html)?\/?$/i` (Cloudflare also serves it as `/index2`). Then
  it is inert at `/index.html`, and promoting index2 by a straight copy
  cannot leak it. Example (removed at the v6.3 release): `iwHollowNightStaging`
  showed Hollow Night before 2026-10-24 on staging only. Take such switches
  out before promoting, as that one was.
- **Promotion** copies `index2.html` over `index.html`, removes the staging
  header from the copy, and commits it together with its test pins.
- **Every push**, either file: first refresh the clean backup clone
  (`Desktop/idleWorlds-game-sprites-BC-CLEAN-BACKUP`). Clone the new one,
  verify it is clean, at `origin/main` and without the work being pushed,
  then delete the stale one and rename. After that: the parse gate, the
  `ver-pill` check (it must match `<title>`), commit, push, and confirm
  local == remote.

## Running it

Open `index.html` in a browser. There is nothing to install and nothing to
build. Verify JS still parses after an edit — this is the cheapest real gate,
and it compiles every inline block without executing any of it (45 blocks, all
passing as of 2027-01-02). Swap in `index2.html` to gate the staging copy:

```bash
node -e "const fs=require('fs'),vm=require('vm');const src=fs.readFileSync('index.html','utf8');let m,i=0,bad=0;const re=/<script([^>]*)>([\s\S]*?)<\/script>/gi;while((m=re.exec(src))){if(/type\s*=\s*[\"'](?!text\/javascript)/i.test(m[1]))continue;const line=src.slice(0,m.index).split('\n').length;i++;try{new vm.Script(m[2]);}catch(e){bad++;console.log('FAIL block at line '+line+': '+e.message);}}console.log(i+' blocks checked, '+bad+' failed');"
```

Note `node --check <(...)` does **not** work here — process substitution hands
node a `/proc/self/fd` path it cannot resolve on Windows, and it exits 0 while
printing a module-not-found error, so it looks like a pass. Use the command
above.

A syntax error in this file is silent in the browser except for the block that
contains it — the rest of the page keeps working, so a broken block looks like
"one feature stopped" rather than "the page is dead".

## Self-checks — use them

Forty-seven regression suites ship inside the file and are the safety net for
every change. Run them from **Settings → Developer → Run engine self-checks**,
or from the console:

```javascript
iwReleaseCandidateSelfCheck()
```

Each returns an **array of failure strings — empty means pass**. The runner
auto-discovers them by name: *any* global whose exported name ends in
`SelfCheck` is picked up, so a new suite needs no registration (though
`iwReleaseCandidateSelfCheck`'s own explicit `suites` list should still name
it, for a readable per-suite label in its failure output). Stage A also runs
silently at startup and warns to the console.

Suites: `iwAugust2026RegressionSelfCheck` (A) · `iwItemDataBridgeSelfCheck` (B)
· `iwWorkOrderPotionPayoutSelfCheck` (C) · `iwPlus4EquipmentSelfCheck` (D) ·
`iwTailoringStageESelfCheck` (E) · `iwSkillBoostStageFSelfCheck` (F) ·
`iwSilkbindStageGSelfCheck` (G) · `iwAugust2026FinalSelfCheck` ·
`iwFinalAuditSelfCheck` · `iwSetOptimizerAndTaskTierSelfCheck` ·
`iwCharacterStatRoundingSelfCheck` · `iwGearPlannerCurrentDataSelfCheck` ·
`iwGearImportIntegritySelfCheck` · `iwWoodcuttingConstructionSelfCheck` (H) ·
`iwDailyBoostSyncSelfCheck` (I) · `iwAchievementXpSelfCheck` (J) ·
`iwXpCurveTaperSelfCheck` (K) · `iwAshenSkinSelfCheck` (L) ·
`iwSelfCheckIsolationSelfCheck` (M) · `iwRaidGearSelfCheck` (N) ·
`iwOctober2026PatchSelfCheck` (O) · `iwHollowNightSelfCheck` (P) · `iwSlotStatFilterSelfCheck` (Q) ·
`iwPlayerJsonImportSelfCheck` (R) · `iwHousingPlannerSelfCheck` (S) ·
`iwWardedShieldSelfCheck` (T) · `iwLateOctoberItemsSelfCheck` (U) ·
`iwRaidGuideSelfCheck` (V) · `iwLevelPaidGatheringSelfCheck` (W) ·
`iwNovember2026ItemsSelfCheck` (X) · `iwGuildHallXpSelfCheck` (Y) · `iwServerGatherBoostSelfCheck` (Z) · `iwSmithedSocketsSelfCheck` (AA) · `iwProfileXpBonusesSelfCheck` (AB) ·
`iwGemDropChanceSelfCheck` (AC) · `iwBeltPlannerSelfCheck` (AD) · `iwDecember2026PatchSelfCheck` (AE) ·
`iwDecember31PatchSelfCheck` (AF) · `iwBuildLabSelfCheck` (AG) · `iwWorldSelfCheck` (AH) ·
`iwBonusCraftSelfCheck` (AI) · `iwItemStatsAuditSelfCheck` (AJ) · `iwRunePlannerSelfCheck` (AK).

Suite AK covers the Runecrafting planner (v9.6; `assets/rune-planner.js` + `rune-planner.css`),
read 2027-01-02 from `/wiki/runecrafting`, `/wiki/runic-caches` and the client. Rules it depends on:
- **XP per action**: `(base + flat) × (1 + bonus%)`, base 2.5 × `skillXpForTier` of the level's
  tier (patch .992, on the wiki). +Runecrafting gear raising the base is **unconfirmed**.
- **Refusing:** only the last open square can't be refused, so a path can be walled in. The
  wiki says every square can always be spent, but its own averages fit only this rule.
  `wallsIn()` warns on the practice grid; `carve(…, careful)` never does it.
- A rune's weak and rich shares follow the level it is **finished** at (.990), and stop at 76.
- Blank boxes mean the imported character and "Your bonuses" (`FIELDS`); the daily boost is
  left out. The route's later rune of a type replaces the earlier one (20% of its Dust back).
- The rune stat "Echo" is now **Insight**, in the feed too; the key stays `runeEcho`.
- **A socket holds a gem or a rune** (weapon, shield, belt). `iwItemSocketStatus()` marks a rune
  (`rune: true`) from `runeLine`; `iwSocketCount()` leaves it out, so no gem is ever planned there.
  Rune stats are shown and **not totalled**: the field names were read off the client and no real
  import with a rune has been seen.
- **An ordinary skill elsewhere** (v9.7): Calculator, Leveling Planner, Progress, total level,
  worn +skill totals. The base XP lives only in `getActions('runecrafting')`; this file reads it
  there. It follows the **base** level, so the Calculator shows no tiers and the Planner ignores
  +Runecrafting gear. The time to get Dust is not counted there.
- Village buildings: +1 at T28, +2 at T31 and T34. T29, T30, T32 and T33 give no skill level, so
  `buildingSkillBonus()` and `buildingBuffs().skill` are **null** there. Suite H pins all 34.
- Controls carry no ids. State: `iwRunePlanV1`. Bump both `?v=` after a change.

Suite AJ covers the wiki stat audit (v9.4; search `SUITE AJ`). Rules it
depends on:
- `IW_MORE_STATS` is the one table for stats the feed has no column for
  (Health aside). The parser, both "Has stat" menus, the Gear goals, totals,
  import cards and the Build Lab all loop over it: add a stat there and
  nowhere else. A goal's name is its key.
- Poison Resist is **never** part of "Elemental Resists" and matters from
  Zone 28. Resists are flat numbers, never printed with `%` (`iwGoalUnit`).
- Caps are per outfit: Steal 1%, Echo 10, Arcana 30, Focus 15, Resonance 30.
  Totals are also floored at 0, because cache gear can lower a stat.
- **% ATK is worth its share of the character's current ATK** wherever Attack
  counts (Curtis, 2026-12-31: 3% of 300 is worth 9), on every item:
  `iwAtkShare(pct)` in the Gear tab; `atkShare()` in the Build Lab, where the
  ATK is that of the build shown. It is also a goal of its own, and never joins
  `totals`, which hold flat stats (`equipped.atkPct`).
- **Belt charms** are gear stats only through `iwGearStats(item)`: Gear tab
  scores, alternatives, worn totals. `iwParseGearStats` leaves them out, because
  the XP and gather tools add the worn belt themselves (`iwBeltShowcaseStat`):
  never feed them the other one.
- The game's `combatStats` leave out the belt's 2x Gather, Item Find, XP/task and
  Bonus Craft, so the Gear tab's profile check adds them. Whether they hold a
  Warrior's Belt's resists is **unconfirmed**.
- `iwGearScore(item)` uses the client's weights, with upgrade shares rounded
  up as printed. The wiki's table omits Steal's 40.
- **Unconfirmed:** whether the live profile sends `poisonResist` or
  `rune…Percent`. The import cards use them when sent and add up the worn
  gear when not.

Suite AI covers Bonus Craft from the Artisan's Belt (v9.3; search `SUITE AI`).
Read 2026-12-31 from the live profile API, the client bundle and
`/wiki/artisan-belt`. Rules it depends on:
- It arrives as `beltShowcase.craftNumbers`, one figure per crafting skill, and
  is **not** in `combatStats`. Read it only through `iwBonusCraftPct(skill)`;
  some charms and family sets raise one skill only, so pass the skill.
- It adds to the gear stat (Enhance, Brew, Enchant, Build) and stops at one
  extra copy at 100%: `iwExtraCopyPct()`, `iwExtraOutputPct(leaf)`.
- **Guild Workshop** (v9.5.1): +1% per level on bars, cloth, rings and amulets, from
  `#guild-workshop-level` through `iwGuildWorkshopPct()`. Enhance, Brew, Enchant and
  Build hold it already, so never add it there; only the Housing Planner does, for
  player.json loadouts, which add up gear alone. player.json gives it as
  `player.guildHallStatKeys` (`guildhall:craftProcs:<level>`), read off the client and
  **not** tried on a real file. The public profile does not show it.
- It never applies to plates, planks, cut gems, prospecting, or the enhance and
  Super Potion rolls. XP is paid per craft, not per item.
- Assembly: Bonus Build plus the belt cuts only the raw inputs moved out of
  Building Parts, and rounds **down** (`assemblyInputs`).
- A fresh import fills the controls (`iwFillBonusCraft`); IWStore replay must
  not. In the Housing Planner a blank box means the belt's own figure.
- The player.json path (`artisanBeltBySkill[skill].craftChance`) was read off
  the client and has **not** been tried on a real file.

Suite AH covers the world edition (v9.0; `assets/world.js` + `world.css`): the
scenery, the Start dashboard, Progress and the World Atlas. Rules it depends on:
- **One tint.** `world.js` sets `--w-rgb` (a bare `r g b` triple) on `<html>`
  from the page's scene, and the `--ash-*` tokens derive from it. Colour new
  Ashen UI with those tokens, never a fixed gold. Scenes per tab are `SCENES`,
  per raid boss `BOSSES`; a new tab or raid needs an entry or the suite fails.
- **Atlas data is parsed from items.json's source lines** (`readSource`), not
  written by hand. The suite requires every zone line to be read, so a feed
  wording change fails it.
- **Atlas odds** (`boosted`) follow the game's rule on `/wiki/item-stats`:
  chance × (1 + Item Find / 100), capped at 100%, only for items whose
  `drop_boosted_by` names Item Find. The two controls in `#at-luck` carry ids
  on purpose, so IWStore keeps them; a blank number means the imported
  character's Item Find. A zone's gem comes from `iwGemDropInfo`; the second
  enemy's random gem (1 in 4,000, Zone 18 up) is a constant from the wiki and
  the game client.
- **Progress records only real imports.** It reads the saved `iw_state_v2`
  profile, not `window.IWProfile`, so fixtures and the sample character never
  become snapshots. XP is stored as a total, not the XP inside a level.
- The scenes are built by `python tools/build_zone_scenes.py` from
  `assets/zone-headers/` (not deployed) into `assets/scenes/` (deployed).
- After a change to either file, bump its `?v=` in `index.html`.
- Text placed straight on a scene, outside a panel, needs the shadow rule in
  `world.css` ("Text that sits straight on the scene").

Suite AG covers the Build Lab (v8.2; `assets/toolkit-ui.js`): two builds side
by side. Stats, sets, sockets and "best" builds all come from the engine, and
the suite pins that the lab's total for the worn gear equals
`iwReadEquippedSet()`'s. The one game rule the file owns is the zone fight.
Rules it depends on:
- **Win chance** (`winChance`, `FIGHTS`) is the game client's own "% win rate"
  estimate, summed exactly instead of rolled 400 times. The formula is on
  `/wiki/combat-formula`; the enemies' stats are only in the client bundle
  (`recommendedAtk` with `hp:Math.round((24+8*e.zone`), read 2026-12-31. The
  suite pins it to that function's results.
- **What a fight counts** follows the client's stat builder (`"Warrior's Belt"`
  beside `"% ATK (+"` in the bundle), read 2026-12-31: level, gear, gems, sets,
  enchant, plates, potions, village buildings, Warrior's Belt, then % ATK on all
  of it. Guild buildings give no fight stat. `fighter()` adds buildings from
  `iwVillageStats()` (the profile's `villageAddons`, else the Village Add-ons
  plan). `itemStats()` gives the two charm belts their charms' stats
  (`iwCharmStats(kind)`: the profile's `beltShowcase`, else the Belt Planner's belt,
  never its example), so they are never in `x`. They include the Artisan's
  Belt's 2x Gather and Bonus Craft.
- **"Best ..." builds**: `goalBuild()` has the engine build without charms
  (`iwWithoutCharms`), then tries both charm belts on the finished build and
  keeps the better one, so % ATK is a share of that build's own ATK.
  Curtis's live profile matched to the point (327/281/531). `numbers` was read
  off the client and has **not** been seen on a real Warrior's Belt.
- **Build to a target** (`optimise`): minimums first, then priority sliders,
  each stat as a share of the most gear can hold. It is a local search; on
  2026-12-31 no random restart beat it (110 tries over 5 targets).
- **Cloak upgrades** never appear in item names or in items.json: `/wiki/cloak-upgrade`
  says a copy keeps its name and gains random stats. `entry.m` holds one as
  `c4:itemFind:atk`; `finish(row, m)` turns any `m` into stats and refuses rolls
  the game cannot make. The suite pins four stats of the wiki's table.
  `roll(row, up, wish)` is the one place that makes one: "Best ..." builds take +4 on the
  stats their goal scores highest, targets and picked cloaks the Upgrades level.
- `FIGHTS[zone].rec` / `.recDef` are the recommended stats and `FIGHTS[zone + 's']`
  (`el`, `need`) the special enemy's resist; the Atlas title reads them too.
- `entry.m` is a chosen enchant (`e12`) or plate (`p12`), `build.pot` the
  ATK/DEF potion ids. All are shared in links. `m` replaces `x`.
- A build is `{slot: {id, g: [gem tiers], x}}`. `x` is whatever the worn
  item's live stats hold beyond gear and gems (enchants, plates, cloak
  upgrades). It counts only when "Count my live enchants and plates" is on,
  and is never put in a share link.
- **Gear I own** (v9.5): `ownedGear()` reads the bag that the player.json import
  keeps (`iwPlayerLoadouts.owned()`, null for an import made before v9.5).
  Pieces keep the gems they have; empty sockets stay empty. An owned cloak's
  upgrade becomes `e.m`, so it always counts. Bank gear counts only when the
  game lists it in `inventory`.
- Slots and cards also carry `data-iw-copy` (`copyTip`): what this copy adds
  (gems, enchant, plate, cloak upgrade), shown as "In this build" in the tooltip.
- `build.auto` = `{of, lv, charms}` marks a build the lab chose (`goal:<goal>`
  or `target`, with `own:` in front when made from owned gear), the level and the charms (`charmMark()`) it was made for.
  `refit()` rebuilds it whenever either differs. Any hand edit goes through `touched()`, which drops it, as does
  naming a favourite; links never carry it. A new edit path must call `touched()`,
  or a level change overwrites the player's gear.
- `clean()` is the trust boundary for storage and `#build=` links: unknown
  slots, wrong-slot items and bad gem tiers are dropped.
- The armoury opens over the **other** build and its half of the stats (`berth`,
  `placeSheet`; the default since v9.4.3, `state.aside`), or at the foot of the
  screen: by choice, and always below 800px. Beside a build it is a child of
  `root`, so a new `root` listener must skip it (`fromSheet`), and the arrows show
  what a tried piece changes, not B minus A (`arrow`).
- Slots and armoury cards carry `data-iw-hover-item="<id>"`: the shared item
  tooltip on hover and keyboard focus, while the click stays the control's.
  Use it for any control that already has a click; `iwItemRef()` takes the
  click for the tooltip.
- It takes player.json too: `importBox()` clones Start's own controls and
  `iwWirePlayerJson(box, done)` (Housing Planner script) wires them. Every
  `[data-pj-box]` shows the same status; never write a second importer.
- Its controls carry no ids, so IWStore never sees them. State:
  `iwBuildLabV1`. It never writes to the Gear tab's plan.
- The same file holds quick search (Ctrl+K). After any change to it or to
  `toolkit-ui.css`, bump the `?v=` in `index.html`: `_headers` sets no rule
  for them.

Suite AE covers the patches of 2026-11-12 to 2026-12-16 (v8.0; search
`SUITE AE`). Recipe XP, levels and inputs were compared with the game
client's whole recipe table (1,441 recipes); do that again after a long gap
instead of reading patch notes alone, it found two misses the notes hid.
Rules from that pass:
- **% ATK replaced crit.** Items: `iwItemAtkPct(item)`, scored
  as a share of ATK (suite AJ). Belt charms keep the old key `crit`.
- The additive XP group has one extra helper, `iwExtraXpPct(group)`:
  Supercharge (+25), Scholar's Camp (+10), and the belt parts of the imported
  profile. `iwServerGatherBoostPct()` also holds the team
  zone (+10), the worn belt's 2x Gather and the Bountiful Camp (+20). The
  belt's 2x Gather and XP per task come from `beltShowcase`
  (`iwBeltShowcaseStat`); `combatStats` and `flatPerTask` leave them out.
- Spellcrafting catch-up is gone; do not bring it back for old profiles that
  still carry `catchUp`.
- Prospecting and Building Parts XP step every 4 levels at any level
  (`constructionPartsTierForLevel`), though tiers unlock every 2 past T22.
- Worn gear is 4 levels a tier to T20, then 71, 73, … (`gearTierLevel`);
  that is not `TIER_LVL`, which is the skill level of a tier.
- A recipe's second skill needs 4 levels less, 5 less from level 81.

Suite AD covers the Belt Planner (Skill Tools; search `BELT PLANNER  (v7.9`),
for the Artisan's Belt and the Warrior's Belt (game beta of 2026-11-15).
Everything comes from `/wiki/artisan-belt`, `/wiki/combat-belt` and
`/wiki/charms` (read 2026-11-16); items.json has only bare rows for the two
belts and the Safety Pin. Rules it depends on:
- A charm is rarity power x tier x stat value x stitches x finish, then
  x Strap, x (1 + Buckle colour set), x (1 + family set). The two sets
  multiply each other; only that reproduces the wiki's finished-belt columns.
  A charm works at its own tier or the wearer's, whichever is lower.
- The per-stat values (2x Gather 0.3, Combat XP 0.252, ...), Focus rates,
  part odds by material tier and Overstitch costs past +5 are **fitted** to
  the wiki's tables, not stated by it. The suite pins every published figure
  (over 400 comparisons, with a floor so an empty table cannot pass).
- `/wiki/charms` section 12 prints larger numbers (+8.0% for one T23
  Legendary 2x Gather) than its own section 4 and both belt pages (+4.8%).
  The planner follows the three tables that agree.
- Unpublished prices stay absent: `REWEAVE_COST` has no Relic entry.
- v8.0: Belt Mastery adds 0.1% per level to the colour set bonus, family
  bonuses add up, Echo is x1.2 and Bulwark x1.5 (`quirkMult`), Bonus Craft
  counts in every crafting skill, and the belt's level is the best skill.
- The worn belt arrives with the profile import as `beltShowcase` (seen
  2026-11-17; the private player.json had none then). The tab reads it from
  `window.IWProfile` on entry and on `iw:profile`, **once per distinct belt**
  (`seenSig` in its state), so edits are not overwritten until the profile's
  belt changes; spare charms entered by hand are kept. It gives each charm's
  value as text, not its tier or family: `parseShowcase()` solves the tier
  from the value (`solveTier`) and reads a family set from `bonuses`.
  Curtis's belt of 2026-11-17 is pinned in suite AD: tiers 18/17/19, and the
  engine's totals equal the game's (13.9% 2x Gather, 5.9 XP per task). That
  is the only check of the fitted values against the game itself, and it
  shows the Buckle's colour bonus applies to every worn charm.
- The full charm box can be pasted from `/api/artisan-belt/v2`
  (`?kind=combat` for the Warrior's Belt). That shape was read off the game
  client on 2026-11-16 and has **not** been tried on a real payload;
  `parseGame()` skips and reports what it does not know. Both imports compare
  the planner's totals with the game's own and say so.
- Its controls carry no ids, so IWStore never sees them. State:
  `iwBeltPlanV1`. It does not feed the Calculator or the Gear tab.

Suite AC covers drop chances on item cards and tooltips (search
`SUITE AC — GEM AND ITEM DROP`). `iwDropSources(item)` lists every source the
item's wiki page gives a chance for, read from items.json's
`acquisition_detail` (the wiki page's own source list, `' | '`-separated,
`Source — where — chance`), shown as "1 in N (x%)" plus the wiki's wording.
Raw gems' prospecting part uses the wiki rule, 1 in (100 × tier)
(`iwGemDropInfo`): the feed rounds it to one figure (Topaz "0.3%", true
0.25%). The embed keeps `acquisition_detail` **only on rows that state a
chance** (649 since 2027-01-01); a re-embed must keep doing that or
every multi-source item (Upgrade Orbs: 6 sources) loses all but one.

Suite AB covers the profile `xpBonuses` import (search `SUITE AB`): all ten
skills' parts and effective percentages, multiple Skill Boosts, imported
server/ZC/team/flats, same-day daily flags (including a known empty set),
the server 2x Gather box from `serverBoosts`,
no catch-up even when an old profile flags it, housing-independent flat XP and the game breakdown row.
Fresh imports prefill the controls; IWStore replay must never reapply them,
and `#new-player-promo` stays manual. Skill Boost chips share the hidden
comma-list `#skill-boost-skill`; `iwSkillBoostPct(group)` reads that set, so
several skills can carry the boost at once. The suite restores its profile,
controls, daily state and cache after checking them.

**Belts have 1 socket** (patch .988, suite AA). player.json keeps the gem in `player.beltGems` and
the rune in `player.beltRunes`, per belt type: every Enchanted Belt level is `enchanted`
(`beltSocketKey()`). Not tried on a real file (suite R uses fixtures).

Suite AA covers the 2026-11-10 items.json (search `SUITE AA — 2-SOCKET`):
smithed chests and leggings declare 2 sockets (340 rows), so a full smithed
set holds 9. Sockets always come from the item's own data
(`iwDeclaredSockets` → `iwSlotSocketsFor`), and the Gear planner scores
`sockets × best gem` (`iwScoreItem`); never hard-code a per-slot count. A
unique can share a tier's name (Ashspire Hauberk): `buildItemClassIndex`
calls a tier-named piece metal only for smithed shapes and tier
rings/amulets/relics.

Suite Z covers the server-wide 2x Gather boost row in Your bonuses (game patch
10-14.11; search `SUITE Z — SERVER-WIDE`): +25 points of 2x Gather chance on
top of the gear's, read through `iwServerGatherBoostPct()` by every gather
path, and applied even with no gear gather. Tools that show one figure (Work
Orders, Jewelry Calc) take gear plus all of it from `iwWithGatherBoosts(gear)`
(v9.3, pinned in suite AB). Since v9.3.1 the Housing Planner gets the same sum as its
`gatherBoost` option, for the whole plan (Curtis, 2026-12-31; suite S). Camp
boxes stay manual. The sum's parts are `iwGatherBoostParts()`; the Calculator's
gather box holds gear only, so `iwRenderGatherTotal()` prints the total under it.

Suite Y covers the Guild Hall XP bonus (game patches 11-02.199/.200; search
`SUITE Y — GUILD HALL`). The game's client gives a skill `2 × guild_hall +
1 × <that skill's hall>` percent, in the same additive group as achievements;
the levels are `player.guildHallLevels`. The Calculator's `#guild-hall-level`
select holds the Guild Hall level (an import fills it); skill halls come only
from an imported profile. Every XP path reads `iwGuildHallXpPct(skill)`.

Suite W covers game patch 11-03.212 (search `SUITE W — LEVEL-PAID`): Mining,
Woodcutting and Gathering pay the higher of the gathered tier's XP and the
XP of the tier the **base** level unlocks (`iwGatherXpTier`, `getActions`'
`effLevel`). +Skill bonuses unlock tiers but do not count here: in game, T2
Woodcutting paid 194 (Tier 17) where base + bonus reached Tier 18's 206
(Curtis, 2026-11-10). Never feed this rule base + bonus. Harvest Mana,
crafting and combat still pay by tier.

Suite X covers the full re-embed of the 2026-11-09 items.json (search
`SUITE X — THE 2026-11-09`): 7,300 current rows + the archived Hollow Scroll.
A re-embed is the feed's rows in its key order, minus `wiki_slug` and
`acquisition_detail` (since v7.8, kept on rows whose detail states a chance;
see suite AC), with empty fields stripped; that rule reproduced every
unchanged row byte for byte. Its gear prices are post-10-29.156, so
`craftPatchGearValue()` now stands aside and the feed's price is used.
The 2027-01-01 re-embed (v9.7) also kept ours where the feed is blank
(`iwKeepCorrections`' four fields) or out of date: the effect text of Camps,
Outposts, retired caches, bound XP scrolls, Blank Vellum, Abyssal Snorkel and
Pinnacle Cuisses' socket.
Do the same next time, unless the feed has caught up. The 2027-01-02 one (v9.8) changed the
effect text of 194 rows and nothing else. Never store the feed's `icon_*` fields.

Suite V covers the Raids tab (search `RAID GUIDES  (v7.1`): one guide per
boss plus Ashmaw Hard and Thessaly Hard, copied from `/wiki/raid-boss` (read 2026-12-16, Rekindle 2027-01-01; lend
values are its level-70 figures and are never rescaled). Item stats and drop
rates come from items.json, never the wiki. The suggested rosters are
chosen by `tools/raid-sim` (v7.2): all 120 legal rosters simulated fight by
fight against the game's own raid table, with what the server hides (heavy-hit
damage, raider HP, Attack damage, the resist curve, Rend's tick) swept. Each
guide's `sim` holds its clean-kill rate and what 100% takes; re-run the
simulator after a raid balance patch. The page (v7.3 glance view: stat tiles,
role tiles, icon timeline, damage chart) shows each roster as the recommended
one and must never mention the simulation; suite V fails if it does. Rekindle (v9.7) is not in
`tools/raid-sim`, so it shows under the roster (`spareLendHtml`), never as a pick. Enrage starts are per boss (210/330/360
s), from the game, not the wiki's 210 s for all.

Suite S covers the Housing Planner (Skill Tools; search `HOUSING PLANNER  (v6.6`).
It plans the fastest way to pay for a housing goal: Gold from Work Orders,
Salvage Material from salvaging, leveling every skill it touches with the
Calculator's XP formula, and swapping in level-gated gear upgrades. Rules it
depends on:
- Salvaging (player-supplied 2026-10-22, read off the in-game salvage
  window): a raw resource gives its tier (Gravite Ore, T21: 21), a crafted
  item its raw resources × its tier, and it is instant. Recipe sizes come
  from `orderModel()`'s `rawEach` / `rawPerProcessed`. Prospecting gives
  4 × tier per 2 ore (double, since December 2026) but takes an action, so the
  planner never prospects; that only loses below +100% 2x Gather. Each
  order family has a salvage twin (`…SV`) that makes the same things and
  salvages them. The "stock" option salvages the raw resources, bars, cloth
  and Building Parts in player.json at once (never gems, gear, potions or
  `salvageBlocked` items).
- Every order is priced and timed by the Work Orders tab's own
  `orderModel()`, exposed as `iwWorkOrderOrder(name, tier, inputs)`; the tab's
  table comes from the same function. Never copy a payout or an order time.
  The planner covers all 12 types in `iwWorkOrderTypes` (seven families:
  Mining, Herbing, Woodcutting, Potions, Smithing, Tailoring, Construction),
  and suite S fails if the tab gains a type the planner does not consider.
  A Construction order is several parts (`qty`: 50), not one; a Part is 3 logs and no ore since 2027-01-01.
- Work Order Gold Find is capped by the game:
  `player.maxWorkOrderGoldFindPercent`, 255 on 2026-10-22.
- Turn-ins (.991, `bestTurnIn`) take the best running Helm Enchant on **any** owned helmet and try
  the belts with their gem. Bank items are left out.
- Housing prices are not in any feed. Only Citadel has a default (1B Gold +
  100M Salvage, player-supplied 2026-10-22). Absent is not zero, so an unpriced
  step stops the plan.
- Its controls carry no ids, so IWStore never sees them. It keeps a player.json
  summary in `iwHousingPlanV1`, never the payload. The player.json import sits
  on Start since 2026-12-31 (`#iw-import-private`, "Personal details", beside the
  public profile), but this script drives it. Gear's own import hands the file
  on through `iwKeepPlayerJson()`, so both hold the same one. The import also
  feeds the Gear tab's loadout store.
- `combatStats` already include village add-on buffs (2026-10-22 payload: 2x
  Gather 14 = add-ons 4 + 10 with no gear 2x Gather). The profile-only fallback
  relies on that; `IW_ADDON_BUFFS_IN_COMBATSTATS` still says `false`.

Suite R covers the Gear tab's player.json import (search `PLAYER.JSON IMPORT &
SAVED LOADOUTS`). `player.json` is the game's private payload, which the player
picks or pastes in, and it is read locally. The 2026-10-19 game patch added
`player.loadouts` in the requested shape, plus `boundSkillKeys`; the toolkit
shows the bound skills, marks the loadout that matches the worn gear (there
is no `isActive`), and flags gear the player no longer owns (`__iwNotOwned`).
What is still outstanding from the developer is tracked in
`docs/player-json-loadouts-request.md`. `itemVariants[].socketCount` is `1` on
rings, cloaks and uniques; don't trust it.

Suite O pins the fitted upgrade-share formulas against **every** +N row the
embedded data prints, and pins the row counts (1,148 Smithing / 920
Tailoring) so an empty comparison cannot pass. It also checks the XP per task of
all 850 tailoring rows (v9.4.4): from Tier 22 a piece has XP of its own beside its
set share (`iwTailoringOwnXp`). Suite P drives the Hollow Night
gate through `iwHollowNightApply(state, quiet)` and restores the real date's
state, so it passes before, during and after the event. Its
`iwHollowNightGate(local, game)` is pure: test dates there, not with the
clock.

A suite assertion may be **updated only by the stage that intentionally
changes that mechanic**. Unrelated assertions must stay green.

**Suites run against the live engine, and the engine persists.**
`window.IWProfile` is a setter that saves every assignment to `iw_state_v2`,
and the plate, enchant, removal and re-tier savers write their own keys.
Before 2026-09-22 a self-check run saved fixture data:
- the retier fixture profile, and a helmet named `__retier_h` on the doll;
- fixture plans, which survived a reload.

Now every `*SelfCheck` global is wrapped by the **self-check storage guard**
(the last `<script>` in the file):
- it snapshots localStorage before the outermost call;
- it restores that snapshot exactly afterwards;
- it then redraws the Gear tab.

Suite M proves it by running the gear suite and requiring every key and the
doll to come back unchanged. A new suite is wrapped automatically, because
it is discovered by name. In memory, suites still restore their own globals.
One caveat: a harness that aborts a running script (a timed-out devtools
call) skips `finally` and leaves the guard's depth counter stuck until reload.

**The guard does not cover load-time checks.** Four IIFEs run on every page
load and briefly swap in `{skills:[…]}` stub profiles: gear band, best-in-slot,
goal loadout and task gear index. Their restore of a `null` original writes
nothing, so until 2026-09-22 every page load for a user with no import saved
a fake Combat 20 / Mining 66 profile. The toolkit then treated it as theirs:
their levels, gear gating, and "Profile: profile" in Work Orders.
- The `IWProfile` setter now refuses to persist any profile whose keys are a
  subset of `['skills']`. That covers the stubs and the empty `{}` the
  loadout buttons create; a real import always carries more.
- IWStore drops such a stored profile on load.
- Suite M asserts one is never stored.
- It is a shape rule, not a counter, on purpose. Three of the four sites have
  no `finally`, and a stuck counter would silently stop every real import
  from saving.

## Anatomy of index.html

Line numbers drift — grep the anchor instead. Ordered as they appear:

| Region | Anchor | Notes |
|---|---|---|
| Header comments | `IDLEWORLDS TOOLKIT —` | Version history **and an orientation guide to the load-bearing rules. Read it.** |
| Main CSS | `<style>` (first) | ~228 KB. Eight themes: sapphire (default), dark, light, office, emerald, ruby, topaz, pink |
| Body markup | `class="tab-bar"` | Tabs, panels, and a **duplicated bottom nav** (`class="botnav"`) |
| Embedded item data | `id="iw-embedded-items"` | **4.4 MB on ONE line.** 8,089 records (items.json of 2027-01-02) |
| Core engine | `const TIER_NAMES` → `function switchTab` | ~862 KB, the bulk of the logic |
| Woodcutting & Construction data | `WOODCUTTING & CONSTRUCTION  (v5.4)` | Wood/building names, Parts XP, Assembly bill, add-on buffs — see `constructionPartsXpForLevel` / `buildingBuffs` |
| Persistence | `IWStore — persistence` | Generic capture by element id |
| Work Order | `WORK ORDER CALCULATOR MODULE` | |
| Village Add-ons | `VILLAGE ADD-ONS  (v5.4)` | Own IIFE, isolated from the gnModule doll/set-bonus system; feeds `iwSkillLevels()` |
| Housing Planner | `HOUSING PLANNER  (v6.6` | Engine (`window.iwHousingPlan`), tab IIFE and suite S in one script, just before the regression suites |
| Belt Planner | `BELT PLANNER  (v7.9` | Engine (`window.iwBeltPlan`), tab IIFE and suite AD in one script, right after the Housing Planner script |
| Runecrafting | `assets/rune-planner.js` | v9.6: engine, tab and suite AK in one file, beside `toolkit-ui.js` and `world.js` |
| Raid Guides | `RAID GUIDES  (v7.1` | Guide data (`window.IW_RAID_GUIDES`), renderer and suite V, right after the Housing Planner script; loot comes from `IW_RAID_DROP_SOURCES` |
| Regression suites | `AUGUST 2026 REGRESSION` | Stages A–G plus later audit suites, including Stage H (Woodcutting & Construction) |

Engine landmarks, in order: game-data constants (`const TIER_NAMES`) →
Woodcutting & Construction data (`const WOOD_NAMES` through
`villageAddonSlots`, v5.4) → app state and the daily-XP rotation (`const
appState`) → `calculate()` (the Calculator) → `generateSkillPlan()` (the
Planner) → **the gear system** (`const SLOT_META` through
`renderTaskGearAdvisor`, ~8,000 lines and by far the largest surface) → item
database, search and tooltips (`function buildItemDatabase`) → `function
switchTab` → Work Order module → **Village Add-ons module** (v5.4, its own
IIFE) → regression suites A–H.

Sidebar order (Curtis, 2026-12-31; pinned by
`tests/skill-tools-navigation.test.js`): Start · Progress · World Atlas · Calculator ·
Leveling Planner · **Skill Tools** (Construction Planner, Jewelry Calc, Housing
Planner, Belt Planner, Runecrafting) · **Gear** (Gear Tool, Build Lab) · Work Orders · Raids ·
Items. Settings sits in the top bar. The two in bold are dropdowns
(`.skill-tools-nav`), drawn as boxes so they never read as tools. They start open
(Curtis, 2027-01-02); only the viewer's click closes one, and `iwNavClosedV1` keeps that.
`switchTab` lights whichever one holds the tab, so a new child needs no list.

## Non-negotiable rules

These are stated by the file about itself, in the header comment. They have
each been paid for.

1. **One normaliser.** `buildItemDatabase()`. Online and offline records share
   the API's shape deliberately. A second normaliser is precisely how the two
   drift apart in silence.
2. **Absent is not zero.** A stat that does not apply must be `undefined`,
   never `0`. The card renderer hides absent stats but prints real zeroes, so
   `""` must not be coerced through `Number()`. Empty fields are stripped from
   the embedded payload and that contract is what makes it safe.
3. **The embedded JSON tag is read in exactly ONE place** — `iwEmbeddedItems()`.
   Every other consumer goes through it.
4. **`ITEM_DB` is a frozen back-compatibility VIEW, not the data.** Twelve
   subsystems read it directly and most **fail SILENTLY** — returning empty
   rather than throwing — if a field goes missing. New code should read
   `IDB_STATE.items` instead.
5. **Declaration order is load-bearing.** `_IW_EMBEDDED_CACHE` sits above
   `ITEM_DB` to satisfy the TDZ, not for style.

## Traps

**+N metal gear and Warded Shields: the columns are not the card.** Their feed
columns leave out the upgrade's share of the set bonus, which the effect text
includes. The engine adds that share itself, so never "fix" the item data: it
would count twice. Only `iwTipRender` reads the text (`iwUpgradeTextStats`).

**A typed combat level below the character's own plans a lower character**
(v9.5, `iwPlansLowerLevel`): any-skill and profession gear then stop at the
typed level. At or above their own, real skill levels count as before.

**SSF is another character on the same account.** The game client asks for it
with the header `x-idleworlds-league: ssf` (read off the client, 2027-01-01), so
opening `/api/player` most likely gives the Standard one. Start's steps copy
the response from the game's own request. **Not tried on a real SSF account.**

**A dropped field in `ITEM_DB` is invisible, not broken.** This is what v5.3.1
fixed: `itemFind`, `goldFind`, `warfare`, `hp` and `extraStats` were present on
the normalized records and silently dropped crossing into the view. Tooltips
render a stat row only when the field is defined, so 309 items simply never
showed an Item Find row — directly under an effect line that named it. Scoring
was unaffected because `iwItemStats` re-scrapes those numbers out of the
description text, which is exactly why it stayed invisible for so long. When a
stat "doesn't show up", suspect the view before the renderer.

**Two stylesheet families; exactly one is live (Ashen Iron rewrite, from
2026-09-22).** Every `<style>` / stylesheet `<link>` carries
`data-iw-sheet="legacy"` or `"ashen"`. The switch at the very end of `<head>`
parks the inactive family under `media="not all"` before first paint. It
uses `media`, **not** `disabled`: a `<link>` that is disabled before it loads
is never fetched, so its rules are invisible to suite L, and a live switch
back loads it late. `<html data-skin="ashen">`
selects the new native UI and is independent of `data-theme`. **Ashen is
the default since 2026-09-22.** Only an explicit `iw_skin_v1 === 'legacy'`
gives the classic page, which means someone turned off Settings → Developer →
"Ashen Iron UI" (key `ashenSkin`, `def: true`). Absent or unknown means Ashen,
pre-paint, so a first visit never flashes the classic look. Suite L pins the
registry default to the pre-paint default. The legacy sheets and the 8 themes
stay until the cutover pass deletes them. Spec and phase plan:
`docs/superpowers/specs/2026-09-22-ashen-iron-native-ui-design.md`.

- A new stylesheet must be tagged, or suite L fails. `data-iw-sheet="shared"`
  (v8.2, `assets/toolkit-ui.css`) stays live under both skins, so it may use
  only tokens both define.
- The legacy CSS carries **behaviour**: tab panes, dropdowns, dev-only rows
  and expert mode are shown or hidden by CSS. The Ashen sheet's
  BEHAVIOUR PARITY block mirrors those rules. Suite L checks it textually,
  and also by rendered state under both families.
- A later Ashen rule that sets `display` on a parity element beats the block
  by source order. That is how the bottom nav first showed on desktop.
- Inline `var(--legacy-token)` styles are covered by the Ashen sheet's legacy
  token bridge until they are migrated.
- Hiding is not only `display`. `#iw-tip` (the global item tooltip),
  the sprite layers and the menus hide with `opacity: 0` /
  `visibility: hidden`. Suite L pins those rules too. Before that check
  existed, the tooltip sat as a visible block at the foot of every Ashen
  page.

**Icon loading was rewritten from a GitHub-hosted atlas to same-origin,
demand-loaded chunks (2026-09-01, `publish-icon-split.yml` CI, merged into
`index.html` alongside the v5.4 Woodcutting & Construction work).** The old
`IW_GEAR_SPRITES` / `IW_ITEM_SPRITES` IIFEs — hand-pinned
`GEAR_ASSET_VERSION` / `ITEM_ASSET_VERSION` strings, fetches from
`raw.githubusercontent.com` — are **gone from `index.html` entirely**. Any
note (including in old commit messages or stale docs) about bumping those
version strings no longer applies to anything; there is nothing left in this
file to bump.

In their place: `index.html` loads `./assets/icon-sprites-v2.js` (a UMD
module, `window.IWIconSpritesV2`), which is `.install()`ed against
`./assets/icons/v2/icon-manifest.<hash>.json` right where the old IIFEs used
to sit — search `ICON CHUNKS v2` in the header comment region. That install
call sets `window.IW_GEAR_SPRITES` / `window.IW_ITEM_SPRITES`, and
`index.html` just reads them (`var IW_GEAR_SPRITES = window.IW_GEAR_SPRITES;`)
— the two globals still exist and every existing call site
(`IW_GEAR_SPRITES.markup(...)`, `.hydrate(...)`, `.splitItemName(...)`, etc.)
is unchanged. The manifest and every PNG chunk filename carries a content
hash (`icon-manifest.b9aa386e5137.json`, `weapon.5dc16a6236f1.png`, …), so
each one is immutable and self-versioning — there is no cache-pin string to
maintain by hand any more, and no bookkeeping-drift trap either. Chunks
demand-load via `IntersectionObserver` as icons approach the viewport
(`rootMargin: '300px 0px'`), decoded once and cached per session.

The legacy `gear_icons_atlas.png` / `gear_icons_manifest.json`/`.csv` and
`item_icons_atlas.png` / `item_icons_index.csv`/`item_icons_cells.csv` files
remain in the repo as the deterministic **build source** for the chunks
(`python tools/build_icon_chunks.py` regenerates `assets/icons/v2/*` from
them) and as a rollback path — `index.html` itself no longer reads any of
them at runtime. Validate a chunk rebuild with
`python tools/verify_icon_migration.py`, `node --test tests/icon-sprites-v2.test.js`,
and `node tools/check-inline-scripts.js index.html`.

**Adding new art means editing the legacy source, then rebuilding.** Paint the
128 px cells into `item_icons_atlas.png` (or the gear atlas), add the matching
rows to the two CSVs, run `build_icon_chunks.py`, and **re-pin `manifestUrl` in
`index.html` to the new manifest hash it prints** — the rebuild renames every
chunk, so an un-repinned `index.html` 404s the manifest and every icon falls
back to its emoji. `verify_icon_migration.py` catches exactly that. The rebuild
is byte-reproducible for a given Pillow, but a Pillow upgrade re-encodes every
chunk (same pixels, new hashes); that is expected, not a content change.

**Items without art borrow a picture** (v9.4; `borrow_art` in
`tools/build_icon_chunks.py`, following the game client's own fallback). The
manifest's `borrowed` lists them, so "Items needing art" still shows them; real
art in the atlas wins on the next rebuild.

**The game publishes its art** (since patch .984): items.json gives each item an `icon_url`, and
`/art-manifest.json` lists every file with its sha1. `python tools/import_game_art.py` fetches the
pictures we have nothing for (22 on 2027-01-02, for about 2,600 rows), checks each sha1 and writes
`game_artwork_manifest.json` and `assets/item-expansions/game-art/`. Then rebuild the chunks. It skips
a picture the game lends from an item we already have. 439 items have no picture in the game either.

**A staging push must keep the old manifest file**: the rebuild deletes it, and the public
`index.html` still asks for it until promotion. The rebuild needs exactly one
`icon-manifest.*.json` in `assets/icons/v2`, and `index2.html` must be rebuilt in
the same push, or it asks for a manifest that is gone.

Bump the pin in the same change as any atlas/manifest replacement anyway: it is
the only human-readable record of which art `index.html` expects, and it is
what would make a future move to a real long-cache CDN safe. Atlas PNG and
manifest must always be replaced together.

**The Daily XP Boost has no computed rotation.** As of 2026-09 the game draws
**3 skills at random each day** (of 10; of 11 since Runecrafting joined on 2027-01-01) (no repeat from either of the previous
2 days). There is no rotation, no anchor date and nothing to compute — v5.5
deleted `DAILY_BONUS_CONFIG.rotation` and `referenceDateUTC`, and reintroducing
either is a regression, not a fallback. Since v7.7, a fresh profile import's
`xpBonuses.skills.<k>.daily` is an offline answer for that import's game day,
stored in `iwDailyBoostV1` with `source:'profile'`. A known empty profile set
means "No daily boost today", not `isUnknown`, and survives a cache reload.
A same-day profile answer takes precedence over the wiki; IWStore replay
does not refresh it. The wiki still supplies the live fallback.
`serverDayString()` owns the noon-ET boundary and expires the one-day cache.
When there is no live and no same-day cached answer,
`getActiveDailyBonus()` returns an **empty** skill set flagged `isUnknown` and
the panel says "unavailable" — it must never guess. A wrong guess
applies +20% to skills that have no boost and withholds it from ones that do,
and every XP-per-hour and time-to-level figure on the page silently inherits
that while still looking plausible.

**Same-origin is a hard requirement for live data.** Profile import hits
`/api/player-profile` same-origin. `items.json` tries same-origin `/items.json`
first, then absolute. v5.3 exists *because* the absolute origin returns 200 with
**no `Access-Control-Allow-Origin` header** — so every browser discarded the
response and the toolkit silently ran on the embedded snapshot forever. A
data-loading change that "works" on a static host has not been tested. The
daily-XP-boost scraper falls back through `r.jina.ai` and `allorigins.win`
readers; failure there is soft by design, but "soft" now means the same-day
cache or an explicit "unavailable" — see the Daily XP Boost note above.

**The feed is not better than the embedded list everywhere.** Since 2026-12-31
`idbParseApiPayload()` runs `iwKeepCorrections()`: where the feed leaves
sockets or a source blank or "Unknown", our embedded value stays (six socket
counts, retired camps and caches, the archived Hollow Scroll). A stated value
always wins. Tailoring +N rows carry base stats in the feed's columns, so
`iwReadTailoringUpgradeText()` reads the real ones from the effect text. After
any change here, run the suites twice: once as usual, once with the real feed
served at `/items.json`. The live host still answers 404 there; the pass-through
is set up outside this repo.

**One import must equal one repaint.** `applyProfile()` dispatches synthetic
`change` events on housing-tier / race-select / combat-level, and `schedule()`
is bound to `change` on exactly those controls. Before v5.3 this re-entered the
repaint scheduler once per field and rebuilt the character panel 6–8 times,
re-animating every meter from 0% — the visible "stutter". `schedule()` is now
purely trailing and `applyProfile()` holds a re-entrancy guard. Do not add a
field write to `applyProfile()` outside that guard.

**Set bonuses are properties of a whole loadout.** Patching one set family at a
time can recommend mutually impossible slot combinations. The classic 6-piece,
Conqueror/Elementbound/Juggernaut and tailoring-set optimisers are deliberately
one shared system — see `FINAL OPTIMIZER CORRECTION`.

**Two paths choose a cloak** — `resolveCloakSlot()` for the tier cards and
`iwBestInSlot()` for the goal loadout. Self-check 19 asserts they agree. Read
the block beside `SLOT_META` before changing either.

**Anything written inline with `important` priority beats every stylesheet
rule.** The sprite services write `background-image`/`-position`/`-size`
inline on their host elements.

## Persistence

`localStorage` keys: `iw_state_v2` · `iw_theme_v1` · `iwSocketPlanV1` ·
`iwPlatePlanV1` · `iwEnchantPlanV1` · `iwEnhancementRemovalPlanV1` ·
`iwReTierSettingV1` · `iwShoppingOwned` · `iwShoppingGear` ·
`iwCollapseSkills` · `iw_gem_alltiers_v1` · `iwVisitedTool` ·
`iw_gear_expanders_v1` · `iwVillageAddonsV1` · `iwDailyBoostV1` · `iw_skin_v1` ·
`iwHollowThemeOffV1` (v6.3: the viewer turned the Hollow Night theme off with
the header button) · `iwPlayerLoadoutsV1` (v6.4: loadouts imported from
player.json or saved from the Gear doll, plus the profile seed built from it) ·
`iwHousingPlanV1` (v6.6: the Housing Planner's goal, prices, options and its
player.json summary) ·
`iwBeltPlanV1` (v7.9: the Belt Planner's two working belts, the saved belt each
is compared with, and its tool inputs) ·
`iwBuildLabV1` (v8.2: the Build Lab's two builds, saved builds and view options) ·
`iwRunePlanV1` (v9.6: the Runecrafting route and typed numbers) ·
`iwProgressV1` (v9.0: import snapshots and goals per character) · `iwWorldSeenV1`
(v9.0: the last version whose "What's new" was opened) · `iwNavClosedV1` (the ids of the
sidebar group menus the viewer collapsed).

Two rules govern `IWStore`: **capture is generic** (every `<input>`/`<select>`
carrying an id is snapshotted by id, so new controls persist automatically),
and **restore replays the app's own paths** — never write engine state
directly, set a value and dispatch the event the user would have caused.

## Deploying

The site is a Cloudflare **Workers** static-assets deploy whose assets
directory is the **repo root** — so by default Wrangler uploads the entire
checkout, `.git` included. `.assetsignore` at the root is the only thing
stopping that; it uses `.gitignore` syntax and Wrangler skips every match.

Two rules:

1. **Anything the site must serve has to survive `.assetsignore`.** Add a new
   runtime asset and check it is not swept up by one of the directory
   exclusions (`tools/`, `docs/`, `assets/zone-headers/`, …). A file that is
   in git but excluded here 404s on the live site and nowhere else.
2. **`.git/` must never be uploaded**, at any size. Beyond the 25 MiB
   per-file limit it broke on 2026-09-06 (a 334 MiB pack), uploading it
   publishes the whole history as fetchable objects on the public site.

Per-file limit is a hard **25 MiB** and is not raisable; the answer for
anything bigger is R2. Current upload after exclusions: ~54 files, well
inside the limits.

`index2.html` (staging, see Commits) deploys like `index.html`: it is not in
`.assetsignore`, and `_headers` gives both `Cache-Control: no-cache`, so a
re-push shows up on the next load.

## Repo contents

- `index.html` — **the working file**, v9.8.1 (public since 2027-01-02).
  v9.8.1 opens the sidebar groups by default and remembers the ones a viewer closes.
  v9.8 catches up with game patches .984 to .994: double potion XP, 2.5 × rune XP, belt sockets,
  turn-ins, and the game's own pictures (suites AA, AK, R and S).
  v9.7 makes Runecrafting a full 11th skill outside its tab: lists, buildings, scrolls and
  gloves, Rekindle in the Raids tab, and a new item embed (suites A, H, V, AA and AK).
  v9.6 adds the Runecrafting planner (suite AK).
  v9.5.1 catches up with game patches .971 to .977: Parts of 3 logs, the Guild
  Workshop, new top-zone drops (suites AF, AI, H and S).
  v9.5 adds best sets from owned gear, enchant and plate tiers, and tooltips that
  show upgrades (suite AG).
  v9.4 adds every gear stat the wiki lists, and Gear Score (suite AJ).
  v9.3 counts the belt's Bonus Craft in every crafting tool (suite AI). v9.2 puts
  both imports side by side on Start (suite S). v9.1 adds Item Find odds to
  the Atlas, item tooltips, favourites, a side armoury and level-following
  builds to the Build Lab. v9.0 is the world
  edition (suite AH), the Build Lab (suite AG) and the sidebar with dropdowns. v8.0 catches up with the patches of 2026-11-12 to 2026-12-16:
  new item data, % ATK, Elemental sets, camps, Supercharge, Thessaly Hard
  (suite AE). v7.9
  adds the Belt Planner in Skill Tools, filled from the profile's
  `beltShowcase` (suite AD). v7.8 lists every
  wiki drop chance on item cards and tooltips, gems by 1 in (100 × tier)
  (suite AC). v7.7 imports the profile's
  `xpBonuses` into multiple Skill Boost chips and the server/ZC/team/flats,
  potion and daily controls on a fresh import, with
  housing-independent flat XP and a game breakdown row (suite AB). v7.6
  re-embeds the 2026-11-10 items.json, where smithed chests and leggings have
  2 sockets, and stops tier-named uniques reading as metal (suite AA). v7.5 adds
  the server-wide 2x Gather boost row to Your bonuses (suite Z). v7.4
  makes gathering XP follow the base level (11-03.212), rounds the XP curve
  like the game, adds the Guild Hall XP bonus and re-embeds the 2026-11-09
  items.json (suites W, X and Y). v7.3 rebuilt
  the Raids tab as a glance view (stat tiles, role tiles that light up each
  raider's abilities, an icon timeline, a boss-damage chart). v7.2 chose each
  boss's recommended roster with `tools/raid-sim` and took enrage starts,
  raid-wide hits and poison ticks from the game's own raid table; Skarth is
  open. v7.1 added the top-level Raids tab and Ashmaw Hard's items from
  items.json (suite V). v6.9 made every craft a 10-second action.
  v6.7.1 gave the Work Order tab a gold per day by 2x Gather chart, 0-600%,
  with its own dials and per-type toggle chips, and an order-type filter.
  v6.6 added the Housing Planner in Skill Tools: Work Orders and
  salvaging to pay for a house, levels and gear upgrades on the way; suite
  S. v6.5 added the Work Order Board: Plate, Woodcutting and Construction
  orders; crafting-time order pricing; T23+ tier levels; T21+ Smithing set
  ATK/DEF; v6.5.1 stopped Bonus Enhance copying plates.
  Woodcutting and Construction orders have no `items.json` value: they are
  derived (Mining's value; the patch-note time rule) and marked (est.), and
  the Work Order self-check pins them to the in-game board at T19 and the
  published T20. v6.4 added slot and stat filters, player.json loadouts and
  the back-to-game button. v6.3 added the October game patches and Hollow
  Night, whose theme shows Oct 15–31 (the event launched a week early); see
  the HOLLOW NIGHT script.
- `index2.html` — **the staging copy** (since 2026-10-15): `index.html` plus a
  noindex staging header, pushed for live testing before promotion. Never
  hand-edit it; see Commits. The name was used before for a stale v5.2
  near-duplicate, retired 2026-09-06, and is unrelated to this.
- `IdleWorlds_Toolkit_v4_8.html` — v4.8 fallback build. Still fetches the
  legacy atlases, but from `raw.githubusercontent.com/…/main/`, **not** from
  the deploy origin — which is why `.assetsignore` can keep them off the
  site without breaking it.
- `gear_icons_atlas.png` + `gear_icons_manifest.json`/`.csv` — 1280×19584,
  10×153 grid, 128 px cells (64 px logical at 2×), 1146 icons, manifest v7.
  **Legacy build source only** since the 2026-09-01 icon-split — `index.html`
  no longer fetches these at runtime; see the icon-loading note above.
- `item_icons_atlas.png` + `item_icons_index.csv`/`item_icons_cells.csv` —
  1280×6144; 1269 index rows over 477 shared cells. Same legacy-build-source
  status as the gear atlas above. Both CSVs are **CRLF** — keep it that way or
  a small addition reads as a whole-file diff.
- `construction_icon_manifest.json` — provenance for the 102 v5.4 Woodcutting
  & Construction icons (34 timber, 34 Building Parts, 34 buildings) added to
  the item atlas on 2026-09-04: source filename, pixel size and sha256 per
  item. The art pack itself is ~390 MB of 1.5k-square PNGs and is **not in
  this repo** — it lives at `Desktop/idleWorlds-art-source/construction-2026-09-04/`.
  `tools/import_construction_icons.py <art-pack-dir>` folds it in (idempotent;
  alpha-trim → fit 112×112 → centre on a transparent 128×128 cell).
- `assets/icon-sprites-v2.js` + `assets/icons/v2/*` — the runtime icon
  system `index.html` actually loads now: a UMD loader plus content-hashed,
  demand-loaded manifest/PNG chunks. Rebuilt from the legacy atlases by
  `tools/build_icon_chunks.py`.
- `Skillsim/index.html` — separate developer balance tool
- `README.txt` — describes the current `assets/icon-sprites-v2.js` runtime
  and its build/validate commands. Rewritten 2026-09-01 in the same pass as
  the icon split; the old "stale — claims 10×150, 1280×19200, 1118 icons"
  problem this note used to flag no longer applies (that text is gone).

`CHANGELOG.md` is referenced by the header comment as holding the relocated
~123 KB release history. **It has never been committed to this repo, on any
branch.** Do not cite it as a source.

## Verification discipline

- Say which kind of verification you did. "Parses and I read the code" is not
  "I loaded it in a browser". No session can verify live; only Curtis can.
- **A check reporting zero is broken, not passing.** The self-check suites
  return an empty array on success — confirm you are distinguishing "empty
  result" from "function missing", which the runner skips silently via
  `typeof pair[1] !== 'function'`.
- Break a new check on purpose and confirm it fails before trusting it.
- The embedded item payload is one 4.3 MB line. Never print it, and be careful
  with greps that could match inside it.

## Never patch `index.html` by rewriting the whole file

**Paid for on 2026-09-04: a Python read-modify-write truncated `index.html` to
0 bytes.** Use a surgical editor (the Claude Code Edit tool, or `sed -i`) that
replaces a matched span. If a script must rewrite the file, it MUST serialise
to memory and then `os.replace()` a temp file into place — that is what
`tools/atomic_write.py` exists for, and it is the **only** sanctioned way for a
tool here to overwrite anything.

Three gates now enforce this. They are not advice; two of them run whether you
remember them or not.

| # | Gate | Fires | What it does |
|---|---|---|---|
| 1 | `tools/atomic_write.py` | when a tool writes | `replace_atomically()` — the corruption never happens |
| 2 | `tools/guard_working_files.py`, wired to hooks in `.claude/settings.json` | **every** Bash/Write/Edit call, and at session start | tripwire + rolling backup: damage becomes a blocking error on the very next tool call, with a known-good snapshot named in the message |
| 3 | `tests/test_no_unsafe_writes.py` | `python -m unittest discover -s tests` | AST scan of `tools/` and `tests/` — the pattern cannot be reintroduced |

Recovery, when gate 2 trips:

```bash
python tools/guard_working_files.py --restore
```

Snapshots live in `.claude/backups/` (gitignored, last 8 per file). Gate 2
costs ~75 ms per tool call and skips the byte-level check entirely when
`(size, mtime)` say nothing moved. `--self-test` breaks all 12 of its own
checks on purpose; run it if you change one.

Two things combined to cause the original loss, and each is invisible on its own:

1. `Path.write_text()` / `open(path, 'w')` **truncates the target the instant
   it returns** — before the encoder has looked at a single byte. So *any*
   exception during encode or write leaves 0 bytes where the file was. It is
   not a transaction and there is no rollback.
2. **`'🏛'` means different things to Python and to JavaScript.** JS
   folds the surrogate pair into 🏛. Python keeps two lone surrogates, which
   `str` permits and UTF-8 cannot encode — `UnicodeEncodeError: surrogates not
   allowed`, raised *after* step 1 truncated the file. Writing a JS escape
   sequence inside a Python string literal is the trap. `index.html` already
   holds 219 literal astral emoji, so just type the character.

3. **A trailing `# comment` on a one-line Python statement swallows the rest of
   it.** These tools pack whole statements into 140 characters; appending a
   marker to `...write_bytes(ad); runtime['audit_path']=an` silently dropped
   the assignment and shipped a manifest with no `audit_path`. Put the comment
   on the line *above* — gate 3 accepts the marker there for exactly this reason.

Also: `Path.read_text()` with **no** `encoding=` uses the locale codec — cp1252
on Windows, which cannot decode this file at all. Every tool here now passes
`encoding='utf-8'` explicitly, and gate 3 fails if a new one does not, so
`PYTHONUTF8=1` is **no longer needed** for anything in this repo. Older notes
telling you to prefix commands with it are stale.

**A fourth trap, outside the repo's control:** backslash escapes in a script
delivered through a shell heredoc are **not** reliable — `'\\uD83C'` written in
a quoted `<<'EOF'` heredoc arrived on disk as `'\uD83C'` (confirmed with
`od -c`), which is what produced the lone surrogates in the first place. Do not
put `\u`, `\r\n` or `\t` escapes in heredoc-delivered Python. Use a real editor
tool, or build the characters with `chr()`.
