import { chapter02 } from './ch02'
import { chapter03 } from './ch03'
import { chapter04 } from './ch04'
import { chapter05 } from './ch05'
import { chapter06 } from './ch06'
import { chapter07 } from './ch07'
import { chapter08 } from './ch08'
import { chapter09 } from './ch09'
import { sqlLessons } from './sqlLessons'

export const bank = [chapter02,chapter03,chapter04,chapter05,chapter06,chapter07,chapter08,chapter09].flat().map(q=>
 q.kind==='sql'?{...q,sqlLesson:sqlLessons[q.id],
  criteria:q.criteria+' 과제에서 요구한 JOIN 방향과 ON의 참조 조건도 확인한다.'}:q)
