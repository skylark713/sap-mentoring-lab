import { primary, tables, type Row } from '../models'

export const chapters = [
 'Primary Key','Composite Key','Foreign Key','ERD 및 관계 설계',
 'SAP Cardinality','ABAP Dictionary','ERD와 JOIN','종합 데이터베이스 설계',
]
export const levels = ['기초','중급','심화'] as const
export type Level = typeof levels[number]
export const cards = ['1:1','1:C','1:N','1:CN','C:1','C:C','C:N','C:CN']
export type Relation = { child:string; parent:string; mapping:Record<string,string>; cardinality:string; checkField?:string }
export type Entity = { name:string; fields:string[]; keys:string[]; unique?:string[][] }
export type Design = { entities: Entity[]; relations:Relation[] }
export type DdicField = { name:string; type:string; length:number; key:boolean; element:string }
export type Ddic = { fields:DdicField[]; settings:Record<string,string>; stage?:'saved'|'checked'|'active'; foreign?:Relation }
export type Payloads = {
 choice:string; multi:string[]; match:Record<string,string>; cell:string[];
 rows:Row[]; key:string[]; fk:Relation; erd:Design; cardinality:string; ddic:Ddic; sql:string; abap:string;
}
export type SqlJoinRule = {
 from:string; to:string; kind:'inner'|'preserve'; keys:[string,string][]
 filter?:{field:string;value:string|number}; feedback:string
}
export type SqlLesson = {
 classic:string; modern:string; declarations:string; concept:string; takeaway:string
 codeNotes:[string,string][]; rules:SqlJoinRule[]; note?:string; bindings?:Record<string,string|number>
}
export type OptionTable = {columns:string[]; rows:Record<string,string[]>; comparison?:{label:string;values:string[]}}
type CardinalityScope = {child:string;parent:string}
export type ExerciseType = keyof Payloads
export type Answer = Payloads[ExerciseType]
export type Question<K extends ExerciseType = ExerciseType> = {
 id:string; displayId:string; chapter:number; level:Level; title:string; goal:string; context:string; task:string;
 tables:string[]; hints:[string,string]; explanation:string; concept:string; resource:string;
 kind:K; solution:Payloads[K]; alternatives?:Payloads[K][]; wrong:Payloads[K]; criteria:string; error:string;
 options?:string[]; optionLabels?:Record<string,string>; entries?:string[]; focus?:string; related?:string[];
 starter?:Payloads[K]; optionTable?:OptionTable; optionReasons?:Record<string,string>; givenDesign?:Design;
 revision?:number; primaryTables?:string[]; predictResult?:boolean; sqlLesson?:SqlLesson;
 steps?:string[]; comparison?:{label:string; query:string}; requiredUnique?:Record<string,string[][]>; cardinalityScope?:CardinalityScope;
 sourceCode?:string; sample?:{columns:string[];rows:string[][]}; curriculum?:boolean;
 extraData:Record<string, Row[]>;
}
export const docs = {
 dictionary:'https://github.com/SAP-samples/abap-cheat-sheets/blob/main/26_ABAP_Dictionary.md',
 sql:'https://github.com/SAP-samples/abap-cheat-sheets/blob/main/03_ABAP_SQL.md',
 joins:'https://github.com/SAP-samples/abap-cheat-sheets/blob/main/03_ABAP_SQL.md#combining-data-of-multiple-data-sources',
 releases:'https://github.com/SAP-samples/abap-cheat-sheets/blob/main/33_ABAP_Release_News.md',
 cardinality:'https://help.sap.com/saphelp_snc70/helpdata/en/cf/21ea77446011d189700000e8322d00/content.htm',
}
type Base = [number,Level,string,string,string[],string,string,string,string,string]
export type Config<K extends ExerciseType> = {
 solution:Payloads[K]; alternatives?:Payloads[K][]; wrong:Payloads[K]; criteria:string; error:string;
 options?:string[]; optionLabels?:Record<string,string>; entries?:string[]; focus?:string; related?:string[];
 starter?:Payloads[K]; optionTable?:OptionTable; optionReasons?:Record<string,string>; givenDesign?:Design;
 revision?:number; primaryTables?:string[]; predictResult?:boolean; sqlLesson?:SqlLesson;
 steps?:string[]; comparison?:{label:string; query:string}; requiredUnique?:Record<string,string[][]>; cardinalityScope?:CardinalityScope; resource?:string; extraData?:Record<string, Row[]>
}
export function problem<K extends ExerciseType>(sourceChapter:number, kind:K, data:Base, config:Config<K>):Question<K> {
 const [number,level,title,goal,names,context,task,hint1,hint2,explanation] = data
 const all = [...new Set([...names,...config.related??[]])]
 const chapter=sourceChapter-1
 return {
  id:'Q'+String(number).padStart(3,'0'),displayId:'Q'+String(number-8).padStart(3,'0'),chapter,kind,level,title,goal,tables:names,context,task,hints:[hint1,hint2],explanation,
  concept:chapters[chapter-1],resource:kind==='sql'||sourceChapter===8?docs.joins:sourceChapter===6?docs.cardinality:docs.dictionary,
  ...config,extraData:config.extraData??Object.fromEntries(all.map(n=>[n,tables[n].extra])),
 }
}
export const decision = (solution:string, wrong:string, options:string[], error:string):Config<'choice'> =>
 ({solution,wrong,options:[solution,...options],criteria:'업무 규칙 또는 주어진 데이터에 맞는 이유와 결과를 선택한다.',error})
