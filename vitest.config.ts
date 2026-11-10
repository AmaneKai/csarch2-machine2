import { defineConfig } from 'vitest/config'

// Vitest covers the core logic (src/entities and feature models). No DOM needed.
export default defineConfig({
  test: {
    globals: true,
    passWithNoTests: true,
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
