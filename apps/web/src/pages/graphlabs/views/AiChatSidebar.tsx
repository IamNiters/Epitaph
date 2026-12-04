import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowDownToLine,
  ChevronDown,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import {
  clearChatMessages,
  listChatMessages,
  sendChatMessage,
  type ChatMessage,
} from '../../../api/studio'

const PROMPT_TEMPLATES = [
  {
    label: 'Construire un prompt image',
    text: 'Aide-moi à construire un prompt image.\nSujet et action : [ce que je veux montrer]\nComposition : [cadrage et point de vue]\nAmbiance : [lumière, palette et matières]\nContrainte de mon exercice : [élément à respecter]\nExplique l’effet d’un choix de formulation.',
  },
  {
    label: 'Construire un prompt vidéo',
    text: 'Aide-moi à construire un prompt vidéo.\nDébut du plan : [sujet et décor]\nÉvolution : [action du sujet]\nCaméra : [cadrage et mouvement]\nFin du plan : [dernier état visible]\nExplique comment clarifier le mouvement.',
  },
  {
    label: 'Analyser mon brouillon',
    text: 'Aide-moi à améliorer ce prompt : [mon brouillon ou « utilise le prompt du canevas »].\nIntention : [effet visuel recherché]\nÀ préserver : [élément qui doit rester]\nRepère une ambiguïté et explique comment la lever.',
  },
  {
    label: 'Corriger un écart de rendu',
    text: 'Aide-moi à ajuster mon prompt.\nPrompt testé : [mon prompt ou « utilise le prompt du canevas »]\nRendu attendu : [ce que je voulais obtenir]\nRendu observé : [ce que je vois]\nPropose une seule modification à tester et explique son effet attendu.',
  },
  {
    label: 'Comparer deux variantes',
    text: 'Aide-moi à préparer un test comparatif.\nPrompt de départ : [mon prompt ou « utilise le prompt du canevas »]\nParamètre à faire varier : [cadrage, lumière, palette ou mouvement]\nMes deux options : [A] et [B]\nCritère d’observation : [ce que je veux comparer dans les rendus].',
  },
]

const MAX_MESSAGE_LENGTH = 2000

interface AiChatSidebarProps {
  open: boolean
  projectId: string | null
  activePromptContext: string
  demoMode?: boolean
  onClose: () => void
  onApplyPrompt: (promptText: string) => void
}

