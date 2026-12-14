export function apiNotFoundHandler(req, res) {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, _req, res, _next) {
  const status = err?.statusCode || err?.status || 500;
  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(status).json({ error: message });
}
