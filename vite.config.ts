import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const geoServerPath = '/geoserver'
const geoServerTarget = 'http://127.0.0.1:8090'

export default defineConfig({
	plugins: [vue()],
	server: {
		proxy: {
			[geoServerPath]: {
				target: geoServerTarget,
				changeOrigin: true,
			},
		},
	},
	preview: {
		proxy: {
			[geoServerPath]: {
				target: geoServerTarget,
				changeOrigin: true,
			},
		},
	},
})
