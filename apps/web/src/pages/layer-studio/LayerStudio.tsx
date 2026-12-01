import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Compass,
  Download,
  Eye,
  FileImage,
  FolderOpen,
  History,
  ImagePlus,
  Layers,
  Loader2,
  Moon,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Redo2,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Undo2,
} from 'lucide-react'
import { uploadMedia } from '../../api/studio'
import { AuthModal } from '../../components/AuthModal'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../graphlabs/useTheme'
import { MENUS, TOOL_KEYS, buildCommands, shortcutOf, type Command, type UiActions } from './commands'
import { CommandPalette, NewDocumentDialog, OpenProjectDialog, SaveDialog } from './dialogs'
import { Editor } from './editor'
import { canvasToBlob, createDocument, fetchDocumentContent, loadImageFile, saveDocument, type DocumentInfo } from './io'
import { HistoryPanel, LayersPanel, OptionsBar, PropertiesPanel, TOOL_LABEL, ToolColumn } from './panels'
import { flatten } from './render'
import { ColorSwatchesPanel, FiltersPanel, NavigatorInfoPanel } from './studioPanels'
import { Viewport } from './Viewport'
import './layer-studio.css'

type DialogKind = 'new' | 'open' | 'save' | 'palette' | null
type TopTab = 'properties' | 'color' | 'navigator'
type BottomTab = 'layers' | 'filters' | 'history'

function CursorReadout({ editor }: { editor: Editor }) {
  const p = useSyncExternalStore(editor.subscribeCursor, editor.getCursor)
  return <span style={{ minWidth: 108 }}>{p ? `X ${p.x} · Y ${p.y}` : 'X — · Y —'}</span>
}

