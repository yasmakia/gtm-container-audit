'use strict';
/**
 * Core audit engine for Google Tag Manager container exports (exportFormatVersion 2).
 * Pure functions, no dependencies: audit(exportJson) -> { summary, findings, stats }
 */

const SEVERITY = { HIGH: 'high', MEDIUM: 'medium', LOW: 'low' };

const TAG_TYPE_LABELS = {
  gaawc: 'GA4 Config', googtag: 'Google Tag', gaawe: 'GA4 Event', ua: 'Universal Analytics',
  html: 'Custom HTML', img: 'Custom Image', awct: 'Google Ads Conversion', sp: 'Google Ads Remarketing',
  flc: 'Floodlight Counter', fls: 'Floodlight Sales', gclidw: 'Conversion Linker',
};

// Built-in trigger IDs (All Pages, Consent Init, Initialization) are never "unused"
const BUILT_IN_TRIGGERS = new Set(['2147479553', '2147479572', '2147479573']);

const DEFAULT_NAME_RE = /^(untitled|sans titre|new|nouveau|copy of|copie de)\b|^(tag|trigger|variable|balise|déclencheur)\s*\d*$/i;

function getContainer(json) {
  const cv = json && (json.containerVersion || json);
  if (!cv || (!cv.tag && !cv.trigger && !cv.variable)) {
    throw new Error('Format invalide : export GTM attendu (clé "containerVersion" avec tag / trigger / variable).');
  }
  return {
    name: (cv.container && cv.container.name) || 'Conteneur inconnu',
    publicId: (cv.container && cv.container.publicId) || '',
    tags: cv.tag || [], triggers: cv.trigger || [], variables: cv.variable || [],
  };
}

/** Flattens GTM parameter arrays into a stable, comparable object. */
function normalizeParams(params = []) {
  const out = {};
  for (const p of params) {
    if (!p || !p.key) continue;
    // GTM exports write "LIST" / "MAP", the GTM API writes "list" / "map"
    const type = String(p.type || '').toLowerCase();
    if (type === 'list') out[p.key] = (p.list || []).map(i => JSON.stringify(i.map ? normalizeParams(i.map) : i.value ?? '')).sort();
    else if (type === 'map') out[p.key] = normalizeParams(p.map || []);
    else out[p.key] = String(p.value ?? '').trim();
  }
  return Object.keys(out).sort().reduce((a, k) => ((a[k] = out[k]), a), {});
}

function tagFingerprint(tag) {
  return JSON.stringify({
    type: tag.type,
    params: normalizeParams(tag.parameter),
    firing: [...(tag.firingTriggerId || [])].sort(),
  });
}

// ---------- Checks ----------

function checkDuplicateTags(c) {
  const findings = [];
  const groups = new Map();
  for (const t of c.tags) {
    const fp = tagFingerprint(t);
    if (!groups.has(fp)) groups.set(fp, []);
    groups.get(fp).push(t);
  }
  for (const group of groups.values()) {
    if (group.length > 1) {
      findings.push({
        rule: 'duplicate-tag', severity: SEVERITY.HIGH, category: 'Balises en double',
        message: `${group.length} balises identiques (même type, mêmes paramètres, mêmes déclencheurs) : risque de double comptage.`,
        items: group.map(t => t.name),
      });
    }
  }
  // Same GA4 event name fired twice on the same trigger, even if other params differ
  const ev = new Map();
  for (const t of c.tags.filter(t => t.type === 'gaawe')) {
    const name = normalizeParams(t.parameter).eventName;
    for (const trig of t.firingTriggerId || []) {
      const k = `${name}|${trig}`;
      if (!ev.has(k)) ev.set(k, []);
      ev.get(k).push(t.name);
    }
  }
  for (const [k, names] of ev) {
    const uniq = [...new Set(names)];
    if (uniq.length > 1 && !findings.some(f => uniq.every(n => f.items.includes(n)))) {
      findings.push({
        rule: 'duplicate-ga4-event', severity: SEVERITY.MEDIUM, category: 'Balises en double',
        message: `L'événement GA4 "${k.split('|')[0]}" est envoyé par plusieurs balises sur le même déclencheur.`,
        items: uniq,
      });
    }
  }
  return findings;
}

