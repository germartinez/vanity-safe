import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { type Plugin, defineConfig } from 'vite'

// GitHub Pages has no rewrites: it serves 404.html for any unknown path, so a copy of
// the page there opens /ideas and /speed-test directly too
const spaFallback = (): Plugin => ({
  name: 'spa-fallback',
  apply: 'build',
  // After Vite's own plugins, which only add the page at the very end
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html']
    if (page?.type === 'asset') {
      this.emitFile({ type: 'asset', fileName: '404.html', source: page.source })
    }
  },
})

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // GitHub Pages serves the production build from /vanity-safe/
  base: command === 'build' ? '/vanity-safe/' : '/',
  plugins: [react(), tailwindcss(), spaFallback()],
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
}))
