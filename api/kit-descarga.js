// GET /api/kit-descarga?t=... — valida el link personal y entrega la última versión del kit
import { idDeToken, leerCliente, guardarCliente, leerRelease, KIT } from '../lib/kit.js';

const pagina = (titulo, texto) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titulo}</title></head>
<body style="font-family:system-ui,Segoe UI,Arial,sans-serif;background:#f3f5f9;color:#1f2a44;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px">
<div style="background:#fff;border-radius:16px;padding:32px;max-width:460px;box-shadow:0 4px 24px rgba(0,0,0,.07)"><h1 style="font-size:21px;margin:0 0 10px">${titulo}</h1><p style="line-height:1.6;margin:0">${texto}</p>
<p style="margin:18px 0 0;font-size:14px">Escribinos a <a href="mailto:${KIT.soporte}">${KIT.soporte}</a> y lo resolvemos.</p></div></body></html>`;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const id = idDeToken(req.query?.t);
  if (!id) return res.status(403).send(pagina('El link no es válido', 'Revisá que hayas copiado el link completo del mail de compra.'));
  const c = await leerCliente(id);
  if (!c) return res.status(404).send(pagina('No encontramos tu compra', 'Puede ser que el pago todavía se esté acreditando. Probá de nuevo en unos minutos.'));
  if (c.estado === 'anulado') return res.status(403).send(pagina('Esta compra fue anulada', 'Si creés que es un error, avisanos.'));
  const rel = await leerRelease();
  if (!rel?.url) return res.status(503).send(pagina('Estamos preparando la descarga', 'Volvé a intentar en unos minutos.'));
  try { c.descargas = (c.descargas || 0) + 1; c.ultimaDescarga = new Date().toISOString(); await guardarCliente(c); } catch { /* no bloquea la descarga */ }
  res.setHeader('Location', rel.url + (rel.url.includes('?') ? '&' : '?') + 'download=1');
  return res.status(302).end();
}
