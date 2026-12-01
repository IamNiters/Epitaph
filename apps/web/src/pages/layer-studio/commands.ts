// Single command registry (photocraft-style): menus, keyboard shortcuts and
// the command palette all read from this list.

import type { Editor, ToolId } from './editor'
import { ADJUSTMENTS } from './model'

export interface UiActions {
  newDocument(): void
  openFile(): void
  importLayer(): void
  openFromProject(): void
  save(): void
  saveAs(): void
  exportImage(type: 'image/png' | 'image/jpeg'): void
  exportToProject(): void
  fitView(actualPixels?: boolean): void
  zoom(factor: number): void
  palette(): void
  toggleRulers(): void
  toggleGrid(): void
  openFiltersPanel(): void
}

export type Menu = 'Fichier' | 'Édition' | 'Image' | 'Calque' | 'Sélection' | 'Filtre' | 'Affichage'

export interface Command {
  id: string
  label: string
  menu?: Menu
  /** Separator before this item in its menu. */
  group?: number
  /** Display string, e.g. "Ctrl+Z". */
  shortcut?: string
  run: () => void
  enabled?: () => boolean
}

export const MENUS: Menu[] = ['Fichier', 'Édition', 'Image', 'Calque', 'Sélection', 'Filtre', 'Affichage']

