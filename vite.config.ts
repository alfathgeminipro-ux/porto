import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import type {IncomingMessage, ServerResponse} from 'http';

function createApkMiddleware() {
  const publicRoot = path.resolve(__dirname, 'public');
  const distRoot = path.resolve(__dirname, 'dist');

  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = (req.url || '').split('?')[0];
    const isApkRoute = /^\/apk\//i.test(rawUrl) || rawUrl.toLowerCase().endsWith('.apk');
    if (!isApkRoute) {
      return next();
    }

    let decodedPath = rawUrl;
    try {
      decodedPath = decodeURIComponent(rawUrl);
    } catch {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({error: 'INVALID_PATH', message: 'Path file APK tidak valid.'}));
      return;
    }

    const cleanRel = decodedPath.replace(/^\/+/, '');
    const candidatePublic = path.resolve(publicRoot, cleanRel);
    const candidateDist = path.resolve(distRoot, cleanRel);

    const resolveValidFile = (candidate: string, root: string): string | null => {
      if (!candidate.startsWith(root + path.sep)) return null;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
      return null;
    };

    const apkPath = resolveValidFile(candidatePublic, publicRoot) || resolveValidFile(candidateDist, distRoot);
    if (!apkPath) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(
        JSON.stringify({
          error: 'APK_NOT_FOUND',
          message: 'File APK belum tersedia di server.',
          path: rawUrl,
        }),
      );
      return;
    }

    const stat = fs.statSync(apkPath);
    const fileName = path.basename(apkPath).replace(/["\r\n]/g, '');
    const isApkFile = fileName.toLowerCase().endsWith('.apk');

    res.statusCode = 200;
    res.setHeader(
      'Content-Type',
      isApkFile ? 'application/vnd.android.package-archive' : 'application/octet-stream',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache');

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    fs.createReadStream(apkPath).pipe(res);
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Serve /apk/*.apk files from public/apk with proper Android package MIME headers
      // and return structured JSON 404 (never index.html SPA fallback) if missing.
      {
        name: 'apk-binary-handler',
        configureServer(server) {
          server.middlewares.use(createApkMiddleware());
        },
        configurePreviewServer(server) {
          server.middlewares.use(createApkMiddleware());
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