export const select = (solution:string[], wrong:string[], options:string[], error:string):Config<'multi'> =>
 ({solution,wrong,options,criteria:'요구사항을 만족하는 항목을 빠짐없이 선택한다.',error})
// Choice values are persisted. Change their labels without invalidating an equivalent saved answer.
export function labelOptions<K extends 'choice'|'multi'>(config:Config<K>,labels:string[]):Config<K>{
 return {...config,optionLabels:Object.fromEntries(config.options!.map((option,index)=>[option,labels[index]]))}
}
type ReviewedOption = [label:string, correct:boolean, reason:string]
function reviewedOptions(options:ReviewedOption[],error:string){
 return {
  revision:2,options:options.map(([label])=>label),
  optionReasons:Object.fromEntries(options.map(([label,,reason])=>[label,reason])),
  error,
 }
}
export function choose(options:ReviewedOption[],error:string):Config<'choice'>{
 return {...reviewedOptions(options,error),solution:options.find(([,correct])=>correct)![0],
  wrong:options.find(([,correct])=>!correct)![0],criteria:'업무 조건에 맞는 한 가지 판단을 선택한다.'}
}
export function judge(options:ReviewedOption[],error:string):Config<'multi'>{
 return {...reviewedOptions(options,error),solution:options.filter(([,correct])=>correct).map(([label])=>label),
  wrong:options.filter(([,correct])=>!correct).slice(0,1).map(([label])=>label),criteria:'조건을 만족하는 모든 항목을 선택하고 위반 항목은 제외한다.'}
}
export const key = (focus:string, solution:string[], wrong:string[], error:string):Config<'key'> =>
 ({focus,solution,wrong,criteria:'현재 데이터와 추가 데이터, 업무 규칙을 만족하는 최소 식별자 집합을 선택한다.',error})
export const record = (focus:string, solution:Row[], wrong:Row[], criteria:string, error:string):Config<'rows'> =>
 ({focus,solution,wrong,criteria,error})
export const cardinality = (solution:string,wrong:string,error:string):Config<'cardinality'> =>
 ({solution,wrong,options:cards,criteria:'FK 행당 체크 행과 체크 행당 FK 행의 최소·최대 개수가 업무 규칙에 일치한다.',error})
export const relation = (child:string,parent:string, keys:string | Record<string,string>, cardinality:string, checkField?:string):Relation =>
 ({child,parent,mapping:typeof keys==='string'?Object.fromEntries(keys.split(' ').map(k=>[k,k])):keys,cardinality,checkField})
export const fk = (solution:Relation,wrong:Relation,error:string):Config<'fk'> =>
 ({solution,wrong,focus:solution.child,criteria:'참조 방향, 체크 테이블 키 전체에 대한 필드 매핑, 업무 카디널리티를 확인한다.',error})
export const entity = (name:string, fields=tables[name].fields.map(f=>f.name), keys=primary(name)):Entity => ({name,fields,keys})
export function design(entities:Entity[], relations:Relation[], wrong:Design, error:string, alternatives?:Design[]):Config<'erd'> {
 return {solution:{entities,relations},wrong,alternatives,criteria:'필요한 엔터티, 필드, 최소 식별자, 관계와 카디널리티를 비교한다. 테이블·필드·관계의 순서는 자유다.',error}
}
export const dd = (fields:string[], settings:Record<string,string>, wrong:Partial<Ddic>, error:string, foreign?:Relation):Config<'ddic'> => {
 const specs = fields.map(item=>{
  const [name,type,length,key,element=''] = item.split(':')
  return {name,type,length:Number(length),key:key==='K',element}
 })
 const solution:Ddic = {fields:specs,settings,foreign,stage:'active'}
 return {solution,wrong:{...solution,...wrong},criteria:'주어진 필드에서 필요한 키와 설정을 골라 검사와 활성화를 완료한다.',error}
}
export function prepared(config:Config<'ddic'>,unset:string[],keysToChoose:string[]=[]):Config<'ddic'>{
 const {fields,settings}=config.solution
 return {...config,starter:{
  fields:fields.map(field=>({...field,key:field.key&&!keysToChoose.includes(field.name)})),
  settings:Object.fromEntries(Object.entries(settings).filter(([name])=>!unset.includes(name))),
 }}
}
export const sql = (solution:string,wrong:string,error:string, extraData?:Record<string,Row[]>):Config<'sql'> =>
 ({solution,wrong,criteria:'실행 결과의 열 순서와 행 값, 중복 횟수가 기본 및 추가 데이터에서 일치한다. 행 순서는 자유다.',error,extraData})
