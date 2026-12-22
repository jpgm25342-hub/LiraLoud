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
 * Copia los recursos estáticos vigentes de `web/` (assets, docs, ícono y créditos)
 * hacia `web/dist/` para que el build SPA funcione tanto en Vite preview como en pywebview,
 * sin copiar carpetas legadas (`js/` ni `componentes/`).
 */
function copySpaStaticAssetsPlugin(): Plugin {
  const entriesToCopy = [
    'assets',
    'docs',
    'LiraLoud.ico',
    'CREDITS.txt',
  ];

  return {
    name: 'liraloud-copy-spa-static-assets',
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

function resolverChunkManual(id: string): string | undefined {
  const norm = id.replace(/\\/g, '/');
  if (norm.includes('/node_modules/preact') || norm.includes('/node_modules/nanostores') || norm.includes('/node_modules/@nanostores')) {
    return 'vendor-preact';
  }
  if (norm.includes('/web/src/i18n/locales/')) {
    return 'i18n-locales';
  }
  if (norm.includes('/web/src/components/liraAI/')) {
    return 'feature-lira-ai';
  }
  if (norm.includes('/web/src/components/config/')) {
    return 'feature-config';
  }
  if (
    norm.includes('/web/src/components/teatro/') ||
    norm.includes('/web/src/components/diccionario/') ||
    norm.includes('/web/src/components/exportadorMP3/')
  ) {
    return 'feature-estudio-audio';
  }
  return undefined;
}

export default defineConfig({
  root: WEB_ROOT,
  base: './',
  plugins: [resolveV3EntryHtmlPlugin(), preact(), copySpaStaticAssetsPlugin()],
  build: {
    outDir: DIST_DIR,
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/v3-main.js',
        manualChunks: resolverChunkManual,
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
