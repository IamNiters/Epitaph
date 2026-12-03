import { EditorContent, getSchema, useEditor, useEditorState, type JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Italic, List, ListOrdered, Quote, Strikethrough, Underline } from 'lucide-react'

const extensions = [StarterKit.configure({ heading: false, codeBlock: false, link: false, horizontalRule: false })]
const schema = getSchema(extensions)

export function readRichText(value: unknown) {
  try {
    const node = schema.nodeFromJSON(value)
    if (node.type !== schema.topNodeType) return null
    node.check()
    return node
  } catch {
    return null
  }
}

export function plainTextDocument(text: string): JSONContent {
  return {
    type: 'doc',
    content: text.split(/\r?\n/).map(line => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  }
}

export function LessonRichTextEditor({ content, onChange }: { content: JSONContent; onChange: (content: JSONContent) => void }) {
  const editor = useEditor({
    extensions,
    content,
    editorProps: { attributes: { 'aria-label': 'Texte enrichi', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
  })
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive('bold'),
      italic: editor?.isActive('italic'),
      underline: editor?.isActive('underline'),
      strike: editor?.isActive('strike'),
      bulletList: editor?.isActive('bulletList'),
      orderedList: editor?.isActive('orderedList'),
      blockquote: editor?.isActive('blockquote'),
    }),
  })
  if (!editor) return null

  const actions = [
    { key: 'bold', label: 'Gras', icon: Bold, run: () => editor.chain().focus().toggleBold().run() },
    { key: 'italic', label: 'Italique', icon: Italic, run: () => editor.chain().focus().toggleItalic().run() },
    { key: 'underline', label: 'Souligné', icon: Underline, run: () => editor.chain().focus().toggleUnderline().run() },
    { key: 'strike', label: 'Barré', icon: Strikethrough, run: () => editor.chain().focus().toggleStrike().run() },
    { key: 'bulletList', label: 'Liste à puces', icon: List, run: () => editor.chain().focus().toggleBulletList().run() },
    { key: 'orderedList', label: 'Liste numérotée', icon: ListOrdered, run: () => editor.chain().focus().toggleOrderedList().run() },
    { key: 'blockquote', label: 'Citation', icon: Quote, run: () => editor.chain().focus().toggleBlockquote().run() },
  ] as const

  return <div className="aula-rich-editor">
    <div className="aula-rich-tools" role="group" aria-label="Mise en forme du texte">
      {actions.map(({ key, label, icon: Icon, run }) => <button key={key} type="button" aria-label={label} title={label}
        aria-pressed={Boolean(active?.[key])} onMouseDown={event => event.preventDefault()} onClick={run}><Icon size={16} /></button>)}
    </div>
    <EditorContent editor={editor} className="aula-rich-text" />
  </div>
}

export function LessonRichTextView({ content }: { content: JSONContent }) {
  const serialized = JSON.stringify(content)
  const editor = useEditor({ extensions, content, editable: false, editorProps: { attributes: { tabindex: '-1' } } }, [serialized])
  return <EditorContent editor={editor} className="aula-rich-text" />
}
