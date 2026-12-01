import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { bank } from '../src/bank'
import { cards,chapters,levels,type Ddic,type Design,type Relation } from '../src/bank/schema'
import { blank,checkDdic,checkRows,grade } from '../src/grade'
import { models,primary,tables,type Row } from '../src/models'
import { equalGrid,makeSqlEngine,translate } from '../src/sql'
import { attempt,completed,emptyEntry,initial,persist,restore } from '../src/storage'

const require=createRequire(import.meta.url)
const execute=makeSqlEngine({wasmBinary:Uint8Array.from(readFileSync(require.resolve('sql.js/dist/sql-wasm.wasm'))).buffer})
const get=(id:string)=>bank.find(q=>q.id===id)!

test('105개 문제 · ID, 난이도 분포, 콘텐츠 필수 항목, 중복 검사',()=>{
 const counts=[[5,2,1],[5,3,2],[3,4,3],[4,5,3],[4,6,5],[4,6,5],[4,6,5],[3,4,3],[0,6,4]]
 assert.equal(bank.length,105)
 assert.deepEqual(bank.map(q=>q.id),Array.from({length:105},(_,i)=>'Q'+String(i+1).padStart(3,'0')))
 assert.deepEqual(chapters.map((_,i)=>levels.map(l=>bank.filter(q=>q.chapter===i+1&&q.level===l).length)),counts)
 assert.deepEqual(levels.map(level=>bank.filter(q=>q.level===level).length),[32,42,31])
 for(const key of ['title','context','explanation'] as const) assert.equal(new Set(bank.map(q=>q[key])).size,bank.length,key)
 for(const q of bank){
  for(const key of ['title','goal','context','task','explanation','concept','resource','criteria','error'] as const) assert.ok(q[key].trim(),q.id+' '+key)
  assert.equal(q.hints.length,2)
  assert.ok(q.hints.every(h=>h.trim())&&q.hints[0]!==q.hints[1],q.id)
  assert.match(q.resource,/^https:\/\/(?:(?:help|learning)\.sap\.com|github\.com\/SAP-samples)\//)
  assert.ok(q.tables.length&&q.tables.every(name=>tables[name]),q.id)
  assert.ok(Object.values(q.extraData).some(rows=>rows.length),q.id)
  if(q.focus) assert.ok(q.tables.includes(q.focus),q.id)
  if(q.kind==='key') assert.ok((q.solution as string[]).every(k=>tables[q.focus!].fields.some(f=>f.name===k)),q.id)
  if(q.kind==='cell') for(const coordinate of q.solution as string[]){
   const [index,field]=coordinate.split(':')
   assert.ok(Object.hasOwn(tables[q.tables[0]].rows[Number(index)],field),q.id)
  }
  if(q.kind==='choice') assert.ok(q.options?.includes(q.solution as string),q.id)
  if(q.kind==='multi') assert.ok((q.solution as string[]).every(v=>q.options?.includes(v)),q.id)
  if(q.kind==='match') assert.deepEqual(Object.keys(q.solution),q.entries,q.id)
  if(q.kind==='cardinality') assert.ok(cards.includes(q.solution as string),q.id)
  if(q.kind==='erd') for(const e of (q.solution as Design).entities){
   assert.ok(q.tables.includes(e.name)&&e.fields.every(f=>tables[e.name].fields.some(field=>field.name===f))&&e.keys.every(k=>e.fields.includes(k)),q.id)
  }
  if(q.kind==='fk') assert.ok(q.tables.includes((q.solution as Relation).parent),q.id)
  if(q.kind==='ddic') assert.equal(checkDdic(q.solution as Ddic),undefined,q.id)
 }
})

test('공통 데이터 · 자료형, 샘플과 추가 데이터의 PK/FK 일관성',()=>{
 const lookup=Object.fromEntries(Object.entries(tables).map(([n,t])=>[n,[...t.rows,...t.extra]]))
 assert.deepEqual([...new Set(Object.values(tables).map(t=>t.model))],Object.keys(models))
 for(const [name,table] of Object.entries(tables)){
  assert.ok(primary(name).length)
  for(const row of lookup[name]) assert.deepEqual(Object.keys(row),table.fields.map(f=>f.name))
  assert.equal(checkRows(name,lookup[name],lookup),undefined,name)
 }
})

for(const q of bank) test(q.id+' '+q.title,async()=>{
 const positive=await grade(q,q.solution,execute)
 assert.equal(positive.state,'correct',positive.message)
 for(const alternative of q.alternatives??[]) assert.equal((await grade(q,alternative,execute)).state,'correct')
 const negative=await grade(q,q.wrong,execute)
 assert.ok(['wrong','partial'].includes(negative.state),JSON.stringify(negative))
 if(q.kind==='sql') assert.ok(negative.grid,negative.message)
 assert.equal((await grade(q,blank(q),execute)).state,'empty')
})

test('PK 중복과 참조 무결성 메시지',async()=>{
 const q=get('Q031')
 const rows=q.solution as Row[]
 assert.match((await grade(q,[...rows,rows[0]],execute)).message,/Primary Key가 중복/)
 assert.match((await grade(q,q.wrong,execute)).message,/Check Table ZDEPARTMENT/)
 assert.match((await grade(get('Q038'),get('Q038').wrong)).message,/Field Mapping/)
})

test('부분 정답과 순서가 다른 동등 ERD',async()=>{
 assert.equal((await grade(get('Q008'),['전화는 부서에 저장'])).state,'partial')
 const q=get('Q105')
 const design=structuredClone(q.solution as Design)
 design.entities.reverse()
 design.relations.reverse()
 for(const entity of design.entities){entity.fields.reverse();entity.keys.reverse()}
 assert.equal((await grade(q,design)).state,'correct')
})
test('DDIC 활성화 전에 부분 정답 처리 및 매핑 형식 검사',async()=>{
 const q=get('Q084')
 assert.equal((await grade(q,{...q.solution as Ddic,stage:'checked'})).state,'partial')
 assert.match((await grade(q,q.wrong)).message,/길이/)
})
test('ABAP 구문법과 신문법 · 별칭, 조건 순서, 대소문자와 행 순서',async()=>{
 const q=get('Q091')
 const equivalent=`select a~carrid a~fldate z~bookid a~seatsmax
   into table lt_output
   from sflight as a inner join sbook as z
   on a~fldate = z~fldate and a~connid = z~connid and a~carrid = z~carrid
   order by z~bookid descending.`
 assert.equal((await grade(q,equivalent,execute)).state,'correct')
 assert.equal((await grade(q,equivalent.replace('from sflight','FROM SFLIGHT'),execute)).state,'correct')
 assert.equal((await execute(q,q.solution as string)).values.length,3)
 const right=get('Q089')
 assert.equal((await grade(right,'select e~emp_id, c~card_no from zemployee as e left join zemp_card as c on e~emp_id = c~emp_id into table @out.',execute)).state,'correct')
})
test('추가 데이터에만 드러나는 오류, 중복 행 검증과 SQL 문법 피드백',async()=>{
 const q=get('Q094')
 const accidental='SELECT h~customer_id, COUNT( DISTINCT h~order_id ), SUM( i~qty ) FROM zorder_h AS h JOIN zorder_i AS i ON h~order_id = i~order_id WHERE h~customer_id = \'K01\' GROUP BY h~customer_id.'
 assert.equal((await grade(q,accidental,execute)).state,'partial')
 assert.equal(equalGrid({columns:['A'],values:[[1],[1]]},{columns:['B'],values:[[1]]}),false)
 assert.match((await grade(q,'SELECT field FROM zorder_h',execute)).message,/마침표/)
 assert.match((await grade(q,'SELECT field FROM zorder_h.',execute)).message,/필드가 없습니다/)
 assert.throws(()=>translate('SELECT h~order_id FROM zorder_h AS h FULL OUTER JOIN zorder_i AS i ON h~order_id = i~order_id.'),/지원하지 않는 구문/)
 assert.throws(()=>translate('SELECT order_id FROM zorder_h; DELETE FROM zorder_h.'),/지원하지 않는 구문/)
})
test('학습 상태 저장, 복원, 오답 수, 직접 해결과 정답 공개 후 완료',()=>{
 const memory=new Map<string,string>()
 const storage={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>{memory.set(k,v)}}
 assert.deepEqual(restore(storage),initial)
 const failed=attempt(emptyEntry,{state:'wrong',message:''})
 const direct=attempt({...failed,hints:2,draft:'답안'},{state:'correct',message:''})
 const assisted=attempt({...emptyEntry,revealed:true},{state:'correct',message:''})
 assert.equal(assisted.solved,false)
 assert.ok(assisted.assisted&&completed(assisted))
 assert.ok(direct.solved&&!direct.assisted)
 assert.deepEqual([direct.wrong,direct.attempts],[1,2])
 const state={last:'Q003',entries:{Q001:direct,Q002:assisted}}
 assert.ok(persist(storage,state))
 assert.deepEqual(restore(storage),state)
 assert.equal(attempt(direct,{state:'empty',message:''}),direct)
})

test('9개 SQL 기준 결과를 명세의 행으로 독립 검증',async()=>{
 const expected={
  Q087:[['O01','한강상사'],['O02','한강상사'],['O03','바다유통']],
  Q088:[['K01','O01'],['K01','O02'],['K02','O03'],['K03',null]],
  Q089:[['E01','CARD-1'],['E02',null],['E03','CARD-3']],
  Q091:[['KA','20261101','00000001',120],['KA','20261101','00000002',120],['BA','20261101','00000001',90]],
  Q093:[['00000001','김하늘','서울'],['00000002','이바다','서울'],['00000001','김하늘','부산']],
  Q094:[['K01',2,8]],
  Q095:[['M01','나사'],['M02','와셔'],['M03',null]],
  Q100:[['K03','푸른상회']],
  Q104:[['V01','한강부품',5],['V02','미래기계',3]],
 }
 for(const [id,values] of Object.entries(expected)){
  const q=get(id)
  const actual=await execute(q,q.solution as string)
  assert.ok(equalGrid(actual,{columns:values[0].map(()=>''),values}),id)
 }
})
