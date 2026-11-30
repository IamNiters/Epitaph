import { useState } from 'react'
import { useLocalDraft } from './useLocalDraft'

const blockLabels = { heading: 'Titre', paragraph: 'Paragraphe', task: 'Tâche' }
type BlockKind = keyof typeof blockLabels
type Block = { id: string; kind: BlockKind; text: string; checked?: boolean }
type Page = { id: string; title: string; kind: 'Document' | 'Leçon'; blocks: Block[] }

function newBlock(kind: BlockKind, text = ''): Block {
  return { id: crypto.randomUUID(), kind, text }
}

export function DocumentsWorkspace() {
  const { value: pages, setValue: setPages, saveFailed } = useLocalDraft<Page[]>('epitaph.pages.v1', [])
  const [activeId, setActiveId] = useState(pages[0]?.id)
  const page = pages.find(({ id }) => id === activeId)

  function createPage(kind: Page['kind']) {
    const next = {
      id: crypto.randomUUID(),
      title: kind === 'Leçon' ? 'Nouvelle leçon' : 'Nouveau document',
      kind,
      blocks: kind === 'Leçon'
        ? [newBlock('heading', 'Objectifs'), newBlock('paragraph'), newBlock('heading', 'Exercice'), newBlock('task')]
        : [newBlock('paragraph')],
    }
    setPages((current) => [...current, next])
    setActiveId(next.id)
  }

  function updatePage(update: (current: Page) => Page) {
    setPages((current) => current.map((item) => item.id === activeId ? update(item) : item))
  }

  function updateBlock(id: string, change: Partial<Block>) {
    updatePage((current) => ({
      ...current,
      blocks: current.blocks.map((block) => block.id === id ? { ...block, ...change } : block),
    }))
  }

  return (
    <>
      <div className="intro">
        <div><h1>Documents et leçons</h1><p role="status">{saveFailed ? 'Sauvegarde locale indisponible.' : 'Enregistrés dans ce navigateur.'}</p></div>
      </div>
      <div className="studio-columns">
        <section className="studio-panel studio-list" aria-label="Pages">
          <div className="studio-actions">
            <button type="button" className="secondary" onClick={() => createPage('Document')}>Nouveau document</button>
            <button type="button" className="secondary" onClick={() => createPage('Leçon')}>Nouvelle leçon</button>
          </div>
          {pages.map((item) => (
            <button type="button" key={item.id} className="studio-item" aria-pressed={page?.id === item.id} onClick={() => setActiveId(item.id)}>
              <small>{item.kind}</small>{item.title.trim() || 'Sans titre'}
            </button>
          ))}
        </section>
        <section className="studio-panel studio-document" aria-label="Éditeur de page">
          {page ? (
            <>
              <input className="studio-field studio-title" aria-label="Titre de la page" value={page.title} placeholder="Sans titre" onChange={(event) => {
                const title = event.target.value
                updatePage((current) => ({ ...current, title }))
              }} />
              {page.blocks.map((block, index) => (
                <div className="studio-block" key={block.id}>
                  {block.kind === 'task' && (
                    <input type="checkbox" aria-label={`Terminer la tâche du bloc ${index + 1}`} checked={!!block.checked} onChange={(event) => updateBlock(block.id, { checked: event.target.checked })} />
                  )}
                  <textarea rows={block.kind === 'paragraph' ? 3 : 1} className={`studio-field studio-${block.kind}`} aria-label={`${blockLabels[block.kind]} du bloc ${index + 1}`} placeholder={blockLabels[block.kind]} value={block.text} onChange={(event) => updateBlock(block.id, { text: event.target.value })} />
                  <button type="button" className="secondary" aria-label={`Supprimer le bloc ${index + 1}`} onClick={() => updatePage((current) => ({ ...current, blocks: current.blocks.filter(({ id }) => id !== block.id) }))}>×</button>
                </div>
              ))}
              <div className="studio-actions" aria-label="Ajouter un bloc">
                {(Object.keys(blockLabels) as BlockKind[]).map((kind) => (
                  <button key={kind} type="button" className="secondary" onClick={() => {
                    const block = newBlock(kind)
                    updatePage((current) => ({ ...current, blocks: [...current.blocks, block] }))
                  }}>+ {blockLabels[kind]}</button>
                ))}
              </div>
            </>
          ) : <p>Créez un document ou une leçon pour commencer.</p>}
        </section>
      </div>
    </>
  )
}
