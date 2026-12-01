'use strict';
/**
 * Optional: asks an LLM (Anthropic Claude API) to write an executive summary of the audit.
 * Requires ANTHROPIC_API_KEY. Only the audit findings are sent — never the raw container.
 */
async function aiSummary(result, { model = process.env.AI_MODEL || 'claude-sonnet-5-5', lang = 'fr' } = {}) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('ANTHROPIC_API_KEY manquante : impossible de générer le résumé IA.');
  const prompt = `Tu es un expert Web Analytics / Google Tag Manager. Voici le résultat JSON d'un audit automatique de conteneur GTM.
Rédige en ${lang === 'fr' ? 'français' : 'anglais'} un résumé exécutif (max 200 mots) pour un responsable marketing :
1) état général en une phrase, 2) les 3 risques prioritaires et leur impact business (données faussées, coûts, conformité),
3) un plan d'action concret et ordonné. Pas de jargon inutile.

${JSON.stringify(result)}`;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 800, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`API IA : ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.content.map(b => b.text || '').join('').trim();
}

module.exports = { aiSummary };
