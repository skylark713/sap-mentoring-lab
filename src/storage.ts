import { bank } from './bank'
import type { Answer } from './bank/schema'
import type { Grade } from './grade'

export type Entry = {
 draft?:Answer; attempts:number; wrong:number; hints:number; hintHistory?:number; revealed:boolean
 solved:boolean; assisted:boolean; legacyCompleted?:boolean
 revision?:number; previous?:Omit<Entry,'previous'>
}
export type Progress = { last:string; entries:Record<string,Entry> }
export const storageKey='sap-mentoring-lab-v1'
export const initial:Progress={last:bank[0].id,entries:{}}
export const emptyEntry:Entry={attempts:0,wrong:0,hints:0,revealed:false,solved:false,assisted:false}
const validIds=new Set(bank.map(q=>q.id))
const revisions=new Map(bank.filter(q=>q.revision).map(q=>[q.id,q.revision!]))
const retiredIds=new Set(Array.from({length:8},(_,i)=>'Q'+String(i+1).padStart(3,'0')))
const formerDdicChoices=new Set(['Q072','Q082','Q083'])
const oldCountChoices=['4행','3행','2행','6행']

// Stored IDs always refer to the original exercise. Display numbers never enter the storage key or payload.
function migrated(parsed:Progress):Progress{
 const entries:Record<string,Entry>={}
 for(const [id,entry] of Object.entries(parsed.entries)){
  if(!entry||(!validIds.has(id)&&!retiredIds.has(id))) continue
  const prior=entry as Entry & {completed?:boolean}
  const wasLegacyComplete=prior.completed&&!prior.solved&&!prior.assisted
  const revision=revisions.get(id)
  if(revision&&prior.revision!==revision){
   const {previous,...history}=prior
   const historical={...emptyEntry,...history}
   if(wasLegacyComplete) historical.legacyCompleted=true
   entries[id]={...emptyEntry,revision,previous:previous??historical}
   continue
  }
  const obsoleteSqlDraft=(id==='Q086'&&Array.isArray(prior.draft))||
   (id==='Q092'&&typeof prior.draft==='string'&&oldCountChoices.includes(prior.draft))
  entries[id]={...emptyEntry,...prior}
  if(obsoleteSqlDraft||(formerDdicChoices.has(id)&&typeof prior.draft!=='string')) delete entries[id].draft
  if(wasLegacyComplete) entries[id].legacyCompleted=true
 }
 return {last:validIds.has(parsed.last)?parsed.last:initial.last,entries}
}
export function restore(storage:Pick<Storage,'getItem'>):Progress{
 try {
  const raw=storage.getItem(storageKey)
  if(raw){
   const parsed=JSON.parse(raw) as Progress
   if(typeof parsed.last==='string'&&parsed.entries&&typeof parsed.entries==='object'&&!Array.isArray(parsed.entries)) return migrated(parsed)
  }
 } catch { return initial }
 return initial
}
export function restoreCourse(storage:Pick<Storage,'getItem'>,key:string,questions:{id:string}[]):Progress{
 const fallback={last:questions[0].id,entries:{}}
 try {
  const parsed=JSON.parse(storage.getItem(key)??'null') as Progress|null
  if(!parsed||!parsed.entries||typeof parsed.entries!=='object') return fallback
  const entries=Object.fromEntries(questions.flatMap(({id})=>{
   const entry=parsed.entries[id]
   return entry&&typeof entry==='object'?[[id,{...emptyEntry,...entry}]]:[]
  }))
  return {last:questions.some(q=>q.id===parsed.last)?parsed.last:fallback.last,entries}
 } catch { return fallback }
}
export function persist(storage:Pick<Storage,'setItem'>,state:Progress,key=storageKey):boolean{
 try { storage.setItem(key,JSON.stringify(state)); return true }
 catch { return false }
}
export function attempt(entry:Entry,grade:Grade):Entry{
 if(grade.state==='empty'||grade.state==='unsupported') return entry
 const passed=grade.state==='correct'
 return {...entry,attempts:entry.attempts+1,wrong:entry.wrong+Number(!passed),solved:entry.solved||(passed&&!entry.revealed),assisted:entry.assisted||(passed&&entry.revealed)}
}
export function unlockHint(entry:Entry,limit:number):Entry{
 const hints=Math.min(limit,entry.hints+1)
 return {...entry,hints,hintHistory:Math.max(entry.hintHistory??0,entry.hints,hints)}
}
export function resetPractice(entry:Entry):Entry{
 const history={...entry,hints:0}
 delete history.draft
 const hintHistory=Math.max(entry.hintHistory??0,entry.hints)
 if(hintHistory) history.hintHistory=hintHistory
 return history
}
export const completed=(entry?:Entry)=>Boolean(entry?.solved||entry?.assisted||entry?.legacyCompleted)
export function learningStatus(entry?:Entry){
 if(entry?.solved) return '직접 해결'
 if(entry?.assisted) return '정답 열람 후 해결'
 if(entry?.legacyCompleted) return '이전 완료 기록'
 if(entry?.wrong) return '오답'
 if(entry?.draft!==undefined||entry?.hints||entry?.revealed||entry?.attempts) return '풀이 중'
 return '미시도'
}
