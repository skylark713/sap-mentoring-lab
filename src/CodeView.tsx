import {useId,useState} from 'react'
import {ChevronDown,ChevronUp,Copy} from 'lucide-react'
import {abapLine} from './abap/highlight'
import {sqlLine} from './abapQuery'

export function CodeLine({line,abap}:{line:string;abap:boolean}){
 const tokens=abap?abapLine(line):sqlLine(line)
 return tokens.map(({text,style},i)=>style?<span key={i} className={style}>{text}</span>:text)
}

export function SourceCode({text}:{text:string}){
 const id=useId()
 const [folded,setFolded]=useState(false)
 const [full,setFull]=useState(false)
 const [notice,setNotice]=useState('')
 const lines=text.split('\n')
 async function copy(){
  try{
   await navigator.clipboard.writeText(text)
   setNotice('복사됨')
  }catch{
   setNotice('코드를 직접 선택해 복사하세요.')
  }
 }
 return <section className="source-code">
  <header className="code-toolbar">
   <h3>제공 코드 <span>ABAP · {lines.length}줄</span></h3>
   <div className="inline-actions">
    <button className="icon-btn" title="제공 코드 복사" aria-label="제공 코드 복사" onClick={copy}><Copy size={15}/></button>
    <button className="button small" aria-controls={id} aria-expanded={!folded} onClick={()=>setFolded(!folded)}>
     {folded?<ChevronDown size={14}/>:<ChevronUp size={14}/>}{folded?'펼치기':'접기'}
    </button>
   </div>
  </header>
  {notice&&<p className="copy-notice" role="status">{notice}</p>}
  <div hidden={folded} id={id}>
   <pre tabIndex={0} aria-label="제공 코드 본문" className={'abap-snippet'+(full?' show-all':'')}><code>{lines.map((line,i)=>
    <span key={i}>{i>0&&'\n'}<span className="source-number" data-line={i+1} aria-hidden="true"/><CodeLine abap line={line}/></span>
   )}</code></pre>
   {lines.length>7&&<button className="source-size" aria-pressed={full} onClick={()=>setFull(!full)}>
    {full?<ChevronUp size={14}/>:<ChevronDown size={14}/>}{full?'기본 높이로':'전체 코드 보기'}
   </button>}
  </div>
 </section>
}

// Only style explicit code fragments. Keep the Korean explanation as prose.
export function AbapHint({text}:{text:string}){
 const parts=text.split(/(<\w+>(?:-\w+)?|\b(?:[a-z]{1,3}_\w+|sy-\w+|[A-Z][A-Z_-]+)(?:-\w+)?\b|&&|>=)/g)
 return parts.map((part,i)=>i%2?<code key={i}><CodeLine abap line={part}/></code>:part)
}
