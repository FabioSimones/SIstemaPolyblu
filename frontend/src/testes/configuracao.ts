import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
  toast.dismiss() // o estado das notificações é global na biblioteca: nada passa de um teste para o outro
  vi.unstubAllGlobals()
})
