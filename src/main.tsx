import { AbapHint } from './CodeView'
import { StrictMode,useEffect,useLayoutEffect,useRef,useState,type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeft,ArrowRight,BookOpen,Check,ChevronRight,Eye,FlaskConical,Layers3,Lightbulb,Maximize2,Menu,Minimize2,RotateCcw,Search } from 'lucide-react'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import { courses, week6, type Course } from './courses'
import { levels,type Answer,type Question } from './bank/schema'
import { Editor,ReferencePane,SqlComparison,SqlGrid } from './editors'
import { blank,grade,type Grade } from './grade'
import { makeSqlEngine,type Grid } from './sql'
import { attempt,completed,emptyEntry,initial,learningStatus,persist,resetPractice,restore,restoreCourse,unlockHint,type Entry } from './storage'
import { AnswerReview } from './learning/AnswerReview'
import { Modal } from './Modal'
import './styles.css'

const kindNames:Record<Question['kind'],string>={choice:'객관식',multi:'다중 선택',match:'용어 연결',cell:'데이터 셀 선택',rows:'데이터 편집',key:'키 필드 선택',fk:'외래 키 설정',erd:'ERD 편집기',cardinality:'카디널리티 설정',ddic:'DDIC 시뮬레이터',sql:'SQL 에디터',abap:'ABAP 에디터'}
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

