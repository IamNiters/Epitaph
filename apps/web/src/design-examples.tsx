import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronDown, ChevronRight, CircleHelp, Clock, Folder, Image, Layers, LayoutGrid, ListTodo, Maximize, MessageCircle, MousePointer2, PenTool, Plus, Sparkles, Trash2, Upload, Users, X, ZoomIn } from 'lucide-react'

export const families = [
  ['Studio IA', 'lavender', Sparkles],
  ['Éditeur graphique', 'peach', PenTool],
  ['Design collaboratif', 'blue', MousePointer2],
  ['Gestion de projets', 'sage', ListTodo],
  ['Éducation', 'butter', BookOpen],
] as const

export const cardExamples = [
  ['Application', 'Studio IA', 'Explorer des variations visuelles', 'lavender', Sparkles, ''],
  ['Projet', 'Identité Rivage', '3 membres · En cours', 'sage', Folder, ''],
  ['Cours', 'Composer avec la couleur', '4 modules · Niveau débutant', 'butter', BookOpen, ''],
  ['Modèle IA', 'Portrait éditorial', 'Image · Préréglage lumière douce', 'lavender', Layers, ''],
  ['Média', 'Étude chromatique', 'Image · Collection Rivage', 'peach', Image, '/graphlab/abstract-orange.jpg'],
  ['Équipe', 'Atelier Nord', '6 personnes · Espace partagé', 'blue', Users, ''],
  ['Tableau de bord', '8 tâches sur 12', 'Progression du projet Rivage', 'sage', ListTodo, ''],
  ['Activité', 'Dernière modification', 'Maquette · Aujourd’hui à 14 h 32', 'butter', Clock, ''],
] as const

export function Buttons() {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return <div className="ds-panel ds-stack">
    <div className="ds-row">
      <button className="ds-btn ds-accent" onClick={() => setMessage('Projet de démonstration créé.')}><Plus size={16} /> Nouveau projet</button>
      <button className="ds-btn" onClick={() => setMessage('Brouillon de démonstration enregistré.')}>Enregistrer</button>
      <button className="ds-btn ds-ghost" onClick={() => setMessage('Action annulée.')}>Annuler</button>
      <button className="ds-btn ds-icon-only" aria-label="Aide" onClick={() => setMessage('Utilisez Tab pour observer l’anneau de focus.')}><CircleHelp size={18} /></button>
      <button className="ds-btn ds-danger" onClick={() => setMessage('Élément de démonstration supprimé.')}><Trash2 size={16} /> Supprimer</button>
      <button className="ds-btn" disabled>Indisponible</button>
      <button className="ds-btn" disabled={busy} aria-busy={busy} onClick={() => {
        setBusy(true)
        setMessage('Synchronisation en cours…')
        timer.current = window.setTimeout(() => { setBusy(false); setMessage('Synchronisation terminée.') }, 850)
      }}>{busy && <i className="ds-spinner" />} {busy ? 'Synchronisation…' : 'Synchroniser'}</button>
    </div>
    <div className="ds-row ds-button-states"><span>États de référence</span><span className="ds-btn ds-accent">Repos</span><span className="ds-btn ds-accent ds-state-hover">Survol</span><span className="ds-btn ds-accent ds-state-focus">Focus</span><span className="ds-btn ds-accent ds-state-active">Pressé</span></div>
    <p role="status">{message || 'Survolez, sélectionnez ou activez un bouton pour examiner son comportement.'}</p>
  </div>
}

