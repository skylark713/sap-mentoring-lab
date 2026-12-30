import { fieldForm } from './abap/fieldForm'
import { abapForm, abapTokens } from './abap/syntax'
import { primary,tables,type Row } from './models'
import { cards,type Answer,type Design,type Ddic,type Question,type Relation } from './bank/schema'
import { joinRequirementsIssue } from './abapQuery'
import { compareGrids,equalGrid,SqlInputError,type Grid,type GridDifference,type SqlEngine } from './sql'
import { reasonsFor } from './learning/optionReview'

export type Grade = { state:'empty'|'partial'|'wrong'|'correct'|'unsupported'; message:string; grid?:Grid; delta?:GridDifference }
const result=(state:Grade['state'],message:string,grid?:Grid):Grade=>({state,message,grid})
const correct=(grid?:Grid)=>result('correct','업무 규칙과 채점 기준을 충족했습니다.',grid)
const stable=(value:unknown):unknown=>{
 if(Array.isArray(value)) return value.map(stable)
 if(value!==null&&typeof value==='object') return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,stable(v)]))
 return value
}
const json=(value:unknown)=>JSON.stringify(stable(value))
const bag=(values:unknown[])=>values.map(json).sort()
const sameSet=(a:unknown[],b:unknown[])=>json(bag(a))===json(bag(b))
const types=['CHAR','CLNT','NUMC','LANG','DATS','INT4']
const validName=(name:string)=>/^[A-Z][A-Z0-9_]*$/.test(name)

