import type { SqlJoinRule } from './bank/schema'
import { tables } from './models'

export class SqlInputError extends Error {}
const sqlKeywords=/^(?:SELECT|FROM|AS|INNER|LEFT|RIGHT|OUTER|JOIN|ON|WHERE|IS|NULL|NOT|AND|OR|INTO|TABLE|ORDER|GROUP|BY|HAVING|FIELDS|DISTINCT|ASC|DESC|ASCENDING|DESCENDING|COUNT|SUM|AVG|MIN|MAX|@DATA)$/i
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

const word=/^[a-z_][a-z0-9_]*$/i
const hostWord=/^@?(?:sy-[a-z_][a-z0-9_]*|[a-z_][a-z0-9_]*)$/i
const literal=/^(?:'(?:''|[^'])*'|[0-9]+(?:\.[0-9]+)?)$/
const punctuation=/^(?:<=|>=|<>|[~,()=<>+*/-])$/
const tokenPattern=/'(?:''|[^'])*'|@?sy-[a-z_][a-z0-9_]*|@?[a-z_][a-z0-9_]*|[0-9]+(?:\.[0-9]+)?|<=|>=|<>|!=|[^\s]/gi
const unsupported=/^(?:UNION|INTERSECT|EXCEPT|WITH|WINDOW|OVER|LIMIT|OFFSET|CLIENT|CLIENTS|SPECIFIED|FULL|NATURAL|CROSS|UP|BYPASSING|CONNECTION|FOR|PRAGMA|ATTACH|sqlite_.*)$/i
const clauses=new Set(['WHERE','GROUP','HAVING','ORDER'])
const upper=(word?:string)=>word?.toUpperCase()??''
const qualified=(tokens:string[],i:number)=>tokens[i+1]==='~'
const fail=(message:string):never=>{throw new SqlInputError(message)}
const comparisons:Record<string,string>={EQ:'=',NE:'<>',LT:'<',LE:'<=',GT:'>',GE:'>='}
function owner(field:string,aliases:Map<string,string>){
 const candidates=[...aliases].filter(([,table])=>tables[table]?.fields.some(entry=>entry.name===upper(field)))
 return candidates.length===1?candidates[0][0]:undefined
}
function comparisonOperator(token:string,i:number,expression:string[]){
 if(qualified(expression,i)||qualified(expression,i-2)) return token
 const left=expression[i-1]??''
 const right=expression[i+1]??''
 const operand=(part:string)=>word.test(part)||hostWord.test(part)||literal.test(part)
 return (operand(left)||left===')')&&(operand(right)||right==='(')
  ?comparisons[upper(token)]??token:token
}

