export function getHealthStatus(_req, res) {
  res.json({
    status: 'ok',
    service: 'haraayo-vetiyo',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    cloudinaryConfigured: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    ),
    mongodbConfigured: Boolean(process.env.MONGODB_URI),
  });
}
