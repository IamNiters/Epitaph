import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, ChevronRight, Plus } from 'lucide-react'
import { createCourse, listCourses } from '../../api/courses'
import { Badge, Button, Card, Empty, ErrorNote, Field, Loading, Modal, SectionTitle, useAction, useLoad } from './ui'

export function courseUrl(classId: string, courseId: string) {
  return `/apps/aula/espace/classes/${classId}/cours/${courseId}`
}

export function ClassCourses({ classId, teacher }: { classId: string; teacher: boolean }) {
  const navigate = useNavigate()
  const courses = useLoad(() => listCourses(classId), [classId])
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const create = useAction()

  async function submit() {
    await create.run(async () => {
      const course = await createCourse(classId, title, description)
      navigate(courseUrl(classId, course.id))
    })
  }

  return <section>
    <SectionTitle action={teacher && <Button variant="primary" onClick={() => setOpen(true)}><Plus size={16} /> Nouveau cours</Button>}>Cours</SectionTitle>
    {courses.loading && !courses.data ? <Loading /> : courses.error ? <ErrorNote message={courses.error} /> :
      !courses.data?.length ? <Empty>{teacher ? 'Créez un cours pour ajouter vos premières leçons.' : 'Aucun cours publié pour cette classe.'}</Empty> :
      <div className="grid gap-3 sm:grid-cols-2">{courses.data.map(course =>
        <Link key={course.id} to={courseUrl(classId, course.id)} className="group">
          <Card className="flex h-full flex-col gap-3 p-5 transition-shadow group-hover:shadow-md">
            <div className="flex items-start justify-between gap-2">
              <span className="rounded-xl bg-[#F5E5AD]/60 p-2.5 text-stone-800 dark:bg-[#F5E5AD]/15 dark:text-[#F5E5AD]"><BookOpen size={18} /></span>
              {teacher && <Badge tone={course.published ? 'accent' : 'neutral'}>{course.published ? 'Publié' : 'Brouillon'}</Badge>}
            </div>
            <h3 className="break-words text-lg font-semibold">{course.title}</h3>
            {course.description && <p className="line-clamp-2 text-sm text-stone-600 dark:text-stone-400">{course.description}</p>}
            <div className="mt-auto flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span>{teacher ? `${course.lessonCount} leçon(s)` : `${course.completedCount} / ${course.lessonCount} leçons terminées`}</span>
              <ChevronRight size={16} />
            </div>
          </Card>
        </Link>,
      )}</div>}
    <Modal open={open} title="Nouveau cours" onClose={() => setOpen(false)} onSubmit={submit} submitLabel="Créer le cours" pending={create.pending} error={create.error}>
      <Field label="Titre du cours" value={title} onChange={setTitle} maxLength={120} required autoFocus />
      <Field label="Présentation (facultatif)" value={description} onChange={setDescription} maxLength={2000} multiline />
    </Modal>
  </section>
}
