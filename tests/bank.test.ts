import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { bank } from '../src/bank'
import { cards,chapters,levels,type Ddic,type Design,type Relation } from '../src/bank/schema'
import { blank,checkDdic,checkRows,grade } from '../src/grade'
import { models,primary,tables,type Row } from '../src/models'
import { conceptFor } from '../src/learning/chapters'
import { reasonsFor } from '../src/learning/optionReview'
import { walkthroughs } from '../src/learning/walkthroughs'
import { compareGrids,equalGrid,makeSqlEngine,sqlLine,translate } from '../src/sql'
import { attempt,completed,emptyEntry,initial,learningStatus,persist,resetPractice,restore,unlockHint } from '../src/storage'

const require=createRequire(import.meta.url)
const execute=makeSqlEngine({wasmBinary:Uint8Array.from(readFileSync(require.resolve('sql.js/dist/sql-wasm.wasm'))).buffer})
const get=(id:string)=>bank.find(q=>q.id===id)!

test('97개 문제 · 보존 ID와 화면 번호, 난이도 분포, 콘텐츠 필수 항목, 중복 검사',()=>{
 const counts=[[5,3,2],[3,4,3],[4,5,3],[4,6,5],[4,6,5],[4,6,5],[3,4,3],[0,6,4]]
 assert.equal(bank.length,97)
 assert.equal(chapters.length,8)
 assert.deepEqual(bank.map(q=>q.id),Array.from({length:97},(_,i)=>'Q'+String(i+9).padStart(3,'0')))
 assert.deepEqual(bank.map(q=>q.displayId),Array.from({length:97},(_,i)=>'Q'+String(i+1).padStart(3,'0')))
 assert.deepEqual(chapters.map((_,i)=>levels.map(l=>bank.filter(q=>q.chapter===i+1&&q.level===l).length)),counts)
 assert.deepEqual(levels.map(level=>bank.filter(q=>q.level===level).length),[27,40,30])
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

for(const q of bank) test(q.displayId+' '+q.title,async()=>{
 const positive=await grade(q,q.solution,execute)
 assert.equal(positive.state,'correct',positive.message)
 for(const alternative of q.alternatives??[]) assert.equal((await grade(q,alternative,execute)).state,'correct')
 const negative=await grade(q,q.wrong,execute)
 assert.ok(['wrong','partial'].includes(negative.state),JSON.stringify(negative))
 if(q.kind==='sql') assert.ok(negative.grid,negative.message)
 assert.equal((await grade(q,blank(q),execute)).state,'empty')
})

test('PK 중복과 참조 무결성 메시지',async()=>{
 const rows=tables.ZEMPLOYEE.rows
 assert.match(checkRows('ZEMPLOYEE',[...rows,rows[0]],{})??'',/Primary Key가 중복/)
 assert.match(checkRows('ZEMPLOYEE',[...rows,{MANDT:'100',EMP_ID:'E99',EMP_NAME:'새 사원',DEPT_ID:'D99',MANAGER_ID:null}],{})??'',/Check Table ZDEPARTMENT/)
 assert.match((await grade(get('Q038'),get('Q038').wrong)).message,/Field Mapping/)
})

test('부분 정답과 순서가 다른 동등 ERD',async()=>{
 assert.equal((await grade(get('Q010'),['MANDT'])).state,'partial')
 const q=get('Q105')
 const design=structuredClone(q.solution as Design)
 design.entities.reverse()
 design.relations.reverse()
 for(const entity of design.entities){entity.fields.reverse();entity.keys.reverse()}
 assert.equal((await grade(q,design)).state,'correct')
})
test('DDIC 활성화 전에 부분 정답 처리 및 매핑 형식 검사',async()=>{
 const q=get('Q077')
 assert.equal((await grade(q,{...q.solution as Ddic,stage:'checked'})).state,'partial')
 const broken=structuredClone(q.solution as Ddic)
 broken.fields.find(f=>f.name==='DEPT_ID')!.length=3
 assert.match((await grade(q,broken)).message,/길이/)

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
 const state={last:'Q011',entries:{Q009:direct,Q010:assisted}}
 assert.ok(persist(storage,state))
 assert.deepEqual(restore(storage),state)
 assert.equal(attempt(direct,{state:'empty',message:''}),direct)
})

test('11개 SQL 기준 결과를 명세의 행으로 독립 검증',async()=>{
 const expected={
  Q086:[['00000001',120,'김하늘'],['00000002',120,'이바다'],['00000001',90,'김하늘']],
  Q087:[['O01','한강상사'],['O02','한강상사'],['O03','바다유통']],
  Q088:[['K01','O01'],['K01','O02'],['K02','O03'],['K03',null]],
  Q089:[['E01','CARD-1'],['E02',null],['E03','CARD-3']],
  Q091:[['KA','20261101','00000001',120],['KA','20261101','00000002',120],['BA','20261101','00000001',90]],
  Q092:[['O01',2,2],['O02',1,1],['O03',1,0]],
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

test('모든 문제에 고유한 사례 및 해설용 개념이 들어 있다',()=>{
 assert.deepEqual(Object.keys(walkthroughs),bank.map(q=>q.id))
 assert.equal(new Set(Object.values(walkthroughs)).size,bank.length)
 assert.match(conceptFor(get('Q010')).title,/SAP Client와 MANDT/)
 assert.match(conceptFor(get('Q030')).how,/1:CN/)
 for(const q of bank){
  const {example,...sections}=conceptFor(q)
  assert.ok(Object.values(sections).every(text=>text.trim().length>0),q.displayId)
  assert.ok(example.rows.every(row=>row.length===example.columns.length),q.displayId)
 }
})

test('Q030·Q033은 부모 키 누락과 0건을 배제하는 카디널리티를 거부한다',async()=>{
 for(const id of ['Q030','Q033']){
  const q=get(id)
  const relation=q.solution as Relation
  assert.equal((await grade(q,{...relation,cardinality:'1:N'})).state,'partial')
  const missing={...relation.mapping}
  delete missing[Object.keys(missing)[0]]
  assert.notEqual((await grade(q,{...relation,mapping:missing})).state,'correct')
 }
})

test('Q081–Q083은 기존 키, 접근 경로, 검색과 반환의 업무 조건을 채점한다',async()=>{
 const q081=get('Q081')
 const q082=get('Q082')
 const q083=get('Q083')
 assert.notEqual((await grade(q081,q081.wrong)).state,'correct')
 assert.match(q082.optionReasons![q082.solution as string],/선두 열.*여러 사원/)
 assert.equal(q083.optionTable?.rows[q083.solution as string][3],'DEPT_ID')
 for(const q of [get('Q072'),q082,q083]){
  assert.equal(q.kind,'choice')
  for(const option of q.options!){
   assert.ok(q.optionReasons?.[option])
   assert.equal((await grade(q,option)).state,option===q.solution?'correct':'wrong')
  }
 }
})

test('Q086·Q092는 단계와 구문법·신문법 코드, 실제 결과 확인을 지원한다',async()=>{
 assert.equal(bank.filter(q=>q.chapter===7&&q.kind==='sql').length,9)
 const q086=get('Q086')
 const modern=q086.solution as string
 const legacy=modern.replace('b~bookid, f~seatsmax, c~name FROM','b~bookid f~seatsmax c~name INTO TABLE lt_output FROM')
  .replace(' INTO TABLE @DATA(result).','.')
 assert.ok(q086.steps?.length)
 assert.equal((await grade(q086,legacy,execute)).state,'correct')
 const q092=get('Q092')
 assert.ok(q092.steps?.length)
 const alternate=(q092.solution as string).replaceAll('h~','x~').replace(' AS h ',' AS x ').replace('GROUP BY x~order_id','GROUP BY x~order_id ORDER BY x~order_id DESCENDING')
 assert.equal((await grade(q092,alternate,execute)).state,'correct')
 const raw=await execute(q092,q092.comparison!.query)
 assert.equal(raw.values.length,4)
 assert.ok(raw.values.some(([order,number])=>order==='O03'&&number===null))
 assert.equal((await grade(q092,q092.wrong,execute)).state,'wrong')
})

test('Q102의 모든 정답은 두 종류의 중복을 금지하며 다른 클라이언트의 카드 재사용을 허용한다',async()=>{
 const q=get('Q102')
 for(const accepted of [q.solution,...q.alternatives??[]] as Design[]){
  const card=accepted.entities.find(e=>e.name==='ZEMP_CARD')!
  const claims=[card.keys,...card.unique??[]]
  const base:Row={MANDT:'100',EMP_ID:'E01',CARD_NO:'CARD-1'}
  function collides(row:Row){return claims.some(fields=>fields.every(field=>row[field]===base[field]))}
  assert.ok(collides({...base,EMP_ID:'E03'}))
  assert.ok(collides({...base,CARD_NO:'CARD-9'}))
  assert.equal(collides({...base,MANDT:'200'}),false)
  assert.equal((await grade(q,accepted)).state,'correct')
  const draft=structuredClone(accepted)
  const draftCard=draft.entities.find(e=>e.name==='ZEMP_CARD')!
  draftCard.unique=[]
  assert.match((await grade(q,draft)).message,/고유성 제약 누락/)
  draftCard.unique=[card.unique![0].filter(field=>field!=='MANDT')]
  assert.match((await grade(q,draft)).message,/고유성 제약 누락/)
  draftCard.unique=[...card.unique!,[...card.keys]]
  assert.equal((await grade(q,draft)).state,'correct')
  draftCard.keys=['MANDT','EMP_ID','CARD_NO']
  assert.notEqual((await grade(q,draft)).state,'correct')
 }
 const wrongCardinality=structuredClone(q.solution as Design)
 wrongCardinality.relations.find(r=>r.child==='ZEMP_CARD')!.cardinality='1:1'
 assert.match((await grade(q,wrongCardinality)).message,/카디널리티/)
 const wrongDestination=structuredClone(q.solution as Design)
 wrongDestination.relations.find(r=>r.child==='ZEMP_CARD')!.parent='ZDEPARTMENT'
 assert.notEqual((await grade(q,wrongDestination)).state,'correct')
})

test('Q103은 중복 직결선, Q105는 번역 키와 초안의 잘못된 최소값을 거부한다',async()=>{
 const q103=get('Q103')
 assert.notEqual((await grade(q103,q103.wrong)).state,'correct')
 const q105=get('Q105')
 assert.notEqual((await grade(q105,q105.wrong)).state,'correct')
 const wrong=structuredClone(q105.solution as Design)
 wrong.relations.find(r=>r.child==='ZORDER_I'&&r.parent==='ZORDER_H')!.cardinality='1:N'
 assert.match((await grade(q105,wrong)).message,/카디널리티/)
})

test('단계형 SQL로 전환한 문제의 이전 시도·완료와 새 SQL 초안은 보존한다',()=>{
 const old={...emptyEntry,solved:true,attempts:3,hints:2,wrong:1}
 const read=(entries:Record<string,typeof emptyEntry>)=>restore({getItem:()=>JSON.stringify({last:'Q092',entries})})
 const migrated=read({Q086:{...old,draft:['SBOOK']},Q092:{...old,draft:'4행'}})
 assert.equal(migrated.last,'Q092')
 for(const id of ['Q086','Q092']){
  assert.equal(migrated.entries[id].draft,undefined)
  assert.equal(migrated.entries[id].attempts,3)
  assert.equal(migrated.entries[id].solved,true)
  assert.equal(migrated.entries[id].hints,2)
 }
 const sql=get('Q092').solution as string
 assert.equal(read({Q092:{...old,draft:sql}}).entries.Q092.draft,sql)
})

test('기존 저장 ID는 새 표시 번호로 해석하지 않으며 삭제된 문제는 진도에서 제외한다',()=>{
 const direct={...emptyEntry,attempts:2,solved:true}
 const progress=restore({getItem:()=>JSON.stringify({last:'Q008',entries:{
  Q008:direct,Q009:{...emptyEntry,draft:'초안'},Q010:direct,Q013:{...emptyEntry,completed:true},
 }})})
 assert.equal(progress.last,'Q009')
 assert.equal(progress.entries.Q009.draft,'초안')
 assert.equal(learningStatus(progress.entries.Q009),'풀이 중')
 assert.equal(learningStatus(progress.entries.Q010),'직접 해결')
 assert.equal(learningStatus(progress.entries.Q013),'이전 완료 기록')
 assert.equal(bank.filter(q=>completed(progress.entries[q.id])).length,2)
})
test('학습 상태는 미시도·풀이 중·오답·직접 해결·열람 후 해결을 구분한다',()=>{
 const fail=attempt(emptyEntry,{state:'wrong',message:''})
 assert.equal(learningStatus(emptyEntry),'미시도')
 assert.equal(learningStatus({...emptyEntry,revealed:true}),'풀이 중')
 assert.equal(learningStatus(fail),'오답')
 assert.equal(learningStatus(attempt(fail,{state:'correct',message:''})),'직접 해결')
 assert.equal(learningStatus(attempt({...fail,revealed:true},{state:'correct',message:''})),'정답 열람 후 해결')
})
test('SQL 결과 비교는 중복 행, 값 차이, 열 개수를 구분한다',()=>{
 const expected={columns:['A','B'],values:[['same',9],['same',9],['change',2],['gone',4]]}
 const actual={columns:['A','B'],values:[['same',9],['change',3],['added',6]]}
 const delta=compareGrids(expected,actual)
 assert.deepEqual(delta.missing.values,[['same',9],['gone',4]])
 assert.deepEqual(delta.extra.values,[['added',6]])
 assert.deepEqual(delta.changed,[{expected:['change',2],actual:['change',3],columns:[1]}])
 assert.ok(compareGrids(expected,{columns:['A'],values:[['same']]}).columnMismatch)
})

test('선택형 보기 전부의 판정 근거와 표 열이 빠짐없이 일치한다',()=>{
 for(const q of bank.filter(q=>q.kind==='choice'||q.kind==='multi')){
  const reasons=reasonsFor(q)
  assert.deepEqual(Object.keys(reasons).sort(),[...q.options!].sort(),q.displayId)
  assert.ok(Object.values(reasons).every(reason=>reason.trim().length>0),q.displayId)
  if(q.optionTable){
   assert.deepEqual(Object.keys(q.optionTable.rows).sort(),[...q.options!].sort(),q.displayId)
   assert.ok(Object.values(q.optionTable.rows).every(row=>row.length===q.optionTable!.columns.length),q.displayId)
  }
 }
})
test('다중 선택은 누락, 추가, 두 상태 동시 발생을 구분한다',async()=>{
 const q=get('Q037')
 assert.match((await grade(q,['A'])).message,/항목이 더 있습니다/)
 assert.match((await grade(q,['A','D','B'])).message,/만족하지 않는 항목도/)
 assert.match((await grade(q,['A','B'])).message,/일부 빠졌고/)
 assert.equal((await grade(q,['D','A'])).state,'correct')
 assert.notEqual((await grade(q,['D','A','A'])).state,'correct')
})
test('수정된 문제의 과거 입력·완료는 보관만 하고 새 선택 초안은 계속 유지한다',()=>{
 const old={...emptyEntry,attempts:2,wrong:1,solved:true,draft:tables.ZEMPLOYEE.rows}
 const read=(entries:object)=>restore({getItem:()=>JSON.stringify({last:'Q011',entries})})
 const first=read({Q011:old,Q010:{...emptyEntry,draft:['MANDT']},Q025:{...emptyEntry,draft:get('Q025').solution}})
 const changed=first.entries.Q011
 assert.equal(first.last,'Q011')
 assert.equal(changed.revision,2)
 assert.equal(changed.attempts,0)
 assert.equal(changed.draft,undefined)
 assert.equal(completed(changed),false)
 assert.equal(changed.previous?.attempts,2)
 assert.equal(changed.previous?.solved,true)
 assert.deepEqual(changed.previous?.draft,old.draft)
 assert.deepEqual(first.entries.Q010.draft,['MANDT'])
 assert.deepEqual(first.entries.Q025.draft,get('Q025').solution)
 const repeated=read({...first.entries,Q011:{...changed,draft:['B'],attempts:1}})
 assert.deepEqual(repeated.entries.Q011.draft,['B'])
 assert.equal(repeated.entries.Q011.attempts,1)
 assert.deepEqual(repeated.entries.Q011.previous,changed.previous)
})
test('부분 ERD와 DDIC의 시작값에는 필요한 핵심 결정이 비어 있다',async()=>{
 const erd=get('Q050')
 const starter=blank(erd) as Design
 assert.equal(starter.entities.length,2)
 assert.ok(starter.entities.find(entity=>entity.name==='ZORDER_I')?.fields.includes('ITEM_NO'))
 assert.deepEqual(starter.entities.find(entity=>entity.name==='ZORDER_I')?.keys,[])
 assert.equal(starter.relations[0].cardinality,'')
 assert.notEqual(await grade(erd,starter),await grade(erd,erd.solution))
 const q=get('Q071')
 const initial=blank(q) as Ddic
 assert.deepEqual(initial.fields.map(({name,type,length})=>({name,type,length})),(q.solution as Ddic).fields.map(({name,type,length})=>({name,type,length})))
 assert.equal(initial.fields.some(field=>field.key),false)
 assert.equal(initial.settings.Object,undefined)
 assert.equal(initial.stage,undefined)
 assert.equal(bank.filter(item=>item.kind==='rows').length,0)
})
test('ABAP SQL 주석과 리터럴을 구분하고 주석이 포함된 답안을 실행한다',async()=>{
 assert.deepEqual(sqlLine("WHERE x = 'a\"b' AND n = 42 \" 메모").filter(token=>token.style).map(token=>token.style),['keyword','literal','keyword','number','comment'])
 assert.match(translate("SELECT order_id FROM zorder_h WHERE x = 'a\"b'."),/'a"b'/)
 const q=get('Q087')
 assert.equal((await grade(q,'* 주문 헤더\n'+q.solution+' " 문장 끝 주석',execute)).state,'correct')
})

test('후보 데이터는 함께 등록하는 것이 아니라 각 샘플 전체에 독립적으로 대조한다',()=>{
 const examples:{id:string;table:string;add:Row}[]=[
  {id:'Q011',table:'ZEMPLOYEE',add:{DEPT_ID:'D10',MANAGER_ID:null}},
  {id:'Q023',table:'ZORDER_I',add:{QTY:4}},
  {id:'Q037',table:'ZMATERIAL',add:{}},
  {id:'Q098',table:'ZORDER_I',add:{}},
 ]
 for(const {id,table,add} of examples){
  const q=get(id)
  const accepted=(q.options??[]).filter(option=>{
   const values=q.optionTable!.rows[option]
   const row={...Object.fromEntries(q.optionTable!.columns.map((field,i)=>[field,field==='QTY'?Number(values[i]):values[i]])),...add}
   return checkRows(table,[...tables[table].rows,row],{})===undefined
  })
  assert.deepEqual(accepted,q.solution,id)
 }
 const q=get('Q025')
 const first=tables.SBOOK.rows[0]
 const notSame=(q.options??[]).filter(option=>q.optionTable!.columns.some((field,i)=>q.optionTable!.rows[option][i]!==first[field]))
 assert.deepEqual(notSame,q.solution)
})

test('SQL 11문항의 공개 구문법과 신문법 정답 및 결과 선언을 검증한다',async()=>{
 const questions=bank.filter(q=>q.kind==='sql')
 assert.equal(questions.length,11)
 for(const q of questions){
  const lesson=q.sqlLesson!
  assert.ok(lesson.classic.includes('\n  INTO TABLE gt_result\n'),q.displayId)
  assert.ok(lesson.modern.endsWith('\n  INTO TABLE @DATA(gt_result).'),q.displayId)
  assert.ok(lesson.declarations.includes('DATA gt_result TYPE STANDARD TABLE OF ty_result'),q.displayId)
  assert.ok(lesson.codeNotes.length>=3,q.displayId)
  for(const mode of ['classic','modern'] as const){
   const scored=await grade(q,lesson[mode],execute)
   assert.equal(scored.state,'correct',q.displayId+' '+mode+' '+scored.message)
  }
 }
})

test('ABAP SQL은 INTO 위치와 별도로 쉼표 및 호스트 표기를 검사한다',async()=>{
 const q=get('Q095')
 const classic="SELECT m~material_id t~mat_name FROM zmaterial AS m LEFT JOIN zmat_text AS t ON lv_langu EQ t~spras AND m~material_id = t~material_id INTO TABLE gt_result."
 const modern="select m~material_id, t~mat_name into table @gt_result from zmaterial as m left outer join zmat_text as t on t~spras = @sy-langu and t~material_id = m~material_id."
 assert.equal((await grade(q,classic,execute)).state,'correct')
 assert.equal((await grade(q,modern,execute)).state,'correct')
 const unknown=await grade(q,modern.replace('@sy-langu','@not_provided'),execute)
 assert.match(unknown.message,/값은 이 실습에 제공되지 않습니다/)
 assert.match((await grade(q,modern.replace('@sy-langu','sy-langu'),execute)).message,/@를 붙이세요/)
 assert.match((await grade(q,modern.replace('material_id,','material_id'),execute)).message,/쉼표로 구분/)
 assert.match((await grade(q,modern.replace('@gt_result','gt_result'),execute)).message,/@를 붙이세요/)
 const q2=get('Q104')
 const old=q2.sqlLesson!.classic
 assert.equal((await grade(q2,old.replace('  INTO TABLE gt_result\n','').replace('  GROUP BY','  INTO TABLE gt_result\n  GROUP BY'),execute)).state,'correct')
 const experimental=old.replace('  INTO TABLE gt_result\n','').replace(/\.$/,'\n  INTO TABLE gt_result.')
 assert.match((await grade(q2,experimental,execute)).message,/@를 붙이세요/)
 const fields='SELECT FROM zorder_h AS h INNER JOIN zcustomer AS c ON c~customer_id = h~customer_id FIELDS h~order_id, c~customer_name INTO TABLE @DATA(gt_result).'
 assert.equal((await grade(get('Q087'),fields,execute)).state,'correct')
 assert.throws(()=>translate('SELECT a, b c FROM table_a INTO TABLE @x.'),/섞지 마세요/)
 assert.throws(()=>translate('SELECT a FROM table_a WHERE a IN ( SELECT b FROM table_b ).'),/지원하지 않는 구문/)
})

test('같은 실행 결과도 ON의 필드 연결이나 보존 방향을 요구하는 문제에서는 부분 정답이다',async()=>{
 const q=get('Q087')
 const whereOnly='SELECT h~order_id, c~customer_name FROM zorder_h AS h INNER JOIN zcustomer AS c ON h~order_id = h~order_id AND c~customer_id = c~customer_id WHERE h~customer_id = c~customer_id INTO TABLE @DATA(gt_result).'
 assert.ok(equalGrid(await execute(q,whereOnly,true),await execute(q,q.solution as string,true)))
 assert.match((await grade(q,whereOnly,execute)).message,/거래처를 CUSTOMER_ID로 INNER JOIN/)
 const validOr=(q.sqlLesson!.modern).replace('ON h~customer_id = c~customer_id','ON ( h~customer_id = c~customer_id AND h~order_id IS NULL ) OR ( c~customer_id = h~customer_id AND h~order_id IS NOT NULL )')
 assert.equal((await grade(q,validOr,execute)).state,'correct')
 const booking=get('Q086')
 const alternate=booking.sqlLesson!.modern.replace('b~customid = c~id','( CUSTOMID ) = ID')
 assert.equal((await grade(booking,alternate,execute)).state,'correct')
 const reversed=get('Q089')
 assert.equal((await grade(reversed,reversed.sqlLesson!.classic.replace('LEFT OUTER JOIN','INNER JOIN'),execute)).state,'wrong')
})

test('실습 초기화는 모든 유형에서 초안을 없애고 힌트 이력과 완료 판정을 보존한다',()=>{
 const other=attempt(emptyEntry,{state:'correct',message:'ok'})
 for(const q of bank){
  const original={...emptyEntry,draft:q.solution,attempts:2,wrong:1,hints:2,revealed:true,assisted:true,revision:q.revision}
  const reset=resetPractice(original)
  const {draft,...history}=original
  assert.deepEqual(reset,{...history,hints:0,hintHistory:2},q.displayId)
 }
 const reset=resetPractice({...emptyEntry,revealed:true,draft:'answer',hints:2,attempts:1,wrong:1})
 const serialized=JSON.stringify({last:bank[0].id,entries:{[bank[0].id]:reset,[bank[1].id]:other}})
 const roundTrip=restore({getItem:()=>serialized}).entries
 const current=roundTrip[bank[0].id]
 assert.equal(current.draft,undefined)
 assert.equal(current.hints,0)
 assert.equal(current.hintHistory,2)
 assert.equal(current.attempts,1)
 assert.equal(current.wrong,1)
 assert.equal(learningStatus(attempt(current,{state:'correct',message:'ok'})),'정답 열람 후 해결')
 assert.equal(unlockHint(current,2).hintHistory,2)
 assert.equal(unlockHint(current,2).hints,1)
 assert.deepEqual(roundTrip[bank[1].id],other)
})

test('선택형으로 개편된 DDIC의 기존 완료·시도는 유지하고 옛 객체 초안만 비운다',()=>{
 for(const id of ['Q072','Q082','Q083']){
  const old={...emptyEntry,hints:1,attempts:3,wrong:1,solved:true,revealed:true,draft:{fields:[],settings:{},stage:'saved'}}
  const read=(entry:object)=>restore({getItem:()=>JSON.stringify({last:id,entries:{[id]:entry}})}).entries[id]
  const converted=read(old)
  assert.equal(converted.draft,undefined)
  assert.equal(converted.attempts,3)
  assert.equal(converted.revealed,true)
  assert.equal(learningStatus(converted),'직접 해결')
  assert.equal(read({...converted,draft:get(id).solution}).draft,get(id).solution)
 }
})

test('전체 선택형의 표시 문구와 저장 키가 일치하며 각 보기를 채점한다',async()=>{
 for(const q of bank.filter(q=>q.kind==='choice'||q.kind==='multi')){
  const options=q.options!
  const correct=new Set(q.kind==='multi'?q.solution as string[]:[q.solution as string])
  assert.equal(new Set(options).size,options.length,q.displayId)
  if(q.optionLabels){
   assert.deepEqual(Object.keys(q.optionLabels),options,q.displayId)
   const labels=Object.values(q.optionLabels)
   assert.equal(new Set(labels).size,options.length,q.displayId)
   assert.ok(labels.every(label=>label.trim().endsWith('.')),q.displayId)
  }
  for(const option of options){
   const earned=await grade(q,q.kind==='choice'?option:[option])
   assert.equal(earned.state,correct.has(option)?correct.size===1?'correct':'partial':'wrong',q.displayId+' '+option)
  }
  if(q.kind==='multi'){
   const incorrect=options.find(option=>!correct.has(option))!
   assert.equal((await grade(q,[...correct,incorrect])).state,'partial',q.displayId)
  }
 }
})

test('Q017의 기준 예약 행과 A·B·C는 동일한 순서로 제시되고 한 행만 비교한다',async()=>{
 const q=get('Q025')
 const {columns,rows,comparison}=q.optionTable!
 const stored=tables.SBOOK.rows
 const keyOf=(row:Row)=>columns.map(column=>row[column])
 assert.deepEqual(columns,primary('SBOOK'))
 assert.deepEqual(comparison?.values,keyOf(stored[0]))
 assert.ok(stored.slice(1).some(row=>JSON.stringify(keyOf(row))===JSON.stringify(rows[(q.solution as string[])[0]])))
 const differs=Object.keys(rows).filter(option=>JSON.stringify(rows[option])!==JSON.stringify(comparison?.values))
 assert.deepEqual(differs,q.solution)
 assert.equal((await grade(q,differs)).state,'correct')
})

test('Q088 문구 개정은 기존 답안과 완료를 보존하고 새 평가 Q004는 이전 응답을 보관한다',()=>{
 const legacy={...emptyEntry,draft:'DB의 미정 성적은 IS NULL, ABAP 정수의 초기 상태는 0',solved:true,attempts:2,revealed:true}
 const sales={...emptyEntry,draft:['거래처는 독립 원본','날짜는 주문 헤더','수량은 주문 품목','자재는 재사용 원본'],solved:true,attempts:1}
 const read=(entries:object)=>restore({getItem:()=>JSON.stringify({last:'Q096',entries})}).entries
 const restored=read({Q012:legacy,Q096:sales})
 assert.deepEqual(restored.Q096,sales)
 assert.deepEqual(Object.keys(get('Q096').optionLabels!),get('Q096').options)
 assert.equal(completed(restored.Q012),false)
 assert.deepEqual(restored.Q012.previous,legacy)
 const answer={...restored.Q012,draft:get('Q012').solution}
 assert.deepEqual(read({Q012:answer}).Q012,answer)
})

test('14개 카디널리티 문항은 두 역할을 지목하고 다른 모든 표기를 거부한다',async()=>{
 const questions=bank.filter(q=>q.chapter===5&&q.kind==='cardinality')
 assert.equal(questions.length,14)
 assert.deepEqual(new Set(questions.map(q=>q.solution)),new Set(cards))
 for(const q of questions){
  assert.ok(q.task.includes(q.cardinalityScope!.child)&&q.task.includes(q.cardinalityScope!.parent),q.displayId)
  for(const choice of cards) assert.equal((await grade(q,choice)).state,choice===q.solution?'correct':'wrong',q.displayId)
 }
})

test('Q069 DDIC 검사는 Check Field가 실제 매핑에 포함됐는지 확인한다',()=>{
 const answer=get('Q077').solution as Ddic
 assert.equal(checkDdic(answer),undefined)
 assert.match(checkDdic({...answer,settings:{...answer.settings,CheckField:'EMP_ID'}})??'',/Check Field EMP_ID/)
 assert.match(checkDdic({...answer,foreign:undefined})??'',/Check Field DEPT_ID/)
})

test('Q094 카드 설계에서 같은 제약의 중복 표기는 인정하고 중복 열과 더 강한 제약은 거부한다',async()=>{
 const q=get('Q102')
 for(const solution of [q.solution,...q.alternatives!] as Design[]){
  const a=structuredClone(solution)
  const card=a.entities.find(entity=>entity.name==='ZEMP_CARD')!
  const [constraint]=card.unique!
  card.unique!.push([...constraint].reverse(),['EMP_ID','CARD_NO','MANDT'])
  assert.equal((await grade(q,a)).state,'correct')
  card.unique!.push(['CARD_NO','CARD_NO'])
  assert.match((await grade(q,a)).message,/중복 없이/)
  card.unique!.pop()
  card.unique!.push(['CARD_NO'])
  assert.notEqual((await grade(q,a)).state,'correct')
 }
})
