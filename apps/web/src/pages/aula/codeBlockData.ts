export const codeLanguages = [
  { value: 'plaintext', label: 'Texte brut' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'json', label: 'JSON' },
  { value: 'sql', label: 'SQL' },
  { value: 'shell', label: 'Shell' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C / C++' },
  { value: 'rust', label: 'Rust' },
  { value: 'markdown', label: 'Markdown' },
]

export type CodeFile = { id: string; name: string; language: string; content: string }

export type LessonCodeBlock = {
  id: string
  type: 'codeWorkspace'
  title: string
  instructions: string
  mode: 'example' | 'exercise'
  files: CodeFile[]
}

export function newLessonItemId() {
  return globalThis.crypto.randomUUID?.() ?? `bloc-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function isCodeFile(value: unknown): value is CodeFile {
  if (!value || typeof value !== 'object') return false
  const file = value as Record<string, unknown>
  return typeof file.id === 'string' && /^[\w-]+$/.test(file.id)
    && typeof file.name === 'string' && typeof file.language === 'string' && typeof file.content === 'string'
}

export function isLessonCodeBlock(value: Record<string, unknown>): boolean {
  return typeof value.title === 'string' && typeof value.instructions === 'string'
    && (value.mode === 'example' || value.mode === 'exercise')
    && Array.isArray(value.files) && value.files.length > 0 && value.files.every(isCodeFile)
    && new Set(value.files.map(file => file.id)).size === value.files.length
}

export function newCodeFile(files: CodeFile[]): CodeFile {
  const used = new Set(files.map(file => file.name.trim().toLowerCase()))
  let number = files.length + 1
  let name = files.length ? `fichier-${number}.txt` : 'main.js'
  while (used.has(name)) name = `fichier-${++number}.txt`
  return { id: newLessonItemId(), name, language: files.length ? 'plaintext' : 'javascript', content: '' }
}

export function validateCodeFiles(files: CodeFile[]) {
  const names = files.map(file => file.name.trim().toLowerCase())
  if (!names.length || names.some(name => !name)) throw new Error('Donnez un nom à chaque fichier du bloc Code.')
  if (new Set(names).size !== names.length) throw new Error('Choisissez des noms distincts pour les fichiers d’un même bloc Code.')
}
