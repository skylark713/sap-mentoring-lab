import init, { type SqlJsStatic, type QueryExecResult } from 'sql.js'
import { tables, type Row } from './models'
import type { Question } from './bank/schema'

export type Grid = QueryExecResult
export class SqlInputError extends Error {}
const supported = /^(?:'(?:(?:'')|[^'])*'|@?[A-Z_][A-Z0-9_]*|[0-9]+(?:\.[0-9]+)?|<=|>=|<>|!=|[~,.()=<>+*/-])$/i
const tokenPattern = /'(?:''|[^'])*'|@?[A-Za-z_][A-Za-z0-9_]*|[0-9]+(?:\.[0-9]+)?|<=|>=|<>|!=|[^\s]/g
const unsupported = /^(?:UNION|INTERSECT|EXCEPT|WITH|WINDOW|OVER|HAVING|LIMIT|OFFSET|CLIENT|CLIENTS|MANDT_OVERRIDE|FULL|NATURAL|CROSS|UP|BYPASSING|CONNECTION|FOR|PRAGMA|ATTACH)$/i
const word = /^[A-Z_][A-Z0-9_]*$/i
const target = /^INTO\s+TABLE\s+(?:@DATA\s*\(\s*[A-Z_][A-Z0-9_]*\s*\)|@?[A-Z_][A-Z0-9_]*)$/i

const sqlKeywords=/^(?:SELECT|FROM|AS|INNER|LEFT|RIGHT|OUTER|JOIN|ON|WHERE|IS|NULL|NOT|AND|OR|INTO|TABLE|ORDER|GROUP|BY|DISTINCT|ASC|DESC|ASCENDING|DESCENDING|COUNT|SUM|AVG|MIN|MAX|@DATA)$/i
type SqlToken={text:string;style?:'keyword'|'literal'|'number'|'comment'}
export function sqlLine(line:string):SqlToken[]{
 if(line.startsWith('*')) return [{text:line,style:'comment'}]
 return line.split(/('(?:''|[^'])*'|"[^\n]*|@?[A-Za-z_][A-Za-z0-9_]*|[0-9]+(?:\.[0-9]+)?)/g).map(text=>{
  if(text.startsWith('"')) return {text,style:'comment'}
  if(text.startsWith("'")) return {text,style:'literal'}
  if(sqlKeywords.test(text)) return {text,style:'keyword'}
  if(/^\d+(?:\.\d+)?$/.test(text)) return {text,style:'number'}
  return {text}
 })
}

function projection(tokens:string[]):string {
 const expressions:string[]=[]
 for(let i=0;i<tokens.length;){
  const start=i
  const name=tokens[i++]
  if(!word.test(name??'') && name!=='*') throw new SqlInputError('SELECT 뒤의 출력 필드를 확인하세요.')
  if(tokens[i]==='('){
   if(!/^(COUNT|SUM|AVG|MIN|MAX)$/i.test(name)) throw new SqlInputError('이 실습에서 지원하는 집계 함수는 COUNT, SUM, AVG, MIN, MAX입니다.')
   i++
   if(tokens[i]?.toUpperCase()==='DISTINCT') i++
   if(!word.test(tokens[i]??'') && tokens[i]!=='*') throw new SqlInputError('집계 대상 필드를 입력하세요.')
   i++
   if(tokens[i]==='~' || tokens[i]==='.') i+=2
   if(tokens[i++]!==')') throw new SqlInputError('이 실습에서는 집계 함수에 필드 하나를 사용하세요.')
  } else if(tokens[i]==='~'||tokens[i]==='.') i+=2
  if(tokens[i]?.toUpperCase()==='AS'){
   if(!word.test(tokens[i+1]??'')) throw new SqlInputError('AS 뒤에 별칭을 입력하세요.')
   i+=2
  }
  expressions.push(tokens.slice(start,i).join(' '))
  if(tokens[i]===',') {
   i++
   if(i===tokens.length) throw new SqlInputError('쉼표 뒤에 출력 필드를 입력하세요.')
  }
 }
 if(!expressions.length) throw new SqlInputError('SELECT 뒤에 출력 필드를 입력하세요.')
 return expressions.join(', ')
}

