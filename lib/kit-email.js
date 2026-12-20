// Mails del Kit RRHH Pymes (Resend)
import { Resend } from 'resend';
import { KIT, BASE, linkDescarga } from './kit.js';

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = 'FMA Gestión Humana <hola@fmagestionhumana.com.ar>';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nombre1 = (n) => esc(String(n || '').trim().split(/\s+/)[0] || 'hola');
const pesos = (n) => '$' + Number(n || 0).toLocaleString('es-AR');

function marco(titulo, cuerpo) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:28px 14px;background:#f3f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1f2a44">
<table cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:580px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.07)">
<tr><td style="background:#374878;padding:26px 30px"><div style="font-size:17px;font-weight:800;color:#fff">${esc(KIT.nombre)}</div><div style="font-size:12px;color:#c9d3ea;margin-top:3px">FMA Gestión Humana</div></td></tr>
<tr><td style="padding:30px">${titulo ? `<h1 style="font-size:22px;margin:0 0 14px;letter-spacing:-.01em">${titulo}</h1>` : ''}${cuerpo}</td></tr>
<tr><td style="background:#f8f9fb;padding:18px 30px;border-top:1px solid #e5e8ef;font-size:12px;color:#7a8499;line-height:1.6">¿Dudas o problemas? Respondé este mail o escribinos a <a href="mailto:${KIT.soporte}" style="color:#374878">${KIT.soporte}</a>.<br>FMA Gestión Humana · <a href="${BASE}" style="color:#374878">fmagestionhumana.com.ar</a></td></tr>
</table></body></html>`;
}
const boton = (href, txt) => `<table cellpadding="0" cellspacing="0" border="0" style="margin:22px 0"><tr><td style="background:#6A9E48;border-radius:10px"><a href="${href}" style="display:inline-block;color:#fff;text-decoration:none;padding:14px 26px;font-weight:700;font-size:15px">${txt}</a></td></tr></table>`;
const pasos = `<ol style="padding-left:20px;line-height:1.75;font-size:14px;margin:0 0 6px">
<li>Descomprimí el archivo en un lugar seguro (Documentos, OneDrive o Google Drive).</li>
<li>Abrí <b>Inicio_Kit_RRHH.html</b> con <b>Chrome</b> o <b>Edge</b>.</li>
<li>Elegí una app y tocá <b>“Empezar con mi empresa”</b>. Cargá tu personal desde Excel una sola vez.</li>
<li>En <b>Configuración</b>, tocá <b>“Crear archivo de datos”</b>: desde ahí la app guarda sola.</li>
</ol>
<p style="font-size:13px;color:#5b6478;line-height:1.6;margin:10px 0 0">Una carpeta del kit = una empresa. Si gestionás más de una, copiá la carpeta completa para cada una.</p>`;

export function mailCompra(c) {
  const link = linkDescarga(c.id);
  return resend.emails.send({
    from: FROM, replyTo: KIT.soporte, to: c.email,
    subject: `Tu ${KIT.nombre} está listo para descargar`,
    html: marco(`¡Gracias, ${nombre1(c.nombre)}!`, `
<p style="font-size:15px;line-height:1.6;margin:0">Tu compra del <b>${esc(KIT.nombre)}</b> está confirmada. Ya podés descargar las 15 apps:</p>
${boton(link, 'Descargar el kit')}
<p style="font-size:12px;color:#7a8499;margin:-8px 0 22px">Este link es personal y no vence: guardá este mail. Por él también te llegan las actualizaciones.</p>
<h3 style="font-size:15px;margin:0 0 8px">Cómo empezar</h3>${pasos}
<p style="font-size:12px;color:#7a8499;line-height:1.6;margin:22px 0 0">Compra N.º ${esc(c.id)} · ${pesos(c.monto)} · ${esc(c.empresa || '')}<br>Si necesitás factura, respondé este mail con tus datos fiscales. Podés arrepentirte de la compra dentro de los 10 días corridos desde <a href="${BASE}/kit-rrhh/arrepentimiento" style="color:#7a8499">este link</a>.</p>`),
  });
}

export function mailAvisoVenta(c) {
  return resend.emails.send({
    from: FROM, to: KIT.soporte,
    subject: `💰 Nueva venta del Kit: ${c.nombre || c.email} (${pesos(c.monto)})`,
    html: marco('Nueva venta', `<table style="font-size:14px;line-height:1.7">