type LabProps={q:Question;entry:Entry;update:(fn:(current:Entry)=>Entry)=>void;previous?:()=>void;next?:()=>void;position:number;total:number}
function Lab({q,entry,update,previous,next,position,total}:LabProps){
 const [feedback,setFeedback]=useState<Grade>()
 const [expected,setExpected]=useState<Grid>()
 const [comparison,setComparison]=useState<Grid>()
 const [busy,setBusy]=useState(false)
 const [review,setReview]=useState(false)
 const [wide,setWide]=useState(false)
 const [width,setWidth]=useState(q.kind==='abap'?42:45)
 const [resetVersion,setResetVersion]=useState(0)
 const [showExpected,setShowExpected]=useState(false)
 const scroll=useRef<HTMLDivElement>(null)
 const result=useRef<HTMLElement>(null)
 const hintBox=useRef<HTMLElement>(null)
 const action=useRef(0)
 const submitting=useRef(false)
 const answer=entry.draft??blank(q)
 const status=learningStatus(entry)
 const compactPrompt=q.kind==='choice'||q.kind==='multi'||q.kind==='key'||q.kind==='cardinality'
 useEffect(()=>{
  let current=true
  if(q.kind==='sql'){
   void execute(q,q.solution as string).then(grid=>{if(current)setExpected(grid)},()=>{})
   const comparisonQuery=q.comparison?.query??(q.id==='Q088'?q.wrong as string:undefined)
   if(comparisonQuery) void execute(q,comparisonQuery).then(grid=>{if(current)setComparison(grid)},()=>{})
  }
  return ()=>{current=false;action.current++}
 },[q])
 function showInPractice(element:HTMLElement|null){
  if(!element) return
  if(scroll.current&&getComputedStyle(scroll.current).overflowY==='visible') element.scrollIntoView({block:'start'})
  else if(scroll.current){
   const offset=element.getBoundingClientRect().top-scroll.current.getBoundingClientRect().top
   scroll.current.scrollTop+=offset-8
  }
 }
 useLayoutEffect(()=>{
  if(feedback){
   showInPractice(result.current)
   result.current?.focus({preventScroll:true})
  }
 },[feedback])
 function clearFeedback(){
  action.current++
  submitting.current=false
  setBusy(false)
  setFeedback(undefined)
 }
 function change(value:Answer){
  clearFeedback()
  const unchanged=JSON.stringify(value)===JSON.stringify(blank(q))
  update(e=>({...e,draft:unchanged?undefined:value}))
 }
 async function submit(){
  if(submitting.current) return
  const current=++action.current
  submitting.current=true
  setBusy(true)
  const graded=await grade(q,answer,execute)
  if(current!==action.current) return
  submitting.current=false
  setFeedback(graded)
  setBusy(false)
  update(e=>attempt(e,graded))
 }
 function hint(){
  update(e=>unlockHint(e,q.hints.length))
  requestAnimationFrame(()=>showInPractice(hintBox.current))
 }
 function resetQuestion(){
  clearFeedback()
  setReview(false)
  setShowExpected(false)
  setResetVersion(n=>n+1)
  update(resetPractice)
  if(scroll.current) scroll.current.scrollTop=0
 }
 return <>
  <div className={'lab-columns'+(q.kind==='abap'||q.kind==='sql'?' code-lab':'')+(wide?' practice-expanded':'')} style={{'--reference-width':width+'%'} as CSSProperties}>
   <section className="panel reference-panel" aria-label="문제 설명 및 자료" hidden={wide}>
    <header className="question-intro">
     <div className="badges"><span className="qid">{q.displayId}</span><span className={'difficulty level-'+levels.indexOf(q.level)}>{q.level}</span><span className="kind-tag">{kindNames[q.kind]}</span>
      <span className={completed(entry)?'done-tag':'status-tag'}>{status}</span>{entry.previous&&(completed(entry.previous)||entry.previous.attempts>0)&&<span className="status-tag">이전 버전 기록 보관</span>}</div>
     <h1>{q.title}</h1>
    </header>
    <div className="mission">
     <p>{q.context}{compactPrompt&&<> <strong>{q.task}</strong></>}</p>
     {!compactPrompt&&<p className="mission-task"><strong>과제</strong> {q.task}</p>}
     {q.steps&&<details className="learning-steps"><summary>풀이 단계</summary><ol>{q.steps.map(step=><li key={step}>{step}</li>)}</ol></details>}
    </div>
    <ReferencePane key={resetVersion} q={q} expected={expected} comparison={comparison} revealResult={showExpected||!!feedback?.grid}/>
   </section>
   <section className="panel practice-panel" aria-label="실습 영역">
    <header className="practice-header">
     <h2><FlaskConical size={17}/> {wide?q.displayId+' · '+q.title:'실습'}</h2>
     <div className="inline-actions">
      {!wide&&<label className="pane-width"><span>자료 너비</span><input aria-label="참고 데이터 너비" type="range" min="32" max="60" value={width} onChange={e=>setWidth(Number(e.target.value))}/></label>}
      <button className="button small expand-practice" aria-pressed={wide} onClick={()=>setWide(v=>!v)}>{wide?<Minimize2 size={15}/>:<Maximize2 size={15}/>} {wide?'자료와 함께 보기':'실습 확장'}</button>
     </div>
    </header>
    <div className="practice-scroll" ref={scroll}>
     {wide&&<p className="expanded-task">{q.task}</p>}
     {entry.hints>0&&<aside ref={hintBox} className="hint-box"><strong><Lightbulb size={16}/> 학습 힌트</strong><ol>{q.hints.slice(0,entry.hints).map((h,i)=><li key={h}><b>{i===0?'분석 관점':'해결 방향'}</b> · {q.kind==='abap'?<AbapHint text={h}/>:h}</li>)}</ol></aside>}
     <Editor key={'editor-'+resetVersion} q={q} value={answer} change={change} submit={()=>void submit()}/>
     <details key={'rubric-'+resetVersion} className="rubric"><summary>채점 기준</summary><p>{q.criteria}</p></details>
     {feedback&&<section role="status" tabIndex={-1} ref={result} className={'feedback '+feedback.state}>
      <strong>{feedback.state==='correct'?'정답입니다':feedback.state==='partial'?'부분 정답':feedback.state==='empty'?'입력 필요':feedback.state==='unsupported'?'구문 검증 범위 밖':'다시 확인해 보세요'}</strong>
      <p>{feedback.message}</p>
      {feedback.grid&&<details open={!!feedback.delta}><summary>실행 결과 · {feedback.grid.values.length}행</summary>
       <SqlGrid grid={feedback.grid}/>{feedback.delta&&<SqlComparison delta={feedback.delta}/>}
      </details>}
     </section>}
    </div>
   <footer className="practice-actions" aria-label="실습 조작">
    <button className="button primary" disabled={busy} onClick={()=>void submit()}><Check size={17}/>{busy?'채점 중':'채점하기'}</button>
    <button className="button" onClick={hint}><Lightbulb size={16}/> 힌트 <span className="counter">{entry.hints}/{q.hints.length}</span></button>
    <button className="button" onClick={()=>{update(e=>({...e,revealed:true}));setShowExpected(true);setReview(true)}}><Eye size={16}/> 정답 및 해설 보기</button>
    <button className="button" onClick={resetQuestion}><RotateCcw size={15}/> 초기화</button>
   </footer>
   </section>
  </div>
  <nav className="action-dock" aria-label="문제 이동">
   <button className="button dock-prev" aria-label="이전 문제" disabled={!previous} onClick={previous}><ArrowLeft size={16}/><span>이전</span></button>
   <span className="dock-position">{`Chapter ${pad(q.chapter)} · ${position} / ${total}`}</span>
   <button className="button dock-next" aria-label="다음 문제" disabled={!next} onClick={next}><span>다음</span><ArrowRight size={16}/></button>
  </nav>
  {review&&<Modal label="정답 및 해설" wide close={()=>setReview(false)} actions={<button className="button small" onClick={resetQuestion}><RotateCcw size={15}/> 실습 초기화</button>}><AnswerReview q={q} expected={expected}/></Modal>}
 </>
}

