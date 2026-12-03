import { useLayoutEffect, useRef } from 'react'
import * as monaco from 'monaco-editor'
import { newLessonItemId, type CodeFile } from './codeBlockData'
import './monacoWorkers'

export type CodeInputProps = { file: CodeFile; readOnly: boolean; onChange: (id: string, value: string) => void }

export default function AulaMonaco({ file, readOnly, onChange }: CodeInputProps) {
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const models = useRef(new Map<string, monaco.editor.ITextModel>())
  const views = useRef(new Map<string, monaco.editor.ICodeEditorViewState | null>())
  const activeId = useRef<string>(null)
  const syncing = useRef(false)
  const instanceId = useRef('')
  const change = useRef(onChange)

  useLayoutEffect(() => { change.current = onChange }, [onChange])

  useLayoutEffect(() => {
    const element = host.current
    if (!element) return
    const canvas = element.closest('.aula-canvas')
    const theme = () => canvas?.getAttribute('data-theme') === 'dark' ? 'vs-dark' : 'vs'
    const instance = monaco.editor.create(element, {
      model: null,
      theme: theme(),
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      links: false,
      fixedOverflowWidgets: false,
      padding: { top: 10, bottom: 10 },
    })
    editor.current = instance
    instanceId.current = newLessonItemId()

    const listener = instance.onDidChangeModelContent(() => {
      if (!syncing.current && activeId.current) change.current(activeId.current, instance.getValue())
    })
    const observer = new MutationObserver(() => monaco.editor.setTheme(theme()))
    if (canvas) observer.observe(canvas, { attributes: true, attributeFilter: ['data-theme'] })
    const fileModels = models.current
    const fileViews = views.current
    return () => {
      observer.disconnect()
      listener.dispose()
      instance.dispose()
      fileModels.forEach(model => model.dispose())
      fileModels.clear()
      fileViews.clear()
      editor.current = null
      activeId.current = null
    }
  }, [])

  useLayoutEffect(() => {
    const instance = editor.current
    if (!instance) return
    const language = monaco.languages.getLanguages().some(item => item.id === file.language) ? file.language : 'plaintext'
    const content = file.content.replace(/\r\n?/g, '\n')
    let model = models.current.get(file.id)
    if (!model) {
      const uri = monaco.Uri.from({ scheme: 'inmemory', path: `/aula/${instanceId.current}/${file.id}/${file.name || 'fichier'}` })
      model = monaco.editor.createModel(content, language, uri)
      models.current.set(file.id, model)
    }
    if (model.getLanguageId() !== language) monaco.editor.setModelLanguage(model, language)
    syncing.current = true
    try {
      if (model.getValue() !== content) model.setValue(content)
      if (activeId.current !== file.id) {
        if (activeId.current) views.current.set(activeId.current, instance.saveViewState())
        activeId.current = file.id
        instance.setModel(model)
        const view = views.current.get(file.id)
        if (view) instance.restoreViewState(view)
      }
      instance.updateOptions({ readOnly, ariaLabel: `Code de ${file.name || 'ce fichier'}` })
    } finally {
      syncing.current = false
    }
  }, [file, readOnly])

  return <div ref={host} className="aula-monaco" />
}
