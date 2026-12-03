import { useEffect, useRef, useState } from 'react'
import { ListChecks, Play } from 'lucide-react'
import { Button, ErrorNote } from './ui'

type RustResult = { success: boolean; stdout: string; stderr: string }

const endpoint = 'https://play.rust-lang.org/execute'
const maxCodeBytes = 64 * 1024
const maxOutputLength = 30_000

function outputText(text: string) {
  return text.length > maxOutputLength ? text.slice(0, maxOutputLength) + '\n… sortie tronquée.' : text
}

async function executeRust(code: string, tests: boolean, signal: AbortSignal): Promise<RustResult> {
  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, tests, channel: 'stable', mode: 'debug', edition: '2021', crateType: 'bin', backtrace: false }),
  })

  if (response.status === 429) throw new Error('Rust Playground reçoit trop de requêtes. Réessayez dans quelques instants.')
  if (!response.ok) throw new Error('Rust Playground a rejeté la requête. Réessayez dans quelques instants.')
  const result = await response.json() as Partial<RustResult> | null
  if (!result || typeof result.success !== 'boolean' || typeof result.stdout !== 'string' || typeof result.stderr !== 'string') {
    throw new Error('Rust Playground a retourné un résultat illisible.')
  }
  return { success: result.success, stdout: outputText(result.stdout), stderr: outputText(result.stderr) }
}

export function LessonRustRunner({ filename, code }: { filename: string; code: string }) {
  const request = useRef<AbortController | null>(null)
  const [pending, setPending] = useState<'program' | 'tests' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastRun, setLastRun] = useState<{ code: string; tests: boolean; result: RustResult } | null>(null)

  useEffect(() => () => {
    request.current?.abort()
    request.current = null
  }, [])

  async function run(tests: boolean) {
    if (request.current || !code.trim()) return
    setError(null)
    if (new TextEncoder().encode(code).length > maxCodeBytes) {
      setError('Le fichier dépasse la limite de 64 Kio pour une exécution.')
      return
    }

    const controller = new AbortController()
    request.current = controller
    setPending(tests ? 'tests' : 'program')
    setLastRun(null)
    let timedOut = false
    const deadline = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, 45_000)
    try {
      const result = await executeRust(code, tests, controller.signal)
      if (!controller.signal.aborted) setLastRun({ code, tests, result })
    } catch (reason) {
      if (request.current !== controller) return
      if (timedOut) setError('Rust Playground a mis trop de temps à répondre.')
      else if (reason instanceof TypeError) setError('Impossible de joindre Rust Playground.')
      else setError(reason instanceof Error ? reason.message : 'L’exécution a échoué.')
    } finally {
      window.clearTimeout(deadline)
      if (request.current === controller) {
        request.current = null
        setPending(null)
      }
    }
  }

  return <section className="aula-rust-runner" aria-label="Exécution Rust">
    <div className="aula-code-actions">
      <Button variant="primary" onClick={() => void run(false)} pending={pending === 'program'} disabled={Boolean(pending) || !code.trim()}>
        <Play size={15} /> Exécuter
      </Button>
      <Button onClick={() => void run(true)} pending={pending === 'tests'} disabled={Boolean(pending) || !code.trim()}>
        <ListChecks size={15} /> Lancer les tests
      </Button>
    </div>
    <p className="aula-rust-hint">Ces commandes envoient le contenu de <code>{filename}</code> à Rust Playground pour le compiler. Ajoutez vos fonctions <code>#[test]</code> dans ce fichier.</p>
    {pending && <p role="status">{pending === 'tests' ? 'Compilation et exécution des tests…' : 'Compilation et exécution du programme…'}</p>}
    <ErrorNote message={error} />
    {lastRun && <div className="aula-rust-result">
      <p role="status" className="font-semibold">{lastRun.result.success
        ? lastRun.tests ? 'Les tests se sont terminés.' : 'Le programme s’est terminé.'
        : lastRun.tests ? 'La compilation ou les tests ont échoué.' : 'La compilation ou l’exécution a échoué.'}</p>
      {lastRun.code !== code && <p className="aula-rust-hint">Ce résultat correspond à une version précédente du code.</p>}
      {lastRun.result.stdout ? <pre tabIndex={0} aria-label="Sortie standard"><code>{lastRun.result.stdout}</code></pre>
        : <p className="aula-rust-hint">Aucune sortie sur la sortie standard.</p>}
      {lastRun.result.stderr && (lastRun.result.success
        ? <details><summary>Journal de compilation</summary><pre tabIndex={0}><code>{lastRun.result.stderr}</code></pre></details>
        : <pre tabIndex={0} aria-label="Erreurs de compilation ou d’exécution"><code>{lastRun.result.stderr}</code></pre>)}
    </div>}
  </section>
}
