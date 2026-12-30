import type { Question } from '../bank/schema'

export const fieldChapters = [
 '필드심볼 기초', '구조체와 필드심볼', '내부 테이블과 필드심볼', '동적 데이터 접근', '종합 응용 실습',
]

const practiceSteps:Record<number,string[]>={
 17:[
  'gt_data를 한 행씩 읽고 날짜 20260103에서 월 01이 어디에 있는지 찾습니다.',
  '01을 고정 문자열에 붙여 GS_OUTPUT-MON01을 만듭니다.',
  '연결에 성공하면 현재 값에 1을 더합니다. 세 번째 예약도 같은 칸에 더해지는지 확인하세요.',
 ],
 18:[
  '여섯 명 중 처음 다섯 행만 읽고 현재 순위를 한 자리 문자로 옮깁니다.',
  '첫 행에서는 GS_TOP5-ID1에 customid를 넣는 부분부터 작성하세요.',
  '연결과 성공 확인을 한 묶음으로 복사한 뒤 NAME에는 name, DAYS에는 days를 대응시키세요.',
  '다섯 번째 행에서는 ID5, NAME5, DAYS5가 선택되는지 확인하세요.',
 ],
}

function exercise(n:number, title:string, sourceCode:string, context:string, task:string,
 hints:[string,string], solution:string, explanation:string, wrong:string, alternatives?:string[]):Question<'abap'> {
 const chapter = n<=5?1:n<=7?2:n<=12?3:n<=16?4:5
 const id='F'+String(n).padStart(2,'0')
 return {
  id,displayId:id,chapter,title,kind:'abap',curriculum:true,level:chapter<=2?'기초':chapter<=4?'중급':'심화',
  sourceCode,context,task,goal:task,hints,solution,explanation,wrong,alternatives,
  steps:practiceSteps[n],
  concept:fieldChapters[chapter-1],tables:[],extraData:{},
  criteria:'제공 코드 뒤에 추가할 부분만 작성하세요. '+task+' 예제와 동등한 지원 구문을 비교하며 실제 ABAP을 실행하지 않습니다.',
  error:hints[1],resource:'https://github.com/SAP-samples/abap-cheat-sheets',
 }
}

const num='DATA gv_num TYPE i VALUE 10.'
const symbol='FIELD-SYMBOLS <fs_num> TYPE i.'
const bind='ASSIGN gv_num TO <fs_num>.'
const linked=[num,symbol,'',bind].join('\n')
const student=`TYPES: BEGIN OF ts_student,
         name  TYPE string,
         score TYPE i,
       END OF ts_student.

DATA gs_student TYPE ts_student.

gs_student-name  = 'LEE'.
gs_student-score = 70.`
const bindStudent=`FIELD-SYMBOLS <fs_student> TYPE ts_student.
ASSIGN gs_student TO <fs_student>.`

const priceTable=`TYPES: BEGIN OF ts_item,
         id    TYPE i,
         price TYPE i,
       END OF ts_item.

DATA gt_data TYPE STANDARD TABLE OF ts_item
             WITH NON-UNIQUE KEY id.
DATA gs_data LIKE LINE OF gt_data.`
const priceRows=[800,1000,1500].map((price,i)=>`gs_data-id    = ${i+1}.
gs_data-price = ${price}.
APPEND gs_data TO gt_data.`).join('\n\n')
const row='FIELD-SYMBOLS <fs_data> LIKE LINE OF gt_data.'
const prices=[priceTable,priceRows].join('\n\n')
const items=[priceTable,row,'* 상품별 초기 가격\n'+priceRows].join('\n\n')
const copyLoop=`LOOP AT gt_data INTO gs_data.
  gs_data-price = gs_data-price * 2.
  MODIFY gt_data FROM gs_data.
ENDLOOP.`
const directLoop=`LOOP AT gt_data ASSIGNING <fs_data>.
  <fs_data>-price = <fs_data>-price * 2.
ENDLOOP.`

