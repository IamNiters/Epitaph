import { useEffect, useState, type MouseEvent } from 'react'
import { Link, useMatch, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Circle, Clock3, Copy, Eye, Pencil, Plus, Save, Target } from 'lucide-react'
import { completeLesson, createLesson, getCourse, updateCourse, updateLesson, type Lesson, type LessonContent } from '../../api/courses'
import { useAuth } from '../../context/AuthContext'
import { courseLibraryUrl, courseUrl } from './ClassCourses'
import { CopyCourseDialog } from './CopyCourseDialog'
import { LessonBlockEditor, LessonBlockView, newLessonBlock, readLessonBlocks, saveLessonBlocks, type LessonBlock } from './LessonBlocks'
import { Badge, Button, Empty, ErrorNote, Field, Loading, Modal, useAction, useLoad } from './ui'

const blankLesson: LessonContent = { title: '', summary: '', objectives: '', content: '', minutes: 15 }
const linkStyle = 'inline-flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium hover:bg-stone-900/5 dark:border-white/15 dark:hover:bg-white/10'
type LessonDraft = { id?: string; fields: LessonContent; blocks: LessonBlock[]; blocksChanged?: boolean }

function draftFromLesson(lesson: Lesson): LessonDraft {
  const { id, title, summary, objectives, content, minutes } = lesson
  return { id, fields: { title, summary, objectives, content, minutes }, blocks: readLessonBlocks(content) }
}

export function CoursePage() {
  const { id, courseId = '' } = useParams()
  const classLesson = useMatch('/apps/aula/espace/classes/:id/cours/:courseId/lecons/:lessonId')
  const libraryLesson = useMatch(`${courseLibraryUrl}/:courseId/lecons/:lessonId`)
  return <CourseWorkspace key={`${id}/${courseId}`} classId={id ?? null} courseId={courseId} lessonId={(classLesson ?? libraryLesson)?.params.lessonId} />
}