<tr><td style="color:#7a8499;padding-right:14px">Nombre</td><td><b>${esc(c.nombre)}</b></td></tr>
<tr><td style="color:#7a8499">Email</td><td>${esc(c.email)}</td></tr>
<tr><td style="color:#7a8499">Empresa</td><td>${esc(c.empresa || '—')}</td></tr>
<tr><td style="color:#7a8499">Monto</td><td>${pesos(c.monto)}</td></tr>
<tr><td style="color:#7a8499">Compra</td><td>${esc(c.id)} ${c.origen === 'manual' ? '(cargada a mano)' : '(Mercado Pago)'}</td></tr></table>
<p style="font-size:13px;color:#5b6478">Ya se le envió el link de descarga. Todos tus clientes están en <a href="${BASE}/kit-rrhh/admin">el panel del kit</a>.</p>`),
  });
}

export function mailActualizacion(c, rel, mensaje) {
  return {
    from: FROM, replyTo: KIT.soporte, to: c.email,
    subject: `Nueva versión del ${KIT.nombre}: ${rel.version}`,
    html: marco(`Hay una versión nueva del kit`, `
<p style="font-size:15px;line-height:1.6;margin:0">Hola ${nombre1(c.nombre)}, ya está disponible la <b>versión ${esc(rel.version)}</b> del ${esc(KIT.nombre)}. Es gratis para vos.</p>
${mensaje ? `<div style="background:#f3f6fb;border-radius:10px;padding:14px 16px;margin:18px 0;font-size:14px;line-height:1.6;white-space:pre-line">${esc(mensaje)}</div>` : ''}
${boton(linkDescarga(c.id), 'Descargar la versión nueva')}
<h3 style="font-size:15px;margin:0 0 8px">Cómo actualizar sin perder tus datos</h3>
<ol style="padding-left:20px;line-height:1.75;font-size:14px;margin:0">
<li>Descomprimí la descarga.</li>
<li>Copiá los archivos <b>.html</b> nuevos <b>dentro de tu carpeta actual del kit</b> y reemplazá los viejos (en cada carpeta, si tenés una por empresa).</li>
<li>Abrí las apps como siempre: tus datos siguen ahí.</li></ol>`),
  };
}

export function mailArrepentimiento({ codigo, nombre, email, compra, motivo }) {
  return Promise.all([
    resend.emails.send({
      from: FROM, to: KIT.soporte, replyTo: email,
      subject: `↩️ Arrepentimiento ${codigo}: ${nombre || email}`,
      html: marco('Pedido de arrepentimiento', `<p style="font-size:14px;line-height:1.7">Código <b>${esc(codigo)}</b><br>Nombre: ${esc(nombre)}<br>Email: ${esc(email)}<br>Compra: ${esc(compra || '—')}<br>Motivo: ${esc(motivo || '—')}</p>
<p style="font-size:13px;color:#5b6478">Devolvé el pago desde Mercado Pago y marcá la compra como anulada en <a href="${BASE}/kit-rrhh/admin">el panel del kit</a>.</p>`),
    }),
    resend.emails.send({
      from: FROM, replyTo: KIT.soporte, to: email,
      subject: `Recibimos tu pedido de arrepentimiento (${codigo})`,
      html: marco('Recibimos tu pedido', `<p style="font-size:15px;line-height:1.6">Hola ${nombre1(nombre)}, registramos tu pedido de arrepentimiento de compra del ${esc(KIT.nombre)}.</p>
<p style="font-size:15px;line-height:1.6">Código de identificación: <b>${esc(codigo)}</b></p>
<p style="font-size:14px;line-height:1.6;color:#5b6478">Vamos a devolverte el dinero por el mismo medio de pago. Si tenés dudas, respondé este mail.</p>`),
    }),
  ]);
}

export { resend };
