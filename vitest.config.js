import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['**/*.test.{js,ts,jsx,tsx,mjs}'],
    coverage: {
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.{js,mjs}'],
      exclude: ['src/**/*.test.{js,mjs}', 'src/main.js'],
    },
  },
})