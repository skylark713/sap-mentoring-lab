import { StrictMode,useEffect,useRef,useState,type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeft,ArrowRight,BookOpen,Check,CheckCircle2,ChevronDown,ChevronLeft,ChevronRight,CircleHelp,ClipboardCheck,Database,Eye,FlaskConical,Layers3,Lightbulb,List,Menu,RotateCcw,Search,X } from 'lucide-react'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import { bank } from './bank'
import { chapters,levels,type Answer,type Ddic,type Design,type Question,type Relation } from './bank/schema'
import { DataGrid,Editor,ReferencePane,SqlGrid } from './editors'
import { blank,grade,type Grade } from './grade'
import { makeSqlEngine,type Grid } from './sql'
import { models,tables,type Row } from './models'
import { attempt,completed,emptyEntry,initial,persist,restore,type Entry } from './storage'
import { ChapterStudy } from './learning/ChapterStudy'
import './styles.css'

const kindNames:Record<Question['kind'],string>={choice:'객관식',multi:'다중 선택',match:'용어 연결',cell:'데이터 셀 선택',rows:'데이터 편집',key:'키 필드 선택',fk:'외래 키 설정',erd:'ERD 편집기',cardinality:'카디널리티 설정',ddic:'DDIC 시뮬레이터',sql:'SQL 에디터'}
const modelName=(q:Question)=>models[tables[q.tables[0]].model as keyof typeof models]
const pad=(n:number)=>String(n).padStart(2,'0')
const browserStorage={
 getItem:(key:string)=>window.localStorage.getItem(key),
 setItem:(key:string,value:string)=>window.localStorage.setItem(key,value),
}
let engine:ReturnType<typeof makeSqlEngine>|undefined
const execute:ReturnType<typeof makeSqlEngine>=(...args)=>{
 engine??=makeSqlEngine({locateFile:()=>wasm})
 return engine(...args)
}

