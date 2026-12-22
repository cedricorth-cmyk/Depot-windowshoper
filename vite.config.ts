import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative Pfade: läuft unter jedem GitHub-Pages-Unterverzeichnis.
export default defineConfig({
  base: './',
  plugins: [react()],
  // Fast alles davon ist die Diagramm-Bibliothek; ein Aufteilen lohnt hier nicht.
  build: { chunkSizeWarningLimit: 750 },
});