const any='FIELD-SYMBOLS <fs_comp> TYPE any.'
const dynamic='ASSIGN (gv_fname) TO <fs_comp>.'
const component='ASSIGN COMPONENT gv_fname OF STRUCTURE gs_data TO <fs_comp>.'
const safe='IF sy-subrc = 0.'
const safety='실패해도 이전 연결이 남을 수 있어요. IS ASSIGNED는 연결 유무만 알려 주므로 방금 시도한 연결의 성공은 바로 다음 줄에서 sy-subrc = 0으로 확인합니다.'
const names=`DATA gv_fname TYPE string.
DATA pv_value TYPE i VALUE 99.`
const profile=`DATA: BEGIN OF gs_data,
        name TYPE string VALUE 'LEE',
        city TYPE string VALUE 'SEOUL',
      END OF gs_data.

DATA pv_value TYPE string VALUE 'KIM'.
DATA gv_fname TYPE string.

${any}`
const update=(assign=dynamic)=>`${assign}
${safe}
  <fs_comp> = pv_value.
ENDIF.`
const byIndex="gv_fname = 'GV_NUM' && gv_index."
const byField="gv_fname = 'GS_DATA-' && gv_field."

const months=Array.from({length:12},(_,i)=>'mon'+String(i+1).padStart(2,'0')+' TYPE i')
const dates=`DATA: BEGIN OF gs_output,
        ${months.join(',\n        ')},
      END OF gs_output.

DATA: BEGIN OF gs_data,
        fldate TYPE d,
      END OF gs_data.
DATA gt_data LIKE STANDARD TABLE OF gs_data.

DATA gv_fname TYPE string.

${any}

* 예약일 입력 (같은 달의 예약 포함)
${['20260103','20260312','20260124','20261201'].map(date=>`gs_data-fldate = '${date}'.
APPEND gs_data TO gt_data.`).join('\n\n')}

* YYYYMMDD에서 +4(2)는 앞의 4자리를
* 건너뛰고 월 두 자리를 읽습니다.`
const countMonths=`LOOP AT gt_data INTO gs_data.
  gv_fname = 'GS_OUTPUT-MON' && gs_data-fldate+4(2).
  ${dynamic}
  ${safe}
    <fs_comp> = <fs_comp> + 1.
  ENDIF.
ENDLOOP.`

const ranks=[1,2,3,4,5]
const fields=[['ID','customid'],['NAME','name'],['DAYS','days']]
const customers=`DATA: BEGIN OF gs_top5,
        ${ranks.map(i=>`id${i} TYPE i,\n        name${i} TYPE string,\n        days${i} TYPE i`).join(',\n\n        ')},
      END OF gs_top5.

DATA: BEGIN OF gs_data,
        customid TYPE i,
        name     TYPE string,
        days     TYPE i,
      END OF gs_data.
DATA gt_data LIKE STANDARD TABLE OF gs_data.

DATA gv_num2 TYPE n LENGTH 1.
DATA gv_fname TYPE string.

${any}

* 고객별 이용 일수
${['KIM','LEE','PARK','CHOI','HAN','OH'].map((name,i)=>`gs_data-customid = ${101+i}.
gs_data-name     = '${name}'.
gs_data-days     = ${30-i*4}.
APPEND gs_data TO gt_data.`).join('\n\n')}

SORT gt_data BY days DESCENDING.`
const placeTop=`LOOP AT gt_data INTO gs_data TO 5.
  gv_num2 = sy-tabix.
${fields.map(([prefix,field])=>`
  gv_fname = 'GS_TOP5-${prefix}' && gv_num2.
  ${dynamic}
  ${safe}
    <fs_comp> = gs_data-${field}.
  ENDIF.`).join('\n')}
ENDLOOP.`