type Filter='all'|'incomplete'|'wrong'|'complete'|'untried'|'started'|'direct'|'assisted'
const filters:Record<Filter,string>={all:'전체 문제',incomplete:'미완료 문제',wrong:'오답 문제',complete:'완료 문제',untried:'미시도',started:'풀이 중',direct:'직접 해결',assisted:'정답 열람 후 해결'}
function statusMatches(filter:Filter,entry?:Entry){
 switch(filter){
  case 'incomplete':return !completed(entry)
  case 'wrong':return Boolean(entry?.wrong)
  case 'complete':return completed(entry)
  case 'untried':return learningStatus(entry)==='미시도'
  case 'started':return learningStatus(entry)==='풀이 중'
  case 'direct':return Boolean(entry?.solved)
  case 'assisted':return Boolean(entry?.assisted)
  default:return true
 }
}
function App({course,changeCourse}:{course:Course;changeCourse:(id:string)=>void}){
 const {bank,chapters,storage}=course
 const [progress,setProgress]=useState(()=>{
  const saved=storage?restoreCourse(browserStorage,storage,bank):restore(browserStorage)
  return course===week6&&!location.hash?{...saved,last:bank[0].id}:saved
 })
 const [chapter,setChapter]=useState(0)
 const [level,setLevel]=useState('')
 const [filter,setFilter]=useState<Filter>('all')
 const [query,setQuery]=useState('')
 const [list,setList]=useState(false)
 const [sidebar,setSidebar]=useState(true)
 const [mobileMenu,setMobileMenu]=useState(false)
 const [reset,setReset]=useState(false)
 const [session,setSession]=useState(0)
 const [storeError,setStoreError]=useState(false)
 const current=bank.find(q=>q.id===progress.last)??bank[0]
 const totalSolved=bank.filter(q=>completed(progress.entries[q.id])).length
 const percentage=Math.round(totalSolved/bank.length*100)
 useEffect(()=>{setStoreError(!persist(browserStorage,progress,storage))},[progress,storage])
 function open(q:Question){
  setProgress(p=>({...p,last:q.id}))
  setList(false)
  setQuery('')
  setMobileMenu(false)
 }
 function chooseChapter(ch:number){
  setChapter(ch);setLevel('');setFilter('all');setQuery('')
  setMobileMenu(false)
  if(ch&&current.chapter!==ch) open(bank.find(q=>q.chapter===ch)!)
 }
 const queue=bank.filter(q=>(!chapter||q.chapter===chapter)&&(!level||q.level===level)&&statusMatches(filter,progress.entries[q.id]))
 const search=query.trim().toLowerCase()
 const matches=queue.filter(q=>!search||[q.displayId,q.displayId.slice(1),q.title,chapters[q.chapter-1]].some(text=>text.toLowerCase().includes(search)))
 const position=queue.indexOf(current)
 const prev=position>0?queue[position-1]:undefined
 const next=position===-1?queue[0]:queue[position+1]
 const currentChapter=bank.filter(q=>q.chapter===current.chapter)
 const changeEntry=(fn:(e:Entry)=>Entry)=>setProgress(p=>({...p,entries:{...p.entries,[current.id]:fn(p.entries[current.id]??{...emptyEntry,revision:current.revision})}}))
 return <div className="app">
  <header className="app-header">
   <div className="brand-area">
    <button className="icon-btn desktop-menu" aria-label="챕터 메뉴" aria-controls="chapter-sidebar" aria-expanded={sidebar} onClick={()=>setSidebar(v=>!v)}><Menu size={19}/></button>
    <button className="icon-btn mobile-menu" aria-label="챕터 메뉴" aria-controls="chapter-sidebar" aria-expanded={mobileMenu} onClick={()=>setMobileMenu(v=>!v)}><Menu size={19}/></button>
    <div className="brand-logo"><Layers3 size={22}/></div><strong>SAP Mentoring Lab</strong>
   </div>
   <div className="header-actions">
    <select className="course-select" aria-label="학습 과정" value={course.id} onChange={e=>changeCourse(e.target.value)}>
     {courses.map(item=><option value={item.id} key={item.id}>{item.label}</option>)}
    </select>
    <div className="header-progress"><div><span>학습 진행률</span><strong>{totalSolved} / {bank.length} 완료</strong></div><progress max={bank.length} value={totalSolved} aria-label="전체 학습 진행률"/></div>
    <span className="progress-percent" aria-label={'전체 진행 '+percentage+'%'}><span className="mobile-count">{totalSolved}/{bank.length} · </span>{percentage}%</span>
    <button className="button header-list" aria-label="문제 목록 · 검색" onClick={()=>setList(true)}><Search size={17}/><span>문제 목록 · 검색</span></button>
   </div>
  </header>
  <div className={sidebar?'shell':'shell sidebar-collapsed'}>
   <aside id="chapter-sidebar" className={mobileMenu?'sidebar open':'sidebar'}>
    <div className="sidebar-heading"><span>학습 챕터</span><button className="text-button" onClick={()=>chooseChapter(0)}>전체 {bank.length}</button></div>
    <nav aria-label="학습 챕터">
     {chapters.map((label,i)=>{
      const questions=bank.filter(q=>q.chapter===i+1)
      const done=questions.filter(q=>completed(progress.entries[q.id])).length
      const active=current.chapter===i+1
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
    {storeError&&<p role="status" className="storage-notice">브라우저 저장소를 사용할 수 없어 이 세션에서만 학습 기록을 유지합니다.</p>}
    <Lab key={current.id+'-'+session} q={current} entry={progress.entries[current.id]??emptyEntry} update={changeEntry} previous={prev?()=>open(prev):undefined} next={next?()=>open(next):undefined} position={currentChapter.indexOf(current)+1} total={currentChapter.length}/>
   </main>
  </div>
  {list&&<Modal label="전체 문제 목록" close={()=>{setList(false);setQuery('')}}>
   <div className="modal-content">
    <label className="search-field"><Search size={17}/><input aria-label="문제 검색" value={query} onChange={e=>setQuery(e.target.value)} placeholder="문제 번호 또는 제목 검색" autoFocus/></label>
    <div className="controls filters">
     <label className="control"><span>Chapter</span><select value={chapter} onChange={e=>setChapter(Number(e.target.value))}><option value="0">전체 챕터</option>{chapters.map((c,i)=><option value={i+1} key={c}>{pad(i+1)} · {c}</option>)}</select></label>
     <label className="control"><span>난이도</span><select value={level} onChange={e=>setLevel(e.target.value)}><option value="">전체 난이도</option>{levels.map(l=><option key={l}>{l}</option>)}</select></label>
     <label className="control"><span>학습 상태</span><select value={filter} onChange={e=>setFilter(e.target.value as Filter)}>{Object.entries(filters).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    </div>
    <div className="list-meta"><strong>{matches.length}개 문제</strong><button className="text-button" onClick={()=>open(current)}>이어서 학습하기</button></div>
    <div className="question-list">{matches.map(q=><button key={q.id} className={q.id===current.id?'selected':''} onClick={()=>open(q)}>
      <span className="qid">{q.displayId}</span><strong>{q.title}</strong><span className={'difficulty level-'+levels.indexOf(q.level)}>{q.level}</span>
      <span className="list-status">{learningStatus(progress.entries[q.id])}</span><ChevronRight size={16}/>
     </button>)}{!matches.length&&<p className="muted">선택한 조건에 맞는 문제가 없습니다.</p>}</div>
   </div>
  </Modal>}
  {reset&&<Modal label="전체 학습 기록 초기화" close={()=>setReset(false)}><div className="modal-content">
   <p>현재 과정에 저장된 답안, 시도, 힌트, 진도를 모두 지우고 첫 문제로 돌아갑니다.</p>
   <div className="inline-actions"><button className="button" onClick={()=>setReset(false)} autoFocus>취소</button><button className="button primary" onClick={()=>{setProgress(storage?{last:bank[0].id,entries:{}}:initial);chooseChapter(0);setSession(n=>n+1);setReset(false)}}>기록 지우기</button></div>
  </div></Modal>}
 </div>
}
function currentCourse(){
 if(!location.hash) return week6
 return courses.find(course=>location.hash==='#'+course.id)??courses[0]
}
function Root(){
 const [course,setCourse]=useState(currentCourse)
 useEffect(()=>{
  const onHashChange=()=>setCourse(currentCourse())
  window.addEventListener('hashchange',onHashChange)
  return ()=>window.removeEventListener('hashchange',onHashChange)
 },[])
 return <App key={course.id} course={course} changeCourse={id=>{location.hash=id}}/>
}
createRoot(document.getElementById('root')!).render(<StrictMode><Root/></StrictMode>)
