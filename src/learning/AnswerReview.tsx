import { ArrowRight } from 'lucide-react'
import type { Ddic,Design,Question,Relation } from '../bank/schema'
import { DataGrid,optionLabel,SqlGrid } from '../editors'
import { tables,type Row } from '../models'
import type { Grid } from '../sql'
import { conceptFor } from './chapters'
import { walkthroughs } from './walkthroughs'
import { reasonsFor } from './optionReview'
import { DesignDiagram } from '../DesignDiagram'
import { CodeBlock, SqlAnswer } from './SqlAnswer'

const limits:Record<string,string>={'1':'정확히 1개',C:'0 또는 1개',N:'1개 이상',CN:'0개 이상'}
function Relationship({value,child='FK 테이블',parent='체크 테이블'}:{value:string;child?:string;parent?:string}){
 const [left,right]=value.split(':')
 return <figure className="relationship-diagram">
  <div className="relationship-flow"><b>{child}</b><ArrowRight size={16}/><strong>{value}</strong><ArrowRight size={16}/><b>{parent}</b></div>
  <figcaption><span>{child} 한 행당 → {parent} {limits[left]}</span><span>{parent} 한 행당 → {child} {limits[right]}</span></figcaption>
 </figure>
}
function RelationView({r}:{r:Relation}){
 return <><Relationship child={r.child} parent={r.parent} value={r.cardinality}/>
  <DataGrid columns={[r.child+' · FK 필드',r.parent+' · 참조 필드']} rows={Object.entries(r.mapping)}/>
  {r.checkField&&<p><b>Check Field</b> {r.child}.{r.checkField}</p>}</>
}
function Solution({q}:{q:Question}){
 const answer=q.solution
 if(q.optionTable){
  const selected=Array.isArray(answer)?answer as string[]:[String(answer)]
  const {comparison,columns,rows}=q.optionTable
  return <DataGrid columns={['선택',...columns]} rows={[
   ...comparison?[[comparison.label,...comparison.values]]:[],
   ...selected.map(option=>[optionLabel(q,option),...rows[option]]),
  ]}/>
 }
 switch(q.kind){
  case 'choice':return <p>{optionLabel(q,answer as string)}</p>
  case 'multi':return <ul>{(answer as string[]).map(option=><li key={option}>{optionLabel(q,option)}</li>)}</ul>
  case 'rows':{
   const fields=tables[q.focus!].fields.map(f=>f.name)
   return <DataGrid columns={fields} rows={(answer as Row[]).map(r=>fields.map(f=>r[f]))}/>
  }
  case 'cardinality':return <Relationship value={answer as string} {...q.cardinalityScope}/>
  case 'fk':return <RelationView r={answer as Relation}/>
  case 'erd':{
   const design=answer as Design
   return <>{[design,...q.alternatives as Design[]??[]].map((example,index)=><section key={index}>
    {index>0&&<h3>동등 설계 {index}</h3>}
    <DesignDiagram design={example}/>
   </section>)}</>
  }
  case 'ddic':{
   const dd=answer as Ddic
   return <><DataGrid columns={['필드','Key','Data Element','자료형','길이']} rows={dd.fields.map(f=>[f.name,f.key?'✓':'',f.element,f.type,f.length])}/>
   <dl>{Object.entries(dd.settings).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{dd.foreign&&<RelationView r={dd.foreign}/>}</>
  }
  case 'match':return <dl>{Object.entries(answer).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  case 'cell':return <p>{(answer as string[]).map(cell=>{const [row,field]=cell.split(':');return `${Number(row)+1}행 ${field} · ${tables[q.tables[0]].rows[Number(row)][field]}`}).join(', ')}</p>
  default:return <p>{Array.isArray(answer)?answer.join(' · '):String(answer)}</p>
 }
}
function OptionAnalysis({q}:{q:Question}){
 const correct=new Set(Array.isArray(q.solution)?q.solution as string[]:[String(q.solution)])
 const reasons=reasonsFor(q)
 const rows=(q.options??[]).map(option=>({
  option,status:correct.has(option)?'정답':'오답',reason:reasons[option],
 }))
 if(q.optionTable){
  return <DataGrid columns={['선택',...q.optionTable.columns,'판정','이유']} rows={rows.map(({option,status,reason})=>[
   optionLabel(q,option),...q.optionTable!.rows[option],status,reason,
  ])}/>
 }
 return <ul className="option-analysis">{rows.map(({option,status,reason})=><li key={option}>
  <div><strong className="option-verdict">{status}</strong> · <b>{optionLabel(q,option)}</b></div>
  <p>{reason}</p>
 </li>)}</ul>
}
function ExplanationText({text}:{text:string}){
 const sentences=text.split(/(?<=[.!?])\s+(?=[가-힣A-Za-z0-9])/u)
 if(sentences.length<2||text.length<140) return <p>{text}</p>
 const split=Math.ceil(sentences.length/2)
 return <><p>{sentences.slice(0,split).join(' ')}</p><p>{sentences.slice(split).join(' ')}</p></>
}
export function AnswerReview({q,expected}:{q:Question;expected?:Grid}){
 const lesson=q.sqlLesson
 if(q.kind==='sql'&&lesson) return <div className="modal-content answer-reasoning">
  <h3>{q.displayId} · {q.title}</h3>
  <section aria-label="정답 코드"><h3>정답 코드</h3><SqlAnswer lesson={lesson}/></section>
  <section><h3>기본 개념</h3><p>{lesson.concept}</p></section>
  <section aria-label="풀이 설명"><h3>문제 해결 과정</h3><ExplanationText text={q.explanation}/></section>
  <section><h3>주요 코드 해설</h3>
   <div className="table-scroll"><table className="code-notes"><thead><tr><th scope="col">코드 (구문법)</th><th scope="col">역할</th></tr></thead>
    <tbody>{lesson.codeNotes.map(([code,role])=><tr key={code}><th scope="row"><code>{code}</code></th><td>{role}</td></tr>)}</tbody></table></div>
  </section>
  {expected&&<section><h3>기본 데이터의 실행 결과</h3><SqlGrid grid={expected}/></section>}
  <p className="answer-takeaway"><b>핵심 정리</b> {lesson.takeaway}</p>
  <a href={q.resource} target="_blank" rel="noreferrer">SAP 학습자료 열기 ↗</a>
 </div>
 if(q.curriculum) return <div className="modal-content answer-reasoning">
  <h3>{q.displayId} · {q.title}</h3>
  <section aria-label="정답"><h3>정답</h3>{q.kind==='abap'
   ?<><CodeBlock text={String(q.solution)} label="ABAP 예제 답안" plain/>{q.alternatives?.map(code=><details key={String(code)}><summary>대체 풀이</summary><CodeBlock text={String(code)} label="ABAP 대체 답안" plain/></details>)}</>
   :<Solution q={q}/>}</section>
  <section aria-label="풀이 설명"><h3>문제 해결 과정</h3><ExplanationText text={q.explanation}/></section>
  <section><h3>자주 하는 실수</h3><p>{q.error}</p></section>
  <a href={q.resource} target="_blank" rel="noreferrer">SAP 학습자료 열기 ↗</a>
 </div>
 const concept=conceptFor(q)
 const options=q.kind==='choice'||q.kind==='multi'
 return <div className="modal-content answer-reasoning">
  <h3>{q.displayId} · {q.title}</h3>
  <section aria-label="정답"><h3>정답</h3><Solution q={q}/></section>
  <details className="review-concept"><summary>기초 개념 · {concept.title}</summary>
   <p>{concept.definition}</p>
   <figure><figcaption>{concept.example.caption}</figcaption><DataGrid columns={concept.example.columns} rows={concept.example.rows} stick/></figure>
   <p>{concept.compare}</p>
  </details>
  <section aria-label="풀이 설명"><h3>왜 이 답이 맞을까요?</h3><ExplanationText text={q.explanation}/>
   {(q.kind==='key'||q.kind==='fk')&&<details className="review-concept"><summary>샘플 데이터로 따라가기</summary><p>{walkthroughs[q.id]}</p></details>}
  </section>
  {options?<section><h3>선택지 분석</h3><OptionAnalysis q={q}/></section>:
   <section><h3>자주 하는 실수</h3><p>{q.error}</p></section>}
  {q.kind==='sql'&&expected&&<section><h3>기본 데이터의 실행 결과</h3><SqlGrid grid={expected}/></section>}
  <p className="answer-takeaway"><b>핵심 정리</b> · {concept.takeaway}</p>
  <a href={q.resource} target="_blank" rel="noreferrer">SAP 학습자료 열기 ↗</a>
 </div>
}
