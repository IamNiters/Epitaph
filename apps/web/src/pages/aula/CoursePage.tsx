import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Circle, Clock3, Pencil, Plus, Target } from 'lucide-react'
import { completeLesson, createLesson, getCourse, updateCourse, updateLesson, type Lesson, type LessonContent } from '../../api/courses'
import { getClass } from '../../api/education'
import { courseUrl } from './ClassCourses'
import { Badge, Button, Card, Empty, ErrorNote, Field, Loading, Modal, useAction, useLoad } from './ui'

const blankLesson: LessonContent = { title: '', summary: '', objectives: '', content: '', minutes: 15 }
const linkStyle = 'inline-flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium hover:bg-stone-900/5 dark:border-white/15 dark:hover:bg-white/10'
const railStyle = 'rounded-2xl border border-stone-200/80 bg-stone-50/85 p-4 dark:border-white/10 dark:bg-white/[0.035]'

function lessonBlocks(content: string) {
  return content.split(/\r?\n(?=## )|\r?\n\s*\r?\n/).filter(Boolean).map((block, index) => {
    if (!block.startsWith('## ')) return { id: `section-${index + 1}`, heading: '', body: block }
    const [heading, ...paragraph] = block.split(/\r?\n/)
    return { id: `section-${index + 1}`, heading: heading.slice(3).trim(), body: paragraph.join('\n') }
  })
}

export function CoursePage() {
  const { id = '', courseId = '', lessonId } = useParams()
  return <CourseWorkspace key={`${id}/${courseId}`} classId={id} courseId={courseId} lessonId={lessonId} />
}

