import { useEffect } from 'react'
import { Link } from 'react-router'
import { Moldura } from '../componentes/Moldura'

export function PaginaNaoEncontrada() {
  useEffect(() => {
    document.title = 'Página não encontrada — Polyline'
  }, [])
  return (
    <Moldura>
      <h1>Página não encontrada</h1>
      <p>O endereço não existe nesta versão do sistema.</p>
      <p>
        <Link to="/">Voltar ao início</Link>
      </p>
    </Moldura>
  )
}
