import { offline } from './scripts/offline.ts'
import { sampleMetadata } from './scripts/sample.ts'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  define: { __DEMO_SUMMARIES__: JSON.stringify(sampleMetadata()) },
  plugins: [react(), tailwindcss(), offline()],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
})