export function Forms() {
  const [email, setEmail] = useState('equipe@')
  const [blurred, setBlurred] = useState(true)
  const [intensity, setIntensity] = useState(60)
  const [file, setFile] = useState('')
  const invalid = blurred && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  return <div className="ds-panel ds-form-grid">
    <label>Nom du projet<input defaultValue="Collection Rivage" /></label>
    <label>Rechercher un média<input type="search" placeholder="Nom, type ou collection" /></label>
    <label>Espace de travail<select defaultValue="Équipe"><option>Équipe</option><option>Personnel</option><option>Classe</option></select></label>
    <label>Adresse électronique<input type="email" required value={email} onChange={event => setEmail(event.target.value)} onBlur={() => setBlurred(true)} aria-invalid={invalid} aria-describedby="ds-email-help" /><small id="ds-email-help" className={invalid ? 'ds-error' : ''}>{invalid ? 'Saisissez une adresse complète, par exemple equipe@exemple.fr.' : 'Adresse prête pour l’invitation.'}</small></label>
    <fieldset><legend>Visibilité</legend><label className="ds-inline"><input type="radio" name="visibility" defaultChecked /> Équipe</label><label className="ds-inline"><input type="radio" name="visibility" /> Privé</label></fieldset>
    <fieldset><legend>Préférences</legend><label className="ds-inline"><input type="checkbox" defaultChecked /> Inclure dans la galerie</label><label className="ds-inline"><input type="checkbox" role="switch" className="ds-switch" /> Notifications</label></fieldset>
    <label><span>Intensité <output>{intensity} %</output></span><input type="range" min="0" max="100" value={intensity} onChange={event => setIntensity(Number(event.target.value))} /></label>
    <label>Description<textarea rows={2} placeholder="Décrivez le contenu du projet…" /></label>
    <label className="ds-upload"><Upload size={19} /> {file || 'Choisir un fichier'}<input type="file" onChange={event => setFile(event.target.files?.[0]?.name ?? '')} /></label>
  </div>
}

export function Navigation() {
  const [tab, setTab] = useState('Aperçu')
  const [space, setSpace] = useState('Projets')
  const [action, setAction] = useState('')
  const [zoom, setZoom] = useState(100)
  const [target, setTarget] = useState('Préférences du projet')
  const modal = useRef<HTMLDialogElement>(null)
  const contextMenu = useRef<HTMLDetailsElement>(null)
  const tabs = ['Aperçu', 'Fichiers', 'Activité']
  function open(label: string) { setTarget(label); modal.current?.showModal() }
  return <div className="ds-panel ds-stack ds-navigation">
    <div className="ds-row ds-nav-main"><strong>EPITAPH</strong><div className="ds-row">{['Projets', 'Ressources', 'Équipe'].map(item => <button key={item} className="ds-btn ds-ghost" aria-pressed={space === item} onClick={() => setSpace(item)}>{item}</button>)}</div><details className="ds-menu-wrap"><summary className="ds-btn"><LayoutGrid size={16} /> Applications <ChevronDown size={14} /></summary><div className="ds-popover">{families.map(([label, , Icon]) => <button className="ds-btn ds-ghost" key={label} onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); open(label) }}><Icon size={16} /> {label}</button>)}</div></details></div>
    <div className="ds-nav-body"><div className="ds-nav-rail"><button className="ds-btn ds-icon-only" aria-label="Fichiers" onClick={() => setTab('Fichiers')}><Folder size={17} /></button><button className="ds-btn ds-icon-only" aria-label="Activité" onClick={() => setTab('Activité')}><Clock size={17} /></button></div><div className="ds-stack">
      <div className="ds-row ds-breadcrumb" aria-label="Fil d’Ariane">Espace créatif <ChevronRight size={13} /> {space} <ChevronRight size={13} /> <strong>Rivage</strong></div>
      <div className="ds-segment" role="group" aria-label="Vues du projet">{tabs.map(item => <button key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}</div>
      <div className="ds-nav-content" onContextMenu={event => {
        event.preventDefault()
        if (contextMenu.current) contextMenu.current.open = true
        contextMenu.current?.querySelector('summary')?.focus()
      }}>
        <p aria-live="polite">{tab === 'Aperçu' ? 'Collection Rivage · synthèse du projet' : tab === 'Fichiers' ? 'Planche de références · 3 fichiers' : 'Dernière modification aujourd’hui à 14 h 32'}</p>
        <details ref={contextMenu} className="ds-menu-wrap ds-follow"><summary className="ds-btn">Actions du projet <ChevronDown size={14} /></summary><div className="ds-popover">
          {['Dupliquer', 'Archiver'].map(item => <button className="ds-btn ds-ghost" key={item} onClick={() => {
            setAction(item + ' · démonstration')
            if (contextMenu.current) contextMenu.current.open = false
            contextMenu.current?.querySelector('summary')?.focus()
          }}>{item}</button>)}
        </div></details>
      </div>
      <div className="ds-row"><button className="ds-btn" onClick={() => open('Préférences du projet')}>Ouvrir une fenêtre</button><div className="ds-row ds-floating ds-toolbar" role="group" aria-label="Barre d’outils flottante"><button className="ds-btn ds-icon-only ds-ghost" aria-label="Agrandir" onClick={() => setZoom(value => Math.min(200, value + 25))}><ZoomIn size={17} /></button><output>{zoom} %</output><button className="ds-btn ds-icon-only ds-ghost" aria-label="Réinitialiser le zoom" onClick={() => setZoom(100)}><Maximize size={16} /></button></div></div>
      <div role="status">{action}</div>
    </div></div>
    <dialog ref={modal} className="ds-dialog" aria-labelledby="ds-dialog-titre"><div className="ds-row ds-tool-head"><h3 id="ds-dialog-titre">{target}</h3><button className="ds-btn ds-icon-only" aria-label="Fermer" onClick={() => modal.current?.close()}><X size={18} /></button></div><p>Aperçu de la fenêtre dans l’espace Rivage.</p><form method="dialog"><button className="ds-btn ds-accent">Terminer</button></form></dialog>
  </div>
}

