import { useState } from 'react'
import type { JSONContent } from '@tiptap/react'
import { ArrowDown, ArrowUp, BookMarked, Code2, Copy, Film, Heading2, Image, ListChecks, Monitor, Plus, Terminal, Trash2, Type, Video } from 'lucide-react'
import { LessonCodeEditor, LessonCodeView } from './LessonCode'
import { isLessonCodeBlock, newCodeFile, newLessonItemId, validateCodeFiles, type LessonCodeBlock } from './codeBlockData'
import { LessonMedia, youtubeVideo, type LessonMediaBlock } from './LessonMedia'
import { LessonResource, resourceUrl, type ResourceType } from './LessonResource'
import { LessonRichTextEditor, LessonRichTextView, plainTextDocument, readRichText } from './LessonRichText'
import { Button, Field } from './ui'

type BlockData =
  | { type: 'text'; text: string }
  | { type: 'richText'; content: JSONContent }
  | { type: 'heading'; text: string }
  | { type: 'code'; text: string; language: string }
  | LessonCodeBlock
  | { type: 'quiz'; question: string; options: string[]; answer: number }
  | LessonMediaBlock
  | { type: ResourceType; title: string; url: string }
export type LessonBlock = BlockData & { id: string }

const format = 'AULA_BLOCKS_V1\n'
const blockTypes = {
  richText: { label: 'Texte', icon: Type },
  heading: { label: 'Titre', icon: Heading2 },
  codeWorkspace: { label: 'Code', icon: Code2 },
  code: { label: 'Extrait de code', icon: Code2 },
  quiz: { label: 'Question à choix', icon: ListChecks },
  image: { label: 'Image', icon: Image },
  youtube: { label: 'Vidéo YouTube', icon: Video },
  gif: { label: 'GIF', icon: Film },
  bookmark: { label: 'Favori web', icon: BookMarked },
  embed: { label: 'Éditeur ou contenu intégré', icon: Monitor },
  terminal: { label: 'Terminal intégré', icon: Terminal },
}
type NewBlockType = keyof typeof blockTypes

export function newLessonBlock(type: NewBlockType): LessonBlock {
  const id = newLessonItemId()
  if (type === 'richText') return { id, type, content: plainTextDocument('') }
  if (type === 'image' || type === 'gif') return { id, type, url: '', alt: '', caption: '' }
  if (type === 'youtube' || type === 'bookmark' || type === 'embed' || type === 'terminal') return { id, type, title: '', url: '' }
  if (type === 'quiz') return { id, type, question: '', options: ['', ''], answer: 0 }
  if (type === 'codeWorkspace') return { id, type, title: '', instructions: '', mode: 'exercise', files: [newCodeFile([])] }
  if (type === 'code') return { id, type, text: '', language: '' }
  return { id, type, text: '' }
}

function isBlock(value: unknown): value is LessonBlock {
  if (!value || typeof value !== 'object') return false
  const block = value as Record<string, unknown>
  if (typeof block.id !== 'string' || !/^[\w-]+$/.test(block.id)) return false
  switch (block.type) {
    case 'text':
    case 'heading': return typeof block.text === 'string'
    case 'richText': return Boolean(readRichText(block.content))
    case 'image':
    case 'gif': return typeof block.url === 'string' && typeof block.alt === 'string' && typeof block.caption === 'string'
    case 'youtube':
    case 'bookmark':
    case 'embed':
    case 'terminal': return typeof block.title === 'string' && typeof block.url === 'string'
    case 'code': return typeof block.text === 'string' && typeof block.language === 'string'
    case 'codeWorkspace': return isLessonCodeBlock(block)
    case 'quiz': return typeof block.question === 'string' && Array.isArray(block.options)
      && block.options.length >= 2 && block.options.every(option => typeof option === 'string')
      && typeof block.answer === 'number' && Number.isInteger(block.answer) && block.answer >= 0 && block.answer < block.options.length
    default: return false
  }
}

export function readLessonBlocks(content: string): LessonBlock[] {
  if (content.startsWith(format)) {
    try {
      const blocks: unknown = JSON.parse(content.slice(format.length))
      if (Array.isArray(blocks) && blocks.every(isBlock) && new Set(blocks.map(block => block.id)).size === blocks.length) return blocks
    } catch { /* Older or malformed content remains readable as text. */ }
  }
  return content.split(/\r?\n(?=## )|\r?\n\s*\r?\n/).filter(Boolean).flatMap((chunk, index): LessonBlock[] => {
    const id = String(index + 1)
    if (!chunk.startsWith('## ')) return [{ id, type: 'text', text: chunk }]
    const [heading, ...lines] = chunk.split(/\r?\n/)
    const result: LessonBlock[] = [{ id, type: 'heading', text: heading.slice(3).trim() }]
    if (lines.length) result.push({ id: `${id}-text`, type: 'text', text: lines.join('\n') })
    return result
  })
}

