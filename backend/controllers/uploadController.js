import { uploadMediaDataUrl } from '../services/uploadService.js';

export async function handleImageUpload(req, res, next) {
  try {
    const { dataUrl, filename } = req.body || {};
    const result = await uploadMediaDataUrl({ dataUrl, filename });
    res.json(result);
  } catch (err) {
    next(err);
  }
}
