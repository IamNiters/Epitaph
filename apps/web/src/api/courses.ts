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
}

const collection = (classId: string) => `/classes/${classId}/courses`
const coursePath = (classId: string, courseId: string) => `${collection(classId)}/${courseId}`
const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) })

export const listCourses = (classId: string) => apiRequest<Course[]>(collection(classId))
export const createCourse = (classId: string, title: string, description: string) =>
  apiRequest<Course>(collection(classId), json('POST', { title, description }))
export const getCourse = (classId: string, courseId: string) => apiRequest<CourseDetail>(coursePath(classId, courseId))
export const updateCourse = (classId: string, courseId: string, patch: { title?: string; description?: string; published?: boolean }) =>
  apiRequest<void>(coursePath(classId, courseId), json('PATCH', patch))
export const createLesson = (classId: string, courseId: string, body: LessonContent) =>
  apiRequest<{ id: string }>(`${coursePath(classId, courseId)}/lessons`, json('POST', body))
export const updateLesson = (classId: string, courseId: string, lessonId: string, body: LessonContent) =>
  apiRequest<void>(`${coursePath(classId, courseId)}/lessons/${lessonId}`, json('PUT', body))
export const completeLesson = (classId: string, courseId: string, lessonId: string) =>
  apiRequest<void>(`${coursePath(classId, courseId)}/lessons/${lessonId}/completion`, { method: 'PUT' })
