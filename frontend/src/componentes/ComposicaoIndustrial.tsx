/**
 * Composição gráfica própria (sem imagem de terceiros): corte técnico de um perfil extrudado de PVC com câmaras,
 * linhas de cota sem números e grânulos de composto. Puramente decorativa (aria-hidden).
 */
export function ComposicaoIndustrial({ className }: { className?: string | undefined }) {
  const graos = [
    [470, 520, 9, 'b'], [492, 548, 7, 'b'], [512, 520, 6, 'l'], [446, 556, 8, 'b'], [530, 556, 9, 'l'], [470, 584, 7, 'b'],
    [500, 600, 10, 'b'], [548, 590, 6, 'b'], [428, 600, 6, 'l'], [530, 628, 8, 'b'], [458, 628, 7, 'l'], [492, 650, 6, 'b'],
    [566, 624, 7, 'b'], [416, 646, 8, 'b'], [552, 660, 9, 'l'], [520, 676, 6, 'b'], [446, 682, 9, 'b'], [584, 652, 5, 'l'],
    [478, 704, 7, 'b'], [596, 690, 7, 'b'], [404, 690, 5, 'b'], [540, 708, 8, 'l'], [512, 586, 5, 'l'], [582, 600, 6, 'b'],
  ] as const
  return (
    <svg className={className} viewBox="0 0 640 760" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="grade" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0H0V32" stroke="#232321" strokeWidth="1" />
        </pattern>
        <linearGradient id="esmaecer" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141414" stopOpacity="0" />
          <stop offset="1" stopColor="#141414" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <rect width="640" height="760" fill="url(#grade)" />

      {/* Perfil extrudado em corte (multicâmaras) */}
      <g transform="translate(112 214)" strokeLinejoin="round">
        <path
          d="M0 24 H34 V0 H302 V24 H336 V196 H302 V236 H190 V208 H146 V236 H34 V196 H0 Z"
          stroke="#8A8A86"
          strokeWidth="2"
          fill="#1B1B1A"
        />
        <g stroke="#5E5E5A" strokeWidth="1.5">
          <rect x="48" y="14" width="114" height="88" rx="3" />
          <rect x="176" y="14" width="112" height="88" rx="3" />
          <rect x="48" y="116" width="240" height="66" rx="3" />
          <rect x="14" y="38" width="20" height="144" rx="2" />
          <rect x="302" y="38" width="20" height="144" rx="2" />
          <path d="M60 196 H130 M206 196 H276" />
        </g>
        {/* Lábio de vedação, destacado em laranja (detalhe da marca) */}
        <path d="M146 236 V256 H190 V236" stroke="#EF3F00" strokeWidth="2" />

        {/* Linhas de cota, sem valores */}
        <g stroke="#6F6F6B" strokeWidth="1">
          <path d="M0 -34 V-14 M336 -34 V-14 M0 -24 H336" />
          <path d="M-6 -24 L6 -24 M330 -24 L342 -24" strokeWidth="1.5" />
          <path d="M366 24 H386 M366 196 H386 M376 24 V196" />
        </g>
        <g stroke="#EF3F00" strokeWidth="1.5">
          <path d="M146 288 V272 M190 288 V272 M146 280 H190" />
        </g>
      </g>

      {/* Marca de corte no canto */}
      <g stroke="#EF3F00" strokeWidth="2">
        <path d="M600 148 V124 H576" />
      </g>

      {/* Grânulos de composto (agrupados à direita, entre o perfil e o lema) */}
      <g transform="translate(520 500) scale(0.8) translate(-500 -610)">
        {graos.map(([x, y, r, tipo], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill={tipo === 'l' ? '#EF3F00' : '#EDEDE8'} fillOpacity={tipo === 'l' ? 0.95 : 0.9} />
        ))}
      </g>
      <rect y="560" width="640" height="200" fill="url(#esmaecer)" />
    </svg>
  )
}
