import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';
import { injectCsp } from './scripts/csp.ts';
import { applyDwgEngine, resolveDwgEngine, stripDwgText } from './scripts/dwg-build.ts';
import { writePrecache } from './scripts/precache.ts';

/** PWA: يحقن CSP في index.html ويكتب قائمة التخزين المسبق داخل sw.js بعد البناء. */
function pwa(engine: string): Plugin {
  let outDir = 'dist';
  return {
    name: 'cad-view-pwa',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) => injectCsp(engine === 'none' ? stripDwgText(html) : html),
    },
    closeBundle() {
      applyDwgEngine(outDir, engine);
      const { version, files } = writePrecache(outDir);
      console.log(`[pwa] precache v${version}: ${files.length} files`);
    },
  };
}

/** معرّف النسخة: رمز الإيداع المختصر + وقت البناء (يظهر في تقرير التشخيص لمعرفة النسخة التي تعمل). */
function buildId(): string {
  let sha = process.env['GITHUB_SHA']?.slice(0, 7) ?? '';
  if (!sha) {
    try {
      sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      sha = 'dev';
    }
  }
  return `${sha} ${new Date().toISOString().slice(0, 16).replace('T', ' ')}Z`;
}

export default defineConfig(({ mode, command }) => {
  // CADVIEW_DWG=none أو --mode nodwg: نسخة DXF فقط بدون أي محرك DWG. راجع docs/DWG-ENGINES.md
  const engine = resolveDwgEngine(mode, process.env.CADVIEW_DWG);
  return {
    // مسارات نسبية ليعمل التطبيق من أي مجلد، ومن داخل Capacitor
    base: './',
    plugins: [react(), pwa(engine)],
    define: {
      // الـ service worker يُسجَّل في النسخة المبنية فقط (وليس في خادم التطوير)
      __PWA__: JSON.stringify(command === 'build'),
      __DWG_ENGINE__: JSON.stringify(engine),
      __BUILD_ID__: JSON.stringify(buildId()),
    },
    // Worker بصيغة ES ليستطيع تحميل محرك WASM بـ import()
    worker: { format: 'es' },
    build: {
      target: 'es2022',
      sourcemap: false,
    },
    test: {
      environment: 'node',
      include: ['tests/**/*.test.ts'],
    },
  };
});
