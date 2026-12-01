'use strict';

const ICON = { high: '🔴', medium: '🟠', low: '🟡' };

function toMarkdown(r, aiSummary) {
  const lines = [];
  lines.push(`# Audit GTM — ${r.container.name} ${r.container.publicId ? `(${r.container.publicId})` : ''}`.trim());
  lines.push('', `**Score de santé : ${r.score}/100** · ${r.stats.tags} balises · ${r.stats.triggers} déclencheurs · ${r.stats.variables} variables`);
  lines.push('', `| Gravité | Problèmes |`, `|---|---|`,
    `| ${ICON.high} Haute | ${r.counts.high} |`, `| ${ICON.medium} Moyenne | ${r.counts.medium} |`, `| ${ICON.low} Basse | ${r.counts.low} |`);
  if (aiSummary) lines.push('', '## Résumé (généré par IA)', '', aiSummary);
  lines.push('', '## Détail des problèmes');
  const byCat = {};
  for (const f of r.findings) (byCat[f.category] ||= []).push(f);
  for (const [cat, list] of Object.entries(byCat)) {
    lines.push('', `### ${cat}`);
    for (const f of list) {
      lines.push('', `${ICON[f.severity]} **${f.message}** \`${f.rule}\``);
      f.items.forEach(i => lines.push(`- ${i}`));
    }
  }
  if (!r.findings.length) lines.push('', 'Aucun problème détecté. ✅');
  lines.push('', '## Répartition des balises', '', '| Type | Nombre |', '|---|---|');
  for (const [t, n] of Object.entries(r.stats.tagTypes)) lines.push(`| ${t} | ${n} |`);
  return lines.join('\n') + '\n';
}

function toConsole(r) {
  const c = { high: '\x1b[31m', medium: '\x1b[33m', low: '\x1b[90m', reset: '\x1b[0m', bold: '\x1b[1m' };
  const out = [`${c.bold}Audit GTM — ${r.container.name}${c.reset}  score ${r.score}/100`,
    `${r.stats.tags} balises · ${r.stats.triggers} déclencheurs · ${r.stats.variables} variables`, ''];
  for (const f of r.findings) {
    out.push(`${c[f.severity]}[${f.severity.toUpperCase()}]${c.reset} ${f.message}`);
    f.items.forEach(i => out.push(`    • ${i}`));
  }
  if (!r.findings.length) out.push('Aucun problème détecté ✅');
  return out.join('\n');
}

module.exports = { toMarkdown, toConsole };