function CourseWorkspace({ classId, courseId, lessonId }: { classId: string | null; courseId: string; lessonId?: string }) {
  const navigate = useNavigate()
  const detail = useLoad(() => getCourse(classId, courseId), [classId, courseId])
  const base = courseUrl(classId, courseId)
  const lessonUrl = (id: string) => `${base}/lecons/${id}`
  const teaching = detail.data?.canEdit === true
  const [pinnedLesson, setPinnedLesson] = useState<string>()
  const [courseEdit, setCourseEdit] = useState<{ title: string; description: string } | null>(null)
  const [lessonEdit, setLessonEdit] = useState<LessonDraft | null>(null)
  const [editorVersion, setEditorVersion] = useState(0)
  const [showPreview, setShowPreview] = useState(false)
  const [copyOpen, setCopyOpen] = useState(false)
  const [copyResult, setCopyResult] = useState<{ created: number; existing: number }>()
  const [previewCompleted, setPreviewCompleted] = useState<Set<string>>(() => new Set())
  const saveCourse = useAction()
  const saveLesson = useAction()
  const publish = useAction()
  const complete = useAction()

  const hasDraft = Boolean(lessonEdit)
  useEffect(() => {
    if (!hasDraft) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasDraft])

  if (!detail.data && detail.loading) return <Loading />
  if (!detail.data) return <ErrorNote message={detail.error ?? 'Cours introuvable.'} />
  const { course, lessons, hasClassAccess, libraryOrganizationId } = detail.data
  const backToClass = classId && hasClassAccess
  const libraryReadOnly = classId === null && !teaching
  const preview = teaching && showPreview
  const builder = teaching && !preview
  const savedId = lessonId ?? pinnedLesson ?? lessons.find(lesson => !lesson.completed)?.id ?? lessons[0]?.id
  const savedLesson = lessons.find(item => item.id === savedId)
  const draft = teaching ? lessonEdit ?? (savedLesson && draftFromLesson(savedLesson)) : undefined
  const draftId = lessonEdit ? lessonEdit.id ?? 'nouvelle-lecon' : undefined
  const currentId = draftId ?? savedId
  const program = lessons.map(item => ({
    ...item,
    title: draftId === item.id ? lessonEdit?.fields.title.trim() || 'Leçon sans titre' : item.title,
    completed: preview ? previewCompleted.has(item.id) : item.completed,
  }))
  if (lessonEdit && !lessonEdit.id) program.push({
    ...lessonEdit.fields, id: 'nouvelle-lecon', title: lessonEdit.fields.title.trim() || 'Nouvelle leçon',
    completed: previewCompleted.has('nouvelle-lecon'),
  })
  const index = program.findIndex(item => item.id === currentId)
  const selected = program[index]
  const lesson = selected && draft ? { ...selected, ...draft.fields, title: selected.title } : selected
  const blocks = draft?.blocks ?? (lesson ? readLessonBlocks(lesson.content) : [])
  const headings = blocks.filter(block => block.type === 'heading').filter(block => block.text.trim())
  const previous = program[index - 1]
  const next = index >= 0 ? program[index + 1] : undefined
  const completed = program.filter(item => item.completed).length
  const percent = program.length ? Math.round(completed / program.length * 100) : 0

  function discardLessonEdit() {
    if (saveLesson.pending) return false
    if (lessonEdit && !window.confirm('Abandonner les modifications de cette leçon ?')) return false
    if (lessonEdit) setEditorVersion(version => version + 1)
    if (lessonEdit && !lessonEdit.id) setPreviewCompleted(previous => {
      const updated = new Set(previous)
      updated.delete('nouvelle-lecon')
      return updated
    })
    setLessonEdit(null)
    saveLesson.setError(null)
    return true
  }

  function addLesson() {
    if (!discardLessonEdit()) return
    setLessonEdit({ fields: blankLesson, blocks: [newLessonBlock('richText')] })
  }

  function followLesson(event: MouseEvent<HTMLAnchorElement>, id?: string) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || id === currentId) return
    if (!discardLessonEdit()) event.preventDefault()
  }

  function changeLessonFields(patch: Partial<LessonContent>) {
    if (draft) setLessonEdit({ ...draft, fields: { ...draft.fields, ...patch } })
  }

  async function submitLesson() {
    if (!lessonEdit) return
    await saveLesson.run(async () => {
      const { id, blocks, blocksChanged } = lessonEdit
      const { title, summary, objectives, content, minutes } = lessonEdit.fields
      const fields = {
        title: title.trim(), summary: summary.trim(), objectives: objectives.trim(), minutes,
        content: !id || blocksChanged ? saveLessonBlocks(blocks) : content,
      }
      const savedId = id ?? (await createLesson(classId, courseId, fields)).id
      if (id) await updateLesson(classId, courseId, id, fields)
      detail.setData(previous => {
        if (!previous) return previous
        const saved = { ...fields, id: savedId, completed: savedLesson?.id === savedId && savedLesson.completed }
        return { ...previous, lessons: id ? previous.lessons.map(item => item.id === id ? saved : item) : [...previous.lessons, saved] }
      })
      setEditorVersion(version => version + 1)
      setLessonEdit(null)
      if (!id) setPreviewCompleted(completed => {
        const updated = new Set(completed)
        if (updated.delete('nouvelle-lecon')) updated.add(savedId)
        return updated
      })
      navigate(lessonUrl(savedId), { preventScrollReset: true })
    })
  }

  const outline = <nav aria-label="Programme du cours" className="grid gap-1">
    {program.map((item, i) => item.id === 'nouvelle-lecon' ? <div key={item.id} aria-current="page" className="aula-lesson-link">
      <Circle size={13} className="shrink-0" aria-hidden /><span>{i + 1}. {item.title}</span>
    </div> : <Link key={item.id} to={lessonUrl(item.id)} aria-current={item.id === currentId ? 'page' : undefined} onClick={event => {
      if (item.id === currentId && lessonEdit) event.preventDefault()
      else followLesson(event, item.id)
    }}
      className="aula-lesson-link">
      {item.completed ? <Check size={16} className="shrink-0 text-emerald-700 dark:text-emerald-400" aria-label="Terminée" /> : <Circle size={13} className="shrink-0" aria-hidden />}
      <span className="min-w-0 break-words">{i + 1}. {item.title}</span>
    </Link>)}
  </nav>

  return <div className="aula-reader">
    <header className="aula-course-toolbar flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <Link to={backToClass ? `/apps/aula/espace/classes/${classId}` : courseLibraryUrl} onClick={event => followLesson(event)} className="inline-flex items-center gap-2 text-xs text-stone-600 hover:underline dark:text-stone-300"><ArrowLeft size={15} /> {backToClass ? 'Retour aux cours' : 'Retour à la bibliothèque'}</Link>
        <p className="break-words text-base font-semibold tracking-tight">{course.title}</p>
      </div>
      {teaching && <div className="flex flex-wrap items-center gap-2">
        {classId && <Badge tone={course.published ? 'accent' : 'neutral'}>{course.published ? 'Publié' : 'Brouillon'}</Badge>}
        <div className="aula-course-modes" role="group" aria-label="Mode du cours">
          <button type="button" aria-pressed={builder} onClick={() => setShowPreview(false)}><Pencil size={15} /> Éditeur</button>
          <button type="button" aria-pressed={preview} onClick={() => setShowPreview(true)}><Eye size={16} /> Aperçu étudiant</button>
        </div>
        {builder && <><Button onClick={() => setCourseEdit({ title: course.title, description: course.description })}>Paramètres du cours</Button>
        <Button disabled={Boolean(lessonEdit)} onClick={() => { setCopyResult(undefined); setCopyOpen(true) }}><Copy size={15} /> {classId ? 'Dupliquer' : 'Affecter le cours'}</Button>
        {classId && <Button disabled={Boolean(lessonEdit) || (!course.published && !lessons.length)} pending={publish.pending} onClick={() => void publish.run(async () => {
          await updateCourse(classId, courseId, { published: !course.published })
          await detail.reload()
        })}>{course.published ? 'Repasser en brouillon' : 'Publier le cours'}</Button>}</>}
      </div>}
      {libraryReadOnly && <Button onClick={() => { setCopyResult(undefined); setCopyOpen(true) }}><Copy size={15} /> Affecter le cours</Button>}
    </header>
    {copyResult && <p role="status" className="px-4 pt-3 text-sm text-stone-700 dark:text-stone-200">
      {copyResult.created > 0 && `${copyResult.created} copie${copyResult.created > 1 ? 's créées' : ' créée'}.`}
      {copyResult.existing > 0 && ` ${copyResult.existing} destination${copyResult.existing > 1 ? 's possédaient' : ' possédait'} déjà une copie.`}
    </p>}
    {(publish.error ?? detail.error) && <div className="px-4 pt-3"><ErrorNote message={publish.error ?? detail.error} /></div>}
    <div className="aula-course-grid">
        <aside className="aula-course-side aula-course-outline"><div className="aula-course-side-inner">
          <h2 className="aula-rail-heading flex items-center gap-2"><BookOpen size={15} /> Programme du cours</h2>
          <p className="my-3 break-words text-sm font-semibold">{course.title}</p>
          {course.description && <p className="mb-3 whitespace-pre-wrap break-words text-xs text-stone-600 dark:text-stone-300">{course.description}</p>}
          {outline}
          {builder && <Button className="mt-3" onClick={addLesson}><Plus size={15} /> Nouvelle leçon</Button>}
          {!builder && !libraryReadOnly && <p className="mt-4 border-t border-stone-200 pt-3 text-xs text-stone-600 dark:border-white/10 dark:text-stone-400">{completed} / {program.length} leçons terminées</p>}
        </div></aside>
        <details key={`programme-${currentId}`} className="aula-course-mobile aula-highlight">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold"><span>Programme · {program.length} leçons</span><ChevronDown size={16} /></summary>
          <div className="mt-3">
            {course.description && <p className="mb-2 whitespace-pre-wrap break-words text-xs text-stone-600 dark:text-stone-300">{course.description}</p>}
            {outline}
            {builder && <Button className="mt-3" onClick={addLesson}><Plus size={15} /> Nouvelle leçon</Button>}
          </div>
        </details>
        {builder && draft ? <form key={currentId} className="aula-lesson-body aula-builder" onSubmit={event => {
          event.preventDefault()
          if (!saveLesson.pending) void submitLesson()
        }}>
          <header className="aula-builder-toolbar">
            <span className="aula-label"><BookOpen size={15} /> Leçon {index + 1} sur {program.length}</span>
            <div className="flex flex-wrap items-center gap-2">
              {lessonEdit && <Button disabled={saveLesson.pending} variant="ghost" onClick={discardLessonEdit}>Annuler</Button>}
              <Button type="submit" variant="primary" disabled={!lessonEdit} pending={saveLesson.pending}><Save size={16} /> Enregistrer la leçon</Button>
            </div>
          </header>
          <ErrorNote message={saveLesson.error} />
          <fieldset className="grid min-w-0 gap-4" disabled={saveLesson.pending} inert={saveLesson.pending}>
            <input aria-label="Titre de la leçon" placeholder="Titre de la leçon" className="aula-lesson-title aula-builder-title"
              value={draft.fields.title} maxLength={120} required onChange={event => changeLessonFields({ title: event.target.value })} />
            <Field label="Introduction (facultatif)" value={draft.fields.summary} onChange={summary => changeLessonFields({ summary })} maxLength={2000} multiline />
            <details className="aula-lesson-settings" onInvalid={event => { event.currentTarget.open = true }}>
              <summary>Objectifs et durée</summary>
              <div className="mt-3 grid gap-3">
                <Field label="Objectifs pédagogiques (un par ligne)" value={draft.fields.objectives} onChange={objectives => changeLessonFields({ objectives })} maxLength={2000} multiline />
                <label className="grid gap-1 text-sm font-medium">Durée estimée en minutes
                  <input type="number" min={1} max={480} required className="w-28 rounded-xl border border-stone-300 bg-transparent p-2 dark:border-white/15"
                    value={draft.fields.minutes || ''} onChange={event => changeLessonFields({ minutes: Number(event.target.value) })} />
                </label>
              </div>
            </details>
            <LessonBlockEditor key={editorVersion} blocks={blocks} onChange={blocks => setLessonEdit({ ...draft, blocks, blocksChanged: true })} />
          </fieldset>
          {course.published && <p className="text-xs text-stone-600 dark:text-stone-300">Les changements enregistrés sont visibles immédiatement par les élèves.</p>}
        </form> : lesson ? <LessonReader key={`lecture-${lesson.id}`} lesson={lesson} blocks={blocks} index={index} count={program.length} preview={preview || libraryReadOnly}
          previousUrl={previous ? lessonUrl(previous.id) : undefined} nextUrl={next ? lessonUrl(next.id) : undefined}
          onPrevious={event => followLesson(event, previous?.id)} onNext={event => followLesson(event, next?.id)}
          pending={complete.pending} completionError={complete.error}
          onComplete={libraryReadOnly ? undefined : () => {
            if (preview) {
              setPreviewCompleted(previous => new Set(previous).add(lesson.id))
              return
            }
            if (classId) void complete.run(async () => {
              await completeLesson(classId, courseId, lesson.id)
              if (!lessonId) setPinnedLesson(lesson.id)
              await detail.reload()
            })
          }} /> :
          <div className="aula-lesson-body"><Empty>
            {program.length ? 'Sélectionnez une leçon dans le programme.' : builder ? 'Ajoutez une leçon pour commencer à construire le cours.' : 'Ce cours ne contient encore aucune leçon.'}
            {builder && !program.length && <div className="mt-3"><Button variant="primary" onClick={addLesson}><Plus size={16} /> Nouvelle leçon</Button></div>}
          </Empty></div>}
        <aside className="aula-course-side aula-course-progress"><div className="aula-course-side-inner">
          <h2 className="aula-rail-heading">{builder || libraryReadOnly ? 'Repères du cours' : 'Votre progression'}</h2>
          {!builder && !libraryReadOnly && <>
            <div className="flex items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-300"><span>{completed} sur {program.length} leçons</span><strong>{percent} %</strong></div>
            <progress aria-label="Progression du cours" max={100} value={percent} className="aula-course-gauge mt-2" />
          </>}
          {lesson && <div className="aula-context mt-4">
            <Clock3 size={17} />
            <div><small>Lecture estimée</small>{lesson.minutes} min pour cette leçon</div>
          </div>}
          {headings.length > 0 && <nav aria-label="Dans cette leçon" className="mt-4 border-t border-stone-200 pt-4 dark:border-white/10">
            <h3 className="mb-2 text-xs font-semibold">Dans cette leçon</h3>
            <ul className="grid gap-2">{headings.map(block =>
              <li key={block.id}><a href={`#section-${block.id}`} className="break-words text-xs text-stone-600 hover:underline dark:text-stone-300">{block.text}</a></li>,
            )}</ul>
          </nav>}
        </div></aside>
      </div>

    {copyOpen && <CopyCourseDialog courseId={courseId} classId={classId} organizationId={libraryOrganizationId} lessonCount={course.lessonCount}
      onClose={() => setCopyOpen(false)} onCopied={result => { setCopyOpen(false); setCopyResult(result) }} />}
    {courseEdit && <Modal open title="Modifier le cours" onClose={() => setCourseEdit(null)} submitLabel="Enregistrer" pending={saveCourse.pending} error={saveCourse.error} onSubmit={async () => {
      await saveCourse.run(async () => {
        await updateCourse(classId, courseId, courseEdit)
        setCourseEdit(null)
        await detail.reload()
      })
    }}>
      <Field label="Titre du cours" value={courseEdit.title} onChange={title => setCourseEdit({ ...courseEdit, title })} maxLength={120} required autoFocus />
      <Field label="Présentation" value={courseEdit.description} onChange={description => setCourseEdit({ ...courseEdit, description })} maxLength={2000} multiline />
    </Modal>}
  </div>
}

