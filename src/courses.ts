import { fieldChapters, fieldQuestions } from './abap/fieldSymbols'
import { bank } from './bank'
import { chapters, type Question } from './bank/schema'
import { abapChapters, abapQuestions } from './abap/questions'

export type Course = {
 id: string
 label: string
 bank: Question[]
 chapters: string[]
 storage?: string
}

export const week6:Course={id:'week-6',label:'6주차 · 필드심볼(Field Symbol)',bank:fieldQuestions,chapters:fieldChapters,storage:'sap-mentoring-lab-week-6-v1'}
export const courses: Course[] = [
 {id:'week-2',label:'2주차 · SQL & ABAP SQL',bank,chapters},
 {id:'week-3',label:'3주차 · ABAP 종합 실습',bank:abapQuestions,chapters:abapChapters,storage:'sap-mentoring-lab-week-3-v1'},
 week6,
]
