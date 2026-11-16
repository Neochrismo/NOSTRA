import process from 'node:process';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const https = env.DEV_HTTPS === '1' ? {
    key: readFileSync(env.DEV_HTTPS_KEY || '.certs/dev-key.pem'),
    cert: readFileSync(env.DEV_HTTPS_CERT || '.certs/dev-cert.pem'),
  } : undefined;
  return {
    plugins: [react(), tailwindcss(), {
      name: 'nostra-local-certificate-download',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use('/__dev/nostra-ca.crt', (req, res, next) => {
          if (!['GET', 'HEAD'].includes(req.method) || req.url !== '/') return next();
          const certificate = fileURLToPath(new URL('./.certs/ca/rootCA.pem', import.meta.url));
          if (!existsSync(certificate)) { res.statusCode = 404; return res.end('Run npm run https:setup on the laptop first.'); }
          res.setHeader('Content-Type', 'application/x-x509-ca-cert');
          res.setHeader('Content-Disposition', 'attachment; filename="nostra-development-ca.crt"');
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.end(req.method === 'HEAD' ? undefined : readFileSync(certificate));
        });
      },
    }],
    server: {
      host: '0.0.0.0', port: 5173, strictPort: true, https,
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.certs/**'] },
      proxy: { '/api': { target: env.API_PROXY_TARGET || 'http://127.0.0.1:4000', changeOrigin: false } },
    },
  };
});