export function checkRows(name:string,rows:Row[],lookup:Record<string,Row[]>):string|undefined{
 const keys=primary(name)
 const seen=new Set<string>()
 for(const row of rows){
  if(keys.some(k=>row[k]==null || row[k]==='')) return '실습에서 식별 키의 필드를 빠짐없이 입력해야 합니다. 초기값의 허용 여부는 별도 업무 규칙입니다.'
  for(const f of tables[name].fields){
   const value=row[f.name]
   if(value==null) continue
   if(f.type==='INT4' && (typeof value!=='number'||!Number.isInteger(value)||value< -2147483648||value>2147483647)) return f.name+'에는 INT4 범위의 정수를 입력하세요.'
   if(typeof value==='string'&&(value.length>f.length||(['NUMC','CLNT','DATS'].includes(f.type)&&(!/^\d+$/.test(value)||value.length!==f.length)))) return f.name+'의 자료형과 길이를 확인하세요.'
  }
  const identifier=json(keys.map(k=>row[k]))
  if(seen.has(identifier)) return 'Primary Key가 중복되었습니다. '+keys.join(' + ')+' 조합을 확인하세요.'
  seen.add(identifier)
  for(const ref of tables[name].refs){
   const entries=Object.entries(ref.mapping)
   if(ref.optional && entries.some(([child])=>row[child]==null)) continue
   const found=(ref.parent===name?rows:lookup[ref.parent]??tables[ref.parent].rows).some(parent=>entries.every(([child,key])=>row[child]!=null&&row[child]===parent[key]))
   if(!found) return 'Check Table '+ref.parent+'에 해당 참조 값이 존재하지 않습니다. '+entries.map(([child,parent])=>child+' → '+parent).join(', ')
  }
 }
}
function relationIssue(rel:Relation,childFields:string[],parentKeys:string[]):string|undefined{
 if(!rel.child||!rel.parent||!cards.includes(rel.cardinality)) return 'FK 테이블과 체크 테이블, 카디널리티를 모두 입력하세요.'
 if(rel.checkField&&!Object.hasOwn(rel.mapping,rel.checkField)) return '선택한 Check Field가 매핑에 포함되어야 합니다.'
 const targets=Object.values(rel.mapping)
 if(!parentKeys.length||!sameSet(targets,parentKeys)||Object.keys(rel.mapping).some(key=>!childFields.includes(key))){
  const missing=parentKeys.filter(key=>!targets.includes(key))
  return 'Foreign Key Field Mapping을 확인하세요. '+(missing.length
   ?rel.parent+'에서 '+missing.join(', ')+'에 대응하는 FK 필드가 빠졌습니다.'
   :rel.parent+'의 키만 FK 필드와 각각 한 번씩 연결하세요.')
 }
}
function cardinalityFeedback(chosen:string,expected:string):string{
 const [from,to]=chosen.split(':')
 const [neededFrom,neededTo]=expected.split(':')
 if(from!==neededFrom&&to===neededTo) return '왼쪽 값이 맞지 않습니다. FK 행 한 건에서 참조가 비어 있어도 되는지 확인하세요.'
 if(from===neededFrom&&to!==neededTo){
  const min=(mark:string)=>mark==='1'||mark==='N'?1:0
  const max=(mark:string)=>mark==='1'||mark==='C'?1:Infinity
  const detail=min(to)===min(neededTo)?'최대 개수':max(to)===max(neededTo)?'최소 개수':'최소·최대 개수'
  return '오른쪽의 '+detail+'가 다릅니다. 체크 행 한 건에 연결될 FK 행의 허용 범위를 확인하세요.'
 }
 return '양쪽 방향을 확인하세요. 왼쪽은 FK 행 한 건, 오른쪽은 체크 행 한 건을 기준으로 셉니다.'
}
export function checkDdic(ddic:Ddic):string|undefined {
 const {fields,settings,foreign}=ddic
 if(!settings.Object) return '객체 종류를 선택하세요.'
 if(!fields.length) return '필드나 파라미터를 한 개 이상 추가하세요.'
 if(new Set(fields.map(f=>f.name)).size!==fields.length) return '필드명이 중복되었습니다.'
 if(fields.some(f=>!validName(f.name)||!types.includes(f.type)||!Number.isInteger(f.length)||f.length<1)) return '필드명, 자료형, 양의 정수 길이를 입력하세요.'
 const fixed:Record<string,number>={CLNT:3,LANG:1,DATS:8,INT4:10}
 if(fields.some(f=>fixed[f.type]&&fixed[f.type]!==f.length)) return 'CLNT, LANG, DATS, INT4의 실습용 고정 길이를 확인하세요.'
 if(settings.Object==='Transparent Table'){
  if(!fields[0].key||fields.some((f,i)=>f.key&&i>0&&!fields[i-1].key)) return '테이블의 Key Field는 선두에 연속으로 정의하세요.'
 } else if(fields.some(f=>f.key)) return '이 객체 실습에서는 DB 기본 키를 설정하지 않습니다.'
 if(settings.CheckField&&(!foreign||!Object.hasOwn(foreign.mapping,settings.CheckField)))
  return '입력 검사의 Check Field '+settings.CheckField+'을 Check Table의 대응 필드와 매핑하세요.'
 if(foreign){
  const problem=relationIssue(foreign,fields.map(f=>f.name),tables[foreign.parent]?primary(foreign.parent):[])
  if(problem) return problem
  for(const [source,target] of Object.entries(foreign.mapping)){
   const a=fields.find(f=>f.name===source)
   const b=tables[foreign.parent].fields.find(f=>f.name===target)
   if(a?.type!==b?.type||a?.length!==b?.length) return 'FK 대응 필드의 자료형과 길이를 일치시키세요.'
  }
 }
}
export function blank(q:Question):Answer {
 if(q.starter!==undefined) return structuredClone(q.starter)
 switch(q.kind){
  case 'key':case 'multi':case 'cell':return []
  case 'match':return {}
  case 'rows':return tables[q.focus!].rows.map(row=>({...row}))
  case 'fk':return {child:q.focus??'',parent:'',mapping:{},cardinality:''}
  case 'erd':return {entities:[],relations:[]}
  case 'ddic':return {fields:[],settings:{}}
  default:return ''
 }
}
export async function grade(q:Question,answer:Answer,execute?:SqlEngine):Promise<Grade>{
 if(json(answer)===json(blank(q))) return result('empty','답안을 입력하거나 실습 데이터를 수정하세요.')
 if(q.kind==='abap'){
  const field=q.id.startsWith('F')
  const tokens=abapTokens(String(answer),field)
  if(!tokens) return result('unsupported','이 실습의 구문 검증에서 처리할 수 없는 문자 또는 닫히지 않은 문자열이 있습니다.')
  if(!tokens.length) return result('empty','실행문을 입력하세요.')
  const normalize=field?fieldForm:abapForm
  const form=normalize(tokens)
  if([q.solution,...q.alternatives??[]].some(code=>normalize(abapTokens(String(code),field)!)===form)) return correct()
  if(tokens.at(-1)!=='.'||tokens.some((token,i)=>token==='.'&&tokens[i-1]==='.'))
   return result('wrong','ABAP 문장의 마침표를 확인하세요.')
  if(field) return result('wrong',q.error)
  const known=new Set([q.solution,q.wrong,...q.alternatives??[]].flatMap(code=>abapTokens(String(code))??[]))
  if(tokens.some(token=>/^[A-Z_]/.test(token)&&!known.has(token)))
   return result('unsupported','이 실습에서 확인할 수 없는 식별자 또는 구문이 있습니다. '+q.error)
  return result('wrong',q.error)
 }
 if(q.kind==='sql'){
  if(typeof answer!=='string'||!answer.trim()) return result('empty','SQL 코드를 입력하세요.')
  if(!execute) return result('wrong','실습 SQL 엔진을 초기화하지 못했습니다.')
  try {
   const actual=await execute(q,answer)
   const expected=await execute(q,q.solution as string)
   if(!equalGrid(actual,expected)) return {...result('wrong','실행 결과가 기대 결과와 다릅니다. '+q.error,actual),delta:compareGrids(expected,actual)}
   if(!equalGrid(await execute(q,answer,true),await execute(q,q.solution as string,true)))
    return result('partial','기본 데이터에서는 맞았습니다. 같은 키가 반복되거나 매치가 없는 경우에도 조건이 맞는지 점검하세요.',actual)
   const lesson=q.sqlLesson
   const issue=lesson&&joinRequirementsIssue(answer,lesson.rules,lesson.bindings)
   return issue?result('partial',issue,actual):correct(actual)
  } catch(error) {
   return result('wrong',error instanceof SqlInputError?error.message:'SQL 실행 엔진을 시작하지 못했습니다.')
  }
 }
 const mismatch=(partial=false,message=q.error)=>result(partial?'partial':'wrong',message)
 if(q.kind==='rows'){
  const name=q.focus!
  const rows=answer as Row[]
  const issue=checkRows(name,rows,{})
  if(issue) return mismatch(false,issue)
  const expected=q.solution as Row[]
  if(!sameSet(rows,expected)) return mismatch(rows.some(row=>expected.some(e=>json(row)===json(e))))
  const extraRows=[...rows,...q.extraData[name]??[]]
  const extraIssue=checkRows(name,extraRows,Object.fromEntries(Object.entries(tables).map(([name,t])=>[name,[...t.rows,...t.extra]])))
  return extraIssue?mismatch(true,extraIssue):correct()
 }
 if(q.kind==='key'||q.kind==='cell'||q.kind==='multi'){
  const values=answer as string[]
  const expected=q.solution as string[]
  if(q.kind==='key'){
   if(values.length<expected.length&&values.every(v=>expected.includes(v))) return mismatch(true,'복합 키의 일부가 빠졌습니다. 선택한 값이 같은 두 행을 더 구분할 방법을 찾아보세요.')
   const t=tables[q.focus!]
   const candidates=[...t.rows,...q.extraData[q.focus!]??[]].map(row=>json(values.map(key=>row[key])))
   if(new Set(candidates).size!==candidates.length) return mismatch(false,'선택한 키 값이 같은 행이 두 개 이상 있습니다. 업무에서 한 행을 고유하게 찾는 조합인지 확인하세요.')
  }
  if(sameSet(values,expected)) return correct()
  if(q.kind==='multi'){
   const missing=expected.some(v=>!values.includes(v))
   const extra=values.some(v=>!expected.includes(v))||new Set(values).size!==values.length
   const wrongChoice=values.find(v=>!expected.includes(v))
   const detail=(wrongChoice&&reasonsFor(q)[wrongChoice])||q.error
   if(!values.some(v=>expected.includes(v))) return mismatch(false,detail)
   return mismatch(true,(missing&&extra?'맞는 선택지가 일부 빠졌고 조건에 맞지 않는 항목도 포함했습니다.':
    missing?'조건을 만족하는 항목이 더 있습니다.':'조건을 만족하지 않는 항목도 선택했습니다.')+' '+detail)
  }
  return mismatch(values.some(v=>expected.includes(v)))
 }
 if(q.kind==='match'){
  const expected=q.solution as Record<string,string>
  return json(answer)===json(expected)?correct():mismatch(Object.entries(answer).some(([k,v])=>expected[k]===v))
 }
 if(q.kind==='fk'){
  const a=answer as Relation
  const e=q.solution as Relation
  if(a.parent&&a.parent!==e.parent) return mismatch(false,a.child+'에서 참조할 값의 등록 여부를 '+a.parent+'에서 확인할 수 있는지 살펴보세요.')
  const issue=relationIssue(a,tables[a.child]?.fields.map(f=>f.name)??[],tables[a.parent]?primary(a.parent):[])
  if(issue) return mismatch(Boolean(a.parent),issue)
  if(a.cardinality!==e.cardinality) return mismatch(true,cardinalityFeedback(a.cardinality,e.cardinality))
  return json(a)===json(e)?correct():mismatch(true,q.error)
 }
 if(q.kind==='erd'){
  const a=answer as Design
  const candidates=[q.solution,...q.alternatives??[]] as Design[]
  if(a.entities.some(e=>!e.keys.length||new Set(e.keys).size!==e.keys.length||e.keys.some(k=>!e.fields.includes(k))))
   return mismatch(true,'각 테이블의 기본 키는 추가한 필드에서 구별되는 최소 조합으로 선택하세요.')
  if(a.entities.some(e=>e.unique?.some(group=>!group.length||new Set(group).size!==group.length||group.some(f=>!e.fields.includes(f)))))
   return mismatch(true,'UNIQUE에는 같은 테이블에 있는 필드를 중복 없이 선택하세요.')
  for(const [name,required] of Object.entries(q.requiredUnique??{})){
   const entity=a.entities.find(e=>e.name===name)
   if(!entity) continue
   const declared=[entity.keys,...entity.unique??[]]
   const missing=required.find(fields=>!declared.some(group=>sameSet(fields,group)))
   if(missing) return mismatch(true,`고유성 제약 누락: ${name}의 ${missing.join(' + ')}를 PK 또는 UNIQUE로 보장하세요.`)
  }
  const valid=a.relations.every(r=>!relationIssue(r,a.entities.find(t=>t.name===r.child)?.fields??[],a.entities.find(t=>t.name===r.parent)?.keys??[]))
  if(!valid) return mismatch(true,'관계가 가리키는 테이블과 원본 키 매핑을 확인하세요.')
  const entities=(items:Design['entities'])=>items.map(t=>{
   // A UNIQUE superset of a declared key adds no restriction.
   const groups=[...new Map(t.unique?.map(group=>[json(bag(group)),group])).values()]
   const unique=groups.filter(group=>!t.keys.every(k=>group.includes(k))&&
    !groups.some(other=>other.length<group.length&&other.every(field=>group.includes(field))))
   return {...t,fields:bag(t.fields),keys:bag(t.keys),unique:bag(unique.map(bag))}
  })
  if(candidates.some(e=>sameSet(entities(a.entities),entities(e.entities))&&sameSet(a.relations,e.relations))) return correct()
  const sameRelation=(a:Relation,b:Relation)=>a.child===b.child&&a.parent===b.parent&&json(a.mapping)===json(b.mapping)
  if(a.relations.some(r=>candidates[0].relations.some(expected=>sameRelation(expected,r)&&expected.cardinality!==r.cardinality)))
   return mismatch(true,'카디널리티가 업무 조건과 다릅니다. 두 방향에서 0건을 허용하는지와 최대 개수를 확인하세요.')
  return mismatch(a.entities.some(t=>candidates[0].entities.some(p=>p.name===t.name)))
 }
 if(q.kind==='cardinality') return answer===q.solution?correct():mismatch(false,cardinalityFeedback(answer as string,q.solution as string))
 if(q.kind==='ddic'){
  const a=answer as Ddic
  const e=q.solution as Ddic
  const issue=checkDdic(a)
  if(issue) return mismatch(a.fields.length>0,issue)
  if(a.stage!=='active') return mismatch(true,'설정 검사 및 활성화를 실행한 뒤 채점하세요.')
  const fields=a.fields.map(f=>({...f,name:f.name.trim().toUpperCase(),element:f.element.trim().toUpperCase()}))
  const differentSettings=Object.keys(e.settings).filter(key=>a.settings[key]!==e.settings[key])
  if(differentSettings.length) return mismatch(true,'업무 조건과 맞지 않거나 누락된 설정: '+differentSettings.join(', '))
  if(json(fields)!==json(e.fields)) return mismatch(true,'필드의 순서, 식별 키, 데이터 요소, 타입과 길이를 다시 확인하세요.')
  return json({...a,fields})===json(e)?correct():mismatch(true,'체크 테이블과 외래 키 설정을 다시 확인하세요.')
 }
 return answer===q.solution?correct():mismatch(false,(q.kind==='choice'&&reasonsFor(q)[String(answer)])||q.error)
}
