import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fieldChapters, fieldQuestions } from '../src/abap/fieldSymbols'
import { abapTokens } from '../src/abap/syntax'
import { grade } from '../src/grade'
import { courses } from '../src/courses'

test('6주차 · 5단계 18문제, 제공 코드, 정답과 핵심 구문 누락',async()=>{
 assert.equal(fieldQuestions.length,18)
 assert.equal(new Set(courses.map(c=>c.storage)).size,courses.length)
 assert.deepEqual(fieldChapters.map((_,i)=>fieldQuestions.filter(q=>q.chapter===i+1).length),[5,2,5,4,2])
 for(const [i,q] of fieldQuestions.entries()){
  assert.equal(q.id,'F'+String(i+1).padStart(2,'0'))
  assert.ok(abapTokens(q.sourceCode!,true)?.length,q.id)
  assert.ok(q.hints.every(Boolean)&&q.explanation&&q.task,q.id)
  const formatted=q.solution.replace(/'[^']*'|[a-z_]+/gi,w=>w.startsWith("'")?w:w.toLowerCase())
   .split('\n').map(line=>'   '+line.replaceAll(' ','   ')+' " 메모').join('\r\n')
  for(const code of [q.solution,formatted,...q.alternatives??[]]){
   assert.equal((await grade(q,code)).state,'correct',q.id+' '+code)
  }
  assert.equal((await grade(q,q.wrong)).state,'wrong',q.id)
  assert.equal((await grade(q,q.solution.split('\n').map(s=>'* '+s).join('\n'))).state,'empty',q.id)
  for(const code of [q.solution.slice(0,-1),q.wrong+' " '+q.solution.replaceAll('\n',' ')]){
   assert.notEqual((await grade(q,code)).state,'correct',q.id)
  }
 }
})

test('6주차 · 다른 선언 이름, 동등 표현, 연결 대상과 성공 검사',async()=>{
 async function check(n:number,from:string,to:string,expected='correct'){
  const q=fieldQuestions[n-1]
  const code=q.solution.replaceAll(from,to)
  assert.notEqual(code,q.solution)
  assert.equal((await grade(q,code)).state,expected,code)
 }
 await check(1,'FIELD-SYMBOLS <fs_num>','FIELD-SYMBOLS: <count>')
 await check(3,'<fs_num> = 100','MOVE 100 TO <fs_num>')
 await check(6,'<fs_student>','<pupil>')
 await check(6,'TO <fs_student>','TO <wrong>','wrong')
 await check(9,'FROM gs_data','FROM gs_data INDEX sy-tabix')
 await check(10,'<fs_data>-price = <fs_data>-price * 2','MULTIPLY <fs_data>-price BY 2')
 await check(10,'= <fs_data>-price * 2','*= 2')
 await check(10,'= <fs_data>-price * 2','= 2 * <fs_data>-price')
 await check(11,'>=','GE')
 await check(12,'ASSIGNING <fs_data> INDEX 1','INDEX 1 ASSIGNING <fs_data>')
 await check(13,'<fs_comp>','<target>')
 await check(14,'&&','+','wrong')
 await check(15,'sy-subrc = 0','sy-subrc IS INITIAL')
 await check(16,'sy-subrc = 0','<fs_comp> IS ASSIGNED','wrong')
 await check(17,'<fs_comp> = <fs_comp> + 1','ADD 1 TO <fs_comp>')
 await check(17,'+4(2)','+6(2)','wrong')
 await check(17,'= <fs_comp> + 1','+= 1')
 await check(18,'TO 5','FROM 1 TO 5')
 await check(18,'gs_data-name','gs_data-days','wrong')
 for(const q of fieldQuestions.slice(11)){
  assert.equal((await grade(q,q.solution.replace('IF sy-subrc = 0.','').replace('ENDIF.',''))).state,'wrong',q.id)
 }
})

test('종합 실습 · 월별 필드, 중복 월, 상위 5행과 독립적인 연결 검사',async()=>{
 const [monthly,top]=fieldQuestions.slice(-2)
 const dates=[...monthly.sourceCode!.matchAll(/fldate = '\d{4}(\d{2})\d{2}'/g)].map(m=>m[1])
 assert.deepEqual(dates,['01','03','01','12'])
 for(let n=1;n<=12;n++) assert.ok(monthly.sourceCode!.includes('mon'+String(n).padStart(2,'0')+' TYPE i'))
 for(let n=1;n<=5;n++) for(const field of ['id','name','days']) assert.ok(top.sourceCode!.includes(field+n+' TYPE'))
 const [start,id,name,days]=top.solution.replace('\nENDLOOP.','').split('\n\n')
 const reorder=[start,days,name,id].join('\n\n')+'\nENDLOOP.'
 assert.equal((await grade(top,reorder)).state,'correct')
 for(const block of [id,name,days]){
  const unsafe=block.replace('IF sy-subrc = 0.','').replace('ENDIF.','')
  assert.equal((await grade(top,top.solution.replace(block,unsafe))).state,'wrong')
 }
})
