import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The instructor's wording lives in packs/private, which git ignores. A plain build leaves it
// out so a published site never carries it; `npm run dev` and `npm run build:private` include it.
export default defineConfig(({ mode }) => ({
  base: './',
  // Browsers keep saved work per address, so a different port would look like lost work.
  server: { port: 5199, strictPort: true },
  preview: { port: 5199, strictPort: true },
  plugins: [react()],
  define: { __PRIVATE_PACKS__: JSON.stringify(mode === 'development' || mode === 'private') },
  test: { environment: 'jsdom', globals: true, include: ['src/**/*.test.{ts,tsx}'] },
}))
