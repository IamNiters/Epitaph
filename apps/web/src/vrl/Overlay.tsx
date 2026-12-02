import { useId } from 'react'
import { anchorOffset, center, operations, type Annotation, type Region } from './core'
import { Glyph } from './glyphs'

export function Shape({ region, ...style }: {
  region: Region; fill: string; stroke: string; strokeWidth?: number; strokeDasharray?: string
}) {
  const props = { ...style, vectorEffect: 'non-scaling-stroke' as const }
  if (region.kind === 'mask') return null
  if (region.kind === 'global') return <rect x={0} y={0} width={1000} height={1000} {...props} />
  if (region.kind === 'polygon') return <polygon points={region.points.map((p) => [p.x * 1000, p.y * 1000].join(',')).join(' ')} {...props} />
  const { x, y, width, height } = region
  if (region.kind === 'ellipse') {
    return <ellipse cx={(x + width / 2) * 1000} cy={(y + height / 2) * 1000} rx={width * 500} ry={height * 500} {...props} />
  }
  return <rect x={x * 1000} y={y * 1000} width={width * 1000} height={height * 1000} {...props} />
}

export function Overlay({ annotations, selected, draft, hidden, badges = true }: {
  annotations: Annotation[]; selected?: string; draft?: Region; hidden?: Set<string>; badges?: boolean
}) {
  const hatch = useId()
  const arrow = useId()
  const visible = annotations.filter((a) => a.enabled && !hidden?.has(a.id))
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <defs>
          <pattern id={hatch} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0V12" stroke="white" opacity=".65" strokeWidth="4" />
          </pattern>
          <marker id={arrow} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 Z" fill="#ddd0ff" />
          </marker>
        </defs>
        {visible.map((a) => {
          const protectedRegion = a.op === 'preserve'
          const active = selected === a.id
          const color = protectedRegion ? '#fff' : '#dccbff'
          const shift = a.op === 'clone' || a.op === 'move' ? anchorOffset(a) : null
          const origin = a.op === 'clone' ? a.params.sourceAnchor : center(a.region)
          return (
            <g key={a.id}>
              <Shape region={a.region} fill={protectedRegion ? 'url(#' + hatch + ')' : 'rgba(147,104,235,.16)'} stroke={color} strokeWidth={active ? 3 : 1.5} />
              {shift && <g transform={'translate(' + shift.x * 1000 + ' ' + shift.y * 1000 + ')'}>
                <Shape region={a.region} fill="none" stroke={color} strokeWidth={2} strokeDasharray="5 4" />
              </g>}
              {shift && <line x1={origin.x * 1000} y1={origin.y * 1000} x2={(origin.x + shift.x) * 1000} y2={(origin.y + shift.y) * 1000}
                stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" markerEnd={'url(#' + arrow + ')'} />}
            </g>
          )
        })}
        {draft && <Shape region={draft} fill="rgba(210,186,255,.25)" stroke="white" strokeWidth={2} strokeDasharray="5 3" />}
      </svg>
      {badges && visible.map((a) => {
        const p = center(a.region)
        const value = 'ev' in a.params ? a.params.ev + ' EV' : 'amount' in a.params ? a.params.amount + '%' :
          'degrees' in a.params ? a.params.degrees + '°' : null
        return (
          <span key={a.id} title={operations[a.op].fr}
            style={{ left: Math.min(93, Math.max(7, p.x * 100)) + '%', top: Math.min(94, Math.max(6, p.y * 100)) + '%' }}
            className="absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-md bg-stone-950/85 px-1.5 py-0.5 text-[10px] text-white ring-1 ring-white/40">
            <Glyph op={a.op} size={16} />{value}
          </span>
        )
      })}
    </div>
  )
}
