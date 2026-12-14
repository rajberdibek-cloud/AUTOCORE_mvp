import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Backend мекенжайы: локалды іске қосқанда http://localhost:3000
const API = process.env.VITE_API_PROXY || 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': API } },
  preview: { port: 4173, proxy: { '/api': API } },
});