export function LayerStudio() {
  const editor = useMemo(() => new Editor(), [])
  const revision = useSyncExternalStore(editor.subscribe, editor.getRevision)
  const e = editor
  const { user } = useAuth()
  const [theme, toggleTheme] = useTheme()
  const [params, setParams] = useSearchParams()
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [loadingDoc, setLoadingDoc] = useState(false)
  const [spaceHeld, setSpaceHeld] = useState(false)

  // Photopea / Photocraft workspace chrome state
  const [dockOpen, setDockOpen] = useState(true)
  const [topTab, setTopTab] = useState<TopTab>('properties')
  const [bottomTab, setBottomTab] = useState<BottomTab>('layers')
  const [showRulers, setShowRulers] = useState(true)
  const [showGrid, setShowGrid] = useState(false)
  const [compareOriginal, setCompareOriginal] = useState(false)

  const fileInput = useRef<HTMLInputElement>(null)
  const fileMode = useRef<'open' | 'layer'>('open')
  const viewportBox = useRef<HTMLDivElement>(null)
  const afterAuth = useRef<(() => void) | null>(null)

  useEffect(() => {
    document.title = `${e.dirty ? '• ' : ''}${e.name} — Layer · EPITAPH STUDIOS`
  }, [e, revision])

  // --- Documents -------------------------------------------------------------------------

  const openDocument = useCallback(
    async (info: Pick<DocumentInfo, 'id' | 'projectId' | 'name'>) => {
      setLoadingDoc(true)
      try {
        const doc = await fetchDocumentContent(info.id)
        e.load(doc, info.name, { documentId: info.id, projectId: info.projectId })
        setParams({ doc: info.id, project: info.projectId }, { replace: true })
      } catch (err) {
        e.toast(err instanceof Error ? err.message : 'Ouverture impossible.', 'error')
      } finally {
        setLoadingDoc(false)
      }
    },
    [e, setParams],
  )

  // Reopen the document named in the URL (after sign-in check).
  const urlDoc = params.get('doc')
  const urlProject = params.get('project')
  const opened = useRef<string | null>(null)
  useEffect(() => {
    if (!user || !urlDoc || !urlProject || opened.current === urlDoc || e.save?.documentId === urlDoc) return
    opened.current = urlDoc
    void openDocument({ id: urlDoc, projectId: urlProject, name: 'Document' })
  }, [user, urlDoc, urlProject, e, openDocument])

  const requireAuth = useCallback(
    (then: () => void) => {
      if (user) then()
      else {
        afterAuth.current = then
        setAuthOpen(true)
      }
    },
    [user],
  )

  const saveTo = useCallback(
    async (projectId: string, name: string, existing?: string) => {
      setSaving(true)
      try {
        const id = existing ?? (await createDocument(projectId, name, e.doc.width, e.doc.height)).id
        await saveDocument(id, e.doc, name)
        e.markSaved({ documentId: id, projectId }, name)
        setParams({ doc: id, project: projectId }, { replace: true })
        e.toast('Enregistré dans le projet.')
      } finally {
        setSaving(false)
      }
    },
    [e, setParams],
  )

  const ui: UiActions = useMemo(
    () => ({
      newDocument: () => setDialog('new'),
      openFile: () => {
        fileMode.current = 'open'
        fileInput.current?.click()
      },
      importLayer: () => {
        fileMode.current = 'layer'
        fileInput.current?.click()
      },
      openFromProject: () => requireAuth(() => setDialog('open')),
      save: () =>
        requireAuth(() => {
          if (e.save) {
            saveTo(e.save.projectId, e.name, e.save.documentId).catch((err) =>
              e.toast(err instanceof Error ? err.message : 'Enregistrement impossible.', 'error'),
            )
          } else setDialog('save')
        }),
      saveAs: () => requireAuth(() => setDialog('save')),
      exportImage: async (type) => {
        try {
          const blob = await canvasToBlob(flatten(e.doc, type === 'image/jpeg' ? '#ffffff' : undefined), type, 0.92)
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `${e.name.replace(/[^\p{L}\p{N} _-]/gu, '') || 'image'}.${type === 'image/png' ? 'png' : 'jpg'}`
          a.click()
          window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        } catch (err) {
          e.toast(err instanceof Error ? err.message : 'Export impossible.', 'error')
        }
      },
      exportToProject: () =>
        requireAuth(async () => {
          if (!e.save) {
            e.toast('Enregistrez d’abord le document dans un projet (Ctrl+S).', 'error')
            return
          }
          try {
            const blob = await canvasToBlob(flatten(e.doc))
            await uploadMedia(e.save.projectId, new File([blob], `${e.name}.png`, { type: 'image/png' }))
            e.toast('Image ajoutée aux médias du projet.')
          } catch (err) {
            e.toast(err instanceof Error ? err.message : 'Export impossible.', 'error')
          }
        }),
      fitView: (actual) => {
        const box = viewportBox.current?.getBoundingClientRect()
        if (box) e.fit(box.width, box.height, actual)
      },
      zoom: (factor) => {
        const box = viewportBox.current?.getBoundingClientRect()
        if (box) e.zoomAt(factor, box.width / 2, box.height / 2)
      },
      palette: () => setDialog('palette'),
      toggleRulers: () => setShowRulers((v) => !v),
      toggleGrid: () => setShowGrid((v) => !v),
      openFiltersPanel: () => {
        setDockOpen(true)
        setBottomTab('filters')
      },
    }),
    [e, requireAuth, saveTo],
  )

  const commands = useMemo(() => buildCommands(e, ui), [e, ui])

  // --- Files ------------------------------------------------------------------------------

  const handleFiles = useCallback(
    async (files: File[], mode: 'open' | 'layer') => {
      for (const [i, file] of files.entries()) {
        try {
          const img = await loadImageFile(file)
          const name = file.name.replace(/\.[^.]+$/, '')
          if (mode === 'open' && i === 0) {
            if (e.dirty && !window.confirm('Le document actuel n’est pas enregistré. Ouvrir quand même ?')) return
            e.openImage(img, name)
            setParams({}, { replace: true })
          } else e.importImageLayer(img, name)
        } catch (err) {
          e.toast(err instanceof Error ? err.message : 'Image illisible.', 'error')
        }
      }
    },
    [e, setParams],
  )

  // --- Keyboard ------------------------------------------------------------------------------

  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && Boolean(t.closest('input, textarea, select, [contenteditable="true"]'))

    const onKeyDown = (ev: KeyboardEvent) => {
      if (dialog || authOpen || isField(ev.target)) return
      if (ev.key === ' ') {
        ev.preventDefault()
        setSpaceHeld(true)
        return
      }
      if (ev.key === 'Enter' && !ev.ctrlKey && !ev.altKey) {
        if (e.transform?.handles) {
          ev.preventDefault()
          e.commitTransform()
          return
        }
        if (e.crop) {
          ev.preventDefault()
          e.cropTo(e.crop)
          return
        }
      }
      if (ev.key === 'Escape') {
        if (e.transform) e.cancelTransform()
        else if (e.crop) {
          e.crop = null
          e.changed(false)
        }
        setOpenMenu(null)
        return
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'v') return
      const combo = shortcutOf(ev)
      const extra = combo === 'Ctrl+Y' ? 'Ctrl+Shift+Z' : combo === 'Ctrl+=' ? 'Ctrl++' : combo
      const cmd = commands.find((c) => c.shortcut === extra)
      if (cmd) {
        ev.preventDefault()
        if (cmd.enabled?.() ?? true) cmd.run()
        return
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return
      const key = ev.key.toUpperCase()
      if (TOOL_KEYS[key]) {
        const group = TOOL_KEYS[key]
        const i = group.indexOf(e.tool)
        e.setTool(group[i >= 0 ? (i + 1) % group.length : 0])
        return
      }
      if (ev.key === '[' || ev.key === ']') {
        const s = e.options.size
        e.setOption('size', Math.max(1, Math.min(500, ev.key === ']' ? Math.ceil(s * 1.15 + 1) : Math.floor(s / 1.15))))
      } else if (key === 'X') e.swapColors()
      else if (key === 'D') e.resetColors()
      else if (ev.key.startsWith('Arrow') && e.tool === 'move' && e.active && e.active.kind !== 'adjustment' && !e.active.locked) {
        ev.preventDefault()
        const step = ev.shiftKey ? 10 : 1
        const dx = ev.key === 'ArrowLeft' ? -step : ev.key === 'ArrowRight' ? step : 0
        const dy = ev.key === 'ArrowUp' ? -step : ev.key === 'ArrowDown' ? step : 0
        const l = e.active
        e.updateLayer(l.id, { x: l.x + dx, y: l.y + dy }, 'Déplacement', 'nudge')
      }
    }
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === ' ') setSpaceHeld(false)
    }
    const onPaste = (ev: ClipboardEvent) => {
      if (dialog || isField(ev.target)) return
      const files = Array.from(ev.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'))
      ev.preventDefault()
      if (files.length) void handleFiles(files, 'layer')
      else e.paste()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('paste', onPaste)
    }
  }, [e, commands, dialog, authOpen, handleFiles])

  // Close menus on outside click.
  useEffect(() => {
    if (!openMenu) return
    const close = (ev: MouseEvent) => {
      if (!(ev.target instanceof HTMLElement) || !ev.target.closest('.ls-menubar')) setOpenMenu(null)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [openMenu])

  // Warn before closing with unsaved changes.
  useEffect(() => {
    const onBeforeUnload = (ev: BeforeUnloadEvent) => {
      if (e.dirty) ev.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [e])

  const menuCommands = (menu: string): Command[] => commands.filter((c) => c.menu === menu)

  function selectTopPanel(tab: TopTab) {
    if (dockOpen && topTab === tab) setDockOpen(false)
    else {
      setTopTab(tab)
      setDockOpen(true)
    }
  }

  function selectBottomPanel(tab: BottomTab) {
    if (dockOpen && bottomTab === tab) setDockOpen(false)
    else {
      setBottomTab(tab)
      setDockOpen(true)
    }
  }

  function setExactZoom(percent: number) {
    const box = viewportBox.current?.getBoundingClientRect()
    if (!box) return
    const target = percent / 100
    e.zoomAt(target / e.view.zoom, box.width / 2, box.height / 2)
  }

  const zoomPercent = Math.round(e.view.zoom * 100)

  return (
    <div className="ls" data-theme={theme}>
      {/* 1. Top Menu Bar (Photoshop / Photopea) */}
      <header className="ls-menubar">
        <Link to="/" className="ls-brand" title="Retour à EPITAPH STUDIOS">
          <span className="ls-brand-dot" aria-hidden="true" />
          <Layers size={13} />
          Layer
        </Link>

        <nav style={{ display: 'flex', gap: 1 }} aria-label="Barre de menus">
          {MENUS.map((m) => (
            <div key={m} className="ls-menu">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={openMenu === m}
                onClick={() => setOpenMenu(openMenu === m ? null : m)}
                onMouseEnter={() => openMenu && setOpenMenu(m)}
              >
                {m}
              </button>
              {openMenu === m && (
                <div className="ls-dropdown" role="menu">
                  {menuCommands(m).map((cmd) => (
                    <div key={cmd.id} style={{ display: 'contents' }}>
                      {cmd.group !== undefined && <hr />}
                      <button
                        type="button"
                        role="menuitem"
                        className="ls-item"
                        disabled={cmd.enabled ? !cmd.enabled() : false}
                        onClick={() => {
                          setOpenMenu(null)
                          cmd.run()
                        }}
                      >
                        <span>{cmd.label}</span>
                        {cmd.shortcut && <kbd>{cmd.shortcut}</kbd>}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="ls-spacer" />

        {/* Command Palette Search Pill */}
        <button type="button" className="ls-cmd-trigger" onClick={() => setDialog('palette')} title="Rechercher un outil ou une commande (Ctrl+K)">
          <Search size={12} />
          <span>Commandes…</span>
          <kbd className="ls-kbd">Ctrl+K</kbd>
        </button>

        <div className="ls-menubar-actions">
          <button type="button" className="ls-btn" onClick={() => ui.exportImage('image/png')} title="Télécharger un PNG aplati">
            <Download size={12} /> PNG
          </button>

          <button type="button" className="ls-btn ls-btn-primary" disabled={saving || loadingDoc} onClick={() => ui.save()}>
            {saving || loadingDoc ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
            {e.save ? 'Enregistrer' : 'Sauvegarder'}
          </button>

          <button
            type="button"
            className="ls-icon"
            title={theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'}
            aria-label="Changer de thème"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {user ? (
            <span className="ls-user-pill" title={user.email}>
              <span className="ls-user-avatar">{(user.displayName || user.email).slice(0, 1).toUpperCase()}</span>
              {user.displayName || user.email}
            </span>
          ) : (
            <button type="button" className="ls-btn" onClick={() => setAuthOpen(true)}>
              Connexion
            </button>
          )}
        </div>
      </header>

      {/* 2. Tool Options Bar */}
      <OptionsBar
        editor={e}
        rightSlot={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="ls-icon"
              title="Annuler (Ctrl+Z)"
              aria-label="Annuler"
              disabled={!e.history.canUndo}
              onClick={() => e.undo()}
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              className="ls-icon"
              title="Rétablir (Ctrl+Maj+Z)"
              aria-label="Rétablir"
              disabled={!e.history.canRedo}
              onClick={() => e.redo()}
            >
              <Redo2 size={14} />
            </button>
            <span className="ls-options-sep" />
            <button
              type="button"
              className="ls-btn"
              aria-pressed={compareOriginal}
              title="Maintenir pour comparer avec le calque de base"
              onPointerDown={() => setCompareOriginal(true)}
              onPointerUp={() => setCompareOriginal(false)}
              onPointerLeave={() => setCompareOriginal(false)}
              onPointerCancel={() => setCompareOriginal(false)}
            >
              <Eye size={12} /> Avant / Après
            </button>
          </div>
        }
      />

      {/* 3. Document Tab Strip (Photopea style) */}
      <div className="ls-docbar" role="tablist" aria-label="Documents ouverts">
        <div className="ls-doctab" role="tab" aria-selected="true" title={e.name}>
          <FileImage size={13} style={{ color: 'var(--ls-accent)', flexShrink: 0 }} />
          <span className="ls-docname">{e.name}</span>
          <span className="ls-doctab-meta">@ {zoomPercent}% (RVB/8)</span>
          {e.dirty && <span className="ls-doctab-dirty" title="Modifications non enregistrées" aria-label="Non enregistré" />}
        </div>

        <button type="button" className="ls-docbar-btn" onClick={() => ui.newDocument()} title="Créer un nouveau document (Ctrl+Alt+N)">
          <Plus size={12} /> Nouveau
        </button>
        <button type="button" className="ls-docbar-btn" onClick={() => ui.importLayer()} title="Importer une image en tant que nouveau calque">
          <ImagePlus size={12} /> Importer calque
        </button>
        <button type="button" className="ls-docbar-btn" onClick={() => ui.openFromProject()} title="Ouvrir un document enregistré dans vos projets">
          <FolderOpen size={12} /> Projets
        </button>

        <div className="ls-spacer" />

        <span className="ls-muted" style={{ display: 'inline-flex', alignItems: 'center', fontSize: 11, paddingBottom: 3 }}>
          {e.doc.layers.length} calque{e.doc.layers.length > 1 ? 's' : ''} · {e.doc.width} × {e.doc.height} px
        </span>
      </div>

      {/* 4. Studio Workspace: Left Tools | Canvas Viewport | Tabbed Right Dock | Right Panel Rail */}
      <div className="ls-body">
        <ToolColumn editor={e} />

        <div ref={viewportBox} style={{ minWidth: 0, minHeight: 0, display: 'flex' }}>
          <div style={{ flex: 1, minWidth: 0, display: 'grid' }}>
            <Viewport
              editor={e}
              revision={revision}
              spaceHeld={spaceHeld}
              showRulers={showRulers}
              showGrid={showGrid}
              compareOriginal={compareOriginal}
              onToggleRulers={() => setShowRulers((v) => !v)}
              onToggleGrid={() => setShowGrid((v) => !v)}
              onZoom={(factor) => ui.zoom(factor)}
              onFit={(actual) => ui.fitView(actual)}
              onDropFiles={(files) => void handleFiles(files, 'layer')}
            />
          </div>
        </div>

        {/* Right Tabbed Dock (Photopea / Photoshop dual stack) */}
        <aside className="ls-dock" data-open={dockOpen} aria-label="Panneaux du studio">
          {/* Top Dock Group: Propriétés | Couleur | Navigateur */}
          <div className="ls-dock-group">
            <div className="ls-dock-tabs" role="tablist" aria-label="Panneaux supérieurs">
              <button type="button" role="tab" className="ls-dock-tab" aria-selected={topTab === 'properties'} onClick={() => setTopTab('properties')}>
                <SlidersHorizontal size={12} /> Propriétés
              </button>
              <button type="button" role="tab" className="ls-dock-tab" aria-selected={topTab === 'color'} onClick={() => setTopTab('color')}>
                <Palette size={12} /> Couleur
              </button>
              <button type="button" role="tab" className="ls-dock-tab" aria-selected={topTab === 'navigator'} onClick={() => setTopTab('navigator')}>
                <Compass size={12} /> Navigateur
              </button>
            </div>
            <div className="ls-dock-body">
              {topTab === 'properties' && <PropertiesPanel editor={e} />}
              {topTab === 'color' && <ColorSwatchesPanel editor={e} />}
              {topTab === 'navigator' && (
                <NavigatorInfoPanel editor={e} revision={revision} onZoom={(factor) => ui.zoom(factor)} onFit={(actual) => ui.fitView(actual)} />
              )}
            </div>
          </div>

          {/* Bottom Dock Group: Calques | Filtres | Historique */}
          <div className="ls-dock-group">
            <div className="ls-dock-tabs" role="tablist" aria-label="Panneaux inférieurs">
              <button type="button" role="tab" className="ls-dock-tab" aria-selected={bottomTab === 'layers'} onClick={() => setBottomTab('layers')}>
                <Layers size={12} /> Calques
              </button>
              <button type="button" role="tab" className="ls-dock-tab" aria-selected={bottomTab === 'filters'} onClick={() => setBottomTab('filters')}>
                <Sparkles size={12} /> Filtres
              </button>
              <button type="button" role="tab" className="ls-dock-tab" aria-selected={bottomTab === 'history'} onClick={() => setBottomTab('history')}>
                <History size={12} /> Historique
              </button>
            </div>
            <div className="ls-dock-body">
              {bottomTab === 'layers' && <LayersPanel editor={e} revision={revision} />}
              {bottomTab === 'filters' && <FiltersPanel editor={e} />}
              {bottomTab === 'history' && <HistoryPanel editor={e} />}
            </div>
          </div>
        </aside>

        {/* Far-Right Photopea Vertical Icon Rail */}
        <aside className="ls-rail" aria-label="Accès rapide aux panneaux">
          <button
            type="button"
            className="ls-rail-btn"
            aria-pressed={dockOpen && topTab === 'properties'}
            title="Propriétés du calque"
            aria-label="Propriétés"
            onClick={() => selectTopPanel('properties')}
          >
            <SlidersHorizontal size={15} />
          </button>
          <button
            type="button"
            className="ls-rail-btn"
            aria-pressed={dockOpen && topTab === 'color'}
            title="Couleur & Nuancier"
            aria-label="Couleur et Nuancier"
            onClick={() => selectTopPanel('color')}
          >
            <Palette size={15} />
          </button>
          <button
            type="button"
            className="ls-rail-btn"
            aria-pressed={dockOpen && topTab === 'navigator'}
            title="Navigateur & Infos"
            aria-label="Navigateur"
            onClick={() => selectTopPanel('navigator')}
          >
            <Compass size={15} />
          </button>

          <hr />

          <button
            type="button"
            className="ls-rail-btn"
            aria-pressed={dockOpen && bottomTab === 'layers'}
            title="Calques & Masques"
            aria-label="Calques"
            onClick={() => selectBottomPanel('layers')}
          >
            <Layers size={15} />
          </button>
          <button
            type="button"
            className="ls-rail-btn"
            aria-pressed={dockOpen && bottomTab === 'filters'}
            title="Filtres & Effets"
            aria-label="Filtres"
            onClick={() => selectBottomPanel('filters')}
          >
            <Sparkles size={15} />
          </button>
          <button
            type="button"
            className="ls-rail-btn"
            aria-pressed={dockOpen && bottomTab === 'history'}
            title="Historique des actions"
            aria-label="Historique"
            onClick={() => selectBottomPanel('history')}
          >
            <History size={15} />
          </button>

          <div className="ls-spacer" />

          <button
            type="button"
            className="ls-rail-btn"
            title={dockOpen ? 'Replier les panneaux' : 'Afficher les panneaux'}
            aria-label={dockOpen ? 'Replier les panneaux' : 'Afficher les panneaux'}
            onClick={() => setDockOpen((v) => !v)}
          >
            {dockOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
          </button>
        </aside>
      </div>

      {/* 5. Status Bar */}
      <footer className="ls-status">
        <select
          className="ls-status-select"
          aria-label="Niveau de zoom"
          value={String(zoomPercent)}
          onChange={(ev) => {
            if (ev.target.value === 'fit') ui.fitView(false)
            else setExactZoom(Number(ev.target.value))
          }}
        >
          <option value={String(zoomPercent)}>{zoomPercent}%</option>
          <option value="fit">Ajuster</option>
          <option value="25">25%</option>
          <option value="50">50%</option>
          <option value="100">100%</option>
          <option value="150">150%</option>
          <option value="200">200%</option>
          <option value="400">400%</option>
        </select>
        <span className="ls-status-sep" />
        <span>
          Doc : {e.doc.width} × {e.doc.height} px
        </span>
        <span className="ls-status-sep" />
        <CursorReadout editor={e} />
        <span className="ls-status-sep" />
        <span>
          Outil : <strong>{TOOL_LABEL[e.tool]}</strong>
        </span>
        {e.active && (
          <>
            <span className="ls-status-sep" />
            <span>
              Calque : <strong>{e.active.name}</strong> ({Math.round(e.active.opacity * 100)}%)
            </span>
          </>
        )}
        <span className="ls-spacer" />
        <span>Espace : Main · Ctrl+R : Règles · Ctrl+K : Commandes</span>
      </footer>

      {/* Hidden local file picker */}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(ev) => {
          const files = Array.from(ev.target.files ?? [])
          ev.target.value = ''
          if (files.length) void handleFiles(files, fileMode.current)
        }}
      />

      {/* Dialogs */}
      {dialog === 'new' && (
        <NewDocumentDialog
          onClose={() => setDialog(null)}
          onCreate={(w, h, bg) => {
            e.newDocument(w, h, bg)
            setParams({}, { replace: true })
            setDialog(null)
          }}
        />
      )}
      {dialog === 'open' && (
        <OpenProjectDialog
          onClose={() => setDialog(null)}
          onOpen={(doc) => {
            setDialog(null)
            void openDocument(doc)
          }}
        />
      )}
      {dialog === 'save' && (
        <SaveDialog
          initialName={e.name}
          initialProject={e.save?.projectId ?? null}
          onClose={() => setDialog(null)}
          onSave={async (projectId, name) => {
            await saveTo(projectId, name)
            setDialog(null)
          }}
        />
      )}
      {dialog === 'palette' && <CommandPalette commands={commands} onClose={() => setDialog(null)} />}

      <AuthModal
        open={authOpen}
        onClose={() => {
          setAuthOpen(false)
          afterAuth.current = null
        }}
        onContinueLocal={() => {
          setAuthOpen(false)
          afterAuth.current = null
        }}
        onSuccess={() => {
          setAuthOpen(false)
          const fn = afterAuth.current
          afterAuth.current = null
          fn?.()
        }}
      />
    </div>
  )
}