function topLevel(tokens:string[]):number[]{
 const positions:number[]=[]
 let depth=0
 for(const [i,token] of tokens.entries()){
  if(depth===0) positions.push(i)
  if(token==='(') depth++
  if(token===')'&&--depth<0) fail('괄호의 짝을 확인하세요.')
 }
 if(depth!==0) fail('괄호의 짝을 확인하세요.')
 return positions
}
function list(tokens:string[],mode:'SELECT'|'GROUP BY'|'ORDER BY'){
 const items:string[]=[]
 let separators=0
 let i=0
 while(i<tokens.length){
  const start=i
  const name=tokens[i++]
  if(!word.test(name)&&!(mode==='SELECT'&&name==='*')) fail(mode+'의 필드 목록을 확인하세요.')
  if(mode==='SELECT'&&tokens[i]==='('){
   if(!/^(COUNT|SUM|AVG|MIN|MAX)$/i.test(name)) fail('이 실습에서 지원하는 집계 함수는 COUNT, SUM, AVG, MIN, MAX입니다.')
   i++
   if(upper(tokens[i])==='DISTINCT') i++
   if(!word.test(tokens[i]??'')&&tokens[i]!=='*') fail('집계 대상 필드를 입력하세요.')
   if(qualified(tokens,i)){
    if(!word.test(tokens[i+2]??'')) fail('별칭 뒤의 필드명을 확인하세요.')
    i+=2
   }
   i++
   if(tokens[i++]!==')') fail('이 실습에서는 집계 함수에 필드 하나를 사용하세요.')
  } else if(qualified(tokens,start)){
   if(!word.test(tokens[i+1]??'')&&!(mode==='SELECT'&&tokens[i+1]==='*')) fail('별칭 뒤의 필드명을 확인하세요.')
   i+=2
  }
  if(mode==='SELECT'&&upper(tokens[i])==='AS'){
   if(!word.test(tokens[i+1]??'')) fail('AS 뒤에 별칭을 입력하세요.')
   i+=2
  }
  if(mode==='ORDER BY'&&/^(ASCENDING|DESCENDING|ASC|DESC)$/i.test(tokens[i]??'')) i++
  items.push(tokens.slice(start,i).map(t=>mode==='ORDER BY'?({ASCENDING:'ASC',DESCENDING:'DESC'}[upper(t)]??t):t).join(' '))
  if(tokens[i]===','){
   separators++
   if(++i===tokens.length) fail('쉼표 뒤에 필드를 입력하세요.')
  }
 }
 if(!items.length) fail(mode+' 뒤의 필드를 입력하세요.')
 if(separators&&separators!==items.length-1) fail('같은 '+mode+' 목록에서 공백 구분과 쉼표 구분을 섞지 마세요.')
 return {sql:items.join(', '),count:items.length,comma:separators>0}
}
function sourceRelations(tokens:string[]){
 const parseSource=(start:number)=>{
  const table=upper(tokens[start])
  if(!word.test(table)) fail('FROM 또는 JOIN 뒤의 테이블 이름을 확인하세요.')
  const hasAlias=upper(tokens[start+1])==='AS'
  const alias=hasAlias?upper(tokens[start+2]):table
  if(!word.test(alias)) fail('AS 뒤의 테이블 별칭을 확인하세요.')
  return {table,alias,end:start+(hasAlias?3:1)}
 }
 const first=parseSource(1)
 const aliases=new Map([[first.alias,first.table]])
 const joins:{right:string;type:'INNER'|'LEFT'|'RIGHT';on:string[];visible:Map<string,string>}[]=[]
 const joinStarts=topLevel(tokens).filter(i=>upper(tokens[i])==='JOIN').map(i=>{
  const preceding=upper(tokens[i-1])==='OUTER'?i-2:i-1
  const explicit=upper(tokens[preceding])
  const type=explicit==='LEFT'||explicit==='RIGHT'?explicit:'INNER'
  return {i,start:/^(LEFT|RIGHT|INNER)$/.test(explicit)?preceding:i,type} as const
 })
 if(first.end!==(joinStarts[0]?.start??tokens.length)) fail('이 실습은 일반 테이블 이름과 AS 별칭으로 FROM을 구성합니다.')
 for(const [j,join] of joinStarts.entries()){
  const right=parseSource(join.i+1)
  if(aliases.has(right.alias)) fail('각 테이블 별칭은 한 번만 사용하세요.')
  aliases.set(right.alias,right.table)
  if(upper(tokens[right.end])!=='ON') fail('JOIN 조건을 ON 뒤에 작성하세요.')
  const start=right.end+1
  const on=tokens.slice(start,joinStarts[j+1]?.start).map(comparisonOperator)
  if(!on.length) fail('ON 뒤에 연결 조건을 작성하세요.')
  if(on.some((token,i)=>qualified(on,i)&&!aliases.has(upper(token)))) fail('ON에서는 현재 JOIN까지 선언한 테이블 별칭을 사용하세요.')
  tokens.splice(start,on.length,...on)
  joins.push({right:right.alias,type:join.type,on,visible:new Map(aliases)})
 }
 return {aliases,joins}
}

function readTarget(tokens:string[]){
 const into=topLevel(tokens).filter(i=>upper(tokens[i])==='INTO')
 if(into.length>1) fail('INTO TABLE은 한 번만 지정하세요.')
 if(!into.length) return {tokens,escaped:false,withTarget:false,late:false}
 const i=into[0]
 const from=tokens.findIndex(t=>upper(t)==='FROM')
 const inline=upper(tokens[i+2])==='@DATA'&&tokens[i+3]==='('
 const end=i+(inline?6:3)
 const variable=tokens[i+2]??''
 const valid=inline
  ?word.test(tokens[i+4]??'')&&tokens[i+5]===')'
  :/^@?[a-z_][a-z0-9_]*$/i.test(variable)
 if(upper(tokens[i+1])!=='TABLE'||!valid) fail('INTO TABLE 뒤에 itab, @itab 또는 @DATA(itab)를 지정하세요.')
 const tail=topLevel(tokens).find(j=>j>from&&clauses.has(upper(tokens[j])))
 const late=tail!==undefined&&i>tail
 const validPosition=i<from?end===from:late?end===tokens.length:end===(tail??tokens.length)
 if(!validPosition) fail('INTO TABLE을 FROM 앞, FROM·JOIN 뒤의 조건 앞, 또는 문장 끝에 배치하세요.')
 return {tokens:[...tokens.slice(0,i),...tokens.slice(end)],escaped:variable.startsWith('@'),withTarget:true,late}
}

