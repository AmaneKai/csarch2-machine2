import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [svelte()],
  resolve: { conditions: ['browser'] },
  test: {
    globals: true,
    passWithNoTests: true,
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
