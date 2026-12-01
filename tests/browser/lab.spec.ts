import { expect,test,type Page } from '@playwright/test'
import { bank } from '../../src/bank'
import type { Ddic,Design,Relation } from '../../src/bank/schema'

async function go(page:Page,id:string){
 await page.getByRole('button',{name:'전체 문제 목록',exact:true}).click()
 await page.getByRole('textbox',{name:'문제 검색'}).fill(id)
 await page.getByRole('button',{name:new RegExp(id+' ')}).click()
 await expect(page.locator('h1')).toHaveText(bank.find(q=>q.id===id)!.title)
}
async function submit(page:Page){
 await page.getByRole('button',{name:'채점하기'}).click()
 await expect(page.getByText('업무 규칙과 채점 기준을 충족했습니다.')).toBeVisible()
}
test('하위 경로에서 105개 접근, 힌트, 답안, 새로고침, 다음 이동과 초기화',async({page,isMobile})=>{
 const errors:string[]=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto('./')
 await page.getByRole('button',{name:'전체 문제 목록',exact:true}).click()
 await expect(page.getByText('105개 문제')).toBeVisible()
 await expect(page.locator('.question-list > button')).toHaveCount(105)
 await page.getByRole('dialog').getByLabel('난이도').selectOption('심화')
 await expect(page.getByText('31개 문제')).toBeVisible()
 await page.getByRole('dialog').getByLabel('난이도').selectOption('')
 await page.getByRole('button',{name:'닫기'}).click()
 await page.getByRole('button',{name:/힌트 0\/2/}).click()
 await page.getByRole('button',{name:/힌트 1\/2/}).click()
 await expect(page.locator('.hint-box li')).toHaveCount(2)
 await page.getByRole('button',{name:'채점하기'}).click()
 await expect(page.getByText('입력 필요')).toBeVisible()
 const answers=bank[0].solution as Record<string,string>
 for(const [key,value] of Object.entries(answers)) await page.getByLabel(key,{exact:true}).selectOption(value)
 await submit(page)
 await expect(page.getByText('직접 해결',{exact:true})).toBeVisible()
 await page.getByRole('button',{name:'다음 문제',exact:true}).click()
 await expect(page.locator('h1')).toHaveText(bank[1].title)
 await page.getByRole('button',{name:'정답 보기',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'정답 및 허용 조건'})).toContainText('DEPT_TEL')
 await page.getByRole('button',{name:'닫기'}).click()
 await page.getByRole('button',{name:/2행 DEPT_TEL/}).click()
 await page.getByRole('button',{name:'채점하기'}).click()
 await expect(page.getByText('다시 확인해 보세요')).toBeVisible()
 await page.getByRole('button',{name:/3행 DEPT_TEL/}).click()
 await submit(page)
 await page.getByRole('button',{name:'해설 보기',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'정답 해설'})).toContainText('02-220')
 await page.getByRole('button',{name:'닫기'}).click()
 await page.reload()
 await expect(page.locator('h1')).toHaveText(bank[1].title)
 await expect(page.getByRole('button',{name:/3행 DEPT_TEL/})).toHaveAttribute('aria-pressed','true')
 await expect(page.getByText('해설 확인 후 완료')).toBeVisible()
 await page.getByRole('button',{name:'초기화',exact:true}).click()
 await expect(page.getByRole('button',{name:/3행 DEPT_TEL/})).toHaveAttribute('aria-pressed','false')
 if(isMobile) await page.getByRole('button',{name:'챕터 메뉴'}).click()
 await page.getByRole('button',{name:'오답 다시 풀기'}).click()
 await expect(page.getByText('1개 문제')).toBeVisible()
 await page.getByRole('button',{name:'닫기'}).click()
 await page.getByRole('button',{name:'전체 학습 기록 초기화'}).click()
 await page.getByRole('button',{name:'기록 지우기'}).click()
 await expect(page.locator('h1')).toHaveText(bank[0].title)
 await expect(page.getByRole('button',{name:/힌트 0\/2/})).toBeEnabled()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual((page.viewportSize()?.width??0)+1)
 expect(errors).toEqual([])
})
test('행 편집과 삭제, SQL WASM 실행 및 오류 피드백',async({page})=>{
 await page.goto('./')
 await go(page,'Q003')
 await page.getByRole('button',{name:'행 추가'}).click()
 for(const [key,value] of Object.entries({MANDT:'100',EMP_ID:'E04',EMP_NAME:'한지안',DEPT_ID:'D10',DEPT_NAME:'교육',DEPT_TEL:'02-110'}))
  await page.getByLabel('4행 '+key,{exact:true}).fill(value)
 await submit(page)
 await go(page,'Q007')
 await page.getByRole('button',{name:'3행 삭제'}).click()
 await submit(page)
 await go(page,'Q091')
 const editor=page.getByRole('textbox',{name:'ABAP SQL 코드'})
 await expect(page.getByRole('region',{name:'문제 설명 및 자료'})).toContainText('20261101')
 await editor.fill('SELECT x FROM sflight')
 await editor.press('Control+Enter')
 await expect(page.getByText('ABAP 문장은 마침표(.)로 끝나야 합니다.')).toBeVisible()
 await editor.fill(bank.find(q=>q.id==='Q091')!.solution as string)
 await submit(page)
 await expect(page.getByText('실행 결과 · 3행')).toBeVisible()
 await page.getByRole('button',{name:'SQL 코드 초기화'}).click()
 await expect(editor).toHaveValue('')
})
test('관계 편집기와 DDIC 저장·검사·활성화',async({page})=>{
 await page.goto('./')
 await go(page,'Q043')
 const erd=bank.find(q=>q.id==='Q043')!.solution as Design
 for(const entity of erd.entities){
  await page.getByLabel('추가할 테이블').selectOption(entity.name)
  await page.getByRole('button',{name:'테이블 생성'}).click()
  const card=page.locator(`[data-entity="${entity.name}"]`)
  await card.getByRole('button',{name:'문서 필드 모두 추가'}).click()
  for(const key of entity.keys) await card.getByLabel(entity.name+' '+key+' PK').check()
 }
 await page.getByRole('button',{name:'관계선 추가'}).click()
 const rel=erd.relations[0]
 await page.getByLabel('FK 테이블',{exact:true}).selectOption(rel.child)
 await page.getByLabel('체크 테이블',{exact:true}).selectOption(rel.parent)
 await page.getByLabel('카디널리티',{exact:true}).selectOption(rel.cardinality)
 await addMapping(page,rel)
 await expect(page.locator('.erd-lines > path')).toHaveCount(1)
 await submit(page)
 await go(page,'Q072')
 const dd=bank.find(q=>q.id==='Q072')!.solution as Ddic
 await page.getByLabel('Object',{exact:true}).selectOption(dd.settings.Object)
 for(const [i,field] of dd.fields.entries()){
  await page.getByRole('button',{name:'필드 추가',exact:true}).click()
  await page.getByLabel('Field '+(i+1),{exact:true}).fill(field.name)
  await page.getByLabel('Data Type '+(i+1),{exact:true}).selectOption(field.type)
  await page.getByLabel('Length '+(i+1),{exact:true}).fill(String(field.length))
 }
 await page.getByRole('button',{name:'저장',exact:true}).click()
 await page.getByRole('button',{name:'검사',exact:true}).click()
 await page.getByRole('button',{name:'활성화',exact:true}).click()
 await submit(page)
})
async function addMapping(page:Page,rel:Relation){
 for(const [from,to] of Object.entries(rel.mapping)){
  await page.getByLabel('FK 필드',{exact:true}).selectOption(from)
  await page.getByLabel('체크 테이블 필드',{exact:true}).selectOption(to)
  await page.getByRole('button',{name:'매핑 추가'}).click()
 }
}

