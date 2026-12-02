import init, { type SqlJsStatic, type QueryExecResult } from 'sql.js'
import { tables, type Row } from './models'
import type { Question } from './bank/schema'
import { SqlInputError,translate } from './abapQuery'

export type Grid = QueryExecResult
export { SqlInputError,sqlLine,translate } from './abapQuery'

export function equalGrid(left:Grid,right:Grid):boolean {
 const sorted=(grid:Grid)=>grid.values.map(row=>JSON.stringify(row)).sort()
 return left.columns.length===right.columns.length && JSON.stringify(sorted(left))===JSON.stringify(sorted(right))
}

export function makeSqlEngine(options?:Parameters<typeof init>[0]){
 const ready=init(options)
 return async (question:Question,answer:string,extra=false):Promise<Grid>=>{
  const query=translate(answer,question.sqlLesson?.bindings)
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