export function AiChatSidebar({
  open,
  projectId,
  activePromptContext,
  demoMode = false,
  onClose,
  onApplyPrompt,
}: AiChatSidebarProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const templatesRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    if (!open || demoMode) return
    let active = true
    setLoading(true)
    listChatMessages(projectId)
      .then((list) => active && setMessages(list))
      .catch(() => active && setMessages([]))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [open, projectId, demoMode])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, sending])

  async function sendText(raw: string) {
    const text = raw.trim()
    if (!text || loading || sending) return
    setSending(true)
    setError(null)
    setInput('')

    if (demoMode) {
      const now = new Date().toISOString()
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        projectId,
        role: 'user',
        content: text,
        suggestedPrompt: null,
        createdAt: now,
      }
      const aiMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        projectId,
        role: 'assistant',
        content:
          'Exemple de retour pour un packshot : une lumière latérale douce souligne le relief du flacon. Comparez deux angles de lumière en gardant le même cadrage. Connectez-vous pour obtenir un retour sur votre prompt.',
        suggestedPrompt: 'Flacon sculptural au centre sur fond crème, cadrage serré, lumière latérale douce et ombre diffuse.',
        createdAt: now,
      }
      setMessages((m) => [...m, userMsg, aiMsg])
      setSending(false)
      return
    }

    try {
      const res = await sendChatMessage({
        projectId,
        content: text,
        contextPrompt: activePromptContext.trim() || undefined,
      })
      setMessages((m) => [...m, res.userMessage, res.assistantMessage])
    } catch (err) {
      // Nothing was stored: give the text back so it can be resent.
      setInput(text)
      setError(err instanceof Error ? err.message : "Impossible d'envoyer le message.")
    } finally {
      setSending(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    void sendText(input)
  }

  function insertTemplate(template: string) {
    const prefix = input.trim() ? `${input.trimEnd()}\n\n` : ''
    const draft = prefix + template
    if (draft.length > MAX_MESSAGE_LENGTH) {
      setError('Raccourcissez votre brouillon pour y ajouter ce modèle.')
      return
    }
    setInput(draft)
    setError(null)
    if (templatesRef.current) templatesRef.current.open = false
    requestAnimationFrame(() => {
      const field = inputRef.current
      if (!field) return
      const start = prefix.length + template.indexOf('[')
      field.focus()
      field.setSelectionRange(start, draft.indexOf(']', start) + 1)
    })
  }

  async function handleClear() {
    if (demoMode) {
      setMessages([])
      return
    }
    try {
      await clearChatMessages(projectId)
      setMessages([])
    } catch {
      // Ignore
    }
  }

  if (!open) return null

  return (
    <aside
      aria-label="Chat IA intégré à AI Studio"
      className="w-80 xl:w-[340px] shrink-0 flex flex-col border-l border-stone-200/80 dark:border-white/10 bg-[var(--bg-color)] z-30 absolute md:static inset-y-0 right-0 shadow-2xl md:shadow-none"
    >
      {/* Header */}
      <div className="h-12 px-4 flex items-center justify-between border-b border-stone-200/70 dark:border-white/[0.08] shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/20 border border-[#C8B5F5]/70 flex items-center justify-center text-stone-900 dark:text-[#ece6ff]">
            <MessageSquare size={12} />
          </span>
          <span className="text-xs font-semibold text-stone-900 dark:text-stone-50">
            Chat IA · Prompt Studio
          </span>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClear()}
              title="Effacer la conversation"
              aria-label="Effacer la conversation"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10"
            >
              <Trash2 size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Fermer le Chat IA"
            aria-label="Fermer le Chat IA"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3">
        {loading ? (
          <div className="py-10 flex items-center justify-center text-xs text-stone-400">
            <Loader2 size={14} className="animate-spin mr-1.5" /> Chargement…
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col gap-3 py-3">
            <div className="rounded-2xl p-3.5 bg-white/85 dark:bg-white/[0.04] border border-stone-200/75 dark:border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-900 dark:text-stone-100 mb-1">
                <Sparkles size={13} className="text-[#7456F1] dark:text-[#C8B5F5]" /> Atelier de prompts
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                Pour vos exercices d’image et de vidéo dans GraphLabs, décrivez le rendu visé ou partagez un prompt à retravailler.
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col gap-1.5 ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 rounded-br-sm'
                    : 'bg-white/90 dark:bg-white/[0.05] border border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-stone-200 rounded-bl-sm'
                }`}
              >
                {msg.content}
              </div>

              {msg.suggestedPrompt && (
                <div className="w-full rounded-xl p-3 bg-[#C8B5F5]/18 dark:bg-[#C8B5F5]/12 border border-[#C8B5F5]/65 flex flex-col gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#5b3ec9] dark:text-[#dfd5ff]">
                    Prompt prêt pour AI Studio
                  </div>
                  <p className="text-[11px] text-stone-800 dark:text-stone-100 leading-relaxed">
                    {msg.suggestedPrompt}
                  </p>
                  <button
                    type="button"
                    onClick={() => onApplyPrompt(msg.suggestedPrompt!)}
                    className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-[11px] font-semibold hover:opacity-90 transition-opacity"
                  >
                    <ArrowDownToLine size={12} /> Appliquer au nœud TEXT
                  </button>
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
            <Loader2 size={12} className="animate-spin" /> Rédaction de la suggestion…
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-xl p-2.5 text-[11px] bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/20">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-stone-200/70 dark:border-white/[0.08] flex flex-col gap-2 shrink-0"
      >
        <details ref={templatesRef} className="group rounded-xl border border-stone-200/80 dark:border-white/10">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 [&::-webkit-details-marker]:hidden">
            Modèles de prompts
            <ChevronDown size={14} className="group-open:rotate-180" />
          </summary>
          <div className="flex max-h-[35vh] flex-col gap-1 overflow-y-auto px-2 pb-2">
            <p className="px-1 text-[11px] text-stone-600 dark:text-stone-400">Insérez un modèle et complétez les champs entre crochets.</p>
            {PROMPT_TEMPLATES.map(({ label, text }) => (
              <button
                key={label}
                type="button"
                disabled={sending}
                onClick={() => insertTemplate(text)}
                className="rounded-lg px-2 py-1.5 text-left text-xs text-stone-800 hover:bg-[#C8B5F5]/25 dark:text-stone-100 disabled:opacity-40"
              >
                {label}
              </button>
            ))}
          </div>
        </details>
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Votre exercice de prompt"
            placeholder="Décrivez le rendu que vous voulez obtenir…"
            maxLength={MAX_MESSAGE_LENGTH}
            rows={3}
            disabled={sending}
            className="flex-1 min-w-0 resize-none rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/90 dark:bg-white/[0.05] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
          />
          <button
            type="submit"
            disabled={loading || sending || !input.trim()}
            aria-label="Envoyer"
            className="w-8 h-8 rounded-xl bg-stone-900 dark:bg-white text-white dark:text-stone-900 flex items-center justify-center disabled:opacity-40 shrink-0"
          >
            <Send size={13} />
          </button>
        </div>
      </form>
    </aside>
  )
}
