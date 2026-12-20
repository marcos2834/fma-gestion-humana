// Kit RRHH Pymes: precio, registro de clientes (cifrado), links de descarga y versión publicada.
import crypto from 'crypto';
import { put, list, head, del, get } from '@vercel/blob';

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
const rutaCliente = (id) => PFX + hmac('cli:' + id).slice(0, 22) + '.txt';
// Lee siempre del origen (sin caché del CDN): si no, un dato recién cambiado podría pisarse con uno viejo.
async function leerBlob(pathname) {
  const r = await get(pathname, { access: 'public', useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return await new Response(r.stream).text();
}

export async function guardarCliente(c) {
  c.actualizado = new Date().toISOString();
  await put(rutaCliente(c.id), cifrar(c), {
    access: 'public', contentType: 'text/plain', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60,
  });
  return c;
}
export async function leerCliente(id) {
  let t;
  try { t = await leerBlob(rutaCliente(id)); } catch { return null; }
  return t ? descifrar(t) : null;
}
export async function listarClientes() {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix: PFX, cursor, limit: 1000 });
    const lote = await Promise.all(r.blobs.map(async (b) => { try { const t = await leerBlob(b.pathname); return t ? descifrar(t) : null; } catch { return null; } }));
    out.push(...lote.filter(Boolean));
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  return out.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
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
const REL = 'kit/release.json';
export async function leerRelease() {
  try { const t = await leerBlob(REL); return t ? JSON.parse(t) : null; } catch { return null; }
}
export async function guardarRelease(r) {
  await put(REL, JSON.stringify(r), { access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  return r;
}

export function esAdmin(req) {
  const k = process.env.KIT_ADMIN_KEY || '';
  const dado = String(req.headers['x-admin-key'] || '');
  return k.length >= 12 && dado.length === k.length && crypto.timingSafeEqual(Buffer.from(dado), Buffer.from(k));
}

export const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());
export const limpiar = (s, n = 120) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
