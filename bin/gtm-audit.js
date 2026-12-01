#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { audit } = require('../src/audit');
const { toMarkdown, toConsole } = require('../src/report');
const { aiSummary } = require('../src/ai-summary');

const HELP = `
gtm-audit — audit d'un export JSON de conteneur Google Tag Manager

Usage :  gtm-audit <export.json> [options]

Options :
  --md <fichier>     écrit le rapport Markdown
  --json <fichier>   écrit le résultat brut en JSON
  --ai               ajoute un résumé rédigé par IA (ANTHROPIC_API_KEY requis)
  --fail-on <niv>    code de sortie 1 si un problème >= high|medium|low (CI/CD)
  -h, --help
`;

async function main(argv) {
  const args = argv.slice(2);
  if (!args.length || args.includes('-h') || args.includes('--help')) return console.log(HELP), 0;
  const opt = (name) => { const i = args.indexOf(name); return i > -1 ? args[i + 1] : undefined; };
  const file = args[0];
  const json = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const result = audit(json);

  let summary;
  if (args.includes('--ai')) {
    try { summary = await aiSummary(result); }
    catch (e) { console.error(`⚠️  Résumé IA ignoré : ${e.message}`); }
  }

  console.log(toConsole(result));
  if (summary) console.log('\n— Résumé IA —\n' + summary);
  if (opt('--md')) { fs.writeFileSync(opt('--md'), toMarkdown(result, summary)); console.log(`\n📄 Rapport : ${opt('--md')}`); }
  if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify({ ...result, aiSummary: summary }, null, 2));

  const failOn = opt('--fail-on');
  if (failOn) {
    const order = ['low', 'medium', 'high'];
    const min = order.indexOf(failOn);
    if (result.findings.some(f => order.indexOf(f.severity) >= min)) return 1;
  }
  return 0;
}

main(process.argv).then(code => process.exit(code)).catch(e => { console.error('Erreur :', e.message); process.exit(2); });
