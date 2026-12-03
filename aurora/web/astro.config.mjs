import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Static build: "npm run build" writes plain HTML/JS into ./dist, which the Express server serves.
// While developing, "npm run dev" serves the pages here and forwards /api calls to Express.
export default defineConfig({
  integrations: [react()],
  build: { format: 'file' }, // pages/book.astro -> dist/book.html (Express serves it at /book)
  server: { port: 4321 },
  vite: {
    server: {
      proxy: { '/api': 'http://localhost:3000' },
    },
  },
});
