import {
  CircleX, Contrast, Copy, Crop, Droplet, Expand, Focus, Lock, Move, Paintbrush,
  RotateCw, Scan, Sun, Thermometer, WandSparkles, type LucideIcon,
} from 'lucide-react'
import type { Operation } from './core'

const glyphs: Record<Operation, [LucideIcon, string?]> = {
  dodge: [Sun, '+'], burn: [Sun, '−'],
  contrast_up: [Contrast, '+'], contrast_down: [Contrast, '−'],
  saturate: [Droplet, '+'], desaturate: [Droplet, '−'],
  warm: [Thermometer, '↑'], cool: [Thermometer, '↓'],
  sharpen: [Focus, '+'], soften: [Scan, '−'],
  remove: [CircleX], clone: [Copy], move: [Move], crop: [Crop], extend: [Expand],
  rotate: [RotateCw], recolor: [Paintbrush], create: [WandSparkles], preserve: [Lock],
}

export function Glyph({ op, size = 20 }: { op: Operation; size?: number }) {
  const [Icon, sign] = glyphs[op]
  return (
    <svg width={size} height={size} viewBox="0 0 30 24" aria-hidden="true" focusable="false">
      <Icon x={sign ? 1 : 4} y={2} width={20} height={20} strokeWidth={1.8} />
      {sign && <text x="21" y="16" fill="currentColor" fontSize="12" fontWeight="600">{sign}</text>}
    </svg>
  )
}
