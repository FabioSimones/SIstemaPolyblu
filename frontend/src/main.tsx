import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { Aplicacao } from './Aplicacao'
import { rotas } from './rotas'
import { criarClienteDeConsultas } from './sessao/consultas'
import './estilo/global.css'

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Elemento #raiz não encontrado')

createRoot(raiz).render(
  <StrictMode>
    <Aplicacao consultas={criarClienteDeConsultas()} roteador={createBrowserRouter(rotas)} />
  </StrictMode>,
)
