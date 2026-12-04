import { useState } from 'react'
import { copyCourse, listCourseDestinations, type CourseDestinations } from '../../api/courses'
import { Empty, Loading, Modal, useAction, useLoad } from './ui'

interface DestinationGroup {
  id: string
  name: string
  canShare: boolean
  classes: CourseDestinations['classes']
}

function groupDestinations(data: CourseDestinations, classId: string | null, organizationId: string | null) {
  const groups = new Map<string, DestinationGroup>()
  for (const org of data.organizations) {
    if (org.id !== organizationId) groups.set(org.id, { ...org, canShare: true, classes: [] })
  }
  for (const classroom of data.classes) {
    if (classroom.archived || classroom.id === classId) continue
    const id = classroom.organizationId
    const group = groups.get(id) ?? { id, name: classroom.organizationName, canShare: false, classes: [] }
    group.classes.push(classroom)
    groups.set(id, group)
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export function CopyCourseDialog({ courseId, classId, organizationId, lessonCount, onClose, onCopied }: {
  courseId: string; classId: string | null; organizationId: string | null; lessonCount: number
  onClose: () => void; onCopied: (result: { created: number; existing: number }) => void
}) {
  const destinations = useLoad(listCourseDestinations, [])
  const [classIds, setClassIds] = useState<string[]>([])
  const [organizationIds, setOrganizationIds] = useState<string[]>([])
  const [saveToLibrary, setSaveToLibrary] = useState(false)
  const [publish, setPublish] = useState(false)
  const action = useAction()
  const groups = destinations.data ? groupDestinations(destinations.data, classId, organizationId) : []
  const canSaveToLibrary = classId !== null || organizationId !== null
  const total = classIds.length + organizationIds.length + Number(saveToLibrary)
  const disabled = !destinations.data || destinations.loading || Boolean(destinations.error) || total === 0

  const close = () => { if (!action.pending) onClose() }
  async function submit() {
    if (disabled || action.pending) return
    await action.run(async () => {
      const result = await copyCourse(courseId, { classIds, organizationIds, saveToLibrary, publish: publish && classIds.length > 0 })
      onCopied(result)
    })
  }

  function toggle(values: string[], id: string, checked: boolean) {
    return checked ? [...values, id] : values.filter(value => value !== id)
  }

  return <Modal open wide title="Dupliquer ou affecter le cours" onClose={close} onSubmit={submit}
    submitLabel={total ? `Copier vers ${total} destination${total === 1 ? '' : 's'}` : 'Copier le cours'}
    submitDisabled={disabled} pending={action.pending}
    error={action.error ?? destinations.error}>
    {destinations.loading ? <Loading label="Chargement des destinations…" /> : destinations.data && (
      <fieldset disabled={action.pending} className="grid gap-3">
        <p className="text-sm text-stone-600 dark:text-stone-400">Chaque destination reçoit sa propre copie avec les leçons du cours.</p>
        {canSaveToLibrary && <label className="flex items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm dark:border-white/15">
          <input type="checkbox" checked={saveToLibrary} onChange={event => setSaveToLibrary(event.target.checked)} />
          Ajouter à ma bibliothèque
        </label>}
        {!groups.length && !canSaveToLibrary && <Empty>Aucune classe ni bibliothèque d’établissement disponible.</Empty>}
        {groups.map(group => <fieldset key={group.id} className="grid gap-2 rounded-xl border border-stone-200 px-3 pb-3 dark:border-white/15">
          <legend className="px-1 text-sm font-semibold">{group.name}</legend>
          {group.canShare && <label className="flex gap-2 text-sm">
            <input type="checkbox" checked={organizationIds.includes(group.id)}
              onChange={event => setOrganizationIds(toggle(organizationIds, group.id, event.target.checked))} />
            Ajouter à la bibliothèque de l’établissement
          </label>}
          {group.classes.map(classroom => <label key={classroom.id} className="flex gap-2 text-sm">
            <input type="checkbox" checked={classIds.includes(classroom.id)}
              onChange={event => setClassIds(toggle(classIds, classroom.id, event.target.checked))} />
            {classroom.name}
          </label>)}
        </fieldset>)}
        {classIds.length > 0 && (lessonCount > 0 ? <label className="flex gap-2 text-sm">
          <input type="checkbox" checked={publish} onChange={event => setPublish(event.target.checked)} />
          Publier immédiatement les nouvelles copies dans les classes sélectionnées
        </label> : <p className="text-sm text-stone-600 dark:text-stone-400">Ajoutez une leçon au cours pour pouvoir le publier. Les copies seront des brouillons.</p>)}
      </fieldset>
    )}
  </Modal>
}
