import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist', 'android']),
  js.configs.recommended,
  tseslint.configs.strict,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }] } },
  reactHooks.configs.flat.recommended,
  { files: ['pc/*.js'], languageOptions: { globals: { Response: 'readonly', URL: 'readonly' } } },
])
