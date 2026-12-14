import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  // `npm run dev:lan`: open the app on a phone. Browsers only allow the microphone over HTTPS
  // (or on localhost), and the phone cannot reach the API at localhost, so it is proxied.
  const lan = mode === 'lan';
  if (lan) process.env.VITE_API_URL = '/api';

  return {
    cacheDir: lan ? 'node_modules/.vite-lan' : 'node_modules/.vite', // both servers can run at once
    plugins: [react(), lan && basicSsl()],
    server: {
      port: lan ? 5174 : 5173,
      strictPort: true,
      fs: { allow: ['.', '../docs/diagrams'] }, // the About page shows these diagrams
      ...(lan && {
        host: true,
        proxy: {
          '/api': {
            target: 'http://127.0.0.1:8000',
            ws: true, // speech recognition while recording
            rewrite: (path: string) => path.replace(/^\/api/, ''),
          },
        },
      }),
    },
  };
});
