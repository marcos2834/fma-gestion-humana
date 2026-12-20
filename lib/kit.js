// Kit RRHH Pymes: precio, registro de clientes (cifrado), links de descarga y versión publicada.
import crypto from 'crypto';
import { put, list, head, del } from '@vercel/blob';

export const KIT = {
  nombre: 'Kit RRHH Pymes',
  precio: 19000,          // precio de lanzamiento
  precioLista: 50000,     // precio normal
  soporte: 'fmagestionhumana@gmail.com',
};
// Dominio principal (APP_BASE_URL apunta al subdominio del test de perfil, por eso el kit usa el suyo)
export const BASE = process.env.KIT_BASE_URL || 'https://www.fmagestionhumana.com.ar';

function secret() {
  const s = process.env.KIT_SECRET;
  if (!s || s.length < 24) throw new Error('Falta configurar KIT_SECRET');
  return s;
}
const encKey = () => crypto.createHash('sha256').update('kit-enc:' + secret()).digest();
const hmac = (txt) => crypto.createHmac('sha256', secret()).update(txt).digest('base64url');

// Los datos de clientes se guardan cifrados (AES-256-GCM): el almacenamiento nunca ve nombres ni mails.
export function cifrar(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', encKey(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
}
export function descifrar(txt) {
  const b = Buffer.from(String(txt).trim(), 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', encKey(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
}

// Link de descarga personal: id de compra + firma. No vence; se puede anular desde el panel.
export function tokenDescarga(id) {
  return Buffer.from(String(id)).toString('base64url') + '.' + hmac('dl:' + id).slice(0, 24);
}
export function idDeToken(t) {
  const [a, sig] = String(t || '').split('.');
  if (!a || !sig) return null;
  let id;
  try { id = Buffer.from(a, 'base64url').toString('utf8'); } catch { return null; }
  const ok = hmac('dl:' + id).slice(0, 24);
  if (sig.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(ok))) return null;
  return id;
}
export const linkDescarga = (id) => `${BASE}/api/kit-descarga?t=${tokenDescarga(id)}`;

const PFX = 'kit/clientes/';
const carpetaCliente = (id) => PFX + hmac('cli:' + id).slice(0, 22) + '/';

// Los archivos públicos de Blob quedan en la caché del CDN: por eso nunca se sobrescriben.
// Cada cambio se guarda como un archivo nuevo (nombre con la hora) y se lee siempre el más reciente.
const nombreVersion = (carpeta) => carpeta + String(Date.now()).padStart(15, '0') + '-' + crypto.randomBytes(3).toString('hex') + '.txt';
async function escribirVersion(carpeta, contenido, contentType = 'text/plain') {
  const nombre = nombreVersion(carpeta);
  await put(nombre, contenido, { access: 'public', contentType, addRandomSuffix: false });
  try {
    const r = await list({ prefix: carpeta, limit: 1000 });
    const viejos = r.blobs.filter((b) => b.pathname < nombre).map((b) => b.url);
    if (viejos.length) await del(viejos);
  } catch { /* limpiar versiones viejas no es crítico */ }
}
async function leerTexto(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('No se pudo leer ' + r.status);
  return r.text();
}
async function leerUltima(carpeta) {
  const r = await list({ prefix: carpeta, limit: 1000 });
  if (!r.blobs.length) return null;
  const b = r.blobs.sort((a, z) => z.pathname.localeCompare(a.pathname))[0];
  return leerTexto(b.url);
}

export async function guardarCliente(c) {
  c.actualizado = new Date().toISOString();
  await escribirVersion(carpetaCliente(c.id), cifrar(c));
  return c;
}
export async function leerCliente(id) {
  let t;
  try { t = await leerUltima(carpetaCliente(id)); } catch { return null; }
  return t ? descifrar(t) : null;
}
export async function listarClientes() {
  const ultimos = {};
  let cursor;
  do {
    const r = await list({ prefix: PFX, cursor, limit: 1000 });
    for (const b of r.blobs) {
      const partes = b.pathname.split('/');
      if (partes.length !== 4) continue; // kit/clientes/<carpeta>/<versión>
      const k = partes[2];
      if (!ultimos[k] || b.pathname > ultimos[k].pathname) ultimos[k] = b;
    }
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  const out = await Promise.all(Object.values(ultimos).map(async (b) => { try { return descifrar(await leerTexto(b.url)); } catch { return null; } }));
  return out.filter(Boolean).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

// Candado por compra: Mercado Pago puede mandar la misma notificación varias veces.
const rutaCandado = (id) => 'kit/candados/' + hmac('lock:' + id).slice(0, 22) + '.json';
export async function tomarCandado(id) {
  try {
    await put(rutaCandado(id), '{}', { access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false });
    return true;
  } catch { return false; }
}
export async function soltarCandado(id) {
  try { const h = await head(rutaCandado(id)); if (h) await del(h.url); } catch { /* nada */ }
}

// Versión publicada del kit (la descarga siempre entrega la última)
const REL = 'kit/release/';
export async function leerRelease() {
  try { const t = await leerUltima(REL); return t ? JSON.parse(t) : null; } catch { return null; }
}
export async function guardarRelease(r) {
  await escribirVersion(REL, JSON.stringify(r), 'application/json');
  return r;
}

export function esAdmin(req) {
  const k = process.env.KIT_ADMIN_KEY || '';
  const dado = String(req.headers['x-admin-key'] || '');
  return k.length >= 12 && dado.length === k.length && crypto.timingSafeEqual(Buffer.from(dado), Buffer.from(k));
}

export const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());
export const limpiar = (s, n = 120) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
