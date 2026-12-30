import assert from 'node:assert/strict'
import {test} from 'node:test'
import {abapLine} from '../src/abap/highlight'
import {indent,newline} from '../src/abap/indent'
import {courses} from '../src/courses'

test('강조 표시가 원문과 입력 중인 문자열을 그대로 보존한다',()=>{
 for(const q of courses.flatMap(c=>c.bank)){
  for(const text of [q.sourceCode,q.kind==='abap'?String(q.solution):undefined,...q.hints]){
   for(const line of text?.split('\n')??[]) assert.equal(abapLine(line).map(t=>t.text).join(''),line,q.id)
  }
 }
 const code=`  <fs_data>-price = gs_data-price * 2. " 주석`
 const tokens=abapLine(code)
 assert.deepEqual(tokens.filter(t=>t.style).map(t=>t.style),
  ['literal field-symbol','operator','component','operator','structure','component','operator','number','comment'])
 assert.equal(abapLine('* 메모')[0].style,'comment')
 assert.equal(abapLine("WRITE 'it''s \" quoted'.")[2].style,'literal')
 assert.equal(abapLine('sy-subrc')[0].style,'system-field')
 assert.equal(abapLine("CALL FUNCTION 'GET_DOMAIN_VALUES'.")[4].style,'call-name')
 assert.equal(abapLine('go_salv->display( ).')[2].style,'call-name')
 assert.equal(abapLine("WRITE 'partial")[2].text,"'partial")
})

test('선택 범위의 들여쓰기와 블록 안의 줄바꿈',()=>{
 assert.deepEqual(indent('a\nb\nc',0,4,false),{from:0,to:3,text:'  a\n  b',start:2,end:8})
 assert.deepEqual(indent('  a\n  b\nc',2,8,true),{from:0,to:7,text:'a\nb',start:0,end:4})
 assert.equal(newline('  IF sy-subrc = 0. " 확인',true),'\n    ')
 assert.equal(newline('  ENDIF.',true),'\n  ')
 assert.equal(newline('  SELECT',false),'\n  ')
})