test('사전 개념 학습을 펼치고 해설에서 같은 챕터로 돌아간다',async({page})=>{
 await page.goto('./')
 const study=page.locator('#chapter-study')
 await expect(study).not.toHaveAttribute('open','')
 await study.locator('summary').click()
 await expect(study.getByRole('heading',{name:'SAP Client와 MANDT'})).toBeVisible()
 await expect(study.getByRole('table')).toHaveCount(2)
 await study.locator('summary').click()
 await go(page,'Q030')
 await expect(study.locator('summary')).toHaveText(/Chapter 04/)
 await study.locator('summary').click()
 await expect(study).toContainText('외래 키와 카디널리티 미리 보기')
 await page.getByRole('button',{name:'정답 보기',exact:true}).click()
 const dialog=page.getByRole('dialog')
 await expect(dialog.getByRole('heading',{name:'답을 도출하는 과정'})).toBeVisible()
 await dialog.getByRole('button',{name:/사전 개념 학습 열기/}).click()
 await expect(dialog).not.toBeVisible()
 await expect(study).toHaveAttribute('open','')
})

test('단계형 JOIN 문제는 기존 진행 상태를 복원하고 SQL 및 집계 전 결과를 보여 준다',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('sap-mentoring-lab-v1',JSON.stringify({last:'Q086',entries:{
   Q086:{draft:['SBOOK'],attempts:1,wrong:0,hints:0,revealed:false,solved:true,assisted:false},
   Q092:{draft:'4행',attempts:1,wrong:0,hints:0,revealed:false,solved:true,assisted:false},
  }}))
 })
 await page.goto('./')
 const editor=page.getByRole('textbox',{name:'ABAP SQL 코드'})
 await expect(editor).toHaveValue('')
 await expect(page.getByText('직접 해결',{exact:true})).toBeVisible()
 await page.getByText('풀이 단계',{exact:true}).click()
 await expect(page.getByText(/두 부모에 도달할 조건/)).toBeVisible()
 await editor.fill(bank.find(q=>q.id==='Q086')!.solution as string)
 await submit(page)
 await go(page,'Q092')
 await expect(editor).toHaveValue('')
 await editor.fill(bank.find(q=>q.id==='Q092')!.solution as string)
 await submit(page)
 const reference=page.getByRole('region',{name:'문제 설명 및 자료'})
 await reference.getByRole('button',{name:'기대 결과',exact:true}).click()
 await reference.getByText('집계 전 LEFT JOIN 행 보기',{exact:true}).click()
 await expect(reference.getByRole('row').filter({hasText:'O03'}).filter({hasText:'NULL'})).toBeVisible()
})

test('Q102 편집기에서 카드 번호 UNIQUE를 빼면 실패하고 다시 넣으면 통과한다',async({page})=>{
 const design=bank.find(q=>q.id==='Q102')!.solution as Design
 await page.addInitScript(draft=>{
  localStorage.setItem('sap-mentoring-lab-v1',JSON.stringify({last:'Q102',entries:{
   Q102:{draft,attempts:0,wrong:0,hints:0,revealed:false,solved:false,assisted:false},
  }}))
 },design)
 await page.goto('./')
 const card=page.locator('[data-entity="ZEMP_CARD"]')
 await card.getByText('고유 제약',{exact:true}).click()
 await card.getByRole('button',{name:'MANDT+CARD_NO 고유 제약 삭제'}).click()
 await page.getByRole('button',{name:'채점하기'}).click()
 await expect(page.getByText(/고유성 제약 누락/)).toBeVisible()
 await card.locator('details').getByLabel('CARD_NO',{exact:true}).check()
 await card.locator('details').getByLabel('MANDT',{exact:true}).check()
 await card.getByRole('button',{name:'고유 제약 추가'}).click()
 await submit(page)
})