function LessonReader({ lesson, blocks, index, count, preview, previousUrl, nextUrl, onPrevious, onNext, pending, completionError, onComplete }: {
  lesson: Lesson; blocks: LessonBlock[]; index: number; count: number; preview: boolean; previousUrl?: string; nextUrl?: string;
  onPrevious: (event: MouseEvent<HTMLAnchorElement>) => void; onNext: (event: MouseEvent<HTMLAnchorElement>) => void;
  pending: boolean; completionError: string | null; onComplete?: () => void;
}) {
  const { user } = useAuth()
  const objectives = lesson.objectives.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  return <div className="aula-lesson-body">
    <article className="space-y-7">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="aula-label"><BookOpen size={15} /> Leçon {index + 1} sur {count} · {lesson.minutes} min</span>
        </div>
        <h1 className="aula-lesson-title">{lesson.title}</h1>
        {lesson.summary && <p className="whitespace-pre-wrap break-words leading-relaxed text-stone-600 dark:text-stone-300">{lesson.summary}</p>}
      </header>
      {objectives.length > 0 && <section className="aula-highlight">
        <h2 className="aula-rail-heading flex items-center gap-2"><Target size={17} /> Objectifs de la leçon</h2>
        <ul className="mt-3 grid gap-2 text-sm xl:grid-cols-2">{objectives.map((objective, i) => <li key={i} className="flex items-start gap-2 break-words"><Check size={15} className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" /><span className="min-w-0">{objective}</span></li>)}</ul>
      </section>}
      <div className="space-y-4 break-words leading-relaxed text-stone-700 dark:text-stone-200">
        {blocks.map(block => <LessonBlockView key={block.id} block={block} lessonId={lesson.id} preview={preview} studentId={user?.id} />)}
      </div>
      <footer className="grid gap-3 border-t border-stone-200 pt-5 dark:border-white/10">
        {onComplete && (lesson.completed ? <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Check size={17} /> Leçon terminée</p> :
          <div><Button variant="primary" onClick={onComplete} pending={pending}><Check size={16} /> Marquer comme terminée</Button></div>)}
        <ErrorNote message={completionError} />
        <nav className="flex flex-wrap gap-2" aria-label="Navigation entre les leçons">
          {previousUrl && <Link className={linkStyle} to={previousUrl} onClick={onPrevious}><ArrowLeft size={16} /> Précédente</Link>}
          {nextUrl && <Link className={linkStyle} to={nextUrl} onClick={onNext}>Suivante <ArrowRight size={16} /></Link>}
        </nav>
      </footer>
    </article>
  </div>
}
