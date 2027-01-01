const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const api = require('../assets/icon-sprites-v2.js');
const root = path.resolve(__dirname, '..');
const sets = ['cinderforged', 'stormforged', 'hollowforged', 'anchorforged'];
const slots = ['blade', 'bulwark', 'helm', 'breastplate', 'gauntlets', 'greaves', 'sabatons'];
const other = ['welcome_back_xp_potion', 'premium_token', 'hollow_candy', 'hollow_scroll'];
const expected = new Set([...sets.flatMap(set => slots.map(slot => set+'_'+slot)), ...other]);
function shipped() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const manifestPath = html.match(/manifestUrl:\s*'\.\/([^']+)'/)[1];
  const manifest = JSON.parse(fs.readFileSync(path.join(root, manifestPath), 'utf8'));
  return {html, manifest, manifestPath, resolver:api.createResolver(manifest)};
}
test('32 new icons resolve through five separate expansion atlases', () => {
  const {resolver, manifest, manifestPath} = shipped();
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const items = JSON.parse(html.match(/<script[^>]*id="iw-embedded-items"[^>]*>([\s\S]*?)<\/script>/)[1]).items;
  const groups = new Set();
  for (const id of expected) {
    const item = items.find(item => item.item_id === id);
    assert.ok(item, id);
    const cell = item.category === 'Equipment' ? resolver.gear(item.name).base : resolver.item(id);
    assert.ok(cell, 'missing art: '+id);
    assert.match(cell[0], /^(raidforged:|expansion:)/);
    groups.add(cell[0]);
    assert.ok(fs.existsSync(path.resolve(root, path.dirname(manifestPath), manifest.chunks[cell[0]].path)));
  }
  assert.equal(groups.size, 5);
});
test('expansion manifests cover every item and verify atlas and sprite hashes', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'raidforged_artwork_manifest.json'), 'utf8'));
  assert.deepEqual(new Set(manifest.items.map(item => item.item_id)), expected);
  const shared = JSON.parse(fs.readFileSync(path.join(root, 'gear_icons_manifest.json'), 'utf8'));
  const index = fs.readFileSync(path.join(root, 'item_icons_index.csv'), 'utf8');
  for (const item of manifest.items) {
    assert.ok(!shared.icons.some(icon => icon.name === item.name));
    assert.ok(!index.includes(item.item_id+','));
    const bytes = fs.readFileSync(path.join(root, item.path));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), item.sha256_png);
  }
  for (const [key, atlas] of Object.entries(manifest.atlases)) {
    const bytes = fs.readFileSync(path.join(root, atlas.path));
    assert.ok(bytes.length < 25*1024*1024, key);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), atlas.sha256_png);
    const index = JSON.parse(fs.readFileSync(path.join(root, manifest.indexes[key]), 'utf8'));
    assert.equal(index.items.length, key.startsWith('raidforged:') ? 7 : 4);
    assert.equal(index.atlas.path, atlas.path);
  }
});
// Warded Shields, Aegis Cores and special zone drops share artwork by family.
const zoneUnique = row => /^(Rare zone drop: .*possible pieces|Ultra-rare zone drop)/.test(row.acquisition_summary || '') &&
  /\(Zone (2[3-9]|3[0-4])\)|in Zone (2[3-9]|3[0-4]) /.test(row.acquisition_summary);
