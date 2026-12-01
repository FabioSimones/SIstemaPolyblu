import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, vi } from 'vitest'

// shortcut: o jsdom não implementa <dialog> modal; o substituto só abre e fecha. Fundo inerte, Esc e devolução do
// foco são do navegador e ficam cobertos pelos testes de navegador (e2e/navegacao.spec.ts).
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.hasAttribute('open')) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

afterEach(() => {
  cleanup()
  toast.dismiss() // o estado das notificações é global na biblioteca: nada passa de um teste para o outro
  vi.unstubAllGlobals()
})
