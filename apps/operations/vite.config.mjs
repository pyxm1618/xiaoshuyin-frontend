import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        operations: fileURLToPath(new URL('./index.html', import.meta.url)),
        'account-session-host': fileURLToPath(new URL('./account-session-host.ts', import.meta.url)),
      },
      preserveEntrySignatures: 'strict',
      output: {
        entryFileNames: (entry) => entry.name === 'account-session-host'
          ? 'account-session-host.js'
          : 'assets/[name]-[hash].js',
      },
    },
  },
});
