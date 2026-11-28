import { defineConfig, devices } from '@playwright/test'

// Integração no navegador com o backend REAL e o servidor de desenvolvimento do Vite. Use e2e/integracao-efemera.ps1:
// ele sobe um PostgreSQL 18.7 descartável, a API (perfil dev, contas fictícias com senha aleatória da execução) e
// define POLYLINE_E2E_SENHA, POLYLINE_API_ALVO e POLYLINE_PORTA_INTERFACE. Os bancos locais não são usados.
// Usa o Edge instalado no sistema (channel "msedge"): nenhum navegador é baixado.
const porta = Number(process.env.POLYLINE_PORTA_INTERFACE ?? 5173)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${porta}`,
    channel: 'msedge',
    trace: 'off',
    screenshot: 'off',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Edge'], channel: 'msedge', viewport: { width: 1440, height: 900 } } },
    { name: 'celular', use: { channel: 'msedge', viewport: { width: 390, height: 844 }, isMobile: false, hasTouch: true } },
  ],
  webServer: {
    command: 'npm run dev',
    url: `http://localhost:${porta}`,
    // Nunca reaproveita outro servidor: garante o proxy para a API desta execução.
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
