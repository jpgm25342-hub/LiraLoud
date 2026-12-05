import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WEB_ROOT = path.resolve(__dirname, 'web');
const DIST_DIR = path.resolve(__dirname, 'web', 'dist');

/**
 * Copia los recursos legados de `web/` (scripts clásicos, fragmentos HTML de `componentes/`,
 * assets y archivos raíz) hacia `web/dist/` para que la app híbrida funcione durante
 * la migración incremental hacia v3 sin romper ninguna pantalla existente.
 */
function copyLegacyWebAssetsPlugin(): Plugin {
  const entriesToCopy = [
    'js',
    'componentes',
    'assets',
    'docs',
    'LiraLoud.ico',
    'CREDITS.txt',
  ];

  return {
    name: 'liraloud-copy-legacy-web-assets',
    apply: 'build',
    closeBundle() {
      for (const entry of entriesToCopy) {
        const src = path.join(WEB_ROOT, entry);
        const dest = path.join(DIST_DIR, entry);
        if (!fs.existsSync(src)) continue;
        fs.cpSync(src, dest, { recursive: true, force: true });
      }
    },
  };
}

/**
 * Permite que `web/index.html` referencie el bundle compilado (`dist/assets/v3-main.js`)
 * cuando pywebview sirve `web/` directamente con su servidor HTTP estático, mientras que
 * Vite (dev y build) resuelve el punto de entrada TypeScript `/src/main.tsx`.
 */
function resolveV3EntryHtmlPlugin(): Plugin {
  return {
    name: 'liraloud-resolve-v3-entry-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(
          'src="dist/assets/v3-main.js"',
          'src="/src/main.tsx"'
        );
      },
    },
  };
}

export default defineConfig({
  root: WEB_ROOT,
  base: './',
  plugins: [resolveV3EntryHtmlPlugin(), preact(), copyLegacyWebAssetsPlugin()],
  build: {
    outDir: DIST_DIR,
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/v3-main.js',
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
});