function Modal({label,close,children}:{label:string;close:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{ref.current?.showModal()},[])
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}} aria-label={label}>
  <div className="modal-head"><h2>{label}</h2><button className="icon-btn" aria-label="닫기" onClick={close}><X size={20}/></button></div>
  {children}
 </dialog>
}
function RelationView({r}:{r:Relation}){
 return <p><b>{r.child} → {r.parent}</b> ({r.cardinality}){r.checkField&&' · Check Field '+r.checkField}<br/>{Object.entries(r.mapping).map(([a,b])=>a+' → '+b).join(', ')}</p>
}
function Solution({q}:{q:Question}){
 const answer=q.solution
 switch(q.kind){
  case 'sql':return <pre className="solution-code">{String(answer)}</pre>
  case 'rows':{
   const fields=tables[q.focus!].fields.map(f=>f.name)
   return <DataGrid columns={fields} rows={(answer as Row[]).map(r=>fields.map(f=>r[f]))}/>
  }
  case 'fk':return <RelationView r={answer as Relation}/>
  case 'erd':{
   const design=answer as Design
   return <>{[design,...q.alternatives as Design[]??[]].map((example,index)=><section key={index}>
    {index>0&&<h3>동등 설계 {index}</h3>}
    <DataGrid columns={['카드','필드','PK','UNIQUE']} rows={example.entities.map(e=>[e.name,e.fields.join(', '),e.keys.join(', '),e.unique?.map(g=>g.join(' + ')).join(', ')??'—'])}/>
    {example.relations.map((r,i)=><RelationView key={i} r={r}/>)}
   </section>)}</>
  }
  case 'ddic':{
   const dd=answer as Ddic
   return <><DataGrid columns={['필드','Key','Data Element','자료형','길이']} rows={dd.fields.map(f=>[f.name,f.key?'✓':'',f.element,f.type,f.length])}/>
   <dl>{Object.entries(dd.settings).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{dd.foreign&&<RelationView r={dd.foreign}/>}<p>저장 → 검사 → 활성화</p></>
  }
  case 'match':return <dl>{Object.entries(answer).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  case 'cell':return <p>{(answer as string[]).map(cell=>{const [row,field]=cell.split(':');return `${Number(row)+1}행 ${field} · ${tables[q.tables[0]].rows[Number(row)][field]}`}).join(', ')}</p>
  default:return <p>{Array.isArray(answer)?answer.join(' · '):String(answer)}</p>
 }
}
function Lab({q,entry,update,previous,next,position,total}:{q:Question;entry:Entry;update:(fn:(current:Entry)=>Entry)=>void;previous?:()=>void;next?:()=>void;position:number;total:number}){
 const [feedback,setFeedback]=useState<Grade>()
 const [expected,setExpected]=useState<Grid>()
 const [comparison,setComparison]=useState<Grid>()
 const [busy,setBusy]=useState(false)
 const [modal,setModal]=useState<'answer'|'explanation'>()
 const [resetVersion,setResetVersion]=useState(0)
 const action=useRef(0)
 const answer=entry.draft??blank(q)
 useEffect(()=>{
  let current=true
  if(q.kind==='sql'){
   void execute(q,q.solution as string).then(grid=>{if(current)setExpected(grid)},()=>{})
   const comparisonQuery=q.comparison?.query??(q.id==='Q088'?q.wrong as string:undefined)
   if(comparisonQuery) void execute(q,comparisonQuery).then(grid=>{if(current)setComparison(grid)},()=>{})
  }
  return ()=>{current=false;action.current++}
 },[q])
 function change(value:Answer){
  action.current++
  setBusy(false)
  setFeedback(undefined)
  update(e=>({...e,draft:value}))
 }
 async function submit(){
  if(busy) return
  const current=++action.current
  setBusy(true)
  const graded=await grade(q,answer,execute)
  if(current!==action.current) return
  setFeedback(graded)
  setBusy(false)
  update(e=>attempt(e,graded))
 }
 function reviewConcept(){
  setModal(undefined)
  requestAnimationFrame(()=>{
   const study=document.querySelector<HTMLDetailsElement>('#chapter-study')
   if(!study) return
   study.open=true
   study.querySelector('summary')?.focus({preventScroll:true})
   study.scrollIntoView({block:'start'})
  })
 }
 function reveal(which:'answer'|'explanation'){
  update(e=>({...e,revealed:true}))
  setModal(which)
 }
 return <>
  <div className="breadcrumb"><BookOpen size={15}/><span>학습 실습실</span><ChevronRight size={13}/><span>Chapter {pad(q.chapter)}</span><ChevronRight size={13}/><strong>{q.id}</strong></div>
  <section className="question-intro">
   <div className="badges"><span className="qid">{q.id}</span><span className={'difficulty level-'+levels.indexOf(q.level)}>{q.level}</span><span className="kind-tag">{kindNames[q.kind]}</span>
    {entry.solved?<span className="done-tag"><Check size={13}/> 직접 해결</span>:entry.assisted?<span className="kind-tag">해설 확인 후 완료</span>:null}</div>
   <h1>{q.title}</h1><p>{q.goal}</p>
  </section>
  <ChapterStudy chapter={q.chapter}/>
  <div className="lab-columns">
   <section className="panel reference-panel" aria-label="문제 설명 및 자료">
    <header className="panel-header"><span className="section-icon"><BookOpen size={17}/></span><div><h2>문제 설명</h2><p>업무 사례와 실습 데이터</p></div></header>
    <div className="mission"><h3>업무 요구사항</h3><p>{q.context}</p><div className="task"><ClipboardCheck size={17}/><div><h3>수행 과제</h3><p>{q.task}</p></div></div>{q.steps&&<details className="learning-steps"><summary>풀이 단계</summary><ol>{q.steps.map(step=><li key={step}>{step}</li>)}</ol></details>}</div>
    <div className="section-divider"><h3><Database size={16}/> 참고 데이터</h3><span>{modelName(q)}</span></div>
    <ReferencePane q={q} expected={expected} comparison={comparison}/>
   </section>
   <section className="panel practice-panel" aria-label="실습 영역">
    <header className="panel-header"><span className="section-icon green"><FlaskConical size={17}/></span><div><h2>실습 영역</h2><p>{kindNames[q.kind]}</p></div></header>
    <div className="practice-body">
     <p className="practice-task">{q.task}</p>
     <Editor key={resetVersion} q={q} value={answer} change={change} submit={()=>void submit()}/>
     {entry.hints>0&&<aside className="hint-box"><strong><Lightbulb size={16}/> 학습 힌트</strong><ol>{q.hints.slice(0,entry.hints).map((h,i)=> <li key={h}><b>{i===0?'분석 관점':'해결 방향'}</b> · {h}</li>)}</ol></aside>}
     {feedback&&<section role="status" className={'feedback '+feedback.state}>
      <strong>{feedback.state==='correct'?'정답입니다':feedback.state==='partial'?'부분 정답':feedback.state==='empty'?'입력 필요':'다시 확인해 보세요'}</strong>
      <p>{feedback.message}</p>{feedback.grid&&<><h3>실행 결과 · {feedback.grid.values.length}행</h3><SqlGrid grid={feedback.grid}/></>}
     </section>}
     <details className="rubric"><summary>채점 기준</summary><p>{q.criteria}</p><small>피드백은 실습용 메시지입니다.</small></details>
    </div>
    <footer className="practice-actions">
     <button className="button primary" disabled={busy} onClick={()=>void submit()}><Check size={17}/>{busy?'채점 중':'채점하기'}</button>
     <button className="button" disabled={entry.hints>=q.hints.length} onClick={()=>update(e=>({...e,hints:Math.min(q.hints.length,e.hints+1)}))}><Lightbulb size={16}/> 힌트 <span className="counter">{entry.hints}/{q.hints.length}</span></button>
     <button className="button neutral" onClick={()=>reveal('answer')}><Eye size={16}/> 정답 보기</button>
     <button className="button neutral" onClick={()=>reveal('explanation')}><BookOpen size={16}/> 해설 보기</button>
     <button className="button neutral" onClick={()=>{change(blank(q));setResetVersion(n=>n+1)}}><RotateCcw size={15}/> 초기화</button>
    </footer>
   </section>
  </div>
  <nav className="local-nav" aria-label="문제 이동">
   <button className="button" disabled={!previous} onClick={previous}><ArrowLeft size={16}/> 이전 문제</button>
   <span>{position>0?position+' / '+total+' 문제':'선택한 필터 밖의 문제'}</span>
   <button className="button" disabled={!next} onClick={next}>다음 문제 <ArrowRight size={16}/></button>
  </nav>
  {modal&&<Modal label={modal==='answer'?'정답 및 허용 조건':'정답 해설'} close={()=>setModal(undefined)}>
   <div className="modal-content answer-reasoning">
    {modal==='answer'&&<><Solution q={q}/><h3>채점 기준</h3><p>{q.criteria}</p></>}
    <h3>무엇을 해결하나요?</h3><p>{q.goal}</p>
    <h3>답을 도출하는 과정</h3><p>{q.explanation}</p>
    <h3>흔한 오류와 점검 방법</h3><p>{q.error}</p>
    {q.kind==='sql'&&expected&&<><h3>기본 데이터의 실행 결과</h3><SqlGrid grid={expected}/></>}
    <h3>관련 기초 개념</h3><p><button className="text-button" onClick={reviewConcept}>{q.concept} 사전 개념 학습 열기</button></p>
    <a href={q.resource} target="_blank" rel="noreferrer">SAP 학습자료 열기 ↗</a>
   </div>
  </Modal>}
 </>
}

type Filter='all'|'untried'|'wrong'|'complete'
function App(){
 const [progress,setProgress]=useState(()=>restore(browserStorage))
 const [chapter,setChapter]=useState(0)
 const [level,setLevel]=useState('')
 const [filter,setFilter]=useState<Filter>('all')
 const [query,setQuery]=useState('')
 const [list,setList]=useState(false)
 const [expanded,setExpanded]=useState(false)
 const [reset,setReset]=useState(false)
 const [storeError,setStoreError]=useState(false)
 const current=bank.find(q=>q.id===progress.last)??bank[0]
 const totalSolved=bank.filter(q=>completed(progress.entries[q.id])).length
 const percentage=Math.round(totalSolved/bank.length*100)
 useEffect(()=>{setStoreError(!persist(browserStorage,progress))},[progress])
 function open(q:Question){
  setProgress(p=>({...p,last:q.id}))
  setList(false)
  setQuery('')
  setExpanded(false)
  window.scrollTo({top:0})
 }
 function chooseChapter(ch:number){
  setChapter(ch)
  setLevel('')
  setFilter('all')
  setQuery('')
  if(ch&&current.chapter!==ch) open(bank.find(q=>q.chapter===ch)!)
 }
 const matches=bank.filter(q=>{
  const e=progress.entries[q.id]
  return (!chapter||q.chapter===chapter)&&(!level||q.level===level)&&
   (!query||`${q.id} ${q.title} ${chapters[q.chapter-1]}`.toLowerCase().includes(query.trim().toLowerCase()))&&
   (filter==='all'||(filter==='untried'&&!e?.attempts&&!e?.revealed)||(filter==='wrong'&&!!e?.wrong)||(filter==='complete'&&completed(e)))
 })
 const position=matches.indexOf(current)
 const prev=position>0?matches[position-1]:undefined
 const next=position===-1?matches[0]:matches[position+1]
 const changeEntry=(fn:(e:Entry)=>Entry)=>setProgress(p=>({...p,entries:{...p.entries,[current.id]:fn(p.entries[current.id]??emptyEntry)}}))
 return <div className="app">
  <header className="app-header">
   <div className="brand-area"><button className="icon-btn menu-button" aria-label="챕터 메뉴" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><Menu size={21}/></button>
    <div className="brand-logo"><Layers3 size={25}/></div><div><strong>SAP Mentoring Lab</strong><small>ABAP DICTIONARY</small></div>
   </div>
   <div className="header-actions">
    <div className="header-progress"><div><span>학습 진행률</span><strong>{totalSolved}<span> / {bank.length} 완료</span></strong></div><progress max={bank.length} value={totalSolved} aria-label="전체 학습 진행률"/></div>
    <span className="progress-percent"><span className="mobile-count">{totalSolved}/{bank.length} · </span>{percentage}%</span>
    <button className="button header-list" onClick={()=>setList(true)}><List size={17}/><span>전체 문제 목록</span></button>
   </div>
  </header>
  <div className="shell">
   <aside className={expanded?'sidebar open':'sidebar'}>
    <div className="sidebar-heading"><span>학습 챕터</span><button className="text-button" onClick={()=>chooseChapter(0)}>전체 {bank.length}</button></div>
    <nav aria-label="학습 챕터">
     {chapters.map((label,i)=>{
      const questions=bank.filter(q=>q.chapter===i+1)
      const done=questions.filter(q=>completed(progress.entries[q.id])).length
      const active=(chapter||current.chapter)===i+1
      return <button key={label} className={active?'chapter active':'chapter'} aria-current={active?'true':undefined} onClick={()=>chooseChapter(i+1)}>
       <span className="chapter-number">{pad(i+1)}</span><span className="chapter-name">{label}<small>{done} / {questions.length} 완료</small></span><ChevronRight size={14} className="chapter-chevron"/>
      </button>
     })}
    </nav>
    <div className="sidebar-bottom">
     <button className="text-button" onClick={()=>{chooseChapter(0);setFilter('wrong');setList(true)}}><RotateCcw size={15}/> 오답 다시 풀기</button>
     <button className="text-button" onClick={()=>setReset(true)}><RotateCcw size={15}/> 전체 학습 기록 초기화</button>
    </div>
   </aside>
   <main>
    <div className="workbar">
     <div className="workbar-label">학습 워크스페이스</div>
     <div className="workbar-actions"><button className="button small" onClick={()=>setList(true)}><Search size={15}/> 문제 찾기</button>
      <button className="icon-btn" aria-label="이전 문제 (상단)" disabled={!prev} onClick={()=>prev&&open(prev)}><ChevronLeft size={19}/></button>
      <button className="icon-btn" aria-label="다음 문제 (상단)" disabled={!next} onClick={()=>next&&open(next)}><ChevronRight size={19}/></button></div>
    </div>
    {storeError&&<div role="status" className="hint-box">브라우저 저장소를 사용할 수 없어 이 세션에서만 학습 기록을 유지합니다.</div>}
    <Lab key={current.id} q={current} entry={progress.entries[current.id]??emptyEntry} update={changeEntry} previous={prev?()=>open(prev):undefined} next={next?()=>open(next):undefined} position={position+1} total={matches.length}/>
   </main>
  </div>
  {list&&<Modal label="전체 문제 목록" close={()=>setList(false)}>
   <div className="modal-content">
    <label className="search-field"><Search size={17}/><input aria-label="문제 검색" value={query} onChange={e=>setQuery(e.target.value)} placeholder="문제 번호 또는 제목 검색"/></label>
    <div className="controls filters">
     <label className="control"><span>Chapter</span><select value={chapter} onChange={e=>setChapter(Number(e.target.value))}><option value="0">전체 챕터</option>{chapters.map((c,i)=><option value={i+1} key={c}>{pad(i+1)} · {c}</option>)}</select></label>
     <label className="control"><span>난이도</span><select value={level} onChange={e=>setLevel(e.target.value)}><option value="">전체 난이도</option>{levels.map(l=><option key={l}>{l}</option>)}</select></label>
     <label className="control"><span>학습 상태</span><select value={filter} onChange={e=>setFilter(e.target.value as Filter)}><option value="all">전체 상태</option><option value="untried">풀지 않은 문제</option><option value="wrong">오답 기록이 있는 문제</option><option value="complete">완료한 문제</option></select></label>
    </div>
    <div className="list-meta"><strong>{matches.length}개 문제</strong><button className="text-button" onClick={()=>{open(current)}}><ChevronDown size={14}/> 이어서 학습하기</button></div>
    <div className="question-list">{matches.map(q=>{
     const e=progress.entries[q.id]
     return <button key={q.id} className={q.id===current.id?'selected':''} onClick={()=>open(q)}>
      <span className="qid">{q.id}</span><strong>{q.title}</strong><span className={'difficulty level-'+levels.indexOf(q.level)}>{q.level}</span>
      {e?.solved?<CheckCircle2 size={16} aria-label="직접 해결"/>:e?.revealed?<Eye size={16} aria-label={e.assisted?'정답 확인 후 완료':'정답 확인'}/>:null}
      <ChevronRight size={16}/>
     </button>
    })}{!matches.length&&<p className="muted">선택한 조건에 맞는 문제가 없습니다.</p>}</div>
   </div>
  </Modal>}
  {reset&&<Modal label="전체 학습 기록 초기화" close={()=>setReset(false)}><div className="modal-content">
   <p>저장된 답안, 시도, 힌트, 진도를 모두 지우고 첫 문제로 돌아갑니다.</p>
   <div className="inline-actions"><button className="button" onClick={()=>setReset(false)}>취소</button><button className="button primary" onClick={()=>{setProgress(initial);chooseChapter(0);setReset(false);window.scrollTo({top:0})}}>기록 지우기</button></div>
  </div></Modal>}
  <footer className="app-footer"><CircleHelp size={14}/> SAP CODE ACADEMY 2기 · 교육용 실습 환경</footer>
 </div>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>)
