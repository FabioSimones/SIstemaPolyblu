import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// /api na mesma origem: em desenvolvimento, o Vite repassa ao backend Spring (127.0.0.1:8080).
// Cookies de sessão e de CSRF ficam na origem da interface (localhost:5173), sem CORS.
// POLYLINE_API_ALVO e POLYLINE_PORTA_INTERFACE só mudam isso no ambiente efêmero de integração.
const alvoDaApi = process.env.POLYLINE_API_ALVO ?? 'http://127.0.0.1:8080'
const portaDaInterface = Number(process.env.POLYLINE_PORTA_INTERFACE ?? 5173)

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: portaDaInterface,
    strictPort: true,
    proxy: {
      '/api': { target: alvoDaApi, changeOrigin: false },
    },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { sourcemap: false },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/testes/configuracao.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    restoreMocks: true,
  },
})