function referencedTriggerIds(c) {
  const ids = new Set();
  for (const t of c.tags) {
    (t.firingTriggerId || []).forEach(id => ids.add(String(id)));
    (t.blockingTriggerId || []).forEach(id => ids.add(String(id)));
    // Tag sequencing / trigger groups reference triggers inside parameters
  }
  for (const tr of c.triggers) {
    if (tr.type === 'TRIGGER_GROUP') {
      JSON.stringify(tr.parameter || []).replace(/"value":"(\d+)"/g, (_, id) => ids.add(id));
    }
  }
  return ids;
}

function checkUnusedTriggers(c) {
  const used = referencedTriggerIds(c);
  const unused = c.triggers.filter(tr => !used.has(String(tr.triggerId)) && !BUILT_IN_TRIGGERS.has(String(tr.triggerId)));
  return unused.length ? [{
    rule: 'unused-trigger', severity: SEVERITY.MEDIUM, category: 'Déclencheurs inutilisés',
    message: `${unused.length} déclencheur(s) ne sont rattachés à aucune balise.`,
    items: unused.map(t => t.name),
  }] : [];
}

function checkUnusedVariables(c) {
  const corpus = JSON.stringify({ tags: c.tags, triggers: c.triggers });
  const unused = c.variables.filter(v => {
    const ref = `{{${v.name}}}`;
    if (corpus.includes(ref)) return false;
    const others = JSON.stringify(c.variables.filter(o => o !== v));
    return !others.includes(ref);
  });
  return unused.length ? [{
    rule: 'unused-variable', severity: SEVERITY.LOW, category: 'Variables inutilisées',
    message: `${unused.length} variable(s) ne sont référencées nulle part.`,
    items: unused.map(v => v.name),
  }] : [];
}

function checkOrphanAndPausedTags(c) {
  const f = [];
  const noTrigger = c.tags.filter(t => !(t.firingTriggerId || []).length && t.type !== 'gclidw');
  if (noTrigger.length) f.push({
    rule: 'tag-without-trigger', severity: SEVERITY.HIGH, category: 'Balises inactives',
    message: `${noTrigger.length} balise(s) sans déclencheur : elles ne se déclencheront jamais.`,
    items: noTrigger.map(t => t.name),
  });
  const paused = c.tags.filter(t => t.paused);
  if (paused.length) f.push({
    rule: 'paused-tag', severity: SEVERITY.LOW, category: 'Balises inactives',
    message: `${paused.length} balise(s) en pause : à supprimer ou réactiver.`,
    items: paused.map(t => t.name),
  });
  return f;
}

/** Detects the dominant naming convention, then flags names that break it. */
function detectConvention(names) {
  const patterns = {
    'Préfixe - Description (ex. "GA4 - Event - Click CTA")': /^[^-|]+ - .+/,
    'Préfixe | Description': /^[^|]+ \| .+/,
    'snake_case': /^[a-z0-9]+(_[a-z0-9]+)+$/,
  };
  let best = null, bestScore = 0;
  for (const [label, re] of Object.entries(patterns)) {
    const score = names.filter(n => re.test(n)).length;
    if (score > bestScore) { best = { label, re }; bestScore = score; }
  }
  return best && bestScore / names.length >= 0.5 ? best : null;
}

