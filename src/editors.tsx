import { CodeLine,SourceCode } from './CodeView'
import { indent,newline } from './abap/indent'
import { useId,useLayoutEffect,useRef,useState,type KeyboardEvent,type ReactNode } from 'react'
import { ArrowDown,ArrowUp,Copy,Database,GitBranch,Maximize2,Plus,RotateCcw,Trash2 } from 'lucide-react'
import { tables,type Row } from './models'
import { cards,type Answer,type Ddic,type Design,type Entity,type Question,type Relation } from './bank/schema'
import { settings } from './bank/ch07'
import { checkDdic } from './grade'
import { type Grid,type GridDifference } from './sql'
import { Modal } from './Modal'
import { DesignDiagram } from './DesignDiagram'

export function DataGrid({columns,rows,headers,marks,stick=false}:{columns:string[];rows:unknown[][];headers?:ReactNode[];marks?:number[][];stick?:boolean}){
 return <div className={stick?'table-scroll data-scroll':'table-scroll'} tabIndex={stick?0:undefined}><table><thead><tr>{columns.map((c,i)=><th scope="col" key={i}>{c}{headers?.[i]}</th>)}</tr></thead><tbody>
  {rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td className={marks?.[i]?.includes(j)?'changed-cell':undefined} key={j}>{value==null?<span className="null">NULL</span>:String(value)}</td>)}</tr>)}
  {!rows.length&&<tr><td colSpan={columns.length||1} className="muted">반환된 행이 없습니다.</td></tr>}
 </tbody></table></div>
}
export function SqlGrid({grid}:{grid:Grid}){return <DataGrid columns={grid.columns} rows={grid.values} stick/>}
export function SqlComparison({delta}:{delta:GridDifference}){
 return <div className="sql-difference">
  {delta.columnMismatch&&<p>열 개수가 다릅니다. SELECT에 포함한 열을 확인하세요.</p>}
  {delta.missing.values.length>0&&<section><h4>누락된 행 · {delta.missing.values.length}행</h4><SqlGrid grid={delta.missing}/></section>}
  {delta.extra.values.length>0&&<section><h4>추가된 행 · {delta.extra.values.length}행</h4><SqlGrid grid={delta.extra}/></section>}
  {delta.changed.length>0&&<section><h4>값이 다른 행 · {delta.changed.length}행</h4>
   <DataGrid columns={['구분',...delta.missing.columns]} rows={delta.changed.flatMap(r=>[['기대',...r.expected],['실제',...r.actual]])}
    marks={delta.changed.flatMap(r=>[[],r.columns.map(i=>i+1)])} stick/>
  </section>}
 </div>
}
const toggle = (list:string[],value:string) => list.includes(value)?list.filter(x=>x!==value):[...list,value]
const emptyRel = (child=''):Relation=>({child,parent:'',mapping:{},cardinality:''})
const ordered = (q:Question) => [...q.options??[]].sort((a,b)=> a.localeCompare(b,'ko')).sort((a,b)=>
 (a.length+Number(q.id.slice(1))*a.charCodeAt(0))%11-(b.length+Number(q.id.slice(1))*b.charCodeAt(0))%11)