function Studio() {
  const [progress, setProgress] = useState(0)
  const [running, setRunning] = useState(false)
  useEffect(() => {
    if (!running) return
    const id = window.setTimeout(() => {
      if (progress === 100) setRunning(false)
      else setProgress(progress + 20)
    }, 140)
    return () => window.clearTimeout(id)
  }, [running, progress])
  return <div className="ds-product-grid"><form className="ds-stack" onSubmit={event => { event.preventDefault(); setProgress(0); setRunning(true) }}><label>Consigne<textarea rows={3} required defaultValue="Une affiche abstraite inspirée des dunes du littoral." /></label><label>Modèle<select><option>Composition éditoriale</option><option>Illustration douce</option></select></label><label>Format<select><option>Paysage</option><option>Carré</option><option>Portrait</option></select></label><button className="ds-btn ds-accent" disabled={running}><Sparkles size={16} /> Simuler la génération</button><progress aria-label="Progression de l’aperçu" value={progress} max={100} /><small aria-live="polite">{progress === 100 ? 'Aperçu local prêt' : progress + ' %'}</small></form><div className="ds-product-canvas">{progress === 100 ? <img src="/graphlab/abstract-orange.jpg" alt="Composition abstraite orange" /> : <><Image size={34} /><span>Aperçu média</span></>}</div></div>
}

function Editor() {
  const [layer, setLayer] = useState('Composition')
  const [opacity, setOpacity] = useState(100)
  const [zoom, setZoom] = useState(100)
  return <div className="ds-product-grid"><div className="ds-stack"><strong>Calques</strong>{['Composition', 'Grille'].map(item => <button key={item} className="ds-btn" aria-pressed={item === layer} onClick={() => setLayer(item)}><Layers size={16} /> {item}</button>)}<label><span>Opacité <output>{opacity} %</output></span><input type="range" value={opacity} onChange={event => setOpacity(Number(event.target.value))} /></label><div className="ds-row"><button className="ds-btn" onClick={() => setZoom(value => Math.min(175, value + 25))}><ZoomIn size={16} /> Zoom</button><button className="ds-btn" onClick={() => setZoom(100)}>{zoom} %</button></div></div><div className="ds-product-canvas"><img src="/graphlab/art-3d-cubes.jpg" alt="Composition volumétrique" style={{ opacity: layer === 'Composition' ? opacity / 100 : 1, transform: 'scale(' + zoom / 100 + ')' }} />{layer === 'Grille' && <div className="ds-canvas-grid" style={{ opacity: opacity / 100 }} />}</div></div>
}

