import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  optimizeDeps: {
    // Only imported from the workers or the on-demand deploy code. Pre-bundling
    // them avoids a page reload (or a broken worker) the first time they load
    // in dev.
    include: [
      'viem',
      'viem/chains',
      '@noble/hashes/sha3.js',
      '@rainbow-me/rainbowkit',
      '@rainbow-me/rainbowkit/wallets',
      'wagmi',
      '@tanstack/react-query',
    ],
  },
})