function Select({label,value,options,onChange,placeholder='선택하세요'}:{label:string;value:string;options:string[];onChange:(v:string)=>void;placeholder?:string}){
 return <label className="control"><span>{label}</span><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
  <option value="">{placeholder}</option>{options.map(x=><option key={x}>{x}</option>)}
 </select></label>
}
function ReferenceTable({name,related,showConstraints}:{name:string;related:string[];showConstraints:boolean}){
 const t=tables[name]
 const refs=showConstraints?t.refs.filter(ref=>related.includes(ref.parent)):[]
 const [types,setTypes]=useState(false)
 const keyCount=t.fields.filter(f=>f.key).length
 return <>
  <DataGrid columns={t.fields.map(f=>f.name)} rows={t.rows.map(row=>t.fields.map(f=>row[f.name]))} stick
   headers={t.fields.map(f=><span className="field-meta">
    <span>{f.label}</span>
    {showConstraints&&f.key&&<b className="field-badge" title={keyCount>1?'복합 키에 포함된 필드':'기본 키'}>{keyCount>1?'복합 PK':'PK'}</b>}
    {showConstraints&&t.refs.some(ref=>Object.hasOwn(ref.mapping,f.name))&&<b className="field-badge fk-badge" title="외래 키">FK</b>}
    {types&&<small>{f.type} · {f.length}</small>}
   </span>)}/>
  <button className="text-button field-details" aria-expanded={types} onClick={()=>setTypes(v=>!v)}>{types?'자료형·길이 숨기기':'자료형·길이 보기'}</button>
  {refs.length>0&&<details className="reference-rules"><summary>주어진 참조 관계</summary>
   {refs.map(ref=><div className="rel-chip" key={ref.parent}><GitBranch size={15}/><div><strong>{name} → {ref.parent}</strong><small>{Object.entries(ref.mapping).map(([a,b])=>a+' → '+b).join(' · ')}{ref.optional?' · 선택':''}</small></div></div>)}
  </details>}
 </>
}
export const optionLabel=(q:Question,option:string)=>q.optionTable?'선택지 '+String.fromCharCode(65+(q.options??[]).indexOf(option)):q.optionLabels?.[option]??option
export function ReferencePane({q,expected,comparison,revealResult=false}:{q:Question;expected?:Grid;comparison?:Grid;revealResult?:boolean}){
 const [zoom,setZoom]=useState<string>()
 const showConstraints=q.kind==='sql'||q.kind==='rows'
 const visible=q.primaryTables??q.tables
 const extra=q.tables.filter(name=>!visible.includes(name))
 const showResult=!q.predictResult||revealResult
 const dataCard=(name:string)=><article className="data-card" key={name} aria-label={name+' 참고 테이블'}>
  <header><h3><code>{name}</code><span>{tables[name].label} · {tables[name].rows.length}행</span></h3>
   <button className="icon-btn" aria-label={name+' 테이블 확대'} onClick={()=>setZoom(name)}><Maximize2 size={15}/></button></header>
  <ReferenceTable name={name} related={q.kind==='sql'?[]:q.tables} showConstraints={showConstraints}/>
 </article>
 const references=q.tables.flatMap(child=>tables[child].refs.filter(ref=>q.tables.includes(ref.parent)).map(ref=>({child,...ref})))
 return <div className="reference-data">
  {q.tables.some(name=>tables[name].model==='A')&&<p className="data-scope">항공 예약 표는 SAP Flight Model의 테이블 이름을 사용한 교육용 데이터입니다. 실습에 필요한 필드와 행만 제공합니다.</p>}
  {q.sourceCode&&<SourceCode text={q.sourceCode}/>}
  {q.sample&&<section className="data-card"><h3>실습 데이터</h3><SqlGrid grid={{columns:q.sample.columns,values:q.sample.rows}}/></section>}
  {q.givenDesign&&<section className="data-card" aria-label="주어진 ERD"><h3>주어진 ERD</h3><DesignDiagram design={q.givenDesign}/></section>}
  {visible.map(dataCard)}
  {extra.length>0&&<details className="extra-tables"><summary>추가 참고 테이블 · {extra.length}개</summary>{extra.map(dataCard)}</details>}
  {q.kind==='sql'&&references.length>0&&<details className="data-card reference-rules"><summary>주어진 참조 관계</summary>
   {references.map(ref=><div className="rel-chip" key={ref.child+'-'+ref.parent}><GitBranch size={15}/><div>
    <strong>{ref.child} → {ref.parent}</strong><small>{Object.entries(ref.mapping).map(([a,b])=>a+' → '+b).join(' · ')}{ref.optional?' · 선택':''}</small>
   </div></div>)}
  </details>}
  {q.kind==='sql'&&<section className="data-card expected-data" aria-label="기대 결과">
   <h3>기대 결과{showResult&&expected?' · '+expected.values.length+'행':''}</h3>
   {showResult?expected&&<SqlGrid grid={expected}/>:<p className="data-scope">먼저 결과를 예측하세요. 코드를 실행해 채점하면 기대 결과와 비교할 수 있습니다.</p>}
   {q.tables.some(name=>tables[name].fields.some(field=>field.name==='MANDT'))&&<p className="data-scope">실행 범위는 클라이언트 100입니다.</p>}
   {showResult&&comparison&&<details><summary>{q.comparison?.label??'비교용 INNER JOIN 결과'}</summary><SqlGrid grid={comparison}/></details>}
  </section>}
  {zoom&&<Modal label={zoom+' · '+tables[zoom].label} wide close={()=>setZoom(undefined)}><div className="modal-content zoom-table">
   <ReferenceTable name={zoom} related={q.tables} showConstraints={showConstraints}/>
  </div></Modal>}
 </div>
}
function TableChoices({q,value,change}:{q:Question;value:Answer;change:(value:Answer)=>void}){
 const sample=q.optionTable!
 const multiple=q.kind==='multi'
 return <div className="table-scroll"><table className="option-table"><thead><tr><th scope="col">선택</th>{sample.columns.map(column=><th scope="col" key={column}>{column}</th>)}</tr></thead>
  <tbody>{sample.comparison&&<tr><th scope="row">{sample.comparison.label}</th>{sample.comparison.values.map((value,i)=><td key={i}>{value}</td>)}</tr>}
   {q.options?.map(option=>{
   const checked=multiple?(value as string[]).includes(option):value===option
   return <tr key={option} className={checked?'selected':undefined}>
    <th scope="row"><label><input type={multiple?'checkbox':'radio'} name={q.id} aria-label={optionLabel(q,option)} checked={checked}
     onChange={()=>change(multiple?toggle(value as string[],option):option)}/>{optionLabel(q,option).slice(-1)}</label></th>
    {sample.rows[option].map((cell,i)=><td key={i}>{cell}</td>)}
   </tr>
  })}</tbody>
 </table></div>
}
function RowsEditor({name,rows,change}:{name:string;rows:Row[];change:(value:Row[])=>void}){
 const fields=tables[name].fields
 return <>
  <p className="editor-help">샘플 행을 직접 수정하세요. 빈 입력은 실습에서 NULL로 처리합니다.</p>
  <div className="table-scroll"><table className="editable"><thead><tr>{fields.map(f=><th key={f.name}>{f.name}</th>)}<th>삭제</th></tr></thead>
   <tbody>{rows.map((row,index)=><tr key={index}>{fields.map(f=><td key={f.name}><input aria-label={`${index+1}행 ${f.name}`} type={f.type==='INT4'?'number':'text'} value={row[f.name]??''} placeholder="NULL"
    onChange={e=>{const value=e.target.value;change(rows.map((r,i)=>i===index?{...r,[f.name]:value===''?null:f.type==='INT4'?Number(value):value}:r))}}/></td>)}
    <td><button className="icon-btn" type="button" aria-label={`${index+1}행 삭제`} onClick={()=>change(rows.filter((_,i)=>i!==index))}><Trash2 size={15}/></button></td></tr>)}</tbody>
  </table></div>
  <button className="button small" onClick={()=>change([...rows,Object.fromEntries(fields.map(f=>[f.name,null]))])}><Plus size={15}/> 행 추가</button>
 </>
}
function CellEditor({q,value,change}:{q:Question;value:string[];change:(value:string[])=>void}){
 const t=tables[q.tables[0]]
 return <div className="table-scroll"><table><thead><tr>{t.fields.map(f=><th key={f.name}>{f.name}</th>)}</tr></thead><tbody>
  {t.rows.map((r,i)=><tr key={i}>{t.fields.map(f=>{const id=i+':'+f.name;return <td key={f.name}>
   <button aria-label={`${i+1}행 ${f.name}: ${r[f.name]??'NULL'}`} aria-pressed={value.includes(id)} className={value.includes(id)?'cell selected':'cell'} onClick={()=>change(value.includes(id)?[]:[id])}>{r[f.name]??'NULL'}</button>
  </td>})}</tr>)}
 </tbody></table></div>
}
function RelationEditor({value,change,names,fieldsFor,showChild=false,showCheckField=false}:{value:Relation;change:(r:Relation)=>void;names:string[];fieldsFor?:(name:string)=>string[];showChild?:boolean;showCheckField?:boolean}){
 const lookup=fieldsFor??((name:string)=>tables[name]?.fields.map(f=>f.name)??[])
 const parents=tables[value.parent]?.fields.map(f=>f.name)??[]
 return <div className="relation-editor">
  <div className="controls">
   {showChild?<Select label="FK 테이블" value={value.child} options={names} onChange={child=>change({...value,child,mapping:{}})}/>:<div className="control"><span>FK 테이블</span><strong>{value.child||'미선택'}</strong></div>}
   <Select label="체크 테이블" value={value.parent} options={names} onChange={parent=>change({...value,parent,mapping:{}})}/>
   {showCheckField&&<Select label="Check Field" value={value.checkField??''} options={lookup(value.child)} onChange={checkField=>change({...value,checkField})}/>}
   <Select label="카디널리티" value={value.cardinality} options={cards} onChange={cardinality=>change({...value,cardinality})}/>
  </div>
  {value.parent&&value.child&&<div className="mapping-list">
   {Object.entries(value.mapping).map(([from,to])=><div key={from} className="mapping"><code>{from}</code><span>→</span><code>{to}</code><button className="icon-btn" aria-label={from+' 매핑 삭제'} onClick={()=>{const mapping={...value.mapping};delete mapping[from];change({...value,mapping})}}><Trash2 size={14}/></button></div>)}
   <MappingPicker key={value.parent+':'+value.child} sources={lookup(value.child).filter(f=>!Object.hasOwn(value.mapping,f))} targets={parents.filter(f=>!Object.values(value.mapping).includes(f))} add={(from,to)=>change({...value,mapping:{...value.mapping,[from]:to}})}/>
  </div>}
 </div>
}
function MappingPicker({sources,targets,add}:{sources:string[];targets:string[];add:(a:string,b:string)=>void}){
 const [source,setSource]=useState('')
 const [target,setTarget]=useState('')
 return <div className="controls align-end">
  <Select label="FK 필드" value={source} options={sources} onChange={setSource}/>
  <Select label="체크 테이블 필드" value={target} options={targets} onChange={setTarget}/>
  <button className="button small" disabled={!source||!target} onClick={()=>{add(source,target);setSource('');setTarget('')}}><Plus size={14}/> 매핑 추가</button>
 </div>
}
function ErdEditor({q,value,change}:{q:Question;value:Design;change:(d:Design)=>void}){
 const [name,setName]=useState('')
 const board=useRef<HTMLDivElement>(null)
 const marker=useId()
 const [paths,setPaths]=useState<string[]>([])
 useLayoutEffect(()=>{
  const root=board.current
  if(!root) return
  function measure(){
   if(!root) return
   const boundary=root.getBoundingClientRect()
   const elements=Object.fromEntries(Array.from(root.querySelectorAll<HTMLElement>('[data-entity]')).map(card=>[card.dataset.entity!,card.getBoundingClientRect()]))
   setPaths(value.relations.flatMap(rel=>{
    const a=elements[rel.child]
    const b=elements[rel.parent]
    if(!a||!b) return []
    const x=a.left+a.width/2-boundary.left
    const y=a.top-boundary.top
    if(rel.child===rel.parent) return [`M ${x-12} ${y} C ${x-11} ${y-12}, ${x+12} ${y-12}, ${x+12} ${y-1}`]
    if(Math.abs(a.top-b.top)<8){
     const right=a.left<b.left
     const start=(right?a.right:a.left)-boundary.left
     const end=(right?b.left:b.right)-boundary.left+(right?-1:1)
     return [`M ${start} ${y+a.height/2} L ${end} ${y+b.height/2}`]
    }
    const down=a.top<b.top
    const start=(down?a.bottom:a.top)-boundary.top
    const end=(down?b.top:b.bottom)-boundary.top+(down?-1:1)
    const target=b.left+b.width/2-boundary.left
    const mid=(start+end)/2
    return [`M ${x} ${start} C ${x} ${mid}, ${target} ${mid}, ${target} ${end}`]
   }))
  }
  measure()
  const watcher=new ResizeObserver(measure)
  watcher.observe(root)
  root.querySelectorAll('[data-entity]').forEach(e=>watcher.observe(e))
  return ()=>watcher.disconnect()
 },[value.entities,value.relations])
 const update=(entity:Entity)=>change({...value,entities:value.entities.map(e=>e.name===entity.name?entity:e)})
 const remove=(name:string)=>change({entities:value.entities.filter(e=>e.name!==name),relations:value.relations.filter(r=>r.child!==name&&r.parent!==name)})
 function move(index:number,offset:number){
  const items=[...value.entities]
  ;[items[index],items[index+offset]]=[items[index+offset],items[index]]
  change({...value,entities:items})
 }
 return <>
  <p className="editor-help">필요한 테이블과 기본 키를 정하세요. 외래 키 값을 저장하는 테이블에서 참조 대상 테이블로 연결합니다.</p>
  <div className="controls align-end">
   <Select label="추가할 테이블" value={name} options={q.tables.filter(t=>!value.entities.some(e=>e.name===t))} onChange={setName}/>
   <button className="button small" disabled={!name} onClick={()=>{change({...value,entities:[...value.entities,{name,keys:[],fields:[]}]});setName('')}}><Plus size={15}/> 테이블 생성</button>
  </div>
  <div className="erd-board" ref={board}>
   <svg className="erd-lines" aria-hidden="true">
    <defs><marker id={marker} viewBox="0 0 8 7" refX="7" refY="3.5" markerWidth="5" markerHeight="5" orient="auto"><path d="M 0 0 L 8 3.5 L 0 7 Z" fill="#2469d2"/></marker></defs>
    {paths.map((path,i)=><path d={path} key={i} fill="none" stroke="#2469d2" strokeWidth="1.6" markerEnd={`url(#${marker})`}/>)}
   </svg>
   {value.entities.map((entity,index)=><article className="erd-card" data-entity={entity.name} key={entity.name}>
    <header><strong>{entity.name}</strong><span className="inline-actions">
     <button className="icon-btn" aria-label={entity.name+' 위로 이동'} disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={14}/></button>
     <button className="icon-btn" aria-label={entity.name+' 아래로 이동'} disabled={index===value.entities.length-1} onClick={()=>move(index,1)}><ArrowDown size={14}/></button>
     <button className="icon-btn" aria-label={entity.name+' 삭제'} onClick={()=>remove(entity.name)}><Trash2 size={14}/></button>
    </span></header>
    <button className="text-button" onClick={()=>update({...entity,fields:tables[entity.name].fields.map(f=>f.name)})}>필드 모두 포함</button>
    {tables[entity.name].fields.map(f=><div className="field-choice" key={f.name}>
     <label><input type="checkbox" checked={entity.fields.includes(f.name)} onChange={()=>update({...entity,fields:toggle(entity.fields,f.name),keys:entity.keys.filter(k=>k!==f.name),unique:entity.unique?.filter(group=>!group.includes(f.name))})}/>{f.name}</label>
     <label><input type="checkbox" aria-label={entity.name+' '+f.name+' PK'} disabled={!entity.fields.includes(f.name)} checked={entity.keys.includes(f.name)} onChange={()=>update({...entity,keys:toggle(entity.keys,f.name)})}/> PK</label>
    </div>)}
    {q.alternatives&&<UniquePicker entity={entity} update={update}/>}
   </article>)}
   {!value.entities.length&&<span className="muted">위에서 첫 번째 테이블을 추가하세요.</span>}
  </div>
  {value.relations.map((r,i)=><section className="relation-block" key={i}>
   <div className="rel-title"><GitBranch size={15}/><strong>{r.child||'FK 테이블'} <span className="path-arrow">⟶</span> {r.parent||'체크 테이블'}</strong><button className="icon-btn" aria-label={`관계 ${i+1} 삭제`} onClick={()=>change({...value,relations:value.relations.filter((_,j)=>i!==j)})}><Trash2 size={15}/></button></div>
   <RelationEditor value={r} names={value.entities.map(e=>e.name)} fieldsFor={name=>value.entities.find(e=>e.name===name)?.fields??[]} showChild change={r=>change({...value,relations:value.relations.map((old,j)=>i===j?r:old)})}/>
  </section>)}
  <button className="button small" disabled={!value.entities.length} onClick={()=>change({...value,relations:[...value.relations,emptyRel()]})}><Plus size={15}/> 외래 키 연결 추가</button>
 </>
}
function UniquePicker({entity,update}:{entity:Entity;update:(e:Entity)=>void}){
 const [selection,setSelection]=useState<string[]>([])
 const fields=selection.filter(f=>entity.fields.includes(f))
 return <details className="rubric">
  <summary>고유 제약</summary>
  {(entity.unique??[]).map((group,i)=><div key={i} className="mapping"><code>{group.join(' + ')}</code><button className="icon-btn" aria-label={group.join('+')+' 고유 제약 삭제'} onClick={()=>update({...entity,unique:entity.unique?.filter((_,j)=>i!==j)})}><Trash2 size={13}/></button></div>)}
  {entity.fields.map(field=><label className="field-choice" key={field}><span>{field}</span><input type="checkbox" checked={fields.includes(field)} onChange={()=>setSelection(toggle(fields,field))}/></label>)}
  <button className="button small" disabled={!fields.length} onClick={()=>{update({...entity,unique:[...entity.unique??[],fields]});setSelection([])}}>고유 제약 추가</button>
 </details>
}
function DdicEditor({q,value,change}:{q:Question;value:Ddic;change:(v:Ddic)=>void}){
 const [issue,setIssue]=useState('')
 const starter=q.starter as Ddic
 const config=q.solution as Ddic
 const chooseKeys=starter.fields.some((field,i)=>field.key!==config.fields[i].key)
 const canChooseKey=(i:number)=>chooseKeys&&!starter.fields[i].key
 const fields=starter.fields.map((field,i)=>({
  ...field,key:canChooseKey(i)?!!value.fields.find(f=>f.name===field.name)?.key:field.key,
 }))
 const draft={...value,fields,settings:{...value.settings,...starter.settings}}
 const patch=(next:Partial<Ddic>)=>{change({...draft,...next,stage:undefined});setIssue('')}
 function activate(){
  const problem=checkDdic(draft)
  setIssue(problem??'')
  if(!problem) change({...draft,stage:'active'})
 }
 return <>
  <p className="editor-help">주어진 필드 정의를 사용해 필요한 설정을 선택하세요. 실습 버튼은 SE11의 저장·검사·활성화 단계를 한 번에 연습합니다.</p>
  <div className="controls dd-settings">{Object.keys(config.settings).map(key=>starter.settings[key]?
   <div key={key} className="control"><span>{key}</span><strong>{starter.settings[key]}</strong></div>:
   <Select key={key} label={key} options={settings[key]} value={draft.settings[key]??''} onChange={v=>patch({settings:{...draft.settings,[key]:v}})}/>)}</div>
  <div className="table-scroll"><table className="ddic"><thead><tr><th scope="col">Field</th><th scope="col">Key</th><th scope="col">Data Type</th><th scope="col">Length</th></tr></thead>
   <tbody>{fields.map((f,i)=><tr key={f.name}>
    <th scope="row">{f.name}</th>
    <td>{canChooseKey(i)?<input type="checkbox" aria-label={f.name+' Key'} checked={f.key} onChange={e=>patch({fields:fields.map((field,j)=>j===i?{...field,key:e.target.checked}:field)})}/>:f.key?'✓':'—'}</td>
    <td>{f.type}</td><td>{f.length}</td>
   </tr>)}</tbody></table></div>
  {config.foreign&&<RelationEditor value={draft.foreign??emptyRel(q.tables[0])} names={q.tables} fieldsFor={()=>fields.map(f=>f.name)} change={foreign=>patch({foreign})}/>}
  <div className="inline-actions dd-actions">
   <button className="button small primary" onClick={activate}>설정 검사 및 활성화</button>
   {draft.stage==='active'&&<span className="muted">활성화됨</span>}
  </div>
  {issue&&<p role="status" className="editor-help">{issue}</p>}
 </>
}
function CodeEditor({value,starter,change,submit,abap=false}:{value:string;starter:string;change:(s:string)=>void;submit:()=>void;abap?:boolean}){
 const shortcutId=useId()
 const language=abap?'ABAP':'ABAP SQL'
 const input=useRef<HTMLTextAreaElement>(null)
 const highlight=useRef<HTMLPreElement>(null)
 const numbers=useRef<HTMLDivElement>(null)
 const [copied,setCopied]=useState('')
 const [line,setLine]=useState(0)
 const releaseTab=useRef(false)
 // Native scrollbars may occupy space on either axis. Match the text viewport
 // rather than the outer box so the last line stays aligned on Windows too.
 useLayoutEffect(()=>{
  const node=input.current!,pre=highlight.current!,gutter=numbers.current!
  function sync(){
   pre.scrollTop=gutter.scrollTop=node.scrollTop
   pre.scrollLeft=node.scrollLeft
  }
  const observer=new ResizeObserver(()=>{
   pre.style.height=gutter.style.height=node.clientHeight+'px'
   pre.style.width=node.clientWidth+'px'
   sync()
  })
  observer.observe(node)
  node.addEventListener('scroll',sync)
  return ()=>{observer.disconnect();node.removeEventListener('scroll',sync)}
 },[])
 const lines=value.split('\n')
 function updateLine(node:HTMLTextAreaElement){setLine(node.value.slice(0,node.selectionStart).split('\n').length-1)}
 // Native insertText keeps the edit in the textarea's undo history.
 function insert(node:HTMLTextAreaElement,from:number,to:number,text:string,start:number,end=start){
  if(value.slice(from,to)===text) return
  node.setSelectionRange(from,to)
  if(!document.execCommand?.('insertText',false,text)){
   node.setRangeText(text,from,to,'end')
   change(node.value)
  }
  node.setSelectionRange(start,end)
  updateLine(node)
 }
 function keys(e:KeyboardEvent<HTMLTextAreaElement>){
  if(e.nativeEvent.isComposing) return
  const leave=releaseTab.current
  releaseTab.current=e.key==='Escape'
  if(leave&&e.key==='Tab') return
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();if(!e.repeat&&!e.shiftKey&&!e.altKey) submit();return}
  const {selectionStart:start,selectionEnd:end}=e.currentTarget
  if(e.key==='Tab'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   e.preventDefault()
   const edit=indent(value,start,end,e.shiftKey)
   insert(e.currentTarget,edit.from,edit.to,edit.text,edit.start,edit.end)
  }
  if(e.key==='Enter'){
   e.preventDefault()
   const text=newline(value.slice(0,start).split('\n').at(-1)??'',abap)
   insert(e.currentTarget,start,end,text,start+text.length)
  }
 }
 return <>
  <div className="code-shell">
   <div className="code-toolbar"><strong>{language}</strong><span className="inline-actions">
    <button className="icon-btn" aria-label={abap?"ABAP 코드 복사":"SQL 코드 복사"} onClick={async()=>{try{await navigator.clipboard.writeText(value);setCopied('복사됨')}catch{setCopied('이 브라우저에서 클립보드를 사용할 수 없습니다.')}}}><Copy size={15}/></button>
    <button className="icon-btn" aria-label={abap?"ABAP 코드 초기화":"SQL 코드 초기화"} onClick={()=>{change(starter);setLine(0);setCopied('')}}><RotateCcw size={15}/></button>
   </span></div>
   <div className="code-body">
    <div className="line-nums" ref={numbers} aria-hidden="true">{lines.map((_,i)=><div className={i===line?'current-line':undefined} key={i}>{i+1}</div>)}</div>
    <div className="code-area">
     <pre aria-hidden="true" ref={highlight}>{lines.map((text,i)=><span className={'code-line'+(i===line?' current-line':'')} key={i}>
      <CodeLine abap={abap} line={text}/>{'\u200b'}
     </span>)}</pre>
     <textarea ref={input} aria-label={language+" 코드"} aria-describedby={shortcutId} placeholder={abap?undefined:"SELECT ..."} spellCheck={false} wrap="off" value={value} onKeyDown={keys} onSelect={e=>updateLine(e.currentTarget)} onChange={e=>{change(e.target.value);updateLine(e.currentTarget)}}/>
    </div>
   </div>
  </div>
  <p id={shortcutId} className="sql-shortcut">{abap?'Tab 들여쓰기 · Esc 후 Tab 이동 · Ctrl + Enter 채점':'Ctrl + Enter로 채점할 수 있습니다.'}</p>
  {copied&&<p role="status" className="editor-help">{copied}</p>}
 </>
}
export function Editor({q,value,change,submit}:{q:Question;value:Answer;change:(v:Answer)=>void;submit:()=>void}){
 if(q.optionTable) return <TableChoices q={q} value={value} change={change}/>
 switch(q.kind){
  case 'rows':return <RowsEditor name={q.focus!} rows={value as Row[]} change={change}/>
  case 'cell':return <CellEditor q={q} value={value as string[]} change={change}/>
  case 'fk':return <RelationEditor names={q.tables} value={value as Relation} change={change} showCheckField={Boolean((q.solution as Relation).checkField)}/>
  case 'erd':return <ErdEditor q={q} value={value as Design} change={change}/>
  case 'ddic':return <DdicEditor q={q} value={value as Ddic} change={change}/>
  case 'abap':case 'sql':return <CodeEditor abap={q.kind==='abap'} value={value as string} starter={(q.starter as string|undefined)??''} change={change} submit={submit}/>
  case 'match':return <div className="match-list">{q.entries?.map(entry=><Select key={entry} label={entry} options={ordered(q)} value={(value as Record<string,string>)[entry]??''} onChange={v=>{
   const matches={...value as Record<string,string>}
   if(v) matches[entry]=v
   else delete matches[entry]
   change(matches)
  }}/>)}</div>
  case 'cardinality':return <div className="card-options" role="group" aria-label="카디널리티 선택">{cards.map(c=><button type="button" key={c} className={value===c?'selected':''} aria-pressed={value===c} onClick={()=>change(c)}>{c}</button>)}</div>
  default:{
   const multiple=q.kind==='multi'||q.kind==='key'
   const options=q.kind==='key'?tables[q.focus!].fields.map(f=>f.name):ordered(q)
   return <div className="option-list">{options.map(option=>{
    const checked=multiple?(value as string[]).includes(option):value===option
    return <label className={checked?'selected':''} key={option}>
     <input type={multiple?'checkbox':'radio'} name={q.id} value={option} checked={checked} onChange={()=>change(multiple?toggle(value as string[],option):option)}/>{optionLabel(q,option)}
    </label>
   })}</div>
  }
 }
}