function Collaboration() {
  const [component, setComponent] = useState('Carte')
  const [comments, setComments] = useState(['Lina · On garde cette composition.'])
  return <div className="ds-product-grid"><div className="ds-stack"><label>Bibliothèque<select value={component} onChange={event => setComponent(event.target.value)}><option>Carte</option><option>Bouton</option><option>Titre</option></select></label><form className="ds-stack" onSubmit={event => {
    event.preventDefault()
    const field = event.currentTarget.elements.namedItem('commentaire') as HTMLInputElement
    if (!field.value.trim()) return
    setComments(previous => [...previous, 'Vous · ' + field.value.trim()])
    field.value = ''
  }}><label>Commentaire<input name="commentaire" required /></label><button className="ds-btn"><MessageCircle size={16} /> Ajouter</button></form><ul className="ds-comments">{comments.map((comment, i) => <li key={i}>{comment}</li>)}</ul></div><div className="ds-product-canvas ds-collab"><div className={component === 'Bouton' ? 'ds-btn ds-accent' : component === 'Carte' ? 'ds-panel ds-floating' : 'ds-type-heading'}>{component} · Rivage</div><small><MousePointer2 size={14} /> Lina</small></div></div>
}

function Tasks({ education }: { education: boolean }) {
  const [checked, setChecked] = useState([true, false, false])
  const items = education ? ['Découvrir les harmonies', 'Remettre une planche', 'Présenter la composition'] : ['Définir la direction', 'Composer la planche', 'Valider les livrables']
  const total = checked.filter(Boolean).length
  return <div className="ds-stack">
    <div className="ds-row ds-tool-head"><div><h3>{education ? 'Classe · Composition visuelle' : 'Projet · Identité Rivage'}</h3><p>{education ? 'Groupe Atelier Nord · 12 élèves' : 'Calendrier · 4 au 18 juin'}</p></div><span>{total} sur {items.length}</span></div>
    <progress aria-label={education ? 'Progression du cours' : 'Progression du projet'} value={total} max={items.length} />
    <div className="ds-grid">{items.map((item, i) => <article key={item} className="ds-panel ds-flat">
      <small>{education ? ['Module 1', 'Devoir', 'Module 2'][i] : checked[i] ? 'Terminé' : i === 1 ? 'En cours' : 'À faire'}</small>
      <label className="ds-inline"><input type="checkbox" checked={checked[i]} onChange={event => {
        const done = event.currentTarget.checked
        setChecked(previous => previous.map((value, index) => index === i ? done : value))
      }} /> {item}</label>
    </article>)}</div>
    {!education && <ol className="ds-timeline" aria-label="Jalons du projet">
      <li><time dateTime="06-04">4 juin</time> Direction</li>
      <li><time dateTime="06-11">11 juin</time> Maquette</li>
      <li><time dateTime="06-18">18 juin</time> Livraison</li>
    </ol>}
  </div>
}

export function Products() {
  const [index, setIndex] = useState(0)
  return <div className="ds-panel ds-stack ds-product"><div className="ds-row" role="group" aria-label="Applications à explorer">{families.map(([label, color, Icon], i) => <button className="ds-btn" key={label} aria-pressed={index === i} onClick={() => setIndex(i)}><span className="ds-app-icon" style={{ background: 'var(--ep-' + color + ')' }}><Icon size={15} /></span>{label}</button>)}</div>{index === 0 ? <Studio /> : index === 1 ? <Editor /> : index === 2 ? <Collaboration /> : <Tasks key={index} education={index === 4} />}</div>
}

