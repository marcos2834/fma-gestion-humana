// POST /api/kit-subir — autoriza la subida directa del .zip del kit desde el panel (Vercel Blob, subida desde el navegador)
import { handleUpload } from '@vercel/blob/client';
import crypto from 'crypto';

function claveOk(k) {
  const real = process.env.KIT_ADMIN_KEY || '';
  k = String(k || '');
  return real.length >= 12 && k.length === real.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(real));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const json = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let p = {};
        try { p = JSON.parse(clientPayload || '{}'); } catch { /* nada */ }
        if (!claveOk(p.clave)) throw new Error('Clave incorrecta');
        if (!/^kit\/descargas\/[^/]+\.zip$/i.test(pathname)) throw new Error('Nombre de archivo inválido');
        return {
          allowedContentTypes: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
          maximumSizeInBytes: 300 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async ({ blob }) => { console.log('[kit-subir] subido', blob.pathname); },
    });
    return res.status(200).json(json);
  } catch (e) {
    return res.status(400).json({ error: e?.message || 'No se pudo subir' });
  }
}
