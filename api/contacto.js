// POST /api/contacto — envía la consulta del formulario a la casilla de FMA vía Resend.
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);
const DESTINO = 'fmagestionhumana@gmail.com';

const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Método no permitido' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const nombre = String(body.nombre || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().slice(0, 160);
  const tipo = String(body.tipo || '').trim().slice(0, 80);
  const mensaje = String(body.mensaje || '').trim().slice(0, 4000);

  // Honeypot anti-spam: los humanos no completan este campo
  if (body.empresa_web) return res.status(200).json({ ok: true });
  if (!nombre || !mensaje || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ ok: false, error: 'Completá nombre, un email válido y el mensaje.' });
  }

  try {
    await resend.emails.send({
      from: 'Web FMA <hola@fmagestionhumana.com.ar>',
      to: DESTINO,
      replyTo: email,
      subject: `Consulta web · ${tipo || 'general'} · ${nombre}`,
      html: `<p><strong>Nombre:</strong> ${esc(nombre)}<br><strong>Email:</strong> ${esc(email)}<br><strong>Soy:</strong> ${esc(tipo)}</p><p style="white-space:pre-wrap">${esc(mensaje)}</p><p style="color:#888;font-size:12px">Respondé este mail para contestarle directamente.</p>`
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('contacto error', e);
    return res.status(500).json({ ok: false, error: 'No pudimos enviar tu consulta.' });
  }
}
