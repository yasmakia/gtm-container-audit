'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { audit, normalizeParams } = require('../src/audit');
const sample = require('../examples/container-export.json');

const r = audit(sample);
const rule = (id) => r.findings.filter(f => f.rule === id);

test('détecte les balises en double malgré un ordre de paramètres différent', () => {
  const d = rule('duplicate-tag');
  assert.strictEqual(d.length, 1);
  assert.deepStrictEqual(d[0].items.sort(), ['GA4 - Event - Add to cart', 'GA4 - Event - Add to cart (copy)']);
});

test('détecte le même événement GA4 envoyé deux fois', () => {
  assert.ok(rule('duplicate-ga4-event').some(f => f.items.includes('ga4 event purchase backup')));
});

test('détecte les déclencheurs inutilisés (hors déclencheurs intégrés)', () => {
  assert.deepStrictEqual(rule('unused-trigger')[0].items.sort(), ['CE - Purchase', 'Click - CTA Hero', 'form submit test']);
});

test('détecte les variables inutilisées', () => {
  const items = rule('unused-variable')[0].items;
  assert.ok(items.includes('DLV - user_id'));
  assert.ok(!items.includes('DLV - ecommerce.value'));
});

test('détecte les noms incohérents et par défaut', () => {
  assert.ok(rule('naming-inconsistent').some(f => f.items.includes('ga4 event purchase backup')));
  assert.ok(rule('naming-default').some(f => f.items.includes('Untitled tag')));
  assert.ok(rule('naming-near-duplicate').some(f => f.items.includes('CE - Purchase')));
});

test('détecte balise sans déclencheur, UA obsolète, IDs GA4 multiples, HTML risqué', () => {
  assert.ok(rule('tag-without-trigger')[0].items.includes('Ads - Conversion - Lead'));
  assert.strictEqual(rule('legacy-ua').length, 1);
  assert.strictEqual(rule('multiple-ga4-ids').length, 1);
  assert.strictEqual(rule('risky-custom-html').length, 1);
});

test('un conteneur propre obtient 100/100', () => {
  const clean = { containerVersion: { tag: [{ tagId: '1', name: 'GA4 - Config', type: 'googtag', parameter: [], firingTriggerId: ['2147479553'] }], trigger: [], variable: [] } };
  assert.strictEqual(audit(clean).score, 100);
});

test('rejette un JSON qui n\'est pas un export GTM', () => {
  assert.throws(() => audit({ foo: 1 }), /Format invalide/);
});

test('normalizeParams est insensible à l\'ordre', () => {
  const a = normalizeParams([{ type: 'template', key: 'b', value: '2' }, { type: 'template', key: 'a', value: '1' }]);
  assert.strictEqual(JSON.stringify(a), JSON.stringify({ a: '1', b: '2' }));
});

test('ne confond pas deux balises dont seuls les paramètres d\'événement diffèrent (format des vrais exports)', () => {
  const tag = (id, name) => ({
    tagId: id, name: `GA4 - Event - ${id}`, type: 'gaawe', firingTriggerId: ['10'],
    parameter: [
      { type: 'TEMPLATE', key: 'eventName', value: 'sign_up' },
      { type: 'LIST', key: 'eventSettingsTable', list: [{ type: 'MAP', map: [
        { type: 'TEMPLATE', key: 'parameter', value: name }, { type: 'TEMPLATE', key: 'parameterValue', value: 'x' }] }] },
    ],
  });
  const duplicates = (...tags) => audit({ containerVersion: { tag: tags } }).findings.filter(f => f.rule === 'duplicate-tag');
  assert.strictEqual(duplicates(tag('1', 'plan'), tag('2', 'method')).length, 0);
  assert.strictEqual(duplicates(tag('1', 'plan'), tag('2', 'plan')).length, 1);
});