// Patch-specific exceptions. Keep this independent of the resolver so losing
// an existing sprite still fails the test. Expand complete families below.
const NEW_WITHOUT_ART = [
  'abyssal_snorkel', 'aether_cracked_ring', 'alchemists_signet', 'alembic_pendant',
  'artificers_pendant', 'artisan_belt', 'bandits_false_bottom_buckler', 'becalmed_mantle',
  'blank_vellum', 'bleached_wastewalker_loop', 'bloodvine_pendant', 'bottled_revenant',
  'brewmasters_mitts', 'bristleback_cloak', 'broken_warlord_seal', 'builders_signet',
  'builders_spare_band', 'cache_title_token_rune_touched', 'chasm_dug_treads', 'choker_of_the_fallen_king',
  'cinderstride_sabatons', 'cold_calderan_lantern', 'cold_phoenix_ash', 'colossus_shell',
  'combat_belt', 'copper_staff', 'copper_wand', 'counter_spiral_band',
  'counterfeit_bandit_badge', 'cracked_anvil_of_the_world', 'cracked_sentinel_core', 'dark_astral_waystone',
  'dimmed_prism_band', 'dog_eared_primer', 'drained_calderan_rampart', 'dreadguards_open_vambrace',
  'drowned_leviathan_legplates', 'drowned_leviathan_loop', 'duskstrand_torc_inverted', 'eclipsed_stalker_pendant',
  'emptied_phylactery', 'eye_of_the_calm', 'foremans_grips', 'frostlight_mantle',
  'frostlight_scroll_alchemy', 'frostlight_scroll_combat', 'frostlight_scroll_construction', 'frostlight_scroll_herbing',
  'frostlight_scroll_jewelcrafting', 'frostlight_scroll_mining', 'frostlight_scroll_smithing', 'frostlight_scroll_spellcrafting',
  'frostlight_scroll_tailoring', 'frostlight_scroll_woodcutting', 'frostlight_sleigh_bell', 'frostlight_snowball',
  'frostlight_snowflake', 'frostlight_snowglobe', 'glassed_wastewalker_idol', 'gnawed_ratskin_cloak',
  'gnawed_tail_pendant', 'gravitic_loop_unwound', 'grimsbys_light_fingers', 'grounded_pinnacle_cleaver',
  'haloless_sanctum_idol', 'harvest_acorn', 'harvest_scroll_alchemy', 'harvest_scroll_combat',
  'harvest_scroll_construction', 'harvest_scroll_herbing', 'harvest_scroll_jewelcrafting', 'harvest_scroll_mining',
  'harvest_scroll_smithing', 'harvest_scroll_spellcrafting', 'harvest_scroll_tailoring', 'harvest_scroll_woodcutting',
  'harvest_wishbone', 'harvesters_gauntlets', 'heart_of_the_cinder_tyrant', 'hoard_fragment_arcane',
  'hoard_fragment_geode', 'hoard_fragment_warbound', 'hoardseekers_sigil', 'hollow_colossus_heart',
  'hollow_frostiron_reliquary', 'hunt_scroll_combat', 'infernoforged_blade', 'infernoforged_breastplate',
  'infernoforged_bulwark', 'infernoforged_gauntlets', 'infernoforged_greaves', 'infernoforged_helm',
  'infernoforged_sabatons', 'inside_out_pelt', 'inverted_reaper_sigil', 'keystone_medallion',
  'lumberjacks_grips', 'melted_hoarglass_idol', 'mirrored_dreadguard_signet', 'molted_wingcloak',
  'moon_clipped_claw_ring', 'moonbitten_pendant', 'patched_travel_cloak', 'pelt_stretched_buckler',
  'phase_shifted_ring', 'pinnacle_reliquary_reversed', 'possessed_shard', 'prospectors_hollow_loop',
  'rat_kings_knotted_ring', 'reapers_tattered_shroud', 'rekindled_cinder_of_the_spire', 'revenants_hollow_ring',
  'revenants_shroud', 'rimeforged_blade', 'rimeforged_breastplate', 'rimeforged_bulwark',
  'rimeforged_gauntlets', 'rimeforged_greaves', 'rimeforged_helm', 'rimeforged_sabatons',
  'rune_etched_basket', 'rune_etched_divining_rod', 'rune_etched_drake_scale', 'rune_etched_hod',
  'rune_etched_pick', 'rune_etched_sickle', 'rune_etched_trowel', 'rune_glyph',
  'rune_hemmed_cloak', 'rune_ink', 'runestone', 'runic_dust',
  'safety_pin', 'scale_backwards_buckler', 'scribes_sigil', 'seekers_cowl',
  'seekers_rod', 'seekers_treads', 'sentinels_inverted_ring', 'sentinels_searchlight_shroud',
  'shardglass_aegis', 'shed_wyrm_fang', 'smiths_signet', 'smiths_spare_band',
  'sovereigns_defaced_mark', 'spellbinders_signet', 'spellbinders_spare_ring', 'stopped_hourglass',
  'stormbound_greaves', 'stormheart_band', 'tempered_core', 'tempered_storm_core',
  'tempest_wardens_gauntlets', 'tempestforged_blade', 'tempestforged_breastplate', 'tempestforged_bulwark',
  'tempestforged_gauntlets', 'tempestforged_greaves', 'tempestforged_helm', 'tempestforged_sabatons',
  'thawed_frostmaw_loop', 'thawed_hoarglass_loop', 'titans_pebble', 'titanweave_harvest_cloak',
  'tri_sealed_band', 'tri_sealed_pendant', 'truffle_snout_pendant', 'turncloak_of_dragonfall',
  'turncoats_cloak', 'tyrants_molten_edge', 'unburnt_ashspire_crown', 'unforged_coreforged_signet',
  'unlit_phoenix_band', 'unlit_voidflame_visor', 'unliving_necropolis_pendant', 'unsprouted_seed',
  'unwound_timeworn_bracers', 'unwoven_duskstrand_vestment', 'upturned_tusk_ring', 'usurped_crown',
  'usurpers_hoard', 'verge_lost_treads', 'weightless_juggernauts_grip', 'wraith_bottled_pendant',
  'wraithglass_shroud', 'wyrms_hoard_ring', 'wyrmscale_ward',
];
for (let n=51; n<=100; n++) NEW_WITHOUT_ART.push('enchanted_belt_lv_'+n);
for (let n=1; n<=34; n++) {
  for (const kind of ['xp','itemFind','gather']) {
    NEW_WITHOUT_ART.push('camp_'+kind+'_tier_'+n, 'guild_camp_'+kind+'_tier_'+n);
  }
}
test('only known items appear on the artwork worklist', async () => {
  const {html, resolver, manifest} = shipped();
  const items = JSON.parse(html.match(/<script[^>]*id="iw-embedded-items"[^>]*>([\s\S]*?)<\/script>/)[1]).items;
  const gear = {resolve:resolver.gear, splitItemName:api.splitGearName, normaliseName:api.normaliseName};
  const other = {resolve:resolver.item, load:async()=>manifest};
  const context = vm.createContext({window:{IW_GEAR_SPRITES:gear,IW_ITEM_SPRITES:other},
    IW_GEAR_SPRITES:gear,IW_ITEM_SPRITES:other,iwArtItems:()=>items.map(item=>({...item,id:item.item_id})),iwArtBrief:()=>''});
  const start = html.indexOf('window.iwItemsNeedingArt = function');
  vm.runInContext(html.slice(start, html.indexOf('function iwArtNeededCsv', start)), context);
  const needed = await context.window.iwItemsNeedingArt();
  const zone = new Set(items.filter(zoneUnique).map(item => item.item_id));
  // Stormset Plumb Line (zone 23's special enemy) already has its art.
  assert.equal(zone.size, 161);
  const metals = items.filter(x=>x.item_id.endsWith('_lesser_supply_cache')).map(x=>x.item_id.split('_')[0]);
  assert.equal(metals.length, 34);
  const expectedArt = NEW_WITHOUT_ART.slice();
  for (const metal of metals) {
    for (const suffix of ['runic_cache','fine_runic_cache','lucky_runic_cache','radiant_runic_cache',
      'legacy_runic_cache','supply_cache_bound','xp_scroll_tailoring','xp_scroll_construction','xp_scroll_woodcutting']) {
      expectedArt.push(metal+'_'+suffix);
    }
  }
  const unexpected = needed.filter(row => !/^(warded_shield|aegis_core)_tier_\d+/.test(row.id) && !zone.has(row.id) &&
    expectedArt.indexOf(row.id) < 0);
  // Array.from: the rows come from the vm sandbox, whose Array prototype differs.
  assert.deepEqual(Array.from(unexpected, row => row.name), []);
  // Each listed item really is on the worklist (drop it here once painted).
  assert.deepEqual(expectedArt.filter(id => !needed.some(row => row.id === id)), []);
  assert.equal(needed.filter(row => row.atlas === 'gear').length, 870);
  assert.equal(needed.filter(row => row.atlas === 'item').length, 581);
  // Most of them borrow a picture meanwhile (borrow_art): only the two charm
  // belts have no gear picture at all, and every borrowed one resolves.
  const bare = needed.filter(row => !(row.atlas === 'gear' ? resolver.gear(row.name).base : resolver.item(row.id)));
  assert.deepEqual(Array.from(bare.filter(row => row.atlas === 'gear'), row => row.id).sort(), ['artisan_belt','combat_belt']);
  assert.equal(needed.length - bare.length, 1077);
  assert.equal(manifest.borrowed.gear.length + manifest.borrowed.items.length, 1077);
  assert.deepEqual(resolver.gear('Copper Staff').base, resolver.gear('Copper Sword').base);
  assert.deepEqual(resolver.item('iron_fine_runic_cache'), resolver.item('iron_lesser_supply_cache'));
});
