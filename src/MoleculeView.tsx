import {
  bondDirections,
  classify,
  lonePairDirections,
  type MoleculeState,
} from './vsepr'

type Props = {
  state: MoleculeState
  exportId?: string
}

const SIZE = 420
const CX = SIZE / 2
const CY = SIZE / 2
const BOND_LEN = 118
const LONE_LEN = 78

export function MoleculeView({ state, exportId = 'molecule-stage' }: Props) {
  const result = classify(state.bonds, state.lonePairs)
  const bonds = bondDirections(state.bonds, state.lonePairs)
  const lones = lonePairDirections(state.bonds, state.lonePairs)

  return (
    <div
      id={exportId}
      className="molecule-stage"
      role="img"
      aria-label={`${state.title}: ${result.molecularGeometry}, ${result.axe}`}
    >
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="molecule-svg">
        <defs>
          <radialGradient id="atomGlow" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#7dd3c7" />
            <stop offset="55%" stopColor="#1a6b63" />
            <stop offset="100%" stopColor="#0d3d3a" />
          </radialGradient>
          <radialGradient id="ligandGlow" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#f0e6d2" />
            <stop offset="70%" stopColor="#c4a574" />
            <stop offset="100%" stopColor="#8a6b3d" />
          </radialGradient>
          <filter id="softShadow" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow
              dx="0"
              dy="4"
              stdDeviation="4"
              floodColor="#041816"
              floodOpacity="0.45"
            />
          </filter>
        </defs>

        {/* subtle orbit rings */}
        <circle
          cx={CX}
          cy={CY}
          r={BOND_LEN}
          fill="none"
          stroke="rgba(125, 211, 199, 0.12)"
          strokeWidth="1"
          strokeDasharray="4 8"
        />

        {bonds.map((dir, i) => {
          const x2 = CX + dir.x * BOND_LEN
          const y2 = CY + dir.y * BOND_LEN
          return (
            <g key={`bond-${i}`} className="bond-group">
              <line
                x1={CX}
                y1={CY}
                x2={x2}
                y2={y2}
                stroke="#5ec4b6"
                strokeWidth="6"
                strokeLinecap="round"
                opacity="0.9"
              />
              <circle
                cx={x2}
                cy={y2}
                r="22"
                fill="url(#ligandGlow)"
                filter="url(#softShadow)"
              />
              <text
                x={x2}
                y={y2 + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                className="atom-label ligand"
              >
                {state.ligandLabel}
              </text>
            </g>
          )
        })}

        {lones.map((dir, i) => {
          const bx = CX + dir.x * (LONE_LEN * 0.35)
          const by = CY + dir.y * (LONE_LEN * 0.35)
          const tipX = CX + dir.x * LONE_LEN
          const tipY = CY + dir.y * LONE_LEN
          const ox = -dir.y
          const oy = dir.x
          const d1x = tipX + ox * 10
          const d1y = tipY + oy * 10
          const d2x = tipX - ox * 10
          const d2y = tipY - oy * 10
          return (
            <g key={`lone-${i}`} className="lone-group">
              <path
                d={`M ${bx} ${by} Q ${tipX} ${tipY} ${d1x} ${d1y} M ${bx} ${by} Q ${tipX} ${tipY} ${d2x} ${d2y}`}
                fill="none"
                stroke="#e8a54b"
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity="0.95"
              />
              <circle cx={d1x} cy={d1y} r="5.5" fill="#f0b35c" />
              <circle cx={d2x} cy={d2y} r="5.5" fill="#f0b35c" />
            </g>
          )
        })}

        <circle
          cx={CX}
          cy={CY}
          r="32"
          fill="url(#atomGlow)"
          filter="url(#softShadow)"
        />
        <text
          x={CX}
          y={CY + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          className="atom-label central"
        >
          {state.centralLabel}
        </text>
      </svg>

      <div className="stage-caption">
        <span className="caption-axe">{result.axe}</span>
        <span className="caption-shape">
          {result.valid ? result.molecularGeometry : 'Build a valid model'}
        </span>
      </div>
    </div>
  )
}
