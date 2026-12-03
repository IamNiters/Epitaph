import { Component, lazy, Suspense, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Code2, Copy, Maximize, Minimize, Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { CodeInputProps } from './AulaMonaco'
import { codeLanguages, newCodeFile, type CodeFile, type LessonCodeBlock } from './codeBlockData'
import { LessonRustRunner } from './LessonRustRunner'
import { useCodeDraft } from './useCodeDraft'
import { Button, Field, Loading, Select } from './ui'

const MonacoInput = lazy(() => import('./AulaMonaco'))

class CodeEditorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function CodeEditor(props: CodeInputProps) {
  const { file, readOnly, onChange } = props
  const name = file.name.trim() || 'ce fichier'
  return <div className="aula-code-editor">
    <CodeEditorBoundary fallback={<div className="aula-code-fallback">
      <p role="status">Monaco est indisponible. {readOnly ? 'Vous pouvez sélectionner et copier le code.' : 'Vous pouvez continuer dans le champ texte.'}</p>
      {readOnly ? <pre tabIndex={0} aria-label={`Code de ${name}`}><code>{file.content}</code></pre> :
        <textarea value={file.content} spellCheck={false} aria-label={`Code de ${name}`} onChange={event => onChange(file.id, event.target.value)} />}
    </div>}>
      <Suspense fallback={<div className="aula-code-loading"><Loading label="Chargement de Monaco…" /></div>}>
        <MonacoInput {...props} />
      </Suspense>
    </CodeEditorBoundary>
  </div>
}

function CodeFiles({ files, activeId, editorId, onSelect }: {
  files: CodeFile[]; activeId: string; editorId: string; onSelect: (id: string) => void;
}) {
  if (files.length === 1) return <p className="aula-code-single-file">{files[0].name.trim() || 'Fichier sans nom'}</p>

  function keyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = {
      ArrowLeft: (index + files.length - 1) % files.length,
      ArrowRight: (index + 1) % files.length,
      Home: 0,
      End: files.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    onSelect(files[next].id)
    document.getElementById(`${editorId}-${files[next].id}`)?.focus()
  }

  return <div role="tablist" aria-label="Fichiers du bloc Code" className="aula-code-tabs">
    {files.map((file, index) => <button key={file.id} id={`${editorId}-${file.id}`} type="button" role="tab"
      tabIndex={file.id === activeId ? 0 : -1} aria-selected={file.id === activeId} aria-controls={editorId}
      onClick={() => onSelect(file.id)} onKeyDown={event => keyboard(event, index)}>{file.name.trim() || 'Fichier sans nom'}</button>)}
  </div>
}

export function LessonCodeEditor({ block, onChange }: { block: LessonCodeBlock; onChange: (block: LessonCodeBlock) => void }) {
  const [selectedId, select] = useState(block.files[0].id)
  const editorId = useId()
  const active = block.files.find(file => file.id === selectedId) ?? block.files[0]
  const activeIndex = block.files.indexOf(active)

  function updateFile(id: string, patch: Partial<CodeFile>) {
    onChange({ ...block, files: block.files.map(file => file.id === id ? { ...file, ...patch } : file) })
  }

  function moveFile(offset: number) {
    const files = [...block.files]
    files.splice(activeIndex, 1)
    files.splice(activeIndex + offset, 0, active)
    onChange({ ...block, files })
  }

  function addFile() {
    const file = newCodeFile(block.files)
    onChange({ ...block, files: [...block.files, file] })
    select(file.id)
  }

  function removeFile() {
    if (block.files.length < 2) return
    if (active.content && !window.confirm(`Supprimer « ${active.name} » et son contenu initial ?`)) return
    const files = block.files.filter(file => file.id !== active.id)
    onChange({ ...block, files })
    select(files[Math.min(activeIndex, files.length - 1)].id)
  }

  return <>
    <div className="aula-code-fields">
      <Field label="Titre du bloc Code (facultatif)" value={block.title} maxLength={120} onChange={title => onChange({ ...block, title })} />
      <Select label="Mode publié" value={block.mode} options={[
        { value: 'exercise', label: 'Exercice modifiable' },
        { value: 'example', label: 'Exemple en lecture seule' },
      ]} onChange={mode => onChange({ ...block, mode })} />
    </div>
    <Field label="Consigne courte (facultatif)" value={block.instructions} maxLength={1500} multiline
      onChange={instructions => onChange({ ...block, instructions })} />
    <div className="aula-code-files-bar">
      <CodeFiles files={block.files} activeId={active.id} editorId={editorId} onSelect={select} />
      <Button onClick={addFile}><Plus size={16} /> Ajouter un fichier</Button>
    </div>
    <div id={editorId} role={block.files.length > 1 ? 'tabpanel' : undefined}
      aria-labelledby={block.files.length > 1 ? `${editorId}-${active.id}` : undefined} className="aula-code-panel">
      <div className="aula-code-fields">
        <Field label="Nom du fichier" value={active.name} maxLength={120} required onChange={name => updateFile(active.id, { name })} />
        <Select label="Langage du fichier" value={active.language} options={codeLanguages.some(item => item.value === active.language)
          ? codeLanguages : [...codeLanguages, { value: active.language, label: active.language }]}
          onChange={language => updateFile(active.id, { language })} />
      </div>
      {block.files.length > 1 && <div className="flex flex-wrap gap-1">
        <Button variant="ghost" title="Déplacer le fichier à gauche" disabled={activeIndex === 0} onClick={() => moveFile(-1)}><ArrowLeft size={16} /> Déplacer à gauche</Button>
        <Button variant="ghost" title="Déplacer le fichier à droite" disabled={activeIndex === block.files.length - 1} onClick={() => moveFile(1)}><ArrowRight size={16} /> Déplacer à droite</Button>
        <Button variant="ghost" onClick={removeFile}><Trash2 size={16} /> Supprimer le fichier</Button>
      </div>}
      <CodeEditor file={active} readOnly={false} onChange={(id, content) => updateFile(id, { content })} />
    </div>
  </>
}

export function LessonCodeView({ block, storageKey, preview }: { block: LessonCodeBlock; storageKey?: string; preview: boolean }) {
  const { draft, storageAvailable, update } = useCodeDraft(storageKey)
  const [expanded, setExpanded] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const panel = useRef<HTMLDialogElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  const editorId = useId()
  const titleId = useId()
  const editable = block.mode === 'exercise'
  const title = block.title.trim() || (editable ? 'Exercice de code' : 'Exemple de code')
  const removedFiles = editable ? draft.edited.filter(file => !block.files.some(published => published.id === file.id)) : []
  const available = [...block.files, ...removedFiles]
  const active = available.find(file => file.id === draft.activeFileId) ?? available[0]
  const edited = editable ? draft.edited.find(file => file.id === active.id) : undefined
  const file = edited ? { ...active, content: edited.content } : active
  const rustFile = block.files.find(item => item.language === 'rust' || /\.rs$/i.test(item.name.trim()))

  useLayoutEffect(() => {
    const dialog = panel.current
    if (!dialog) return
    if (expanded) {
      if (dialog.open) dialog.close()
      dialog.showModal()
      expandButton.current?.focus()
    } else if (dialog.matches(':modal')) {
      dialog.close()
      dialog.show()
      expandButton.current?.focus()
    }
  }, [expanded])

  function editFile(id: string, content: string) {
    if (!editable) return
    const source = available.find(item => item.id === id)
    if (!source) return
    const published = block.files.find(item => item.id === id)
    update(current => {
      const unchanged = published?.content.replace(/\r\n?/g, '\n') === content
      const file = { ...source, content }
      const edited = [...current.edited]
      const index = edited.findIndex(item => item.id === id)
      if (index >= 0) edited.splice(index, 1, ...(unchanged ? [] : [file]))
      else if (!unchanged) edited.push(file)
      return { activeFileId: id, edited }
    })
  }

  function reset() {
    if (!draft.edited.length || !window.confirm('Réinitialiser tous les fichiers ? Vos modifications seront effacées.')) return
    const activeFileId = block.files.some(file => file.id === active.id) ? active.id : block.files[0].id
    update(() => ({ activeFileId, edited: [] }))
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(file.content)
      setCopyStatus('Code copié.')
    } catch {
      setCopyStatus('Sélectionnez le code pour le copier.')
    }
  }

  return <dialog open ref={panel} className="aula-code-workspace" role={expanded ? 'dialog' : 'region'}
    aria-labelledby={titleId} onCancel={event => { event.preventDefault(); setExpanded(false) }}>
    <header className="aula-code-toolbar">
      <div className="aula-code-title">
        <Code2 size={18} aria-hidden />
        <h2 id={titleId}>{title}</h2>
      </div>
      <div className="aula-code-actions">
        <Button variant="ghost" onClick={() => void copy()}><Copy size={15} /> Copier</Button>
        {editable && <Button variant="ghost" disabled={!draft.edited.length} onClick={reset}><RotateCcw size={15} /> Réinitialiser</Button>}
        <button type="button" ref={expandButton} className="aula-code-expand" onClick={() => setExpanded(current => !current)}>
          {expanded ? <><Minimize size={16} /> Réduire</> : <><Maximize size={16} /> Agrandir</>}
        </button>
      </div>
    </header>
    <div className={`aula-code-content${block.instructions.trim() ? ' aula-code-with-instructions' : ''}`}>
      {block.instructions.trim() && <aside className="aula-code-instructions">
        <h3 className="aula-rail-heading">Consigne</h3>
        <p>{block.instructions}</p>
      </aside>}
      <div className="aula-code-surface">
        <CodeFiles files={available} activeId={active.id} editorId={editorId} onSelect={id => {
          setCopyStatus('')
          update(current => ({ ...current, activeFileId: id }))
        }} />
        {removedFiles.some(item => item.id === active.id) && <p className="aula-code-note">Le fichier a été retiré du cours. Votre copie reste disponible.</p>}
        <div id={editorId} className="aula-code-panel" role={available.length > 1 ? 'tabpanel' : undefined}
          aria-labelledby={available.length > 1 ? `${editorId}-${active.id}` : undefined}>
          <CodeEditor file={file} readOnly={!editable} onChange={editFile} />
        </div>
        {rustFile && (block.files.length === 1 && active.id === rustFile.id
          ? <LessonRustRunner filename={file.name} code={file.content} />
          : block.files.length > 1 && <p className="aula-code-note">L’exécution intégrée de Rust est disponible pour les exercices à un seul fichier.</p>)}
      </div>
    </div>
    <footer className="aula-code-footer">
      <span>{!editable ? 'Lecture seule' : preview ? 'Modifications temporaires dans cet aperçu.' : storageKey && storageAvailable
        ? 'Brouillon enregistré dans ce navigateur, sur cet appareil.' : 'Sauvegarde locale indisponible. Le brouillon reste en mémoire tant que ce bloc est ouvert.'}</span>
      <span role="status">{copyStatus}</span>
    </footer>
  </dialog>
}
