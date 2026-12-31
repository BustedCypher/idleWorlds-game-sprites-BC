# IdleWorlds Toolkit v8.1

Reviewed [game patches through .970](https://idleworlds.com/patch-notes), the
[31 December item export](https://idleworlds.com/items.json), the
[Runic Cache guide](https://idleworlds.com/wiki/runic-caches) and the
[cache gear tables](https://idleworlds.com/wiki/cache-gear).

## What changed

| Area | Behaviour to check |
| --- | --- |
| Construction | Each Part takes two logs and one ore. At effective level 70, Tier 18 pays 1,354 XP and Copper pays 1,286. Salvaging a Part gives three times its tier. |
| Assembly | The original raw bill stays fixed. Bonus Build discounts only the extra raw costs shifted out of Parts. At 0%, Tier 20 costs 332,760 raw materials across all tiers. |
| Work Orders | A Tier 20 batch of 20 potions pays 9,207 base gold. The estimate for 50 Parts is 23,018. Apply Gold Find after the board multiplier. |
| Housing | Automatic Gold Find compares eligible worn, saved and inventory gear. A profile alone has limited gear data. The four Bonus Craft overrides apply separately to their skills. |
| Spellcrafting | Mana XP follows the unlocked base level. Runic Cache grades use cumulative probabilities. At 400% Item Find the distribution is 40% Normal, 35% Fine, 23% Lucky and 2% Radiant. |
| Gear | Includes 106 cache rewards, high-tier balance changes, signed bonuses, helmet enchant caps and gem changes. Gold Find cloaks from Tier 24 onward are retained for imports. Enchanted Belt comparisons extend to level 100. |

## Catalogue reconciliation

The offline data starts with the 16 December snapshot. The 31 December export
was readable in the browser, but a direct file download into the working tree
was unavailable. The patch adds 334 records.

| New records | Count |
| --- | ---: |
| Runic Caches with four grades and a Legacy entry for every tier | 170 |
| Cache equipment | 106 |
| Enchanted Belt levels 51–100 | 50 |
| Grimsby's Light Fingers and Abyssal Snorkel | 2 |
| Dust, Vellum, Runestone, a cosmetic token and two unreleased materials | 6 |

The 8,047 current IDs matched the export by category count and checksum.
The extra archived Hollow Scroll brings the total to 8,048. Field comparisons
also matched ATK, DEF, HP, XP per task, double gather, Gold Find, Item Find,
requirements, tiers, turn-in gold, crafting levels and skill bonus values.
The socket column differs intentionally. The two rods, Harvester's Gauntlets,
Seeker's Treads and Seeker's Cowl use their documented sockets, and Pinnacle
Cuisses have the socket from the patch notes. Prices, descriptions and every
secondary effect have not been independently compared across the entire feed.

## Limits and verification

- Bonus percentages are expected yields. The Construction planner rounds up
  each shifted input and each tier's expected Parts actions. The server's
  fractional rounding has not been confirmed.
- Work Orders uses the board's full XP and eligible count for partial credit.
  Housing projects production XP only. Wood and Parts order payouts are
  estimates because the export has no direct values for them.
- Re-import older player exports to include bag gear in turn-in comparisons.
  The profile summary alone cannot reconstruct the bag.
- New artwork remains on the existing artwork worklist. The item database
  and planners use the existing fallback for missing sprites.
- Run the built-in engine checks, including the December 31 regression suite,
  alongside the Node and Python tests. Check a live player import and
  same-origin feed before publishing.
