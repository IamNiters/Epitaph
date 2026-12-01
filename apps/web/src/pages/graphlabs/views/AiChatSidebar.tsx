import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowDownToLine,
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

const QUICK_PROMPTS = [
  { label: 'Améliorer mon prompt', text: 'Améliore et structure mon prompt actuel pour un rendu studio 4K.' },
  { label: 'Style cinématique', text: 'Transforme cette idée en plan cinématique 35mm avec lumière volumétrique.' },
  { label: 'Packshot produit', text: 'Adapte ce concept en photographie produit studio minimaliste.' },
  { label: 'Idée créative', text: 'Propose-moi une idée visuelle originale pour démarrer un workflow.' },
]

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
    if (!text || sending) return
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
      const base = activePromptContext.trim() || text
      const suggested = `${base.replace(/[.!?]+$/, '')}, lumière studio sculptée, cadrage 85mm, textures fines et ombres douces, rendu éditorial 4K.`
      const aiMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        projectId,
        role: 'assistant',
        content:
          'Démonstration : exemple de réponse préparé à l’avance, pas une vraie réponse de l’assistant. Connectez-vous pour discuter avec l’assistant de prompt.',
        suggestedPrompt: suggested,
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
                <Sparkles size={13} className="text-[#7456F1] dark:text-[#C8B5F5]" /> Assistant de création
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                Demandez-moi d&apos;affiner un prompt, de proposer un éclairage ou une ambiance : vous pourrez l&apos;injecter en 1 clic dans le nœud TEXT du canevas.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => void sendText(q.text)}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium bg-white/85 dark:bg-white/[0.05] border border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-stone-200 hover:border-[#C8B5F5] transition-colors text-left"
                >
                  {q.label}
                </button>
              ))}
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
          <div className="rounded-xl p-2.5 text-[11px] bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/20">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-stone-200/70 dark:border-white/[0.08] flex items-center gap-2 shrink-0"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Demander une idée ou affiner un prompt…"
          maxLength={2000}
          className="flex-1 min-w-0 rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/90 dark:bg-white/[0.05] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Envoyer"
          className="w-8 h-8 rounded-xl bg-stone-900 dark:bg-white text-white dark:text-stone-900 flex items-center justify-center disabled:opacity-40 shrink-0"
        >
          <Send size={13} />
        </button>
      </form>
    </aside>
  )
}