function CourseWorkspace({ classId, courseId, lessonId }: { classId: string; courseId: string; lessonId?: string }) {
  const navigate = useNavigate()
  const classroom = useLoad(() => getClass(classId), [classId])
  const detail = useLoad(() => getCourse(classId, courseId), [classId, courseId])
  const base = courseUrl(classId, courseId)
  const lessonUrl = (id: string) => `${base}/lecons/${id}`
  const teaching = classroom.data?.myRole === 'teacher'
  const [pinnedLesson, setPinnedLesson] = useState<string>()
  const [courseEdit, setCourseEdit] = useState<{ title: string; description: string } | null>(null)
  const [lessonEdit, setLessonEdit] = useState<{ id?: string; fields: LessonContent } | null>(null)
  const saveCourse = useAction()
  const saveLesson = useAction()
  const publish = useAction()
  const complete = useAction()

  useEffect(() => { window.scrollTo(0, 0) }, [lessonId])

  if ((!detail.data && detail.loading) || (!classroom.data && classroom.loading)) return <Loading />
  if (!detail.data || !classroom.data) return <ErrorNote message={detail.error ?? classroom.error ?? 'Cours introuvable.'} />
  const { course, lessons } = detail.data
  const currentId = lessonId ?? pinnedLesson ?? lessons.find(lesson => !lesson.completed)?.id ?? lessons[0]?.id
  const index = lessons.findIndex(lesson => lesson.id === currentId)
  const lesson = lessons[index]
  const blocks = lesson ? lessonBlocks(lesson.content) : []
  const previous = lessons[index - 1]
  const next = index >= 0 ? lessons[index + 1] : undefined
  const completed = lessons.filter(item => item.completed).length
  const percent = lessons.length ? Math.round(completed / lessons.length * 100) : 0

  function changeLessonFields(patch: Partial<LessonContent>) {
    setLessonEdit(previousEdit => previousEdit && { ...previousEdit, fields: { ...previousEdit.fields, ...patch } })
  }

  async function submitLesson() {
    if (!lessonEdit) return
    const { id, fields } = lessonEdit
    await saveLesson.run(async () => {
      const savedId = id ?? (await createLesson(classId, courseId, fields)).id
      if (id) await updateLesson(classId, courseId, id, fields)
      setLessonEdit(null)
      await detail.reload()
      navigate(lessonUrl(savedId), { preventScrollReset: true })
    })
  }

  const outline = <nav aria-label="Programme du cours" className="grid gap-1">
    {lessons.map((item, i) => <Link key={item.id} to={lessonUrl(item.id)} aria-current={item.id === currentId ? 'page' : undefined}
      className={`flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-sm ${item.id === currentId ? 'border-[#DBC365] bg-[#F5E5AD]/55 font-semibold text-stone-950 dark:bg-[#F5E5AD]/15 dark:text-[#F5E5AD]' : 'border-transparent text-stone-600 hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/10'}`}>
      {item.completed ? <Check size={16} className="shrink-0 text-emerald-700 dark:text-emerald-400" aria-label="Terminée" /> : <Circle size={13} className="shrink-0" aria-hidden />}
      <span className="min-w-0 break-words">{i + 1}. {item.title}</span>
    </Link>)}
  </nav>

  return <div className="grid gap-5">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <Link to={`/apps/aula/espace/classes/${classId}`} className="mb-2 inline-flex items-center gap-2 text-sm text-stone-600 hover:underline dark:text-stone-300"><ArrowLeft size={15} /> {classroom.data.name}</Link>
        <h1 className="break-words text-2xl font-semibold tracking-tight">{course.title}</h1>
      </div>
      {teaching && <div className="flex flex-wrap items-center gap-2">
        <Badge tone={course.published ? 'accent' : 'neutral'}>{course.published ? 'Publié' : 'Brouillon'}</Badge>
        <Button onClick={() => setCourseEdit({ title: course.title, description: course.description })}><Pencil size={14} /> Modifier le cours</Button>
        <Button onClick={() => setLessonEdit({ fields: blankLesson })}><Plus size={15} /> Ajouter une leçon</Button>
        <Button variant="primary" disabled={!course.published && !lessons.length} pending={publish.pending} onClick={() => void publish.run(async () => {
          await updateCourse(classId, courseId, { published: !course.published })
          await detail.reload()
        })}>{course.published ? 'Repasser en brouillon' : 'Publier le cours'}</Button>
      </div>}
    </header>
    <ErrorNote message={publish.error ?? detail.error} />
    {course.description && <p className="max-w-3xl whitespace-pre-wrap break-words text-sm text-stone-600 dark:text-stone-300">{course.description}</p>}
    {!lessons.length ? <Empty>Ajoutez une leçon pour préparer ce cours avant de le publier.</Empty> :
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(190px,15rem)_minmax(0,1fr)] xl:grid-cols-[minmax(190px,15rem)_minmax(0,1fr)_minmax(170px,13rem)]">
        <aside className={`${railStyle} hidden overflow-y-auto lg:sticky lg:top-18 lg:block lg:max-h-[calc(100dvh-6rem)]`}>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><BookOpen size={16} /> Programme</h2>
          {outline}
          {!teaching && <p className="mt-4 border-t border-stone-200 pt-3 text-xs text-stone-600 dark:border-white/10 dark:text-stone-400">{completed} / {lessons.length} leçons terminées</p>}
        </aside>
        <details key={`programme-${currentId}`} className={`${railStyle} lg:hidden`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold"><span>Programme · {lessons.length} leçons</span><ChevronDown size={16} /></summary>
          <div className="mt-3">{outline}</div>
        </details>
        {lesson ? <LessonReader key={`lecture-${lesson.id}`} lesson={lesson} blocks={blocks} index={index} count={lessons.length} teaching={teaching}
          previousUrl={previous ? lessonUrl(previous.id) : undefined} nextUrl={next ? lessonUrl(next.id) : undefined}
          pending={complete.pending} completionError={complete.error}
          onEdit={() => setLessonEdit({ id: lesson.id, fields: {
            title: lesson.title, summary: lesson.summary, objectives: lesson.objectives, content: lesson.content, minutes: lesson.minutes,
          } })}
          onComplete={() => void complete.run(async () => {
            await completeLesson(classId, courseId, lesson.id)
            if (!lessonId) setPinnedLesson(lesson.id)
            await detail.reload()
          })} /> :
          <Empty>Cette leçon est introuvable. Sélectionnez une leçon dans le programme.</Empty>}
        <aside className={`${railStyle} lg:col-start-2 xl:sticky xl:top-18 xl:col-start-3`}>
          <h2 className="mb-3 text-sm font-semibold">{teaching ? 'Repères du cours' : 'Votre progression'}</h2>
          {!teaching && <>
            <div className="flex items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-300"><span>{completed} sur {lessons.length} leçons</span><strong>{percent} %</strong></div>
            <progress aria-label="Progression du cours" max={100} value={percent} className="mt-2 h-2 w-full accent-[#947410]" />
          </>}
          <p className="mt-2 flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300"><Clock3 size={15} /> {lessons.reduce((total, item) => total + item.minutes, 0)} min de lecture</p>
          {blocks.some(block => block.heading) && <nav aria-label="Dans cette leçon" className="mt-4 border-t border-stone-200 pt-4 dark:border-white/10">
            <h3 className="mb-2 text-xs font-semibold">Dans cette leçon</h3>
            <ul className="grid gap-2">{blocks.filter(block => block.heading).map(block =>
              <li key={block.id}><a href={`#${block.id}`} className="break-words text-xs text-stone-600 hover:underline dark:text-stone-300">{block.heading}</a></li>,
            )}</ul>
          </nav>}
        </aside>
      </div>}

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
    {lessonEdit && <Modal open title={lessonEdit.id ? 'Modifier la leçon' : 'Ajouter une leçon'} onClose={() => setLessonEdit(null)} onSubmit={submitLesson}
      submitLabel="Enregistrer la leçon" pending={saveLesson.pending} error={saveLesson.error}>
      <Field label="Titre de la leçon" value={lessonEdit.fields.title} onChange={title => changeLessonFields({ title })} maxLength={120} required autoFocus />
      <Field label="Introduction (facultatif)" value={lessonEdit.fields.summary} onChange={summary => changeLessonFields({ summary })} maxLength={2000} multiline />
      <Field label="Objectifs pédagogiques (un par ligne)" value={lessonEdit.fields.objectives} onChange={objectives => changeLessonFields({ objectives })} maxLength={2000} multiline />
      <label className="grid gap-1 text-sm font-medium">Durée estimée en minutes
        <input type="number" min={1} max={480} required className="rounded-xl border border-stone-300 bg-transparent p-2 dark:border-white/15"
          value={lessonEdit.fields.minutes || ''} onChange={event => changeLessonFields({ minutes: Number(event.target.value) })} />
      </label>
      <Field label="Contenu de la leçon" value={lessonEdit.fields.content} onChange={content => changeLessonFields({ content })} maxLength={30000} required multiline />
      <p className="text-xs text-stone-500">Commencez une ligne par ## suivi d’une espace pour ajouter un titre de section.</p>
      {course.published && <p className="text-xs text-stone-500">Les changements seront visibles immédiatement par les élèves.</p>}
    </Modal>}
  </div>
}

