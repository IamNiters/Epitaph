import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Circle, Layers, Loader2, Moon, PanelRight, Sun } from 'lucide-react'
import { uploadMedia } from '../../api/studio'
import { AuthModal } from '../../components/AuthModal'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../graphlabs/useTheme'
import { MENUS, TOOL_KEYS, buildCommands, shortcutOf, type Command, type UiActions } from './commands'
import { CommandPalette, NewDocumentDialog, OpenProjectDialog, SaveDialog } from './dialogs'
import { Editor } from './editor'
import { canvasToBlob, createDocument, fetchDocumentContent, loadImageFile, saveDocument, type DocumentInfo } from './io'
import { HistoryPanel, LayersPanel, OptionsBar, PropertiesPanel, ToolColumn } from './panels'
import { flatten } from './render'
import { Viewport } from './Viewport'
import './layer-studio.css'

type DialogKind = 'new' | 'open' | 'save' | 'palette' | null

function CursorReadout({ editor }: { editor: Editor }) {
  const p = useSyncExternalStore(editor.subscribeCursor, editor.getCursor)
  return <span style={{ minWidth: 110 }}>{p ? `x ${p.x} · y ${p.y}` : ''}</span>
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
  const [panelsOpen, setPanelsOpen] = useState(true)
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
      // Ctrl+V is handled by the paste event (system images first).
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

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const onBeforeUnload = (ev: BeforeUnloadEvent) => {
      if (e.dirty) ev.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [e])

  // Close menus on outside click.
  useEffect(() => {
    if (!openMenu) return
    const close = (ev: PointerEvent) => {
      if (!(ev.target as HTMLElement).closest('.ls-menu')) setOpenMenu(null)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [openMenu])

  const byMenu = (menu: string) => commands.filter((c) => c.menu === menu)

  return (
    <div className="epitaph-landing ls" data-theme={theme}>
      {/* Menu bar */}
      <header className="ls-menubar">
        <Link to="/apps/layer" className="ls-brand" title="Présentation de Layer">
          <Layers size={13} /> Layer
        </Link>
        <nav aria-label="Menus" style={{ display: 'flex', gap: 2 }}>
          {MENUS.map((menu) => (
            <div key={menu} className="ls-menu">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={openMenu === menu}
                onClick={() => setOpenMenu(openMenu === menu ? null : menu)}
                onPointerEnter={() => openMenu && setOpenMenu(menu)}
              >
                {menu}
              </button>
              {openMenu === menu && (
                <div role="menu" className="ls-dropdown">
                  {byMenu(menu).map((c: Command, i) => (
                    <div key={c.id} style={{ display: 'contents' }}>
                      {c.group !== undefined && i > 0 && <hr />}
                      <button
                        type="button"
                        role="menuitem"
                        className="ls-item"
                        disabled={!(c.enabled?.() ?? true)}
                        onClick={() => {
                          setOpenMenu(null)
                          c.run()
                        }}
                      >
                        <span>{c.label}</span>
                        {c.shortcut && <kbd>{c.shortcut}</kbd>}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <div className="ls-spacer" />
        {loadingDoc && <Loader2 size={13} className="animate-spin" aria-label="Ouverture…" />}
        <span className="ls-docname" title={e.save ? 'Enregistré dans un projet EPITAPH' : 'Pas encore enregistré'}>
          {e.dirty && <Circle size={7} fill="currentColor" style={{ color: 'var(--ls-accent)', marginRight: 5, verticalAlign: 'middle' }} aria-label="Modifications non enregistrées" />}
          {e.name}
        </span>
        <button type="button" className="ls-btn" onClick={ui.save} disabled={saving} title="Enregistrer dans le projet (Ctrl+S)">
          {saving ? <Loader2 size={12} className="animate-spin" /> : null}
          {e.save ? 'Enregistrer' : 'Enregistrer…'}
        </button>
        <button type="button" className="ls-icon" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}>
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>
        <button type="button" className="ls-icon" onClick={() => setPanelsOpen((o) => !o)} aria-label="Afficher les panneaux" aria-pressed={panelsOpen}>
          <PanelRight size={14} />
        </button>
        <span className="ls-muted" style={{ marginLeft: 4 }}>
          {user ? user.displayName : 'Non connecté'}
        </span>
      </header>

      <OptionsBar editor={e} />

      <div className="ls-body" style={{ position: 'relative' }}>
        <ToolColumn editor={e} />
        <div ref={viewportBox} style={{ position: 'relative', minWidth: 0, display: 'grid' }}>
          <Viewport editor={e} revision={revision} spaceHeld={spaceHeld} onDropFiles={(files) => void handleFiles(files, 'layer')} />
        </div>
        <aside className="ls-panels" data-open={panelsOpen} aria-label="Panneaux">
          <LayersPanel editor={e} revision={revision} />
          <PropertiesPanel editor={e} />
          <HistoryPanel editor={e} />
        </aside>
      </div>

      <footer className="ls-status">
        <span>{Math.round(e.view.zoom * 100)} %</span>
        <span>
          {e.doc.width} × {e.doc.height} px
        </span>
        <CursorReadout editor={e} />
        <span>
          {e.doc.layers.length} calque{e.doc.layers.length > 1 ? 's' : ''}
        </span>
        <span className="ls-spacer" />
        <span>Ctrl+K : rechercher une commande</span>
      </footer>

      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        onChange={(ev) => {
          const files = Array.from(ev.target.files ?? [])
          ev.target.value = ''
          if (files.length) void handleFiles(files, fileMode.current)
        }}
      />

      {dialog === 'new' && (
        <NewDocumentDialog
          onClose={() => setDialog(null)}
          onCreate={(w, h, bg) => {
            if (e.dirty && !window.confirm('Le document actuel n’est pas enregistré. Continuer ?')) return
            e.newDocument(w, h, bg)
            setParams({}, { replace: true })
            setDialog(null)
          }}
        />
      )}
      {dialog === 'open' && (
        <OpenProjectDialog
          onClose={() => setDialog(null)}
          onOpen={(info) => {
            if (e.dirty && !window.confirm('Le document actuel n’est pas enregistré. Ouvrir quand même ?')) return
            setDialog(null)
            opened.current = info.id
            void openDocument(info)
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
        initialMode="login"
        onClose={() => {
          setAuthOpen(false)
          afterAuth.current = null
        }}
        onSuccess={() => {
          setAuthOpen(false)
          const next = afterAuth.current
          afterAuth.current = null
          // Wait for the auth context to update before retrying the action.
          window.setTimeout(() => next?.(), 0)
        }}
        onContinueLocal={() => {
          setAuthOpen(false)
          afterAuth.current = null
          e.toast('Mode local : utilisez Fichier › Exporter pour garder votre travail.')
        }}
      />
    </div>
  )
}
