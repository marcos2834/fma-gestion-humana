// POST /api/kit-checkout — crea la preferencia de Mercado Pago para el Kit RRHH Pymes
import { MercadoPagoConfig, Preference } from 'mercadopago';
import crypto from 'crypto';
import { KIT, BASE, emailValido, limpiar } from '../lib/kit.js';

const mp = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN });

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  try {
    const b = req.body || {};
    const nombre = limpiar(b.nombre, 80), email = limpiar(b.email, 120).toLowerCase(), empresa = limpiar(b.empresa, 100);
    if (!nombre) return res.status(400).json({ error: 'Completá tu nombre.' });
    if (!emailValido(email)) return res.status(400).json({ error: 'Revisá el mail: ahí te llega el link de descarga.' });
    if (!b.acepta) return res.status(400).json({ error: 'Tenés que aceptar los términos para seguir.' });

    const orden = 'KIT-' + crypto.randomBytes(6).toString('hex').toUpperCase();
    const pref = await new Preference(mp).create({
      body: {
        items: [{
          id: 'kit-rrhh-pymes',
          title: KIT.nombre + ' · 15 apps de RRHH',
          description: 'Licencia de uso del Kit RRHH Pymes (descarga digital) con actualizaciones gratis',
          category_id: 'services',
          quantity: 1,
          unit_price: KIT.precio,
          currency_id: 'ARS',
        }],
        payer: { name: nombre.split(' ')[0], surname: nombre.split(' ').slice(1).join(' '), email },
        back_urls: {
          success: `${BASE}/kit-rrhh/gracias`,
          pending: `${BASE}/kit-rrhh/gracias`,
          failure: `${BASE}/kit-rrhh/gracias`,
        },
        auto_return: 'approved',
        notification_url: `${BASE}/api/kit-webhook`,
        external_reference: orden,
        statement_descriptor: 'FMA KIT RRHH',
        metadata: { kit: 'rrhh-pymes', orden, nombre, email, empresa },
      },
    });
    return res.status(200).json({ init_point: pref.init_point, orden });
  } catch (err) {
    console.error('[kit-checkout]', err?.message || err);
    return res.status(500).json({ error: 'No pudimos iniciar el pago. Probá de nuevo en un momento.' });
  }
}
