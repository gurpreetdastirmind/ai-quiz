// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import 'dotenv/config';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    proxy: {
      '/api/gemini': {
        target: 'https://generativelanguage.googleapis.com',
        changeOrigin: true,
        rewrite: (path) =>
          path.replace(/^\/api\/gemini/, '/v1beta/models/gemini-2.0-flash:generateContent') +
          `?key=${process.env.GEMINI_API_KEY}`
      },
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  }
});