function checkNaming(c) {
  const findings = [];
  const sets = [['balises', c.tags], ['déclencheurs', c.triggers], ['variables', c.variables]];
  for (const [label, list] of sets) {
    const names = list.map(x => x.name).filter(Boolean);
    if (!names.length) continue;
    const conv = detectConvention(names);
    if (conv) {
      const off = names.filter(n => !conv.re.test(n));
      if (off.length) findings.push({
        rule: 'naming-inconsistent', severity: SEVERITY.LOW, category: 'Nommage incohérent',
        message: `${off.length} ${label} ne suivent pas la convention majoritaire : ${conv.label}.`,
        items: off,
      });
    } else if (names.length >= 3) {
      findings.push({
        rule: 'naming-no-convention', severity: SEVERITY.MEDIUM, category: 'Nommage incohérent',
        message: `Aucune convention de nommage dominante pour les ${label}.`, items: names,
      });
    }
    const defaults = names.filter(n => DEFAULT_NAME_RE.test(n.trim()));
    if (defaults.length) findings.push({
      rule: 'naming-default', severity: SEVERITY.LOW, category: 'Nommage incohérent',
      message: `${defaults.length} ${label} portent un nom par défaut ou non descriptif.`, items: defaults,
    });
    // Near-duplicates: same name ignoring case/spaces/separators
    const seen = new Map();
    for (const n of names) {
      const k = n.toLowerCase().replace(/[\s\-_|]+/g, '');
      if (!seen.has(k)) seen.set(k, []);
      seen.get(k).push(n);
    }
    for (const g of seen.values()) if (new Set(g).size > 1) findings.push({
      rule: 'naming-near-duplicate', severity: SEVERITY.LOW, category: 'Nommage incohérent',
      message: `Noms quasi identiques (casse / séparateurs) parmi les ${label} : source de confusion.`, items: g,
    });
  }
  return findings;
}

function checkMeasurementIds(c) {
  const ids = new Set();
  const raw = JSON.stringify(c.tags);
  (raw.match(/G-[A-Z0-9]{6,12}/g) || []).forEach(id => ids.add(id));
  (raw.match(/UA-\d{4,10}-\d{1,4}/g) || []).forEach(id => ids.add(id));
  const f = [];
  const g4 = [...ids].filter(i => i.startsWith('G-'));
  if (g4.length > 1) f.push({
    rule: 'multiple-ga4-ids', severity: SEVERITY.MEDIUM, category: 'Configuration tracking',
    message: `${g4.length} ID de mesure GA4 différents codés en dur : vérifier que c'est voulu, sinon centraliser dans une variable constante.`,
    items: g4,
  });
  const ua = c.tags.filter(t => t.type === 'ua');
  if (ua.length) f.push({
    rule: 'legacy-ua', severity: SEVERITY.MEDIUM, category: 'Configuration tracking',
    message: `${ua.length} balise(s) Universal Analytics : UA ne collecte plus de données depuis juillet 2023.`,
    items: ua.map(t => t.name),
  });
  return f;
}

function checkCustomHtml(c) {
  const html = c.tags.filter(t => t.type === 'html');
  const risky = html.filter(t => /document\.write|eval\(/.test(normalizeParams(t.parameter).html || ''));
  return risky.length ? [{
    rule: 'risky-custom-html', severity: SEVERITY.MEDIUM, category: 'Performance & sécurité',
    message: `${risky.length} balise(s) HTML personnalisé utilisent document.write ou eval.`,
    items: risky.map(t => t.name),
  }] : [];
}

const CHECKS = [checkDuplicateTags, checkUnusedTriggers, checkUnusedVariables, checkOrphanAndPausedTags,
  checkNaming, checkMeasurementIds, checkCustomHtml];

function audit(json) {
  const c = getContainer(json);
  const findings = CHECKS.flatMap(fn => fn(c));
  const weights = { high: 12, medium: 6, low: 2 };
  const penalty = findings.reduce((s, f) => s + weights[f.severity], 0);
  const tagTypes = {};
  for (const t of c.tags) {
    const l = TAG_TYPE_LABELS[t.type] || t.type;
    tagTypes[l] = (tagTypes[l] || 0) + 1;
  }
  return {
    container: { name: c.name, publicId: c.publicId },
    stats: { tags: c.tags.length, triggers: c.triggers.length, variables: c.variables.length, tagTypes },
    score: Math.max(0, 100 - penalty),
    counts: {
      high: findings.filter(f => f.severity === 'high').length,
      medium: findings.filter(f => f.severity === 'medium').length,
      low: findings.filter(f => f.severity === 'low').length,
    },
    findings,
  };
}

module.exports = { audit, normalizeParams, detectConvention, SEVERITY };
