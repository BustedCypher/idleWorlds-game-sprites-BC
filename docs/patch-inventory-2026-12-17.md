# Patch inventory: 2026-11-12 to 2026-12-16 (toolkit v8.0)

Sources, all read on 2026-12-16/17: the patch notes page, the wiki, `items.json`
(generated 2026-12-16T23:49), and the game client's own recipe table and formulas.
The toolkit's recipe XP and level requirements were compared with the client's
recipe table row by row, not only with the notes.

## Items

`items.json` grew from 7,313 to 7,714 embedded rows (7,713 live + the archived
Hollow Scroll): 401 new rows.

| Group | What |
|---|---|
| Camps and Outposts | Scholar's, Fortunate and Bountiful, every tier |
| XP scrolls | Tailoring, Woodcutting, Construction; ten Frost Scrolls; Hunter's Scroll |
| Arcane caches | Frostbound, every tier |
| Raidforged and Reforged sets | Infernoforged and Tempestforged added |
| Raid drops | Tempest-Warden's Gauntlets, Stormbound Greaves, Stormheart Band, Tempered Cinder Core, Tempered Storm Core |
| Frostlight event | Snowflake, Snowball, Silver Sleigh Bell, Frostlight Mantle, Snowglobe Pendant |
| Other gear | Copper Staff and Wand, Artisan's Belt, Warrior's Belt, Lumberjack's Grips, Slagborn Pilferers, Hoardseeker's Sigil |
| Materials | Safety Pin, Warbound, Geode and Arcane Fragments |

Renamed: all 34 "Silkbind Thread" items are now "Silkbind Spool".

Stats changed on 29 drops: Duskstrand Visor, Signet and Vestment; Herald's
Sabatons and Torc; Wastewalker Cuirass and Glaive; Slagborn Greatblade,
Warplate, Helm, Greaves and Striders; Skyrime Cowl and Legplates; Overlord's
Pauldrons; Citadel Greaves; Sovereign's Mark; Timeworn Bracers; Eternal Edge;
Ancient Circlet; Crucible Plate; Ironclad Bulwark; Crown of the Unbroken;
Warplate of Embers; Tyrant's Molten Edge; Thessaly's Storm Grips, Stormstriders
and Tempest Lance; Coronet of the Rime Court. (The per-item numbers are in the
new item data.)

## Applied to the calculator

| System | Change |
|---|---|
| Spellcrafting XP | Full curve; the 20% cut and the catch-up bonus are gone |
| Reinforcement Plates | A chest's XP (T21: 27,864, was 8,359). Patched on 2026-09-07 and missed until now |
| Prospecting XP | Steps every 4 levels at every level, though tiers unlock every 2 past Tier 22 |
| XP bonuses | Server Supercharge +25%, Scholar's Camp +10%, belt XP from the profile |
| 2x Gather | Holding the zone +10 and the worn belt's own 2x Gather (both were missing), Bountiful Camp +20 |
| XP per task | The worn belt's XP per task is added on import |
| Construction | Build Camp is an action (100 logs + 50 ore; T21: 3,840 XP) |
| Second-skill gate | 5 levels lower from level 81 (was 4); enchants need Gathering from level 89 |
| Tier 21+ gear levels | 71, 73, ... 97. The toolkit counted 4 levels a tier here, not 2 |
| Work orders | Alchemy orders pay 1.61x gold |
| Prospecting salvage | Doubled, 4 x tier |
| Gear tab | % ATK replaces crit (shown, not scored); Elemental Resist sets and Titanium's +20; Thessaly's Tempest; the new raidforged sets; Raidforged sockets |
| Item cards | Hard raid loot rows, "for this exact piece" odds, two-part drop lines |
| Belt Planner | % ATK charms, Belt Mastery, Miners' Mining XP, Echo x1.2, Bulwark x1.5, several families at once, Bonus Craft in every craft, all Reweave prices up to Mythic |
| Raids | New Thessaly Hard guide; Skarth 70,000 HP; Ashmaw Hard 740 and 210; small-group HP; rosters chosen again |

## Not modelled

These change the game but no figure the toolkit shows, or the number is not public.

- Rare hunts, the Lost Hoard, Realmcall, the Arena, Exploration, the Daily Dungeon and gift lists.
- World boss fights (XP x3, and +5% in place of the zone bonus).
- Fortunate Camp and server Item Find; Steal (capped at 1%).
- Guild Workshop's Bonus Craft and Enhance (+1% a level): type it into the bonus fields.
- The vote blessing and code XP bonuses.
- Reforge recipes as Calculator actions, and Outposts (5x a camp's materials and XP).
- The belt's 2x Gather in the Housing Planner's income.
- Silkbind Spool and Aegis Core find rates, which are still unpublished.
- UI, chat, mail, market and bug-fix patches.
