const rawBase = (import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/$/, '');

export function apiUrl(path) {
  if (!path.startsWith('/')) return `${rawBase}/${path}`;
  return `${rawBase}${path}`;
}

export function getSocketBaseUrl() {
  return rawBase || undefined;
}
