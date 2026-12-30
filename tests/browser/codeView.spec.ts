import {expect,test,type Page} from '@playwright/test'
import {fieldQuestions} from '../../src/abap/fieldSymbols'

async function open(page:Page,id:string){
 await page.getByRole('button',{name:'문제 목록 · 검색'}).click()
 await page.getByRole('dialog').getByRole('button',{name:new RegExp(id)}).click()
 await expect(page.locator('.question-intro .qid')).toHaveText(id)
}

test('제공 코드의 줄 번호, 복사, 접기와 전체 높이',async({page,context})=>{
 await context.grantPermissions(['clipboard-read','clipboard-write'])
 await page.goto('./')
 const source=page.locator('.abap-snippet')
 expect(await source.evaluate(el=>el.clientHeight)).toBeLessThan(70)
 for(const id of ['F10','F17','F18']){
  await open(page,id)
  const code=fieldQuestions.find(q=>q.id===id)!.sourceCode!
  await expect(source.locator('.source-number')).toHaveCount(code.split('\n').length)
  expect(await source.textContent()).toBe(code)
  await page.getByRole('button',{name:'제공 코드 복사'}).click()
  await expect(page.getByText('복사됨')).toBeVisible()
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(code)
  expect(await source.evaluate(el=>el.scrollHeight>el.clientHeight&&el.clientHeight<=360)).toBe(true)
  await source.evaluate(el=>el.scrollTop=el.scrollHeight)
  await expect(source.locator('.source-number').last()).toBeInViewport()
  await page.getByRole('button',{name:'전체 코드 보기'}).click()
  expect(await source.evaluate(el=>el.clientHeight===el.scrollHeight)).toBe(true)
  await page.getByRole('button',{name:'기본 높이로'}).click()
  await page.getByRole('button',{name:'접기',exact:true}).click()
  await expect(source).toBeHidden()
  await page.getByRole('button',{name:'펼치기',exact:true}).click()
  await expect(source).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
 }
})

test('편집, 실행 취소와 다시 실행, 단축키, 확장 후 선택과 기록',async({page})=>{
 await page.goto('./')
 await open(page,'F10')
 const editor=page.locator('textarea')
 const answer=fieldQuestions[9].solution
 const first=answer.split('\n')[0]
 await editor.fill(first)
 await editor.press('Enter')
 await expect(editor).toHaveValue(first+'\n  ')
 await editor.press('Control+z')
 await expect(editor).toHaveValue(first)
 await editor.press('Control+Shift+z')
 await expect(editor).toHaveValue(first+'\n  ')
 await editor.fill(answer)
 await editor.press('Control+a')
 await editor.press('Tab')
 await expect(editor).toHaveValue(answer.split('\n').map(line=>'  '+line).join('\n'))
 await editor.press('Shift+Tab')
 await expect(editor).toHaveValue(answer)
 await editor.press('Control+Enter')
 await expect(page.locator('.feedback.correct')).toBeVisible()
 await editor.evaluate((el:HTMLTextAreaElement)=>el.setSelectionRange(8,15))
 for(const name of ['실습 확장','자료와 함께 보기']){
  await page.getByRole('button',{name,exact:true}).click()
  await expect(editor).toHaveValue(answer)
  expect(await editor.evaluate((el:HTMLTextAreaElement)=>[el.selectionStart,el.selectionEnd])).toEqual([8,15])
  await expect(page.locator('.feedback.correct')).toBeVisible()
 }
 await page.reload()
 await open(page,'F10')
 await expect(editor).toHaveValue(answer)
 await expect(page.getByText('직접 해결',{exact:true})).toBeVisible()
})

test('마지막 줄, 스크롤 정렬과 콘텐츠 너비에 따른 배치',async({page})=>{
 await page.goto('./')
 await open(page,'F18')
 const editor=page.locator('textarea')
 await editor.fill('WRITE gv_num.\n'.repeat(50)+'WRITE '+ 'a'.repeat(180)+'.')
 await editor.press('Control+End')
 await expect(page.locator('.line-nums .current-line')).toHaveText('51')
 await expect.poll(()=>page.evaluate(()=>{
  const [input,pre,gutter]=['textarea','.code-area pre','.line-nums'].map(sel=>document.querySelector(sel)!)
  return input.scrollTop>0&&input.scrollLeft>0&&pre.scrollTop===input.scrollTop&&pre.scrollLeft===input.scrollLeft&&gutter.scrollTop===input.scrollTop
 })).toBe(true)
 await page.locator('.code-line').last().scrollIntoViewIfNeeded()
 const last=await page.locator('.code-line').last().boundingBox()
 const footer=await page.locator('.practice-actions').boundingBox()
 expect(last!.y+last!.height).toBeLessThanOrEqual(footer!.y+1)
 await page.setViewportSize({width:970,height:740})
 const menu=page.getByRole('button',{name:'챕터 메뉴'}).filter({visible:true})
 if(await menu.getAttribute('aria-expanded')==='false') await menu.click()
 await expect(page.locator('.code-lab')).toHaveCSS('display','block')
 await menu.click()
 await expect(page.locator('.code-lab')).toHaveCSS('display','grid')
})
