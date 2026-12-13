import adapter from '@sveltejs/adapter-static'
import { sveltekit } from '@sveltejs/kit/vite'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  const { PAGES_BASE_PATH = '' } = loadEnv(mode, '.', 'PAGES_BASE_PATH')
  const base = PAGES_BASE_PATH === '/' ? '' : PAGES_BASE_PATH
  if (base && (!base.startsWith('/') || base.startsWith('//') || base.endsWith('/'))) {
    throw new Error('PAGES_BASE_PATH must be empty or a path like /avatar-studio')
  }
  return {
    plugins: [
      sveltekit({
        compilerOptions: {
          runes: ({ filename }) =>
            filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
        },
        adapter: adapter(),
        paths: { base: base as '' | `/${string}` },
      }),
    ],
    test: { include: ['src/**/*.test.ts'], environment: 'node' },
  }
})
