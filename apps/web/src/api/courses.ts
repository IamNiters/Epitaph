import { apiRequest } from './client'

export interface Course {
  id: string
  title: string
  description: string
  published: boolean
  lessonCount: number
  completedCount: number
}

export interface LessonContent {
  title: string
  summary: string
  objectives: string
  content: string
  minutes: number
}

export interface Lesson extends LessonContent {
  id: string
  completed: boolean
}

interface CourseDetail {
  course: Course
  lessons: Lesson[]
  canEdit: boolean
  hasClassAccess: boolean
  libraryOrganizationId: string | null
}

export interface LibraryCourse {
  id: string
  title: string
  description: string
  lessonCount: number
  organizationId: string | null
  organizationName: string | null
}

export interface CourseDestinations {
  classes: { id: string; name: string; organizationId: string; organizationName: string; archived: boolean }[]
  organizations: { id: string; name: string }[]
}

const collection = (classId: string | null) => classId ? `/classes/${classId}/courses` : '/course-library'
const coursePath = (classId: string | null, courseId: string) => `${collection(classId)}/${courseId}`
const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) })

export const listCourses = (classId: string) => apiRequest<Course[]>(collection(classId))
export const listCourseLibrary = () => apiRequest<LibraryCourse[]>(collection(null))
export const listCourseDestinations = () => apiRequest<CourseDestinations>('/course-library/destinations')
export const copyCourse = (id: string, body: { classIds: string[]; organizationIds: string[]; saveToLibrary: boolean; publish: boolean }) =>
  apiRequest<{ created: number; existing: number }>(`/courses/${id}/copies`, json('POST', body))
export const createCourse = (classId: string | null, title: string, description: string) =>
  apiRequest<Course>(collection(classId), json('POST', { title, description }))
export const getCourse = (classId: string | null, courseId: string) => apiRequest<CourseDetail>(coursePath(classId, courseId))
export const updateCourse = (classId: string | null, courseId: string, patch: { title?: string; description?: string; published?: boolean }) =>
  apiRequest<void>(coursePath(classId, courseId), json('PATCH', patch))
export const createLesson = (classId: string | null, courseId: string, body: LessonContent) =>
  apiRequest<{ id: string }>(`${coursePath(classId, courseId)}/lessons`, json('POST', body))
export const updateLesson = (classId: string | null, courseId: string, lessonId: string, body: LessonContent) =>
  apiRequest<void>(`${coursePath(classId, courseId)}/lessons/${lessonId}`, json('PUT', body))
export const completeLesson = (classId: string, courseId: string, lessonId: string) =>
  apiRequest<void>(`${coursePath(classId, courseId)}/lessons/${lessonId}/completion`, { method: 'PUT' })