function LessonReader({ lesson, blocks, index, count, teaching, previousUrl, nextUrl, pending, completionError, onEdit, onComplete }: {
  lesson: Lesson; blocks: ReturnType<typeof lessonBlocks>; index: number; count: number; teaching: boolean; previousUrl?: string; nextUrl?: string;
  pending: boolean; completionError: string | null; onEdit: () => void; onComplete: () => void;
}) {
  const objectives = lesson.objectives.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  return <Card className="min-w-0 overflow-hidden">
    <article className="mx-auto max-w-[74ch] space-y-6 p-5 sm:p-8 lg:p-9">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#F5E5AD]/60 px-3 py-1 text-xs font-semibold text-stone-800 dark:bg-[#F5E5AD]/15 dark:text-[#F5E5AD]"><BookOpen size={15} /> Leçon {index + 1} sur {count} · {lesson.minutes} min</span>
          {teaching && <Button onClick={onEdit} variant="ghost"><Pencil size={14} /> Modifier la leçon</Button>}
        </div>
        <h2 className="break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{lesson.title}</h2>
        {lesson.summary && <p className="whitespace-pre-wrap break-words leading-relaxed text-stone-600 dark:text-stone-300">{lesson.summary}</p>}
      </header>
      {objectives.length > 0 && <section className="rounded-2xl border border-[#DBC365]/60 bg-[#F5E5AD]/25 p-4 dark:bg-[#F5E5AD]/10">
        <h3 className="mb-2 flex items-center gap-2 font-semibold"><Target size={17} /> Objectifs de la leçon</h3>
        <ul className="grid gap-1 text-sm">{objectives.map((objective, i) => <li key={i} className="flex items-start gap-2 break-words"><Check size={15} className="mt-0.5 shrink-0" /><span className="min-w-0">{objective}</span></li>)}</ul>
      </section>}
      <div className="space-y-4 break-words leading-relaxed text-stone-700 dark:text-stone-200">
        {blocks.map(({ id, heading, body }) => <div key={id} id={id} className="scroll-mt-20">
          {heading && <h3 className="mb-2 text-xl font-semibold">{heading}</h3>}
          {body && <p className="whitespace-pre-wrap">{body}</p>}
        </div>)}
      </div>
      <footer className="grid gap-3 border-t border-stone-200 pt-5 dark:border-white/10">
        {!teaching && (lesson.completed ? <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Check size={17} /> Leçon terminée</p> :
          <div><Button variant="primary" onClick={onComplete} pending={pending}><Check size={16} /> Marquer comme terminée</Button></div>)}
        <ErrorNote message={completionError} />
        <nav className="flex flex-wrap gap-2" aria-label="Navigation entre les leçons">
          {previousUrl && <Link className={linkStyle} to={previousUrl}><ArrowLeft size={16} /> Précédente</Link>}
          {nextUrl && <Link className={linkStyle} to={nextUrl}>Suivante <ArrowRight size={16} /></Link>}
        </nav>
      </footer>
    </article>
  </Card>
}
