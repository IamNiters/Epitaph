import { useState } from 'react'
import { ArrowDown, ArrowUp, Code2, Heading2, ListChecks, Plus, Trash2, Type } from 'lucide-react'
import { Button, Field } from './ui'

type BlockData =
  | { type: 'text'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'code'; text: string; language: string }
  | { type: 'quiz'; question: string; options: string[]; answer: number }
export type LessonBlock = BlockData & { id: string }

const format = 'AULA_BLOCKS_V1\n'
const blockTypes = [
  ['text', 'Texte', Type], ['heading', 'Titre', Heading2], ['code', 'Code', Code2], ['quiz', 'Question à choix', ListChecks],
] as const

export function newLessonBlock(type: BlockData['type']): LessonBlock {
  const id = crypto.randomUUID()
  if (type === 'quiz') return { id, type, question: '', options: ['', ''], answer: 0 }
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
    case 'code': return typeof block.text === 'string' && typeof block.language === 'string'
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
  if (!blocks.length || blocks.some(block => block.type === 'quiz'
    ? !block.question.trim() || block.options.some(option => !option.trim())
    : !block.text.trim())) throw new Error('Renseignez chaque bloc ou retirez les blocs vides.')
  const content = format + JSON.stringify(blocks)
  if (Array.from(content).length > 30000) throw new Error('La leçon dépasse la taille maximale. Réduisez son contenu.')
  return content
}

export function LessonBlockEditor({ blocks, onChange }: { blocks: LessonBlock[]; onChange: (blocks: LessonBlock[]) => void }) {
  const replace = (block: LessonBlock) => onChange(blocks.map(item => item.id === block.id ? block : item))
  const move = (index: number, offset: number) => {
    const result = [...blocks]
    const [block] = result.splice(index, 1)
    result.splice(index + offset, 0, block)
    onChange(result)
  }
  return <section className="grid gap-3">
    <h3 className="text-sm font-semibold">Contenu de la leçon</h3>
    {blocks.map((block, index) => {
      const [, label, Icon] = blockTypes.find(([type]) => type === block.type)!
      return <div key={block.id} className="aula-block-editor">
        <div className="flex items-center justify-between gap-2">
          <strong className="inline-flex items-center gap-2 text-sm"><Icon size={16} /> {label}</strong>
          <div className="flex">
            <Button variant="ghost" title={`Monter le bloc ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} /></Button>
            <Button variant="ghost" title={`Descendre le bloc ${index + 1}`} disabled={index === blocks.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} /></Button>
            <Button variant="ghost" title={`Retirer le bloc ${index + 1}`} onClick={() => onChange(blocks.filter(item => item.id !== block.id))}><Trash2 size={15} /></Button>
          </div>
        </div>
        {block.type === 'quiz' ? <>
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
      </div>
    })}
    <div className="flex flex-wrap gap-2" role="group" aria-label="Ajouter un bloc">
      {blockTypes.map(([type, label, Icon]) => <Button key={type} onClick={() => onChange([...blocks, newLessonBlock(type)])}><Icon size={15} /> {label}</Button>)}
    </div>
  </section>
}

export function LessonBlockView({ block }: { block: LessonBlock }) {
  const id = `section-${block.id}`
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