export function saveLessonBlocks(blocks: LessonBlock[]) {
  const filled = blocks.filter(block => block.type !== 'richText' || readRichText(block.content)?.textContent.trim())
  if (!filled.length) throw new Error('Ajoutez du contenu à la leçon.')
  for (const block of filled) {
    if (block.type === 'codeWorkspace') validateCodeFiles(block.files)
    if (block.type === 'youtube' && !youtubeVideo(block.url)) throw new Error('Saisissez un lien HTTPS valide vers une vidéo YouTube.')
    if ('url' in block && !resourceUrl(block.url)) throw new Error('Saisissez une adresse HTTPS valide pour chaque lien ou média.')
    if (block.type === 'quiz' && (!block.question.trim() || block.options.some(option => !option.trim()))) {
      throw new Error('Renseignez la question et toutes ses options.')
    }
    if ('text' in block && !block.text.trim()) throw new Error('Renseignez ou retirez les blocs vides.')
  }
  const content = format + JSON.stringify(filled)
  if (Array.from(content).length > 30000) throw new Error('La leçon dépasse la taille maximale. Réduisez son contenu.')
  return content
}

export function LessonBlockEditor({ blocks, onChange }: { blocks: LessonBlock[]; onChange: (blocks: LessonBlock[]) => void }) {
  const [adding, setAdding] = useState<string | null>(null)
  const replace = (block: LessonBlock) => onChange(blocks.map(item => item.id === block.id ? block : item))
  const move = (index: number, offset: number) => {
    const result = [...blocks]
    const [block] = result.splice(index, 1)
    result.splice(index + offset, 0, block)
    onChange(result)
  }
  function insert(index: number, block: LessonBlock) {
    onChange([...blocks.slice(0, index), block, ...blocks.slice(index)])
    setAdding(null)
  }

  function duplicate(block: LessonBlock, index: number) {
    const copy = structuredClone(block)
    copy.id = newLessonItemId()
    if (copy.type === 'codeWorkspace') copy.files.forEach(file => { file.id = newLessonItemId() })
    insert(index + 1, copy)
  }

  function picker(index: number) {
    return <div className="aula-block-picker" role="group" aria-label="Types de blocs">
      {(Object.keys(blockTypes) as NewBlockType[]).map(type => {
        const { label, icon: Icon } = blockTypes[type]
        return <Button key={type} variant="ghost" className="justify-start" onClick={() => insert(index, newLessonBlock(type))}><Icon size={16} /> {label}</Button>
      })}
    </div>
  }

  return <section className="grid gap-3">
    <h2 className="aula-rail-heading">Contenu de la leçon</h2>
    {blocks.map((block, index) => {
      const { label, icon: Icon } = blockTypes[block.type === 'text' ? 'richText' : block.type]
      return <div key={block.id} id={`section-${block.id}`} className="aula-block-editor">
        <div className="flex items-center justify-between gap-2">
          <strong className="inline-flex items-center gap-2 text-sm"><Icon size={16} /> {label}</strong>
          <div className="flex flex-wrap justify-end">
            <Button variant="ghost" title={`Insérer après le bloc ${index + 1}`} onClick={() => setAdding(current => current === block.id ? null : block.id)}><Plus size={15} /></Button>
            <Button variant="ghost" title={`Monter le bloc ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} /></Button>
            <Button variant="ghost" title={`Descendre le bloc ${index + 1}`} disabled={index === blocks.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} /></Button>
            <Button variant="ghost" title={`Dupliquer le bloc ${index + 1}`} onClick={() => duplicate(block, index)}><Copy size={15} /></Button>
            <Button variant="ghost" title={`Retirer le bloc ${index + 1}`} onClick={() => onChange(blocks.filter(item => item.id !== block.id))}><Trash2 size={15} /></Button>
          </div>
        </div>
        {block.type === 'text' || block.type === 'richText' ? <LessonRichTextEditor
          content={block.type === 'text' ? plainTextDocument(block.text) : block.content}
          onChange={content => replace({ id: block.id, type: 'richText', content })} /> :
        block.type === 'codeWorkspace' ? <LessonCodeEditor block={block} onChange={replace} /> :
        'alt' in block ? <>
          <Field label={block.type === 'gif' ? 'Lien direct du GIF (HTTPS)' : 'Lien direct de l’image (HTTPS)'} value={block.url} type="url" required
            placeholder={block.type === 'gif' ? 'https://exemple.fr/animation.gif' : 'https://exemple.fr/image.png'}
            onChange={url => replace({ ...block, url })} />
          <Field label="Texte alternatif (facultatif si décoratif)" value={block.alt} maxLength={300} onChange={alt => replace({ ...block, alt })} />
          <Field label="Légende (facultatif)" value={block.caption} maxLength={300} onChange={caption => replace({ ...block, caption })} />
        </> : block.type === 'youtube' ? <>
          <Field label="Lien de la vidéo YouTube" value={block.url} type="url" required
            placeholder="https://www.youtube.com/watch?v=…" onChange={url => replace({ ...block, url })} />
          <Field label="Titre de la vidéo (facultatif)" value={block.title} maxLength={120} onChange={title => replace({ ...block, title })} />
        </> : 'url' in block ? <>
          <Field label="Titre de la carte (facultatif)" value={block.title} maxLength={120} onChange={title => replace({ ...block, title })} />
          <Field label={block.type === 'bookmark' ? 'Lien HTTPS' : 'Adresse HTTPS à intégrer'} value={block.url} type="url" required
            placeholder={block.type === 'bookmark' ? 'https://drive.google.com/…' : block.type === 'terminal' ? 'https://…/terminal' : 'https://stackblitz.com/edit/…'}
            onChange={url => replace({ ...block, url })} />
          {block.type !== 'bookmark' && <p className="text-xs text-stone-600 dark:text-stone-300">
            Utilisez un lien dont le fournisseur autorise l’intégration. Les élèves peuvent aussi ouvrir la ressource dans un onglet.
          </p>}
        </> : block.type === 'quiz' ? <>
          <Field label="Question" value={block.question} onChange={question => replace({ ...block, question })} required />
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Options et bonne réponse</legend>
            {block.options.map((option, i) => <div key={i} className="flex items-center gap-2">
              <input aria-label={`Choisir l’option ${i + 1} comme bonne réponse`} type="radio" name={`correct-${block.id}`} checked={i === block.answer} onChange={() => replace({ ...block, answer: i })} />
              <div className="min-w-0 flex-1"><Field label={`Option ${i + 1}`} value={option} required onChange={value => replace({ ...block, options: block.options.map((item, n) => n === i ? value : item) })} /></div>
              <Button variant="ghost" disabled={block.options.length <= 2} title={`Retirer l’option ${i + 1}`} onClick={() => replace({
                ...block, options: block.options.filter((_, n) => n !== i),
                answer: block.answer === i ? 0 : block.answer > i ? block.answer - 1 : block.answer,
              })}><Trash2 size={15} /></Button>
            </div>)}
          </fieldset>
          {block.options.length < 8 && <div><Button onClick={() => replace({ ...block, options: [...block.options, ''] })}><Plus size={15} /> Ajouter une option</Button></div>}
        </> : <>
          {block.type === 'code' && <Field label="Langage (facultatif)" placeholder="Ex. JavaScript" value={block.language} maxLength={50} onChange={language => replace({ ...block, language })} />}
          <div className={block.type === 'code' ? 'font-mono' : undefined}>
            <Field label={block.type === 'code' ? 'Extrait de code' : label} value={block.text} onChange={text => replace({ ...block, text })} multiline={block.type !== 'heading'} required />
          </div>
        </>}
        {adding === block.id && picker(index + 1)}
      </div>
    })}
    <div>
      <button type="button" className="aula-add-block" aria-expanded={adding === 'end'} onClick={() => setAdding(current => current === 'end' ? null : 'end')}><Plus size={17} /> Ajouter un bloc</button>
      {adding === 'end' && picker(blocks.length)}
    </div>
  </section>
}

export function LessonBlockView({ block, lessonId, preview, studentId }: { block: LessonBlock; lessonId: string; preview: boolean; studentId?: string }) {
  const id = `section-${block.id}`
  if (block.type === 'codeWorkspace') {
    const storageKey = !preview && studentId && block.mode === 'exercise'
      ? `epitaph.aula.code-draft.v1:${JSON.stringify([studentId, lessonId, block.id])}`
      : undefined
    return <LessonCodeView key={storageKey ?? 'temporary'} block={block} storageKey={storageKey} preview={preview} />
  }
  if ('alt' in block || block.type === 'youtube') return <LessonMedia block={block} />
  if ('url' in block) return <LessonResource type={block.type} title={block.title} url={block.url} />
  if (block.type === 'richText') return <LessonRichTextView content={block.content} />
  if (block.type === 'heading') return <h2 id={id} className="aula-lesson-section text-xl font-semibold">{block.text}</h2>
  if (block.type === 'code') return <figure className="aula-code-block">
    <figcaption>{block.language.trim() || 'Code'}</figcaption>
    <pre tabIndex={0}><code>{block.text}</code></pre>
  </figure>
  if (block.type === 'quiz') return <LessonQuiz key={JSON.stringify(block)} block={block} />
  return <p className="whitespace-pre-wrap">{block.text}</p>
}

function LessonQuiz({ block }: { block: Extract<LessonBlock, { type: 'quiz' }> }) {
  const [picked, setPicked] = useState<number>()
  const [checked, setChecked] = useState(false)
  return <div className="aula-highlight grid gap-3">
    <span className="aula-label"><ListChecks size={15} /> Question à choix</span>
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-semibold">{block.question}</legend>
      {block.options.map((option, index) => <label key={index} className="aula-quiz-option">
        <input type="radio" name={`quiz-${block.id}`} checked={picked === index} onChange={() => { setPicked(index); setChecked(false) }} />
        <span>{option}</span>
      </label>)}
    </fieldset>
    <div><Button disabled={picked === undefined} onClick={() => setChecked(true)}>Vérifier ma réponse</Button></div>
    {checked && <p role="status" className="text-sm font-semibold">{picked === block.answer ? 'Bonne réponse !' : 'Réponse incorrecte. Vous pouvez réessayer.'}</p>}
  </div>
}
