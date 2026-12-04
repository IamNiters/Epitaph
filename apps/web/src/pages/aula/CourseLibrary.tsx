import { useState } from 'react'
import { Plus } from 'lucide-react'
import { listCourseDestinations, listCourseLibrary } from '../../api/courses'
import { ClassCourses, CourseCard, courseUrl, NewCourseDialog } from './ClassCourses'
import { Button, Empty, ErrorNote, Loading, SectionTitle, Select, useLoad } from './ui'

export function CourseLibrary() {
  const library = useLoad(listCourseLibrary, [])
  const [create, setCreate] = useState(false)

  if (library.loading && !library.data) return <Loading />
  if (!library.data || library.error) return <ErrorNote message={library.error ?? 'Bibliothèque indisponible.'} />

  const personal = library.data.filter(course => !course.organizationId)
  const shared = library.data.filter(course => course.organizationId)

  return <div className="flex flex-col gap-8">
    <header>
      <h1 className="text-3xl font-semibold tracking-tighter md:text-4xl">Bibliothèque de cours</h1>
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">Ouvrez un cours pour l’affecter à des classes ou l’ajouter à un établissement.</p>
    </header>
    <section>
      <SectionTitle action={<Button variant="primary" onClick={() => setCreate(true)}><Plus size={16} /> Nouveau cours</Button>}>Mes cours</SectionTitle>
      {personal.length ? <div className="grid gap-3 sm:grid-cols-2">{personal.map(course =>
        <CourseCard key={course.id} course={course} to={courseUrl(null, course.id)} detail={`${course.lessonCount} leçon(s)`} />
      )}</div> : <Empty>Créez un cours ici ou enregistrez une copie depuis une classe.</Empty>}
    </section>
    {shared.length > 0 && <section>
      <SectionTitle>Cours d’établissement</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">{shared.map(course =>
        <CourseCard key={course.id} course={course} to={courseUrl(null, course.id)}
          status={{ label: course.organizationName ?? '' }} detail={`${course.lessonCount} leçon(s)`} />
      )}</div>
    </section>}
    <ClassCourseBrowser />
    {create && <NewCourseDialog classId={null} onClose={() => setCreate(false)} />}
  </div>
}

function ClassCourseBrowser() {
  const destinations = useLoad(listCourseDestinations, [])
  const [classId, setClassId] = useState('')

  if (destinations.error) return <ErrorNote message={destinations.error} />
  if (!destinations.data) return <Loading label="Chargement des classes…" />
  if (!destinations.data.classes.length) return null

  return <section className="grid gap-4">
    <SectionTitle>Cours déjà créés en classe</SectionTitle>
    <Select label="Classe source" value={classId} onChange={setClassId} options={[
      { value: '', label: 'Sélectionner une classe' },
      ...destinations.data.classes.map(item => ({
        value: item.id,
        label: `${item.organizationName} · ${item.name}${item.archived ? ' (archivée)' : ''}`,
      })),
    ]} />
    {classId && <ClassCourses key={classId} classId={classId} teacher inLibrary />}
  </section>
}
