import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'

// Preact instead of React (same components, ~10x smaller library), and the page is
// pre-rendered into index.html at build time, so text shows before any script runs.
export default defineConfig({
  plugins: [preact({ prerender: { enabled: true, renderTarget: '#root' } })],
})
