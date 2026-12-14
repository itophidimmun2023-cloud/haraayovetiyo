process.env.AI_STUDIO_UNIFIED = 'true';
process.env.PORT = process.env.PORT || '3000';

if (process.argv.includes('--production')) {
  process.env.NODE_ENV = 'production';
}

await import('./server.js');
