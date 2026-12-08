import { useId,useState,type KeyboardEvent } from 'react'
import { Copy } from 'lucide-react'
import type { SqlLesson } from '../bank/schema'
import { sqlLine } from '../abapQuery'

const modes=['classic','modern'] as const
const labels={classic:'구문법 (Classic · 수업 기준)',modern:'신문법 (Modern · 참고)'}

export function CodeBlock({text,label,plain=false}:{text:string;label:string;plain?:boolean}){
 const [notice,setNotice]=useState('')
 async function copy(){
  try{
   await navigator.clipboard.writeText(text)
   setNotice('복사됨')
  }catch{
   setNotice('클립보드에 접근할 수 없습니다. 코드 영역에서 직접 선택해 복사하세요.')
  }
 }
 return <div className="answer-code">
  <div className="code-toolbar"><strong>{label}</strong>
   <button className="button small" onClick={()=>void copy()} aria-label={label+' 복사'}><Copy size={15}/> 복사</button>
  </div>
  <pre tabIndex={0} aria-label={label}><code>{plain?text:text.split('\n').map((line,i)=><span key={i}>
   {i>0&&'\n'}{sqlLine(line).map((token,j)=><span key={j} className={token.style}>{token.text}</span>)}
  </span>)}</code></pre>
  {notice&&<p className="code-copy-status" role="status">{notice}</p>}
 </div>
}

export function SqlAnswer({lesson}:{lesson:SqlLesson}){
 const [mode,setMode]=useState<typeof modes[number]>('classic')
 const classic=useId()
 const modern=useId()
 const tabIds={classic,modern}
 const panelId=useId()
 function switchTab(event:KeyboardEvent<HTMLButtonElement>){
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return
  event.preventDefault()
  const next=event.key==='Home'?'classic':event.key==='End'?'modern':mode==='classic'?'modern':'classic'
  setMode(next)
  document.getElementById(tabIds[next])?.focus()
 }
 return <>
  <div className="sql-answer-tabs" role="tablist" aria-label="ABAP SQL 문법">
   {modes.map(value=><button key={value} type="button" className="button small" role="tab" aria-selected={mode===value}
    id={tabIds[value]} aria-controls={panelId} tabIndex={mode===value?0:-1} onClick={()=>setMode(value)} onKeyDown={switchTab}>{labels[value]}</button>)}
  </div>
  <div role="tabpanel" id={panelId} aria-labelledby={tabIds[mode]}>
   <CodeBlock key={mode} text={lesson[mode]} label={mode==='classic'?'구문법 SELECT':'신문법 SELECT'}/>
   {mode==='classic'?<details className="review-concept">
    <summary>내부 테이블 gt_result 선언</summary>
    <p>ABAP 프로그램에서는 SELECT 앞에 선언합니다. 이 실습의 SQL 편집기에는 SELECT만 붙여넣으세요.</p>
    <CodeBlock text={lesson.declarations} label="내부 테이블 선언"/>
   </details>:<p>쉼표와 <code>@</code>는 ABAP 7.40 SP05부터, 마지막 <code>INTO TABLE</code>과 <code>@DATA(...)</code>는 7.40 SP08부터 지원합니다. <code>@DATA(gt_result)</code>는 결과로부터 내부 테이블의 행 타입을 정합니다.</p>}
   {lesson.note&&<p className="editor-help">{lesson.note}</p>}
  </div>
 </>
}
