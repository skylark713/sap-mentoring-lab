import type { Answer } from './bank/schema'
import type { Grade } from './grade'
export type Entry = { draft?:Answer; attempts:number; wrong:number; hints:number; revealed:boolean; solved:boolean; assisted:boolean }
export type Progress = { last:string; entries:Record<string,Entry> }
export const storageKey='sap-mentoring-lab-v1'
export const initial:Progress={last:'Q001',entries:{}}
export const emptyEntry:Entry={attempts:0,wrong:0,hints:0,revealed:false,solved:false,assisted:false}
const oldCountChoices=['4행','3행','2행','6행']
// Both exercises previously stored selections. Completion and attempt history still describe valid prior work.
function withSqlDrafts(progress:Progress):Progress{
 const entries={...progress.entries}
 for(const id of ['Q086','Q092']){
  const entry=entries[id]
  if(entry&&(Array.isArray(entry.draft)||(id==='Q092'&&typeof entry.draft==='string'&&oldCountChoices.includes(entry.draft)))){
   entries[id]={...entry,draft:undefined}
  }
 }
 return {...progress,entries}
}
export function restore(storage:Pick<Storage,'getItem'>):Progress{
 try {
  const raw=storage.getItem(storageKey)
  if(raw){
   const parsed=JSON.parse(raw) as Progress
   if(typeof parsed.last==='string'&&parsed.entries&&typeof parsed.entries==='object'&&!Array.isArray(parsed.entries)) return withSqlDrafts(parsed)
  }
 } catch { return initial }
 return initial
}
export function persist(storage:Pick<Storage,'setItem'>,state:Progress):boolean{
 try { storage.setItem(storageKey,JSON.stringify(state)); return true }
 catch { return false }
}
export function attempt(entry:Entry,grade:Grade):Entry{
 if(grade.state==='empty') return entry
 const passed=grade.state==='correct'
 return {...entry,attempts:entry.attempts+1,wrong:entry.wrong+Number(!passed),solved:entry.solved||(passed&&!entry.revealed),assisted:entry.assisted||(passed&&entry.revealed)}
}
export const completed=(entry?:Entry)=>Boolean(entry?.solved||entry?.assisted)
