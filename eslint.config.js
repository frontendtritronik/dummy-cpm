import js from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import eslintPluginBetterTailwindcss from 'eslint-plugin-better-tailwindcss'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Spec, mock MSW dan setup test boleh memakai mock serta deep import fitur.
const runtimeImportIgnores = [
  'src/**/*.spec.{ts,tsx}',
  'src/mocks/**',
  'src/features/*/mocks/**',
  'src/app/test-setup.ts',
]

const basePatterns = [
  {
    regex: '^@/features/[^/]+/.+',
    message:
      'Impor fitur lain lewat barrel publiknya (@/features/<fitur>), bukan path internal.',
  },
  {
    regex: '(^|/)mocks(/|$)',
    message:
      'Mock hanya untuk test, src/mocks dan main.tsx (DEV); jangan diimpor kode runtime.',
  },
]

const sharedToFeaturePattern = {
  regex: '^@/features(/|$)',
  message:
    'Shared layer (components, lib, hooks) tidak boleh bergantung pada fitur.',
}

const featureLibToPagesPattern = {
  regex: '(^|/)pages(/|$)',
  message:
    'lib fitur tidak boleh bergantung pada pages; pindahkan tipe bersama ke types/.',
}

export default defineConfig([
  globalIgnores([
    'dist',
    'coverage',
    'public/mockServiceWorker.js',
    'src/app/routeTree.gen.ts',
  ]),
  {
    files: [
      'scripts/ai-config/**/*.js',
      'scripts/template-clean/**/*.js',
      'scripts/skills-sync/**/*.js',
      'scripts/run-python.mjs',
      'vitest.ai-config.config.js',
    ],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'better-tailwindcss': eslintPluginBetterTailwindcss,
    },
    settings: {
      'better-tailwindcss': {
        entryPoint: 'src/index.css',
      },
    },
    rules: {
      'react-refresh/only-export-components': ['off'],
      'better-tailwindcss/no-unknown-classes': 'error',
      'better-tailwindcss/no-conflicting-classes': 'error',
      // 'better-tailwindcss/enforce-canonical-classes': 'warn', // TODO: uncomment when ready
      // 'better-tailwindcss/enforce-shorthand-classes': 'warn', // TODO: uncomment when ready
    },
  },
  // Batas modul (.agents/rules/architecture.md). Aturan yang sama di blok berikutnya
  // menimpa blok sebelumnya, jadi tiap blok memuat daftar pola lengkap cakupannya.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: runtimeImportIgnores,
    rules: {
      'no-restricted-imports': ['error', { patterns: basePatterns }],
    },
  },
  {
    files: [
      'src/components/**/*.{ts,tsx}',
      'src/lib/**/*.{ts,tsx}',
      'src/hooks/**/*.{ts,tsx}',
    ],
    ignores: [
      ...runtimeImportIgnores,
      // ARCH-003: app-shell masih bergantung pada session auth; hapus setelah session dipindah ke src/app.
      'src/components/app-shell/app-breadcrumbs.tsx',
      'src/components/app-shell/app-sidebar.tsx',
      'src/components/app-shell/user-menu.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [...basePatterns, sharedToFeaturePattern] },
      ],
    },
  },
  {
    files: ['src/features/*/lib/**/*.{ts,tsx}'],
    ignores: [
      ...runtimeImportIgnores,
      // ARCH-015: tipe route search masih didefinisikan di pages; hapus setelah dipindah ke types/.
      'src/features/roles/lib/roles-search.schema.ts',
      'src/features/users/lib/users-search.schema.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [...basePatterns, featureLibToPagesPattern] },
      ],
    },
  },
  eslintConfigPrettier,
])
