import { apiUrl } from './api.js';

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_COMPRESSED_SIZE = MAX_UPLOAD_SIZE_BYTES;
const MAX_IMAGE_DIMENSION = 1280;
const SUPPORTED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const SUPPORTED_AUDIO_TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/aac'];

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Unable to process this photo in your browser.'));
      }
    }, 'image/jpeg', quality);
  });
}

async function compressImage(file) {
  if (!SUPPORTED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    throw new Error('Please select a JPEG, PNG, or WebP photo.');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = imageUrl;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error(`Unable to read photo "${file.name}". Please try another image.`));
    });

    let scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight));
    let blob;
    while (true) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Unable to process this photo in your browser.');

      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      blob = await canvasToBlob(canvas, 0.78);
      if (blob.size <= MAX_COMPRESSED_SIZE) break;
      if (scale <= 0.5) throw new Error('Photo is too large to upload. Please choose a smaller image.');
      scale *= 0.8;
    }

    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function uploadImageFile(file, token) {
  if (!token) throw new Error('Please sign in again before uploading photos.');
  const compressedFile = await compressImage(file);
  const reader = new FileReader();
  const dataUrl = await new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Failed to read photo "${file.name}".`));
    reader.readAsDataURL(compressedFile);
  });
  return uploadImageDataUrl(dataUrl, compressedFile.name, token);
}

export async function uploadImageDataUrl(dataUrl, filename, token) {
  return uploadMediaDataUrl(dataUrl, filename, token, 'Photo');
}

export async function uploadAudioFile(file, token) {
  if (!token) throw new Error('Please sign in again before uploading voice messages.');
  const mimeType = file.type.toLowerCase().split(';')[0];
  if (!SUPPORTED_AUDIO_TYPES.includes(mimeType)) {
    throw new Error('This browser audio format is not supported. Please try recording again.');
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error('Voice message exceeds the 5MB limit. Please record a shorter message.');
  }
  const normalizedFile = new File([file], file.name || 'voice-message', { type: mimeType });
  const reader = new FileReader();
  const dataUrl = await new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read the voice message.'));
    reader.readAsDataURL(normalizedFile);
  });
  return uploadMediaDataUrl(dataUrl, normalizedFile.name, token, 'Voice message');
}

async function uploadMediaDataUrl(dataUrl, filename, token, mediaLabel) {
  if (!token) throw new Error('Please sign in again before uploading media.');
  const response = await fetch(apiUrl('/api/upload'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ dataUrl, filename }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.url) {
    if (response.status === 413) {
      throw new Error(`${mediaLabel} exceeds the 5MB limit.`);
    }
    throw new Error(result.error || `${mediaLabel} upload failed. Please try again.`);
  }
  return result.url;
}