export function buildCommands(e: Editor, ui: UiActions): Command[] {
  const hasLayer = () => Boolean(e.active)
  const isPixelLayer = () => e.active?.kind === 'raster'
  const vector = () => e.active?.kind === 'text' || e.active?.kind === 'shape'
  return [
    // Fichier
    { id: 'file.new', label: 'Nouveau…', menu: 'Fichier', shortcut: 'Ctrl+Alt+N', run: ui.newDocument },
    { id: 'file.open', label: 'Ouvrir une image…', menu: 'Fichier', shortcut: 'Ctrl+O', run: ui.openFile },
    { id: 'file.openProject', label: 'Ouvrir depuis un projet…', menu: 'Fichier', shortcut: 'Ctrl+Shift+O', run: ui.openFromProject },
    { id: 'file.import', label: 'Importer comme calque…', menu: 'Fichier', run: ui.importLayer },
    { id: 'file.save', label: 'Enregistrer dans le projet', menu: 'Fichier', group: 1, shortcut: 'Ctrl+S', run: ui.save },
    { id: 'file.saveAs', label: 'Enregistrer sous…', menu: 'Fichier', shortcut: 'Ctrl+Shift+S', run: ui.saveAs },
    { id: 'file.exportPng', label: 'Exporter en PNG', menu: 'Fichier', group: 2, shortcut: 'Ctrl+Alt+Shift+W', run: () => ui.exportImage('image/png') },
    { id: 'file.exportJpg', label: 'Exporter en JPEG', menu: 'Fichier', run: () => ui.exportImage('image/jpeg') },
    { id: 'file.exportProject', label: 'Exporter vers les médias du projet', menu: 'Fichier', run: ui.exportToProject },

    // Édition
    { id: 'edit.undo', label: 'Annuler', menu: 'Édition', shortcut: 'Ctrl+Z', run: () => e.undo(), enabled: () => e.history.canUndo },
    { id: 'edit.redo', label: 'Rétablir', menu: 'Édition', shortcut: 'Ctrl+Shift+Z', run: () => e.redo(), enabled: () => e.history.canRedo },
    { id: 'edit.cut', label: 'Couper', menu: 'Édition', group: 1, shortcut: 'Ctrl+X', run: () => e.cut(), enabled: isPixelLayer },
    { id: 'edit.copy', label: 'Copier', menu: 'Édition', shortcut: 'Ctrl+C', run: () => e.copy(), enabled: hasLayer },
    { id: 'edit.paste', label: 'Coller', menu: 'Édition', shortcut: 'Ctrl+V', run: () => e.paste(), enabled: () => Boolean(e.clipboard) },
    { id: 'edit.fillFg', label: 'Remplir avec la couleur de premier plan', menu: 'Édition', group: 2, shortcut: 'Alt+Retour', run: () => e.fillSelection(e.fg) },
    { id: 'edit.fillBg', label: 'Remplir avec la couleur d’arrière-plan', menu: 'Édition', shortcut: 'Ctrl+Retour', run: () => e.fillSelection(e.bg) },
    { id: 'edit.clear', label: 'Effacer la sélection', menu: 'Édition', shortcut: 'Suppr', run: () => e.clearSelection(), enabled: () => Boolean(e.selection) },
    { id: 'edit.transform', label: 'Transformation manuelle', menu: 'Édition', group: 3, shortcut: 'Ctrl+T', run: () => e.startTransform(), enabled: () => hasLayer() && e.active?.kind !== 'adjustment' },
    { id: 'edit.palette', label: 'Rechercher une commande…', menu: 'Édition', group: 4, shortcut: 'Ctrl+K', run: ui.palette },

    // Image
    { id: 'image.cropSel', label: 'Recadrer selon la sélection', menu: 'Image', run: () => e.cropToSelection(), enabled: () => Boolean(e.selection) },
    { id: 'image.cw', label: 'Rotation 90° horaire', menu: 'Image', group: 1, run: () => e.transformImage('cw') },
    { id: 'image.ccw', label: 'Rotation 90° antihoraire', menu: 'Image', run: () => e.transformImage('ccw') },
    { id: 'image.180', label: 'Rotation 180°', menu: 'Image', run: () => e.transformImage('180') },
    { id: 'image.flipH', label: 'Symétrie horizontale de la zone de travail', menu: 'Image', group: 2, run: () => e.transformImage('flipH') },
    { id: 'image.flipV', label: 'Symétrie verticale de la zone de travail', menu: 'Image', run: () => e.transformImage('flipV') },
    { id: 'image.flatten', label: 'Aplatir l’image', menu: 'Image', group: 3, run: () => e.flattenImage() },

    // Calque
    { id: 'layer.new', label: 'Nouveau calque', menu: 'Calque', shortcut: 'Ctrl+Shift+N', run: () => e.newEmptyLayer() },
    { id: 'layer.duplicate', label: 'Dupliquer le calque', menu: 'Calque', shortcut: 'Ctrl+J', run: () => e.duplicateLayer(), enabled: hasLayer },
    { id: 'layer.delete', label: 'Supprimer le calque', menu: 'Calque', run: () => e.removeLayer(), enabled: () => e.doc.layers.length > 1 && hasLayer() },
    ...ADJUSTMENTS.map(
      (a, i): Command => ({
        id: `layer.adjust.${a.type}`,
        label: `Nouveau réglage : ${a.label}`,
        menu: 'Calque',
        group: i === 0 ? 1 : undefined,
        run: () => e.addAdjustment(a.make()),
      }),
    ),
    { id: 'layer.maskReveal', label: 'Masque : tout faire apparaître', menu: 'Calque', group: 2, run: () => e.addMask('reveal'), enabled: () => hasLayer() && !e.active?.mask },
    { id: 'layer.maskHide', label: 'Masque : tout masquer', menu: 'Calque', run: () => e.addMask('hide'), enabled: () => hasLayer() && !e.active?.mask },
    { id: 'layer.maskSel', label: 'Masque : à partir de la sélection', menu: 'Calque', run: () => e.addMask('selection'), enabled: () => hasLayer() && !e.active?.mask && Boolean(e.selection) },
    { id: 'layer.maskToggle', label: 'Activer / désactiver le masque', menu: 'Calque', run: () => e.toggleMask(), enabled: () => Boolean(e.active?.mask) },
    { id: 'layer.maskApply', label: 'Appliquer le masque', menu: 'Calque', run: () => e.applyMask(), enabled: () => Boolean(e.active?.mask) && e.active?.kind !== 'adjustment' },
    { id: 'layer.maskDelete', label: 'Supprimer le masque', menu: 'Calque', run: () => e.deleteMask(), enabled: () => Boolean(e.active?.mask) },
    { id: 'layer.rasterize', label: 'Pixelliser le calque', menu: 'Calque', group: 3, run: () => e.rasterize(), enabled: vector },
    { id: 'layer.mergeDown', label: 'Fusionner avec le calque inférieur', menu: 'Calque', shortcut: 'Ctrl+E', run: () => e.mergeDown(), enabled: () => Boolean(e.activeId && e.indexOf(e.activeId) > 0) },
    { id: 'layer.up', label: 'Monter le calque', menu: 'Calque', group: 4, shortcut: 'Ctrl+]', run: () => e.activeId && e.moveLayer(e.activeId, e.indexOf(e.activeId) + 1), enabled: hasLayer },
    { id: 'layer.down', label: 'Descendre le calque', menu: 'Calque', shortcut: 'Ctrl+[', run: () => e.activeId && e.moveLayer(e.activeId, e.indexOf(e.activeId) - 1), enabled: hasLayer },

    // Sélection
    { id: 'select.all', label: 'Tout sélectionner', menu: 'Sélection', shortcut: 'Ctrl+A', run: () => e.selectAll() },
    { id: 'select.none', label: 'Désélectionner', menu: 'Sélection', shortcut: 'Ctrl+D', run: () => e.deselect(), enabled: () => Boolean(e.selection) },
    { id: 'select.invert', label: 'Intervertir', menu: 'Sélection', shortcut: 'Ctrl+Shift+I', run: () => e.invertSelection() },
    { id: 'select.layer', label: 'Sélectionner les pixels du calque', menu: 'Sélection', group: 1, run: () => e.activeId && e.selectLayerPixels(e.activeId), enabled: () => hasLayer() && e.active?.kind !== 'adjustment' },

    // Filtre
    { id: 'filter.gallery', label: 'Galerie de filtres…', menu: 'Filtre', run: ui.openFiltersPanel },
    { id: 'filter.blur', label: 'Flou gaussien', menu: 'Filtre', group: 1, run: () => e.applyFilter('blur', 35), enabled: isPixelLayer },
    { id: 'filter.sharpen', label: 'Netteté', menu: 'Filtre', run: () => e.applyFilter('sharpen', 50), enabled: isPixelLayer },
    { id: 'filter.vignette', label: 'Vignette', menu: 'Filtre', group: 2, run: () => e.applyFilter('vignette', 55), enabled: isPixelLayer },
    { id: 'filter.grain', label: 'Grain argentique', menu: 'Filtre', run: () => e.applyFilter('grain', 35), enabled: isPixelLayer },
    { id: 'filter.sepia', label: 'Sépia', menu: 'Filtre', group: 3, run: () => e.applyFilter('sepia', 85), enabled: isPixelLayer },
    { id: 'filter.grayscale', label: 'Niveaux de gris', menu: 'Filtre', run: () => e.applyFilter('grayscale', 100), enabled: isPixelLayer },
    { id: 'filter.invert', label: 'Négatif (inverser)', menu: 'Filtre', run: () => e.applyFilter('invert', 100), enabled: isPixelLayer },
    { id: 'filter.posterize', label: 'Postériser', menu: 'Filtre', run: () => e.applyFilter('posterize', 65), enabled: isPixelLayer },

    // Affichage
    { id: 'view.zoomIn', label: 'Zoom avant', menu: 'Affichage', shortcut: 'Ctrl++', run: () => ui.zoom(1.25) },
    { id: 'view.zoomOut', label: 'Zoom arrière', menu: 'Affichage', shortcut: 'Ctrl+-', run: () => ui.zoom(0.8) },
    { id: 'view.fit', label: 'Ajuster à l’écran', menu: 'Affichage', shortcut: 'Ctrl+0', run: () => ui.fitView() },
    { id: 'view.actual', label: 'Pixels réels (100 %)', menu: 'Affichage', shortcut: 'Ctrl+1', run: () => ui.fitView(true) },
    { id: 'view.rulers', label: 'Afficher / masquer les règles', menu: 'Affichage', group: 1, shortcut: 'Ctrl+R', run: ui.toggleRulers },
    { id: 'view.grid', label: 'Afficher / masquer la grille', menu: 'Affichage', run: ui.toggleGrid },
  ]
}

