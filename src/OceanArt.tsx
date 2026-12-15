import { useId } from 'react'

export default function OceanArt({ scene }: { scene: number }) {
  const id = useId()
  const sea = ['#33c4e7', '#4c388a', '#148caa'][scene]
  return <svg
    viewBox="0 0 90 130"
    className="art"
    aria-label="Ilustração do exemplo"
    role="img"
  >
    <defs>
      <radialGradient
        id={id}
        cx="48%"
        cy={scene === 1 ? '40%' : '0%'}
        r="88%"
      >
        <stop stopColor={sea} />
        <stop
          offset="1"
          stopColor="#050a20"
        />
      </radialGradient>
    </defs>
    <rect
      width="90"
      height="130"
      fill={'url(#' + id + ')'}
    />
    {scene !== 1 ? <>
      <path
        d="M21 0L0 86 39 0M40 0L23 99 50 0M55 0L68 81 60 0M68 0L90 64 72 0"
        fill="#bbf6ff"
        opacity=".15"
      />
      {Array.from({ length: 12 }, (_, i) => <path
        key={i}
        d={'M0 ' + i + 'q12 -3 26 0t31 0t34 -1'}
        fill="none"
        stroke="#ccffff"
        strokeWidth=".6"
        opacity={0.7 - i * 0.05}
      />)}
      <path
        d={scene === 2 ? 'M0 35L12 42 17 54 15 67 28 86 22 91 34 119 50 128 61 98 73 83 71 73 86 51 90 50V130H0Z' : 'M0 86L18 94 29 106 43 105 62 112 73 93 90 87V130H0Z'}
        fill="#041324"
      />
      <path
        d="M0 104L20 118 33 124 51 122 73 105 90 103V130H0Z"
        fill="#03091a"
      />
      {Array.from({ length: 9 }, (_, i) => <path
        key={i}
        transform={'translate(' + (13 + i * 13 % 66) + ' ' + (44 + i * 23 % 38) + ') scale(' + (0.35 + i / 25) + ')'}
        d="M-6 0Q-1 -4 5 0Q-1 4 -6 0L-10 3V-3Z"
        fill="#06192c"
      />)}
    </> : <g transform="rotate(-15 45 54)">
      {Array.from({ length: 11 }, (_, i) => <path
        key={i}
        d={'M' + (24 + 4 * i) + ' 54q-9 13 0 24t-5 ' + (15 + i * 3)}
        stroke={i % 2 ? '#89caff' : '#eca6ff'}
        strokeWidth={i % 3 ? 0.8 : 2}
        fill="none"
        opacity=".74"
      />)}
      <path
        d="M18 55C16 13 72 13 72 55Q43 68 18 55Z"
        fill="#ac73ee"
        stroke="#ffd8fb"
        strokeWidth="2"
      />
      <path
        d="M20 54Q41 39 70 54M27 57Q28 21 45 25Q62 22 64 57M40 59Q32 32 45 25Q55 28 50 60"
        fill="none"
        stroke="#ffe3fb"
        strokeWidth="2"
        opacity=".78"
      />
    </g>}
    {Array.from({ length: 78 }, (_, i) => <circle
      key={i}
      cx={i * 71 % 90}
      cy={i * i * 13 % 127}
      r={i % 4 === 0 ? 0.9 : 0.4}
      fill="white"
      opacity={0.14 + i % 7 / 15}
    />)}
  </svg>
}
