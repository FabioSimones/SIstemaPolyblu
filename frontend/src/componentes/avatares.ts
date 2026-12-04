import type { IdDoAvatar } from '../api/conta'
import avatar01 from '../assets/avatares/avatar-01.svg'
import avatar02 from '../assets/avatares/avatar-02.svg'
import avatar03 from '../assets/avatares/avatar-03.svg'
import avatar04 from '../assets/avatares/avatar-04.svg'
import avatar05 from '../assets/avatares/avatar-05.svg'
import avatar06 from '../assets/avatares/avatar-06.svg'
import avatar07 from '../assets/avatares/avatar-07.svg'
import avatar08 from '../assets/avatares/avatar-08.svg'

/** Avatares predefinidos (desenhos do projeto; origem em assets/avatares/ORIGEM.md), na ordem da escolha. */
export const AVATARES: { id: IdDoAvatar; nome: string; url: string }[] = [
  { id: 'avatar-01', nome: 'Perfil alveolar', url: avatar01 },
  { id: 'avatar-02', nome: 'Bobina', url: avatar02 },
  { id: 'avatar-03', nome: 'Forro em réguas', url: avatar03 },
  { id: 'avatar-04', nome: 'Rolos de laminação', url: avatar04 },
  { id: 'avatar-05', nome: 'Matriz de extrusão', url: avatar05 },
  { id: 'avatar-06', nome: 'Caixas empilhadas', url: avatar06 },
  { id: 'avatar-07', nome: 'Porca sextavada', url: avatar07 },
  { id: 'avatar-08', nome: 'Linha de cota', url: avatar08 },
]

export const avatarPorId = (id: string) => AVATARES.find((a) => a.id === id)