export function translate(input:string):string {
 if(input.length>4000) throw new SqlInputError('실습 쿼리는 4,000자까지 지원합니다.')
 const trimmed=input.split(/\r?\n/).map(line=>sqlLine(line).filter(token=>token.style!=='comment').map(token=>token.text).join('')).join('\n').trim()
 if(!trimmed.endsWith('.')) throw new SqlInputError('ABAP 문장은 마침표(.)로 끝나야 합니다.')
 let tokens:string[]=trimmed.slice(0,-1).match(tokenPattern)??[]
 if(tokens[0]?.toUpperCase()!=='SELECT') throw new SqlInputError('이 실습은 SELECT 문 한 개만 실행합니다.')
 if(tokens.some(t=>!supported.test(t)||unsupported.test(t)||/^sqlite_/i.test(t)) || tokens.filter(t=>/^SELECT$/i.test(t)).length!==1)
  throw new SqlInputError('이 실습에서 지원하지 않는 구문입니다. 중첩 SELECT, FULL JOIN, 명시적 클라이언트 변경 및 기타 확장 구문은 지원 범위 밖입니다.')
 if(tokens.filter(t=>/^JOIN$/i.test(t)).length>5) throw new SqlInputError('이 실습에서는 JOIN을 5개까지 지원합니다.')
 const into=tokens.findIndex(t=>/^INTO$/i.test(t))
 if(into!==-1){
  const candidate=tokens.slice(into)
  const inline=candidate[1]?.toUpperCase()==='TABLE' && candidate[2]?.toUpperCase()==='@DATA'
  const count=inline?6:3
  const fragment=candidate.slice(0,count).join(' ')
  if(!target.test(fragment))
   throw new SqlInputError('INTO TABLE 대상은 itab, @itab, @DATA(itab) 형식으로 입력하세요.')
  tokens=[...tokens.slice(0,into),...tokens.slice(into+count)]
 }
 if(tokens.some(t=>t.startsWith('@'))) throw new SqlInputError('이 실습에서는 INTO TABLE 대상 외의 호스트 변수 바인딩을 지원하지 않습니다.')
 const from=tokens.findIndex(t=>/^FROM$/i.test(t))
 if(from<0||!word.test(tokens[from+1]??'')) throw new SqlInputError('FROM 뒤에 테이블 이름을 입력하세요.')
 const distinct=tokens[1]?.toUpperCase()==='DISTINCT'
 const columns=projection(tokens.slice(distinct?2:1,from))
 const order=tokens.findIndex((t,i)=>/^ORDER$/i.test(t)&&/^BY$/i.test(tokens[i+1]??''))
 if(order!==-1) tokens=tokens.map((token,i)=>i>order+1?({ASCENDING:'ASC',DESCENDING:'DESC'}[token.toUpperCase()]??token):token)
 const query=(`SELECT ${distinct?'DISTINCT ':''}${columns} ${tokens.slice(from).join(' ')}`).replace(/'(?:''|[^'])*'|~/g,token=>token==='~'?'.':token)
 return query
}
export function equalGrid(left:Grid,right:Grid):boolean {
 const sorted=(grid:Grid)=>grid.values.map(row=>JSON.stringify(row)).sort()
 return left.columns.length===right.columns.length && JSON.stringify(sorted(left))===JSON.stringify(sorted(right))
}

export function makeSqlEngine(options?:Parameters<typeof init>[0]){
 const ready=init(options)
 return async (question:Question,answer:string,extra=false):Promise<Grid>=>{
  const query=translate(answer)
  const SQL:SqlJsStatic=await ready
  const db=new SQL.Database()
  try {
   for(const name of question.tables){
    const table=tables[name]
    db.run(`CREATE TABLE ${name} (${table.fields.map(f=>f.name+' '+(f.type==='INT4'?'INTEGER':'TEXT')).join(', ')})`)
    const rows:Row[]=extra?[...table.rows,...question.extraData[name]??[]]:table.rows
    const stmt=db.prepare(`INSERT INTO ${name} VALUES(${table.fields.map(()=>'?').join(',')})`)
    try {
     for(const row of rows){
      if(Object.hasOwn(row,'MANDT')&&row.MANDT!=='100') continue
      stmt.run(table.fields.map(f=>row[f.name]))
     }
    } finally { stmt.free() }
   }
   db.run('PRAGMA query_only = ON')
   const stmt=db.prepare(query)
   try {
    const columns=stmt.getColumnNames()
    const values:Grid['values']=[]
    while(stmt.step()) values.push(stmt.get())
    return {columns,values}
   } finally { stmt.free() }
  } catch(error) {
   const message=error instanceof Error?error.message:String(error)
   if(message.includes('no such column')) throw new SqlInputError('해당 필드가 없습니다. 테이블 별칭과 필드명을 확인하세요. ('+message+')')
   if(message.includes('no such table')) throw new SqlInputError('FROM 또는 JOIN에 이 문제의 사용 테이블을 입력하세요. ('+message+')')
   throw new SqlInputError('실습 엔진에서 실행하지 못했습니다. JOIN, ON, 괄호와 지원 범위를 확인하세요. ('+message+')')
  } finally { db.close() }
 }
}
export type SqlEngine = ReturnType<typeof makeSqlEngine>

export type GridDifference = {
 missing:Grid; extra:Grid; columnMismatch:boolean
 changed:{expected:Grid['values'][number];actual:Grid['values'][number];columns:number[]}[]
}
export function compareGrids(expected:Grid,actual:Grid):GridDifference{
 const excess=(left:Grid,right:Grid)=>{
  const remaining=new Map<string,number>()
  for(const row of right.values){
   const key=JSON.stringify(row)
   remaining.set(key,(remaining.get(key)??0)+1)
  }
  return left.values.filter(row=>{
   const key=JSON.stringify(row)
   const count=remaining.get(key)??0
   if(count===0) return true
   remaining.set(key,count-1)
   return false
  })
 }
 const missing=excess(expected,actual)
 const extra=excess(actual,expected)
 const columnMismatch=expected.columns.length!==actual.columns.length
 const changed:GridDifference['changed']=[]
 // Only align value changes when the leading value identifies exactly one original row on each side.
 if(!columnMismatch&&expected.columns.length>1){
  const sameFirst=(a:Grid['values'][number],b:Grid['values'][number])=>a[0]===b[0]
  for(let i=missing.length-1;i>=0;i--){
   const row=missing[i]
   if(row[0]==null||expected.values.filter(r=>sameFirst(r,row)).length!==1||actual.values.filter(r=>sameFirst(r,row)).length!==1) continue
   const match=extra.findIndex(r=>sameFirst(r,row))
   if(match<0) continue
   const other=extra[match]
   changed.unshift({expected:row,actual:other,columns:row.flatMap((cell,index)=>cell===other[index]?[]:[index])})
   missing.splice(i,1)
   extra.splice(match,1)
  }
 }
 return {missing:{columns:expected.columns,values:missing},extra:{columns:actual.columns,values:extra},changed,columnMismatch}
}
