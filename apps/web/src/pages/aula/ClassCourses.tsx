import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, ChevronRight, Library, Plus } from 'lucide-react'
import { createCourse, listCourses } from '../../api/courses'
import { Badge, Button, Card, Empty, ErrorNote, Field, Loading, Modal, SectionTitle, useAction, useLoad } from './ui'

export const courseLibraryUrl = '/apps/aula/espace/bibliotheque'

export function courseUrl(classId: string | null, courseId: string) {
  return classId ? `/apps/aula/espace/classes/${classId}/cours/${courseId}` : `${courseLibraryUrl}/${courseId}`
}

export function ClassCourses({ classId, teacher, inLibrary = false }: { classId: string; teacher: boolean; inLibrary?: boolean }) {
  const courses = useLoad(() => listCourses(classId), [classId])
  const [open, setOpen] = useState(false)

  return <section>
    <SectionTitle action={teacher && !inLibrary && <div className="flex flex-wrap justify-end gap-2">
      <Link to={courseLibraryUrl} className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium dark:text-stone-900"><Library size={16} /> Bibliothèque</Link>
      <Button variant="primary" onClick={() => setOpen(true)}><Plus size={16} /> Nouveau cours</Button>
    </div>}>Cours</SectionTitle>
    {courses.loading && !courses.data ? <Loading /> : courses.error ? <ErrorNote message={courses.error} /> :
      !courses.data?.length ? <Empty>{inLibrary ? 'Aucun cours dans cette classe.' : teacher ? 'Créez un cours pour ajouter vos premières leçons.' : 'Aucun cours publié pour cette classe.'}</Empty> :
      <div className="grid gap-3 sm:grid-cols-2">{courses.data.map(course =>
        <CourseCard key={course.id} course={course} to={courseUrl(classId, course.id)}
          status={teacher ? { label: course.published ? 'Publié' : 'Brouillon', accent: course.published } : undefined}
          detail={teacher ? `${course.lessonCount} leçon(s)` : `${course.completedCount} / ${course.lessonCount} leçons terminées`} />
      )}</div>}
    {open && <NewCourseDialog classId={classId} onClose={() => setOpen(false)} />}
  </section>
}

export function NewCourseDialog({ classId, onClose }: { classId: string | null; onClose: () => void }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const create = useAction()

  async function submit() {
    await create.run(async () => {
      const course = await createCourse(classId, title, description)
      navigate(courseUrl(classId, course.id))
    })
  }

  return <Modal open title="Nouveau cours" onClose={() => { if (!create.pending) onClose() }} onSubmit={submit} submitLabel="Créer le cours" pending={create.pending} error={create.error}>
      <Field label="Titre du cours" value={title} onChange={setTitle} maxLength={120} required autoFocus />
      <Field label="Présentation (facultatif)" value={description} onChange={setDescription} maxLength={2000} multiline />
    </Modal>
}

export function CourseCard({ course, to, status, detail }: {
  course: { title: string; description: string }; to: string; status?: { label: string; accent?: boolean }; detail: string;
}) {
  return <Link to={to} className="group">
    <Card className="flex h-full flex-col gap-3 p-5 transition-shadow group-hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-xl bg-[#F5E5AD]/60 p-2.5 text-stone-800 dark:bg-[#F5E5AD]/15 dark:text-[#F5E5AD]"><BookOpen size={18} /></span>
        {status && <Badge tone={status.accent ? 'accent' : 'neutral'}>{status.label}</Badge>}
      </div>
      <h3 className="break-words text-lg font-semibold">{course.title}</h3>
      {course.description && <p className="line-clamp-2 text-sm text-stone-600 dark:text-stone-400">{course.description}</p>}
      <div className="mt-auto flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
        <span>{detail}</span><ChevronRight size={16} />
      </div>
    </Card>
  </Link>
}