/** Normalises a keyboard event to the shortcut notation used above. */
export function shortcutOf(ev: KeyboardEvent): string {
  const parts: string[] = []
  if (ev.ctrlKey || ev.metaKey) parts.push('Ctrl')
  if (ev.altKey) parts.push('Alt')
  if (ev.shiftKey) parts.push('Shift')
  let key = ev.key
  // AZERTY & co: Ctrl+0 / Ctrl+1 report 'à' / '&' — use the physical key.
  const digit = /^Digit(\d)$/.exec(ev.code)
  if (digit && (ev.ctrlKey || ev.metaKey)) {
    key = digit[1]
    const s = parts.indexOf('Shift')
    if (s >= 0) parts.splice(s, 1)
  }
  if (key === 'Enter') key = 'Retour'
  else if (key === 'Delete' || key === 'Backspace') key = 'Suppr'
  else if (key === '=' ) key = '+'
  else if (key.length === 1) key = key.toUpperCase()
  // Shift changes the produced character for some keys ("+" on many layouts).
  if (key === '+' && parts.includes('Shift')) parts.splice(parts.indexOf('Shift'), 1)
  parts.push(key)
  return parts.join('+')
}

/** Single-key tool shortcuts (Photoshop letters). Repeated presses cycle within a group. */
export const TOOL_KEYS: Record<string, ToolId[]> = {
  V: ['move'],
  M: ['marquee-rect', 'marquee-ellipse'],
  L: ['lasso'],
  W: ['wand'],
  C: ['crop'],
  I: ['eyedropper'],
  B: ['brush', 'pencil'],
  E: ['eraser'],
  G: ['gradient', 'bucket'],
  T: ['text'],
  U: ['shape-rect', 'shape-ellipse'],
  H: ['hand'],
  Z: ['zoom'],
}
