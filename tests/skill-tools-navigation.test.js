'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html','utf8');

function section(id) {
  const start=html.indexOf(`id="${id}"`);
  assert.notEqual(start,-1,`${id} exists`);
  const end=html.indexOf('</div>',start);
  return html.slice(start,end);
}

test('desktop and mobile expose a Skill Tools group', () => {
  assert.equal((html.match(/class="tab-btn skill-tools-toggle"/g)||[]).length,3);
  assert.match(html,/aria-label="Skill Tools"/);
  for (const id of ['skill-tools-desktop','skill-tools-mobile']) {
    const group=section(id);
    assert.match(group,/data-tab="construction-village"/);
    assert.match(group,/data-tab="jewelry"/);
    assert.match(group,/data-tab="housing-planner"/);
    assert.match(group,/data-tab="belt-planner"/);
    assert.match(group,/data-tab="runecrafting"/);
    assert.doesNotMatch(group,/data-tab="work-order"/);
  }
});

test('Work Order remains a standalone desktop and mobile tool', () => {
  assert.equal((html.match(/class="tab-btn" data-tab="work-order"/g)||[]).length,2);
});

test('the rail follows the agreed order, with Gear as a dropdown', () => {
  const rail=html.slice(html.indexOf('class="tab-bar"'),html.indexOf('class="botnav"'));
  const order=[...rail.matchAll(/data-tab="([^"]+)" role="tab"|id="((?:skill|gear)-tools-desktop)"/g)].map(m=>m[1]||m[2]);
  assert.deepEqual(order,['home','progress','atlas','calculator','planner',
    'skill-tools-desktop','construction-village','jewelry','housing-planner','belt-planner','runecrafting',
    'gear-tools-desktop','gear-new','build-lab','work-order','raids','database']);
  assert.match(rail,/>Leveling Planner</);
});

test('a dropdown is marked by the tool it holds, not by a list of names', () => {
  assert.match(html,/group\.querySelector\('\.skill-tool-child\.active'\)/);
  assert.doesNotMatch(html,/const isSkillTool/);
  assert.doesNotMatch(html,/const isCommunityTool/);
});

test('rail groups start open, and only the viewer closes them', () => {
  const rail=html.slice(html.indexOf('class="tab-bar"'),html.indexOf('class="botnav"'));
  assert.equal((rail.match(/class="skill-tools-nav open"/g)||[]).length,2);
  assert.equal((rail.match(/skill-tools-toggle"[^>]*aria-expanded="true"/g)||[]).length,2);
  assert.equal((html.match(/class="skill-tools-nav open"/g)||[]).length,2);
  assert.match(html,/setItem\('iwNavClosedV1'/);
  assert.match(html,/getItem\('iwNavClosedV1'/);
  assert.match(html,/'iwCollapseSkills', 'iwNavClosedV1'/);
  const body=html.slice(html.indexOf('function switchTab(name)'),html.indexOf('// Update panes'));
  assert.doesNotMatch(body,/iwSetNavGroupOpen/);
});
