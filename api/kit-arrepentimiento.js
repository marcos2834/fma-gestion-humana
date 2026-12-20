// POST /api/kit-arrepentimiento — botón de arrepentimiento (Res. 424/2020): registra el pedido y entrega un código
import crypto from 'crypto';
import { emailValido, limpiar } from '../lib/kit.js';
import { mailArrepentimiento } from '../lib/kit-email.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const b = req.body || {};
  const nombre = limpiar(b.nombre, 80), email = limpiar(b.email, 120).toLowerCase(), compra = limpiar(b.compra, 60), motivo = limpiar(b.motivo, 600);
  if (!nombre || !emailValido(email)) return res.status(400).json({ error: 'Completá tu nombre y un mail válido.' });
  const codigo = 'ARR-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  try {
    const [a, c] = await mailArrepentimiento({ codigo, nombre, email, compra, motivo });
    if (a?.error || c?.error) console.error('[kit-arrepentimiento] mail', a?.error || c?.error);
    console.log('[kit-arrepentimiento]', codigo);
    return res.json({ ok: true, codigo });
  } catch (e) {
    console.error('[kit-arrepentimiento]', e?.message);
    return res.status(500).json({ error: `No pudimos registrar el pedido. Escribinos a fmagestionhumana@gmail.com indicando “arrepentimiento”.` });
  }
}
