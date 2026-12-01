import { useEffect, useRef } from 'react'

interface HeroAsciiMatrixProps {
  accent: string
  theme: 'light' | 'dark'
}

const GLYPHS = '01·:+×/\\|-=[]{}<>#*~░▒EPITAPH'

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  const num = Number.parseInt(full, 16)
  if (Number.isNaN(num)) return [185, 167, 247]
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

/**
 * App accents are pastels: fine on the dark background, nearly invisible on
 * the light one. In light mode the glyphs use a darkened version instead.
 */
function inkFor([r, g, b]: [number, number, number], isDark: boolean): [number, number, number] {
  if (isDark) return [r, g, b]
  const k = 0.55
  return [Math.round(r * k), Math.round(g * k), Math.round(b * k)]
}

// Glyph opacities per theme: [head, first trail glyph, rest of the trail]
const ALPHA = {
  dark: { head: 0.42, near: 0.24, trail: 0.15, still: 0.16 },
  light: { head: 0.55, near: 0.36, trail: 0.2, still: 0.22 },
}
const TRAIL_RGB = { dark: '214, 211, 209', light: '68, 64, 60' }

export function HeroAsciiMatrix({ accent, theme }: HeroAsciiMatrixProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const accentRgbRef = useRef<[number, number, number]>(hexToRgb(accent))
  const themeRef = useRef<'light' | 'dark'>(theme)

  useEffect(() => {
    accentRgbRef.current = hexToRgb(accent)
  }, [accent])

  useEffect(() => {
    themeRef.current = theme
  }, [theme])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const CELL = 22
    let cols = 0
    let rows = 0
    let drops: number[] = []
    let speeds: number[] = []
    let width = 0
    let height = 0

    function setupSize() {
      if (!canvas || !ctx) return
      const rect = canvas.getBoundingClientRect()
      width = Math.max(rect.width, 320)
      height = Math.max(rect.height, 320)
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const nextCols = Math.ceil(width / CELL)
      rows = Math.ceil(height / CELL)
      if (nextCols !== cols) {
        cols = nextCols
        drops = Array.from({ length: cols }, () => Math.random() * rows * 1.4 - rows * 0.4)
        speeds = Array.from({ length: cols }, () => 0.22 + Math.random() * 0.34)
      }
      ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
    }

    setupSize()

    // Draw one subtle static frame when reduced-motion is preferred
    if (prefersReducedMotion) {
      const isDark = themeRef.current === 'dark'
      const [r, g, b] = inkFor(accentRgbRef.current, isDark)
      const a = isDark ? ALPHA.dark : ALPHA.light
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < cols; i += 2) {
        const yRow = Math.floor(Math.abs(Math.sin(i * 1.7)) * rows)
        for (let k = 0; k < 5; k++) {
          const row = yRow - k
          if (row < 0 || row > rows) continue
          const alpha = (1 - k / 5) * a.still
          ctx.fillStyle =
            k === 0
              ? `rgba(${r}, ${g}, ${b}, ${alpha * 1.6})`
              : `rgba(${isDark ? TRAIL_RGB.dark : TRAIL_RGB.light}, ${alpha})`
          const ch = GLYPHS[(i * 7 + k * 3) % GLYPHS.length]
          ctx.fillText(ch, i * CELL + CELL / 2, row * CELL + CELL / 2)
        }
      }
      return
    }

    let rafId = 0
    let lastTick = 0
    let isVisible = true
    let curR = accentRgbRef.current[0]
    let curG = accentRgbRef.current[1]
    let curB = accentRgbRef.current[2]

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries[0]?.isIntersecting ?? true
            },
            { threshold: 0.05 },
          )
        : null
    io?.observe(canvas)

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(setupSize) : null
    ro?.observe(canvas)

    // Smooth ~18fps gentle ASCII rain (ultra-lightweight)
    function render(now: number) {
      rafId = window.requestAnimationFrame(render)
      if (!isVisible || !ctx) return
      if (now - lastTick < 56) return
      lastTick = now

      const [tr, tg, tb] = accentRgbRef.current
      curR += (tr - curR) * 0.08
      curG += (tg - curG) * 0.08
      curB += (tb - curB) * 0.08

      const isDark = themeRef.current === 'dark'
      const a = isDark ? ALPHA.dark : ALPHA.light
      const trailRgb = isDark ? TRAIL_RGB.dark : TRAIL_RGB.light
      const [ir, ig, ib] = inkFor([Math.round(curR), Math.round(curG), Math.round(curB)], isDark)

      // Clear cleanly and draw soft trails (avoids permanent dark muddy buildup in light mode)
      ctx.clearRect(0, 0, width, height)

      const trailLen = 7
      for (let i = 0; i < cols; i++) {
        // Keep sparse columns for airy editorial elegance
        if (i % 2 === 1 && i % 5 !== 0) continue

        const head = drops[i]
        const headRow = Math.floor(head)

        for (let t = 0; t < trailLen; t++) {
          const rIdx = headRow - t
          if (rIdx < 0 || rIdx > rows + 1) continue

          const fade = 1 - t / trailLen
          const x = i * CELL + CELL / 2
          const y = rIdx * CELL + CELL / 2

          // Deterministic subtle shimmer glyph selection
          const seed = Math.abs(i * 31 + rIdx * 17 + (t === 0 ? Math.floor(now / 140) : 0))
          const ch = GLYPHS[seed % GLYPHS.length]

          if (t === 0) {
            ctx.fillStyle = `rgba(${ir}, ${ig}, ${ib}, ${a.head})`
          } else if (t === 1) {
            ctx.fillStyle = `rgba(${ir}, ${ig}, ${ib}, ${a.near * fade})`
          } else {
            ctx.fillStyle = `rgba(${trailRgb}, ${a.trail * fade})`
          }

          ctx.fillText(ch, x, y)
        }

        drops[i] = head + speeds[i]
        if ((drops[i] - trailLen) * CELL > height && Math.random() > 0.94) {
          drops[i] = -Math.random() * 6
          speeds[i] = 0.22 + Math.random() * 0.34
        }
      }
    }

    rafId = window.requestAnimationFrame(render)

    return () => {
      window.cancelAnimationFrame(rafId)
      io?.disconnect()
      ro?.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
      style={{
        WebkitMaskImage:
          'radial-gradient(ellipse 88% 82% at 50% 48%, rgba(0,0,0,0.88) 38%, transparent 98%)',
        maskImage:
          'radial-gradient(ellipse 88% 82% at 50% 48%, rgba(0,0,0,0.88) 38%, transparent 98%)',
      }}
    />
  )
}