export const fieldQuestions:Question<'abap'>[]=[
 exercise(1,'필드심볼 선언하기',num,
 '필드심볼은 원본에 붙이는 별명입니다. 제공 코드 아래에 이어질 한 줄만 에디터에 적어 보세요.',
 '정수형(i) 필드심볼 <fs_num>을 선언하세요. 아직 gv_num에 연결하지 않습니다.',
 ['변수를 만드는 DATA와 달리 별명을 준비하는 키워드는 FIELD-SYMBOLS입니다.','이름을 꺾쇠로 감싸고 뒤에 TYPE i를 붙인 뒤 마침표로 끝내세요.'],
 symbol,'선언으로 정수에 붙일 별명만 준비했습니다. 아직 가리키는 대상이 없으므로 값을 읽을 수 없습니다.',
 'DATA fs_num TYPE i.'),
 exercise(2,'변수에 연결하고 값 출력하기',num+'\n'+symbol,
 'gv_num에는 10이 들어 있습니다. 별명을 통해 이 값을 읽어 봅니다.',
 'gv_num을 <fs_num>에 연결하고 필드심볼로 10을 출력하세요.',
 ['등호로 값을 복사하면 두 값이 따로 남습니다. 여기서는 원본을 가리켜야 합니다.','ASSIGN 뒤에 원본, TO 뒤에 별명을 쓰고 WRITE로 별명을 출력하세요.'],
 bind+'\nWRITE <fs_num>.','ASSIGN은 10을 복사하지 않습니다. WRITE가 별명을 따라가서 그때의 gv_num 값을 읽습니다.',
 'WRITE gv_num.',[bind+'\nWRITE / <fs_num>.']),
 exercise(3,'복사본과 원본 비교하기',num+'\nDATA gv_copy TYPE i.\n'+symbol+'\n\ngv_copy = gv_num.',
 'gv_copy에 10을 복사했습니다. 원본만 바꾸면 복사본은 어떻게 될까요?',
 'gv_num에 <fs_num>을 연결하고 별명으로 100을 대입하세요. 결과는 gv_num = 100, gv_copy = 10입니다.',
 ['이미 만든 복사본에는 다시 대입할 필요가 없습니다.','ASSIGN으로 원본에 연결한 뒤 등호 왼쪽에 <fs_num>을 두세요.'],
 bind+'\n<fs_num> = 100.','gv_copy는 복사한 시점의 값을 보관합니다. <fs_num>에 쓴 100은 gv_num에 바로 저장됩니다.',
 'gv_num = 100.'),
 exercise(4,'하나의 별명을 다른 변수에 다시 연결하기',`DATA gv_num1 TYPE i VALUE 1.
DATA gv_num2 TYPE i VALUE 2.
${symbol}`,
 '별명 하나로 두 변수의 값을 차례로 바꿉니다.',
 '먼저 gv_num1을 100으로, 다음에 gv_num2를 200으로 바꾸세요. 두 번 모두 <fs_num>을 사용하세요.',
 ['한 번에 한 대상만 가리킵니다. 첫 번째 값을 쓴 뒤 대상을 바꾸세요.','각 변수마다 ASSIGN과 별명을 통한 대입을 한 쌍으로 작성하세요.'],
 `ASSIGN gv_num1 TO <fs_num>.
<fs_num> = 100.

ASSIGN gv_num2 TO <fs_num>.
<fs_num> = 200.`,'두 번째 연결은 별명이 가리키는 곳만 바꿉니다. 첫 번째 변수에는 100이 그대로 남습니다.',
 'ASSIGN gv_num1 TO <fs_num>. <fs_num> = 100. <fs_num> = 200.'),
 exercise(5,'연결 여부를 확인하고 안전하게 쓰기',linked,
 '연결되지 않은 별명으로 값을 쓰면 실행 중 오류가 날 수 있습니다.',
 'IF로 <fs_num>이 연결된 경우에만 별명에 100을 쓰세요. 지금은 gv_num이 100이 됩니다.',
 ['데이터 값이 0인지와 별명이 연결됐는지는 다른 질문입니다.','IF 조건에 별명과 IS ASSIGNED를 쓰고 대입 뒤 ENDIF로 닫으세요.'],
 'IF <fs_num> IS ASSIGNED.\n  <fs_num> = 100.\nENDIF.',
 '연결이 없으면 IF 안을 건너뜁니다. 여기서는 이미 연결되어 있으므로 원본에 100을 씁니다.','<fs_num> = 100.'),
 exercise(6,'학생 구조체 전체에 연결하기',student,
 '구조체(Structure)는 이름과 점수처럼 관련 있는 값을 한 묶음으로 담습니다.',
 'ts_student 타입의 <fs_student>를 선언하고 gs_student 전체에 연결하세요. 이름과 점수는 그대로 둡니다.',
 ['타입 이름은 설계도이고 변수 이름은 실제 학생 한 명입니다.','TYPE 뒤에는 ts_student를, ASSIGN 뒤에는 gs_student를 쓰세요.'],
 bindStudent,'구조체 전체를 연결해 두면 같은 별명으로 이름과 점수 모두에 접근할 수 있습니다.',
 'FIELD-SYMBOLS <fs_student> TYPE ts_student.',[bindStudent.replace('TYPE ts_student','LIKE gs_student')]),
 exercise(7,'별명으로 이름과 점수 변경하기',student+'\n\n'+bindStudent,
 '별명이 가리키는 학생의 정보는 현재 LEE, 70점입니다.',
 '별명을 통해 이름을 KIM으로, 점수를 90으로 변경하세요. gs_student에 두 값이 반영되어야 합니다.',
 ['구조체에서 열을 고르듯 별명 뒤에 하이픈과 필드명을 붙입니다.','<fs_student>-name에는 따옴표로 감싼 문자, score에는 숫자를 대입하세요.'],
 "<fs_student>-name  = 'KIM'.\n<fs_student>-score = 90.",
 '별명 뒤의 필드명은 원본에서 바꿀 위치를 고릅니다. 다른 곳에 다시 복사할 필요가 없습니다.',
 "gs_student-name = 'KIM'. gs_student-score = 90.",["<fs_student>-score = 90.\n<fs_student>-name = 'KIM'."]),
 exercise(8,'내부 테이블의 한 행 타입 선언하기',prices,
 '상품 목록 전체가 아니라 한 상품의 번호와 가격을 함께 다룰 준비를 합니다.',
 'LIKE LINE OF로 gt_data 한 행과 같은 타입의 <fs_data>를 선언하세요.',
 ['테이블 자체와 그 안의 한 행은 타입이 다릅니다.','FIELD-SYMBOLS와 별명 다음에 LIKE LINE OF와 테이블 이름을 쓰세요.'],
 row,'LIKE LINE OF는 한 행의 모양을 가져옵니다. 선언만으로 첫 행이 선택되지는 않습니다.',
 'FIELD-SYMBOLS <fs_data> LIKE gt_data.'),
 exercise(9,'복사한 행을 MODIFY로 반영하기',prices,
 '가격이 800, 1000, 1500인 상품을 두 배로 올립니다. 먼저 작업 공간(Work Area)을 복습하세요.',
 'LOOP AT … INTO로 gs_data에 한 행씩 복사하고 가격을 두 배로 바꾼 뒤 MODIFY로 반영하세요. 결과는 1600, 2000, 3000입니다.',
 ['gs_data만 바꾸면 다음 행을 읽을 때 변경한 값이 사라집니다.','반복문 안에서 가격을 계산한 다음 MODIFY gt_data FROM gs_data로 현재 행을 갱신하세요.'],
 copyLoop,'INTO가 만든 복사본과 원본 행은 별개입니다. 이 표준 테이블에서는 반복 중 MODIFY로 현재 행을 덮어씁니다. 키인 id는 그대로입니다.',
 copyLoop.replace('  MODIFY gt_data FROM gs_data.\n',''),[copyLoop.replace('FROM gs_data.', 'FROM gs_data TRANSPORTING price.')]),
 exercise(10,'LOOP AT ASSIGNING으로 원본 가격 바꾸기',items,
 '앞 문제와 같은 상품입니다. 이번에는 복사본을 만들지 않고 가격을 바꿉니다.',
 'LOOP AT … ASSIGNING으로 각 행을 <fs_data>에 연결하고 가격을 두 배로 만드세요. MODIFY 없이 1600, 2000, 3000이 되어야 합니다.',
 ['INTO 자리에 ASSIGNING을 쓰면 현재 행에 별명이 붙습니다.','반복문 안에서 <fs_data>-price를 읽고 같은 필드에 두 배 값을 쓰세요.'],
 directLoop,'현재 행의 가격 칸에 직접 쓰므로 MODIFY가 필요 없습니다. 다음 반복에서는 같은 별명이 다음 상품을 가리킵니다.',copyLoop),
 exercise(11,'기준 가격 이상인 행만 변경하기',items,
 '가격이 1000인 상품도 인상 대상입니다. 경계에 있는 값을 눈여겨보세요.',
 'ASSIGNING 반복문 안에서 IF로 가격이 1000 이상인 경우에만 두 배로 올리세요. 결과는 800, 2000, 3000입니다.',
 ['현재 행의 price를 비교해야 합니다.','>=로 경계를 포함하고 ENDIF를 ENDLOOP 앞에 놓으세요.'],
 `LOOP AT gt_data ASSIGNING <fs_data>.
  IF <fs_data>-price >= 1000.
    <fs_data>-price = <fs_data>-price * 2.
  ENDIF.
ENDLOOP.`,'800인 첫 행은 조건이 거짓이라 대입을 건너뜁니다. 나머지 두 행만 원본 가격이 바뀝니다.',directLoop),
 exercise(12,'READ TABLE로 첫 행에 직접 접근하기',items,
 '한 상품만 바꿀 때는 전체를 순회할 필요가 없습니다. 조회에 성공하면 sy-subrc가 0입니다.',
 'READ TABLE … ASSIGNING으로 첫 행을 읽고 성공했을 때만 별명으로 가격을 500으로 바꾸세요. 나머지는 1000, 1500입니다.',
 ['ABAP에서 첫 행의 인덱스는 1입니다.','INDEX 1로 읽은 직후 IF sy-subrc = 0으로 대입을 감싸세요.'],
 `READ TABLE gt_data ASSIGNING <fs_data> INDEX 1.
${safe}
  <fs_data>-price = 500.
ENDIF.`,'INTO는 한 행을 복사하고 ASSIGNING은 원본 행에 연결합니다. 조회가 실패하면 가격을 쓰지 않습니다.',
 'READ TABLE gt_data ASSIGNING <fs_data> INDEX 1. <fs_data>-price = 500.'),
 exercise(13,'TYPE ANY와 문자열로 변수 찾기',[num,names,"","gv_fname = 'GV_NUM'."].join('\n'),
 '이번에는 연결할 변수의 이름이 문자열에 들어 있습니다. 이름으로 대상을 찾는 작업은 실패할 수도 있습니다.',
 'TYPE ANY로 <fs_comp>를 선언하고 gv_fname 속 이름으로 동적 연결을 시도하세요. 성공할 때만 별명에 pv_value를 넣어 gv_num을 99로 바꾸세요.',
 ['TYPE ANY는 대상의 구체적인 타입을 미리 고정하지 않습니다.','ASSIGN에서 이름을 담은 변수를 괄호로 감싸세요. 바로 이어 IF sy-subrc = 0으로 대입을 보호하세요.'],
 [any,dynamic,safe,'  <fs_comp> = pv_value.','ENDIF.'].join('\n'),
 'TYPE ANY는 숫자와 문자처럼 서로 다른 타입에도 연결할 수 있습니다. 괄호가 없으면 gv_fname 자체에 연결됩니다. 괄호를 쓰면 그 안의 GV_NUM을 이름으로 해석합니다. '+safety,
 any+'\n'+update('ASSIGN gv_fname TO <fs_comp>.')),
 exercise(14,'번호를 붙여 변수명 만들기',`DATA gv_num1 TYPE i VALUE 10.
DATA gv_num2 TYPE i VALUE 20.
DATA gv_num3 TYPE i VALUE 30.
DATA gv_index TYPE c LENGTH 1 VALUE '2'.
${names}

${any}`,
 'gv_index에는 공백 없이 문자 한 자리만 들어 있습니다.',
 '&&로 GV_NUM과 gv_index를 이어 gv_fname에 저장하세요. 동적 연결 성공 시에만 pv_value를 쓰세요. 세 값은 10, 99, 30이 됩니다.',
 ['글자 2를 붙이면 값 20이 아니라 이름 GV_NUM2가 만들어집니다.','고정 부분은 따옴표로 감싸고 gv_index는 변수로 두세요. 연결 직후 sy-subrc를 검사하세요.'],
 byIndex+'\n'+update(),'번호가 바뀌면 같은 코드로 다른 변수에 쓸 수 있습니다. '+safety,
 "gv_fname = 'GV_NUM2'.\n"+update()),
 exercise(15,'구조체와 필드명을 이어서 접근하기',profile+"\nDATA gv_field TYPE string VALUE 'NAME'.",
 '이번에는 변수 이름에 구조체의 필드 이름까지 붙여 봅니다.',
 '&&로 GS_DATA-와 gv_field를 이어 gv_fname에 넣고 동적 연결에 성공하면 pv_value를 쓰세요. 이름은 KIM, 도시는 SEOUL입니다.',
 ['완성될 경로는 GS_DATA-NAME입니다. 하이픈도 문자열의 일부입니다.','전체 경로를 만든 뒤 ASSIGN (gv_fname)을 사용하고 sy-subrc를 확인하세요.'],
 byField+'\n'+update(),'전체 경로가 이름 칸을 가리키므로 도시는 그대로 남습니다. '+safety,
 "gv_fname = 'GS_DATA' && gv_field.\n"+update()),
 exercise(16,'ASSIGN COMPONENT로 필드 선택하기',profile+"\n\ngv_fname = 'NAME'.",
 '구조체는 gs_data로 정해져 있고 필드명만 달라집니다.',
 'ASSIGN COMPONENT로 gv_fname이 지정한 칸에 연결하고 성공한 경우에만 pv_value를 쓰세요. 이름만 KIM으로 바뀝니다.',
 ['전체 경로를 조립하지 않아도 구조체 안에서 NAME을 찾을 수 있습니다.','COMPONENT 뒤에 필드명 변수, OF STRUCTURE 뒤에 구조체, TO 뒤에 별명을 놓고 sy-subrc를 검사하세요.'],
 update(component),'일반 동적 ASSIGN에는 전체 경로를 주지만 여기서는 구조체와 필드명을 따로 줍니다. '+safety,update()),
 exercise(17,'예약일로 월별 건수 누적하기',dates,
 '예약 한 행이 한 건입니다. 1월 예약 두 건은 같은 칸에 모아야 합니다.',
 'gt_data를 gs_data로 순회하며 &&로 월별 경로를 gv_fname에 만드세요. 동적 연결에 성공하면 해당 칸을 1씩 늘리세요. MON01은 2, MON03과 MON12는 각 1, 나머지는 0입니다.',
 ['fldate+4(2)로 01처럼 앞의 0까지 가져오세요. 숫자로 바꾸면 MON1이 됩니다.','GS_OUTPUT-MON 뒤에 월을 붙이고 ASSIGN 직후 sy-subrc가 0이면 별명의 기존 값에 1을 더하세요.'],
 countMonths,'1월을 다시 만나면 같은 MON01을 읽습니다. 처음 저장한 1에 1을 더해 2가 됩니다. '+safety,
 countMonths.replace('<fs_comp> + 1','1')),
 exercise(18,'상위 5명을 순위별 필드에 배치하기',customers,
 '이용 일수 내림차순으로 정렬한 여섯 명 중 다섯 명을 한 구조체에 옮깁니다. gv_num2는 순위를 한 자리 문자로 담습니다.',
 'LOOP 범위를 5행까지로 제한하세요. sy-tabix를 gv_num2에 담고 &&로 gv_fname에 경로를 만드세요. ID·NAME·DAYS 각각 동적 연결 성공 시에만 값을 쓰세요. 1위는 101/KIM/30, 5위는 105/HAN/14이며 OH는 제외합니다.',
 ['LOOP AT gt_data INTO gs_data에 TO 5를 붙이세요. sy-tabix는 현재 행 번호입니다.','GS_TOP5-ID에 순위를 붙여 customid를 옮기고 NAME과 DAYS도 반복하세요. 매번 sy-subrc를 새로 확인하세요.'],
 placeTop,'첫 행의 1을 붙이면 ID1, NAME1, DAYS1이 됩니다. 이렇게 다섯 행에서 15칸을 채웁니다. '+safety,
 placeTop.replace(' TO 5','')),
]
