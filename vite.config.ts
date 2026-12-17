/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'

function excludeMswWorkerInProduction(mode: string): Plugin {
  return {
    name: 'exclude-msw-worker-in-production',
    apply: 'build',
    closeBundle() {
      if (mode === 'production') {
        fs.rmSync(
          path.resolve(import.meta.dirname, 'dist/mockServiceWorker.js'),
          { force: true },
        )
      }
    },
  }
}

const isVitest = Boolean(process.env.VITEST)
const defaultMaxWorkers = Math.min(
  4,
  Math.max(2, Math.floor(os.availableParallelism() / 2)),
)

const jsdomTsSpecs = [
  'src/**/*.api.spec.ts',
  'src/app/env.spec.ts',
  'src/app/msw-bootstrap.spec.ts',
  'src/lib/axios.spec.ts',
  'src/mocks/msw.spec.ts',
]

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: isVitest
    ? [react()]
    : [
        tanstackRouter({
          target: 'react',
          autoCodeSplitting: true,
          routesDirectory: './src/app/routes',
          generatedRouteTree: './src/app/routeTree.gen.ts',
          routeTreeFileHeader: [
            '// @ts-nocheck',
            '// noinspection JSUnusedGlobalSymbols',
          ],
        }),
        react(),
        tailwindcss(),
        excludeMswWorkerInProduction(mode),
      ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    globals: true,
    pool: 'threads',
    maxWorkers: defaultMaxWorkers,
    execArgv: ['--no-experimental-webstorage'],
    testTimeout: 15000,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit-node',
          environment: 'node',
          include: ['src/**/*.spec.ts'],
          exclude: jsdomTsSpecs,
        },
      },
      {
        extends: true,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          setupFiles: ['./src/app/test-setup.ts'],
          include: ['src/**/*.spec.tsx', ...jsdomTsSpecs],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'node_modules/',
        'src/app/test-setup.ts',
        'src/app/routeTree.gen.ts',
      ],
      // Baseline 2026-12-04 (issue #53), dibulatkan ke bawah dari hasil terukur
      // 84.25 / 75.96 / 86.33 / 86.14. Naikkan hanya bersama penambahan test.
      thresholds: {
        statements: 84,
        branches: 75,
        functions: 86,
        lines: 86,
      },
    },
  },
}))
