import { useEffect, useRef, useState } from 'react'
import { isCodeFile, type CodeFile } from './codeBlockData'

type CodeDraft = { activeFileId?: string; edited: CodeFile[] }
type DraftState = { draft: CodeDraft; storageAvailable: boolean }
const emptyDraft: CodeDraft = { edited: [] }

function readDraft(key?: string): DraftState {
  try {
    const stored = key ? localStorage.getItem(key) : null
    const parsed: unknown = stored ? JSON.parse(stored) : null
    if (parsed && typeof parsed === 'object' && 'edited' in parsed && Array.isArray(parsed.edited)) {
      const activeFileId = 'activeFileId' in parsed && typeof parsed.activeFileId === 'string' ? parsed.activeFileId : undefined
      return { draft: { activeFileId, edited: parsed.edited.filter(isCodeFile) }, storageAvailable: true }
    }
    return { draft: emptyDraft, storageAvailable: true }
  } catch {
    return { draft: emptyDraft, storageAvailable: false }
  }
}

export function useCodeDraft(key?: string) {
  const [state, setState] = useState(() => readDraft(key))
  const latest = useRef(state)

  useEffect(() => {
    if (!key) return
    const fromAnotherTab = (event: StorageEvent) => {
      if ((event.key === key || event.key === null) && latest.current.storageAvailable) {
        latest.current = readDraft(key)
        setState(latest.current)
      }
    }
    window.addEventListener('storage', fromAnotherTab)
    return () => window.removeEventListener('storage', fromAnotherTab)
  }, [key])

  function update(change: (draft: CodeDraft) => CodeDraft) {
    const current = latest.current
    const stored = key && current.storageAvailable ? readDraft(key) : current
    const draft = change(stored.storageAvailable ? stored.draft : current.draft)
    let storageAvailable = true
    if (key) {
      try {
        localStorage.setItem(key, JSON.stringify(draft))
      } catch {
        storageAvailable = false
      }
    }
    latest.current = { draft, storageAvailable }
    setState(latest.current)
  }

  return { ...state, update }
}
