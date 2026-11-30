// Undo/redo. Two kinds of entries, as in photocraft's command engine:
// - snapshots of the document structure (layer objects are immutable, so a
//   snapshot is just an array of references: cheap);
// - pixel patches: before/after pixels of the dirty rectangle of one canvas
//   (a brush stroke costs its bounding box, not the whole image).

import { ctx2d, type DocState } from './model'

export interface EditorSnapshot {
  doc: DocState
  selection: HTMLCanvasElement | null
  activeId: string | null
}

export interface HistoryEntry {
  id: number
  label: string
  undo: () => void
  redo: () => void
  /** Consecutive entries with the same key within MERGE_MS are merged (sliders). */
  mergeKey?: string
  time: number
}

const LIMIT = 80
const MERGE_MS = 1200
let counter = 0

export class History {
  entries: HistoryEntry[] = []
  /** Number of applied entries (entries[index - 1] is the current state). */
  index = 0

  push(entry: Omit<HistoryEntry, 'id' | 'time'>) {
    const now = Date.now()
    const last = this.entries[this.index - 1]
    if (
      entry.mergeKey &&
      last?.mergeKey === entry.mergeKey &&
      this.index === this.entries.length &&
      now - last.time < MERGE_MS
    ) {
      // Keep the original "undo", take the new "redo".
      this.entries[this.index - 1] = { ...last, redo: entry.redo, time: now }
      return
    }
    this.entries = this.entries.slice(0, this.index)
    this.entries.push({ ...entry, id: ++counter, time: now })
    if (this.entries.length > LIMIT) this.entries.shift()
    this.index = this.entries.length
  }

  get canUndo() {
    return this.index > 0
  }

  get canRedo() {
    return this.index < this.entries.length
  }

  undo() {
    if (!this.canUndo) return
    this.index--
    this.entries[this.index].undo()
  }

  redo() {
    if (!this.canRedo) return
    this.entries[this.index].redo()
    this.index++
  }

  /** Jumps to the state after `count` entries (history panel). */
  goTo(count: number) {
    while (this.index > count) this.undo()
    while (this.index < count) this.redo()
  }

  clear() {
    this.entries = []
    this.index = 0
  }
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export function intersectRect(r: Rect, w: number, h: number): Rect | null {
  const x = Math.max(0, Math.floor(r.x))
  const y = Math.max(0, Math.floor(r.y))
  const x2 = Math.min(w, Math.ceil(r.x + r.w))
  const y2 = Math.min(h, Math.ceil(r.y + r.h))
  return x2 > x && y2 > y ? { x, y, w: x2 - x, h: y2 - y } : null
}

/** Captures pixels of `rect` before a change; call `commit()` after it to get undo/redo. */
export function pixelPatch(canvas: HTMLCanvasElement, rect: Rect | null) {
  const r = rect ? intersectRect(rect, canvas.width, canvas.height) : null
  const c = ctx2d(canvas)
  const before = r ? c.getImageData(r.x, r.y, r.w, r.h) : null
  return {
    commit(): { undo: () => void; redo: () => void } | null {
      if (!r || !before) return null
      const after = c.getImageData(r.x, r.y, r.w, r.h)
      return {
        undo: () => c.putImageData(before, r.x, r.y),
        redo: () => c.putImageData(after, r.x, r.y),
      }
    },
  }
}
