import assert from 'node:assert/strict'
import { test } from 'node:test'
import { abapChapters, abapQuestions } from '../src/abap/questions'
import { abapTokens } from '../src/abap/syntax'
import { grade } from '../src/grade'
import { attempt, emptyEntry, persist, restore, restoreCourse, storageKey } from '../src/storage'

const question = (id:string) => abapQuestions.find(q=>q.id===id)!

test('3주차 · 문항별 예제 및 대체 답안과 대표 오답', async () => {
 assert.equal(new Set(abapQuestions.map(q=>q.id)).size,abapQuestions.length)
 assert.deepEqual([...new Set(abapQuestions.map(q=>q.chapter))],abapChapters.map((_,i)=>i+1))
 for(const q of abapQuestions){
  assert.equal(q.hints.length,2,q.id)
  if(q.kind==='abap') assert.ok(abapTokens(String(q.solution)),q.id)
  assert.equal((await grade(q,q.solution)).state,'correct',q.id)
  for(const alternative of q.alternatives??[]) assert.equal((await grade(q,alternative)).state,'correct',q.id)
  assert.equal((await grade(q,q.wrong)).state,'wrong',q.id)
 }
})

test('ABAP · 서식, 리터럴, 주석, 마침표, 미지원 구문',async()=>{
 const declarations=await grade(question('A055'), 'SELECT-OPTIONS: so_id FOR gs_output-id, so_fdt FOR gs_data-fldate NO-EXTENSION. PARAMETERS pa_name TYPE scustom-name.')
 assert.equal(declarations.state,'correct')
 const q=question('A062')
 const source=String(q.solution)
 assert.equal((await grade(q,source.split('\n').map(line=>' '+line+' " 메모').join('\r\n'))).state,'correct')
 assert.equal((await grade(q,source.replace('LOOP AT','loop  at'))).state,'correct')
 assert.equal((await grade(q,source.replace("'Silver'","'silver'"))).state,'wrong')
 assert.equal((await grade(q,source.replace('gs_output-grade_txt =', 'gs_output-grade ='))).state,'wrong')
 assert.equal((await grade(q,source.replace('ENDLOOP.','ENDLOOP..'))).state,'wrong')
 assert.equal((await grade(q,source.split('\n').map(line=>'* '+line).join('\n'))).state,'empty')
 const unsupported=await grade(q,'LOOP AT some_table ASSIGNING FIELD-SYMBOL(<row>). ENDLOOP.')
 assert.equal(unsupported.state,'unsupported')
 assert.equal(attempt(emptyEntry,unsupported),emptyEntry)
 assert.deepEqual(abapTokens("a = 'a \" b''c'. \" comment"),['A','=','\'a " b\'\'c\'','.'])
})

test('주차별 저장 슬롯과 마지막 문제를 독립적으로 복원',()=>{
 const map=new Map<string,string>()
 const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)}}
 const week2={last:'Q010',entries:{Q010:{...emptyEntry,draft:'기존 답안'}}}
 const week3={last:'A043',entries:{A043:{...emptyEntry,draft:'CALL METHOD go_salv->display.'}}}
 persist(storage,week2)
 const old=storage.getItem(storageKey)
 persist(storage,week3,'week-3')
 assert.equal(storage.getItem(storageKey),old)
 assert.deepEqual(restore(storage),week2)
 assert.deepEqual(restoreCourse(storage,'week-3',abapQuestions),week3)
})
