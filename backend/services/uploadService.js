import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { UPLOADS_DIR } from '../config/env.js';
import { sanitizeString } from '../utils/sanitize.js';

export async function uploadMediaDataUrl({ dataUrl, filename }) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    const err = new Error('Missing media dataUrl');
    err.statusCode = 400;
    throw err;
  }

  const match = dataUrl.match(
    /^data:((?:image\/(?:jpeg|jpg|png|webp))|(?:audio\/(?:webm|ogg|mp4|mpeg|wav|aac)))(?:;codecs=[a-zA-Z0-9._-]+)?;base64,([A-Za-z0-9+/=]+)$/
  );
  if (!match) {
    const err = new Error('Invalid media format. Supported images are JPEG, PNG, and WebP; supported audio is WebM, Ogg, MP4, MPEG, WAV, or AAC.');
    err.statusCode = 400;
    throw err;
  }

  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    const err = new Error('Media size exceeds the 5MB limit.');
    err.statusCode = 400;
    throw err;
  }

  const resourceType = mimeType.startsWith('audio/') ? 'video' : 'image';
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (cloudName && apiKey && apiSecret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'haraayo_vetiyo';
    const sigPayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(sigPayload).digest('hex');

    const form = new FormData();
    form.append('file', dataUrl);
    form.append('api_key', apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('signature', signature);

    const cloudResp = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, {
      method: 'POST',
      body: form,
    });
    if (!cloudResp.ok) {
      throw new Error('Cloudinary upload failed');
    }
    const cloudData = await cloudResp.json();
    return { url: cloudData.secure_url, provider: 'cloudinary', publicId: cloudData.public_id };
  }

  const extensions = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'audio/webm': '.webm',
    'audio/ogg': '.ogg',
    'audio/mp4': '.m4a',
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'audio/aac': '.aac',
  };
  const ext = extensions[mimeType];
  const safeBase = sanitizeString(filename || 'upload', 40).replace(/[^a-zA-Z0-9_-]/g, '') || 'img';
  const fileKey = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}_${safeBase}${ext}`;
  const resolved = path.resolve(UPLOADS_DIR, fileKey);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    const err = new Error('Invalid upload path');
    err.statusCode = 400;
    throw err;
  }
  fs.writeFileSync(resolved, buffer);
  return { url: `/uploads/${fileKey}`, provider: 'local' };
}