type Bindings=Record<string,string|number>
const quoted=(value:string|number)=>typeof value==='number'?String(value):"'"+value.replaceAll("'","''")+"'"
export function readAbapQuery(input:string,bindings:Bindings={}){
 if(input.length>4000) fail('실습 쿼리는 4,000자까지 지원합니다.')
 const trimmed=input.split(/\r?\n/).map(line=>sqlLine(line).filter(token=>token.style!=='comment').map(token=>token.text).join('')).join('\n').trim()
 if(!trimmed.endsWith('.')) fail('ABAP 문장은 마침표(.)로 끝나야 합니다.')
 const statement=trimmed.slice(0,-1).match(tokenPattern)??[]
 if(upper(statement[0])!=='SELECT') fail('이 실습은 SELECT 문 한 개만 실행합니다. 별도로 제시한 선언은 SAP에서 먼저 실행합니다.')
 if(statement.some(t=>!(hostWord.test(t)||literal.test(t)||punctuation.test(t))||unsupported.test(t))||statement.filter(t=>upper(t)==='SELECT').length!==1)
  fail('이 실습에서 지원하지 않는 구문입니다. 중첩 SELECT, FULL JOIN, 명시적 클라이언트 변경 및 기타 확장 구문은 지원 범위 밖입니다.')
 if(statement.filter(t=>upper(t)==='JOIN').length>5) fail('이 실습에서는 JOIN을 5개까지 지원합니다.')
 const target=readTarget(statement)
 const parts=target.tokens
 const top=topLevel(parts)
 const from=top.find(i=>upper(parts[i])==='FROM')??-1
 if(from<0) fail('FROM 뒤에 테이블 이름을 입력하세요.')
 const fields=top.find(i=>upper(parts[i])==='FIELDS')??-1
 const tail=top.find(i=>i>from&&clauses.has(upper(parts[i])))??parts.length
 if(fields>=0&&(from!==1||fields<=from||fields>=tail)) fail('FIELDS를 사용하려면 SELECT FROM … FIELDS … 형태를 사용하세요.')
 const begin=fields>=0?fields+1:1
 const distinct=upper(parts[begin])==='DISTINCT'
 const selected=list(parts.slice(begin+Number(distinct),fields>=0?tail:from),'SELECT')
 const source=parts.slice(from,fields>=0?fields:tail)
 let escaped=false
 let bare=false
 const bind=(token:string,i:number,all:string[])=>{
  const name=token.replace(/^@/,'').toLowerCase()
  if(token.startsWith('@')&&!Object.hasOwn(bindings,name))
   fail(token+'의 값은 이 실습에 제공되지 않습니다. 과제에 주어진 변수나 리터럴을 사용하세요.')
  if(qualified(all,i)||qualified(all,i-2)) return token
  if(!Object.hasOwn(bindings,name)) return token
  if(token.startsWith('@')) escaped=true
  else bare=true
  return quoted(bindings[name])
 }
 const sourceBound=source.map(bind)
 const relations=sourceRelations(sourceBound)
 const whereIndex=top.find(i=>i>=tail&&upper(parts[i])==='WHERE')
 const beforeTail=parts.slice(tail)
 const tailPositions=topLevel(beforeTail).filter(i=>clauses.has(upper(beforeTail[i])))
 const grouped=tailPositions.flatMap((i,j)=>{
  const clause=upper(beforeTail[i])
  if(clause!=='GROUP'&&clause!=='ORDER') return []
  if(upper(beforeTail[i+1])!=='BY') fail(clause+' 뒤에 BY와 필드를 입력하세요.')
  return [{start:i,end:tailPositions[j+1]??beforeTail.length,clause,list:list(beforeTail.slice(i+2,tailPositions[j+1]),clause==='GROUP'?'GROUP BY':'ORDER BY')}]
 })
 // Strict syntax is selected by features, including escaped targets and final-position INTO.
 const where=whereIndex===undefined?[]:parts.slice(whereIndex+1,top.find(i=>i>whereIndex&&clauses.has(upper(parts[i]))))
 const historicWhere=relations.joins.some(join=>join.type==='LEFT'&&where.some((token,i)=>
  qualified(where,i)?upper(token)===join.right:word.test(token)&&!qualified(where,i-2)&&owner(token,relations.aliases)===join.right))
 const requiresExtendedProjection=/~\s*\*|\bCOUNT\s*\(\s*(?!DISTINCT\b)[a-z_]/i.test(selected.sql)||
  /\bCOUNT\s*\(\s*(?!DISTINCT\b)[a-z_]/i.test(beforeTail.join(' '))
 const strict=target.escaped||target.late||escaped||selected.comma||grouped.some(x=>x.list.comma)||fields>=0||requiresExtendedProjection||
  relations.joins.some(j=>j.type==='RIGHT'||requiresNewOn(j.on))||historicWhere
 const tailBound=beforeTail.map(bind)
 if(strict||escaped){
  if((target.withTarget&&!target.escaped)||bare)
   fail('이 구문 조합은 엄격한 ABAP SQL 표기가 필요합니다. 결과 대상과 호스트 변수에 @를 붙이세요.')
  if([selected,...grouped.map(x=>x.list)].some(item=>item.count>1&&!item.comma))
   fail('이 구문 조합은 엄격한 ABAP SQL 표기가 필요합니다. SELECT, GROUP BY, ORDER BY의 여러 필드는 쉼표로 구분하세요.')
 }
 const additions=tailBound.map(comparisonOperator)
 for(const range of [...grouped].reverse()) additions.splice(range.start+2,range.end-range.start-2,range.list.sql)
 const query=(`SELECT ${distinct?'DISTINCT ':''}${selected.sql} ${sourceBound.join(' ')} ${additions.join(' ')}`).trim()
  .replace(/'(?:''|[^'])*'|~/g,token=>token==='~'?'.':token)
 return {query,...relations}
}
function requiresNewOn(on:string[]){
 return on.some((token,i)=>/^(?:=|<>|!=|<|<=|>|>=)$/.test(token)&&literal.test(on[i+1]??''))||
  on.some(token=>/^(?:OR|NOT|LIKE|IN)$/i.test(token))
}
export function translate(input:string,bindings?:Bindings):string{
 return readAbapQuery(input,bindings).query
}

function assuredEqualities(input:string[],visible:Map<string,string>):string[]{
 const positions=topLevel(input)
 if(input[0]==='('&&positions.length===1&&input.at(-1)===')') return assuredEqualities(input.slice(1,-1),visible)
 const split=(keyword:string)=>{
  const offsets=positions.filter(i=>upper(input[i])===keyword)
  return offsets.length>0?[-1,...offsets].map((left,i)=>input.slice(left+1,offsets[i])):undefined
 }
 const or=split('OR')
 if(or){
  const branches=or.map(branch=>assuredEqualities(branch,visible))
  return branches[0].filter(predicate=>branches.every(branch=>branch.includes(predicate)))
 }
 const and=split('AND')
 if(and) return and.flatMap(branch=>assuredEqualities(branch,visible))
 const positionsOfEqual=positions.filter(i=>input[i]==='=')
 if(positionsOfEqual.length!==1) return []
 const at=positionsOfEqual[0]
 const value=(atom:string[])=>{
  if(atom[0]==='('&&topLevel(atom).length===1&&atom.at(-1)===')') return value(atom.slice(1,-1))
  if(atom.length===1&&literal.test(atom[0])) return atom[0]
  if(atom.length===1&&word.test(atom[0])){
   const alias=owner(atom[0],visible)
   return alias?alias+'~'+upper(atom[0]):undefined
  }
  if(atom.length===3&&qualified(atom,0)&&word.test(atom[0])&&word.test(atom[2])) return upper(atom[0])+'~'+upper(atom[2])
 }
 const a=value(input.slice(0,at))
 const b=value(input.slice(at+1))
 return a!==undefined&&b!==undefined?[equality(a,b)]:[]
}
const equality=(a:string,b:string)=>JSON.stringify([a,b].sort())
export function joinRequirementsIssue(input:string,rules:SqlJoinRule[],bindings?:Bindings):string|undefined{
 const {aliases,joins}=readAbapQuery(input,bindings)
 for(const rule of rules){
  const from=[...aliases].filter(([,table])=>table===rule.from).map(([alias])=>alias)
  const to=[...aliases].filter(([,table])=>table===rule.to).map(([alias])=>alias)
  const passes=from.some(a=>to.some(b=>joins.some(join=>{
   if(join.right!==a&&join.right!==b) return false
   const type=rule.kind==='inner'?'INNER':join.right===a?'RIGHT':'LEFT'
   if(join.type!==type) return false
   const predicates=assuredEqualities(join.on,join.visible)
   return rule.keys.every(([left,right])=>predicates.includes(equality(a+'~'+left,b+'~'+right)))&&
    (!rule.filter||predicates.includes(equality(b+'~'+rule.filter.field,quoted(rule.filter.value))))
  })))
  if(!passes) return rule.feedback
 }
}
