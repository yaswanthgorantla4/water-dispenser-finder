import mainConfig from '@dataport/eslint-config-geodev'
import browserConfig from '@dataport/eslint-config-geodev/browser'
import htmlConfig from '@dataport/eslint-config-geodev/html'
import nodeConfig from '@dataport/eslint-config-geodev/node'
import tsConfig from '@dataport/eslint-config-geodev/typescript'
import tsVueConfig from '@dataport/eslint-config-geodev/typescript-vue'
import vueConfig from '@dataport/eslint-config-geodev/vue'
import { defineConfig } from 'eslint/config'

export default defineConfig([
	{
		ignores: [
			'dist/**',
			'node_modules/**',
			'coverage/**',
		],
	},
	{
		files: ['**/*.js', '**/*.ts', '**/*.vue'],
		extends: [mainConfig],
	},
	{
		files: ['*.config.js', '*.config.ts'],
		extends: [nodeConfig],
	},
	{
		files: ['src/**/*.ts', 'src/**/*.vue'],
		extends: [browserConfig],
	},
	{
		files: ['**/*.ts'],
		extends: [tsConfig],
	},
	{
		files: ['**/*.vue'],
		extends: [vueConfig, tsVueConfig],
	},
	{
		files: ['**/*.html'],
		extends: [htmlConfig],
	},
])
