// POST /api/kit-admin — panel del kit (requiere la clave de administrador en el header x-admin-key)
import crypto from 'crypto';
import { esAdmin, listarClientes, leerCliente, guardarCliente, leerRelease, guardarRelease, linkDescarga, emailValido, limpiar, KIT } from '../lib/kit.js';
import { mailCompra, mailAvisoVenta, mailActualizacion, resend } from '../lib/kit-email.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (!esAdmin(req)) return res.status(401).json({ error: 'Clave incorrecta' });
  const b = req.body || {};
  try {
    switch (b.accion) {
      case 'estado': {
        const [clientes, release] = await Promise.all([listarClientes(), leerRelease()]);
        return res.json({ clientes: clientes.map((c) => ({ ...c, link: linkDescarga(c.id) })), release, precio: KIT.precio });
      }
      case 'publicar': {
        const url = String(b.url || '');
        if (!/^https:\/\/[a-z0-9.-]+\.(public\.)?blob\.vercel-storage\.com\//i.test(url)) return res.status(400).json({ error: 'URL de archivo inválida' });
        const rel = await guardarRelease({ version: limpiar(b.version, 20) || '1.0', url, notas: limpiar(b.notas, 2000), fecha: new Date().toISOString(), bytes: +b.bytes || null });
        return res.json({ ok: true, release: rel });
      }
      case 'avisar': {
        const rel = await leerRelease();
        if (!rel?.url) return res.status(400).json({ error: 'Primero publicá una versión.' });
        const activos = (await listarClientes()).filter((c) => c.estado !== 'anulado' && emailValido(c.email) && (!b.soloPrueba || c.origen === 'manual'));
        let enviados = 0; const errores = [];
        for (let i = 0; i < activos.length; i += 100) {
          const lote = activos.slice(i, i + 100);
          const r = await resend.batch.send(lote.map((c) => mailActualizacion(c, rel, limpiar(b.mensaje, 2000))));
          if (r?.error) errores.push(r.error.message || String(r.error)); else enviados += lote.length;
        }
        return res.json({ ok: !errores.length, enviados, errores });
      }
      case 'reenviar': {
        const c = await leerCliente(String(b.id));
        if (!c) return res.status(404).json({ error: 'No existe esa compra' });
        const r = await mailCompra(c);
        if (r?.error) return res.status(500).json({ error: r.error.message || 'No se pudo enviar' });
        return res.json({ ok: true });
      }
      case 'editar': {
        const c = await leerCliente(String(b.id));
        if (!c) return res.status(404).json({ error: 'No existe esa compra' });
        if (b.email !== undefined) { const e = limpiar(b.email, 120).toLowerCase(); if (!emailValido(e)) return res.status(400).json({ error: 'Email inválido' }); c.emailAnterior = c.emailAnterior || c.email; c.email = e; }
        if (b.nombre !== undefined) c.nombre = limpiar(b.nombre, 80);
        if (b.empresa !== undefined) c.empresa = limpiar(b.empresa, 100);
        await guardarCliente(c);
        let mail = null;
        if (b.reenviar) { const r = await mailCompra(c); mail = r?.error ? (r.error.message || 'error') : 'ok'; }
        return res.json({ ok: true, mail });
      }
      case 'estadoCliente': {
        const c = await leerCliente(String(b.id));
        if (!c) return res.status(404).json({ error: 'No existe esa compra' });
        c.estado = b.estado === 'anulado' ? 'anulado' : 'activo';
        c.nota = limpiar(b.nota, 200) || c.nota || '';
        await guardarCliente(c);
        return res.json({ ok: true });
      }
      case 'manual': {
        const email = limpiar(b.email, 120).toLowerCase();
        if (!emailValido(email)) return res.status(400).json({ error: 'Email inválido' });
        const c = {
          id: 'M-' + crypto.randomBytes(5).toString('hex').toUpperCase(), orden: '', fecha: new Date().toISOString(),
          nombre: limpiar(b.nombre, 80), email, empresa: limpiar(b.empresa, 100), monto: Number(b.monto) || 0,
          origen: 'manual', estado: 'activo', descargas: 0, nota: limpiar(b.nota, 200),
        };
        await guardarCliente(c);
        let mail = null;
        if (b.enviarMail !== false) { const r = await mailCompra(c); mail = r?.error ? (r.error.message || 'error') : 'ok'; }
        if (b.avisarVenta) { try { await mailAvisoVenta(c); } catch { /* nada */ } }
        return res.json({ ok: true, cliente: { ...c, link: linkDescarga(c.id) }, mail });
      }
      default:
        return res.status(400).json({ error: 'Acción desconocida' });
    }
  } catch (e) {
    console.error('[kit-admin]', b.accion, e?.message);
    return res.status(500).json({ error: e?.message || 'Error' });
  }
}
