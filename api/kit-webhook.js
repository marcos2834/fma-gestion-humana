// POST /api/kit-webhook — notificación de Mercado Pago: registra al cliente y le manda el link de descarga
import { MercadoPagoConfig, Payment } from 'mercadopago';
import { guardarCliente, leerCliente, tomarCandado, soltarCandado, limpiar } from '../lib/kit.js';
import { mailCompra, mailAvisoVenta } from '../lib/kit-email.js';

const mp = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN });
export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).end();
  const b = req.body || {}, q = req.query || {};
  const tipo = b.type || b.topic || q.type || q.topic;
  const id = b?.data?.id || q['data.id'] || (tipo === 'payment' ? q.id : null);
  if (tipo !== 'payment' || !id) return res.status(200).send('OK - no es un pago');

  let pago;
  try { pago = await new Payment(mp).get({ id }); }
  catch (e) { console.error('[kit-webhook] no se pudo leer el pago', id, e?.message); return res.status(500).send('reintentar'); }

  const meta = pago.metadata || {};
  if (meta.kit !== 'rrhh-pymes') return res.status(200).send('OK - no es del kit');
  if (pago.status !== 'approved') {
    console.log('[kit-webhook] pago', id, pago.status);
    if (['refunded', 'charged_back', 'cancelled'].includes(pago.status)) {
      const c = await leerCliente(String(id));
      if (c && c.estado !== 'anulado') { c.estado = 'anulado'; c.nota = 'Pago ' + pago.status; await guardarCliente(c); }
    }
    return res.status(200).send('OK - ' + pago.status);
  }

  const cid = String(pago.id);
  if (await leerCliente(cid)) return res.status(200).send('OK - ya registrado');
  if (!(await tomarCandado(cid))) return res.status(200).send('OK - en proceso');

  try {
    const cliente = {
      id: cid,
      orden: meta.orden || pago.external_reference || '',
      fecha: pago.date_approved || new Date().toISOString(),
      nombre: limpiar(meta.nombre || [pago.payer?.first_name, pago.payer?.last_name].filter(Boolean).join(' '), 80),
      email: limpiar(meta.email || pago.payer?.email, 120).toLowerCase(),
      empresa: limpiar(meta.empresa, 100),
      monto: pago.transaction_amount,
      origen: 'mercadopago',
      estado: 'activo',
      descargas: 0,
    };
    const r = await mailCompra(cliente);
    cliente.mailEnviado = !r?.error;
    if (r?.error) console.error('[kit-webhook] mail al cliente falló', r.error);
    await guardarCliente(cliente);
    try { await mailAvisoVenta(cliente); } catch (e) { console.error('[kit-webhook] aviso de venta', e?.message); }
    console.log('[kit-webhook] venta registrada', cid);
    return res.status(200).send('OK - entregado');
  } catch (e) {
    console.error('[kit-webhook] error', e?.message);
    await soltarCandado(cid);
    return res.status(500).send('reintentar');
  }
}
