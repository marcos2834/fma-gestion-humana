// TEMPORAL: prueba de generación del informe solo en deploys de preview (protegidos por Vercel). Se borra antes de producción.
import { generateReportContent } from '../lib/ai-report.js';
import { PROFILES } from '../lib/profiles.js';
import { renderReportHTML } from '../lib/render-report.js';
export const config = { maxDuration: 300 };
export default async function handler(req, res) {
  if (process.env.VERCEL_ENV !== 'preview') return res.status(404).end();
  const t0 = Date.now();
  const profile_key = Object.keys(PROFILES)[0];
  const meta = { profile_key, name: 'Ana Prueba', foco: 62, ritmo: 35, estructura: 28, comunicacion: 55, reaction_value: 'Decisor rápido', profile_name: PROFILES[profile_key].name };
  try {
    const content = await generateReportContent(meta);
    const html = renderReportHTML({ meta, profile: PROFILES[profile_key], scores: { foco: 62, ritmo: 35, estructura: 28, comunicacion: 55 }, content });
    return res.status(200).json({ ms: Date.now() - t0, keys: Object.keys(content).length, fallback: !!content._fallback, htmlBytes: html.length, content });
  } catch (e) { return res.status(500).json({ ms: Date.now() - t0, error: e.message }); }
}
