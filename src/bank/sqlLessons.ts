import type { SqlJoinRule,SqlLesson } from './schema'

type Field = [projection:string,name:string,type:string]
type Script = {fields:Field[]; from:string[]; tail?:string[]}
type Notes = Pick<SqlLesson,'concept'|'takeaway'|'rules'|'codeNotes'|'note'|'bindings'>
const resultTable='gt_result'
function solution(script:Script,notes:Notes,modernOverride:Partial<Script>={}):SqlLesson{
 const make=(script:Script,modern:boolean)=>{
  const projection=script.fields.map(([field],i)=> (i?'       ':'SELECT ')+field+(modern&&i<script.fields.length-1?',':''))
  return [...projection,...modern?[]:['  INTO TABLE '+resultTable],...script.from,...script.tail??[],
   ...modern?['  INTO TABLE @DATA('+resultTable+')']:[]].join('\n')+'.'
 }
 const fields=script.fields.map(([,name,type])=>'         '+name+' TYPE '+type+',')
 return {
  ...notes,
  classic:make(script,false),modern:make({...script,...modernOverride},true),
  declarations:['TYPES: BEGIN OF ty_result,',...fields,'       END OF ty_result.',
   'DATA '+resultTable+' TYPE STANDARD TABLE OF ty_result WITH DEFAULT KEY.'].join('\n'),
  codeNotes:[...notes.codeNotes,['INTO TABLE '+resultTable,'열 순서대로 조회한 행을 사전 선언한 내부 테이블에 담습니다.']],
 }
}
function join(kind:SqlJoinRule['kind'],from:string,to:string,fields:string[],feedback:string):SqlJoinRule{
 return {kind,from,to,keys:fields.map(field=>[field,field]),feedback}
}
const bookingFlight=join('inner','SBOOK','SFLIGHT',['CARRID','CONNID','FLDATE'],'예약과 운항편을 INNER JOIN하고 ON에서 항공사·노선·운항일의 일치를 모두 보장하세요.')
const bookingCustomer:SqlJoinRule={
 kind:'inner',from:'SBOOK',to:'SCUSTOM',keys:[['CUSTOMID','ID']],
 feedback:'예약의 고객번호 CUSTOMID와 고객 테이블의 ID를 ON에서 연결하세요.',
}
const orderCustomer=join('inner','ZORDER_H','ZCUSTOMER',['CUSTOMER_ID'],'주문과 거래처를 CUSTOMER_ID로 INNER JOIN하세요.')
const keepCustomer=join('preserve','ZCUSTOMER','ZORDER_H',['CUSTOMER_ID'],'OUTER JOIN에서 주문이 없는 거래처도 보존하고 ON에서 CUSTOMER_ID를 연결하세요.')
const keepOrder=join('preserve','ZORDER_H','ZORDER_I',['ORDER_ID'],'품목 없는 헤더를 보존하는 OUTER JOIN과 ORDER_ID 매핑이 필요합니다.')
const keepEmployee=join('preserve','ZEMPLOYEE','ZEMP_CARD',['EMP_ID'],'사원증이 없는 사원도 보존하도록 테이블 방향과 ON의 사원 번호를 확인하세요.')
const keepMaterial={
 ...join('preserve','ZMATERIAL','ZMAT_TEXT',['MATERIAL_ID'],'자재를 보존하는 OUTER JOIN의 ON에서 자재 번호와 한국어 조건을 함께 보장하세요.'),
 filter:{field:'SPRAS',value:'3'},
}
const customerFields:Field[]=[['c~customer_id','customer_id','zcustomer-customer_id'],['c~customer_name','customer_name','zcustomer-customer_name']]
const customerFrom=['  FROM zcustomer AS c','  LEFT OUTER JOIN zorder_h AS h','    ON c~customer_id = h~customer_id']

export const sqlLessons:Record<string,SqlLesson>={
 Q086:solution({
  fields:[['b~bookid','bookid','sbook-bookid'],['f~seatsmax','seatsmax','sflight-seatsmax'],['c~name','name','scustom-name']],
  from:['  FROM sbook AS b','  INNER JOIN sflight AS f','    ON b~carrid = f~carrid','   AND b~connid = f~connid',
   '   AND b~fldate = f~fldate','  INNER JOIN scustom AS c','    ON b~customid = c~id'],
 },{
  concept:'INNER JOIN은 ON 조건에 맞는 쌍만 남깁니다. 별칭 b, f, c는 같은 이름의 필드가 어느 표에서 왔는지 구분합니다.',
  takeaway:'예약 한 건을 먼저 정하고, 그 예약에서 날짜별 운항편과 고객 테이블의 행을 각각 한 건씩 찾습니다.',
  rules:[bookingFlight,bookingCustomer],
  codeNotes:[['FROM sbook AS b','예약 번호가 있는 표에서 시작합니다.'],['INNER JOIN sflight','항공사·노선·운항일을 모두 비교해 좌석을 가져옵니다.'],
   ['ON b~customid = c~id','예약의 고객 번호로 고객명을 찾습니다. 실습은 현재 클라이언트 100을 자동 적용합니다.']],
 }),
 Q087:solution({
  fields:[['h~order_id','order_id','zorder_h-order_id'],['c~customer_name','customer_name','zcustomer-customer_name']],
  from:['  FROM zorder_h AS h','  INNER JOIN zcustomer AS c','    ON h~customer_id = c~customer_id'],
 },{
  concept:'외래 키는 다른 표의 원본 행을 찾는 값입니다. JOIN에서는 두 값이 같은 의미를 가져야 합니다.',
  takeaway:'주문 번호는 출력하고, 거래처 테이블을 연결할 때는 주문에 저장된 거래처 번호를 사용합니다.',
  rules:[orderCustomer],
  codeNotes:[['SELECT h~order_id c~customer_name','주문 번호와 고객명 두 열을 요청 순서로 가져옵니다.'],
   ['ON h~customer_id = c~customer_id','주문 자체의 번호 대신 양쪽 거래처 번호를 비교합니다.']],
 }),
 Q088:solution({
  fields:[['c~customer_id','customer_id','zcustomer-customer_id'],['h~order_id','order_id','zorder_h-order_id']],
  from:customerFrom,
 },{
  concept:'LEFT OUTER JOIN은 매치가 없는 왼쪽 행도 보존합니다. 오른쪽에 매치가 없으면 실습의 결과 표에서 NULL이 보입니다.',
  takeaway:'주문 없는 거래처도 결과에 있어야 하므로 거래처를 보존하는 쪽에 놓습니다.',
  rules:[keepCustomer],
  codeNotes:[['FROM zcustomer AS c','모든 거래처가 기준입니다.'],['LEFT OUTER JOIN zorder_h','K03처럼 주문 없는 거래처도 남기고 주문 번호 자리는 NULL로 보여 줍니다.']],
 }),
 Q089:solution({
  fields:[['e~emp_id','emp_id','zemployee-emp_id'],['c~card_no','card_no','zemp_card-card_no']],
  from:['  FROM zemployee AS e','  LEFT OUTER JOIN zemp_card AS c','    ON e~emp_id = c~emp_id'],
 },{
  concept:'OUTER JOIN에서 LEFT는 왼쪽, RIGHT는 오른쪽의 일치하지 않는 행을 보존합니다.',
  takeaway:'보존해야 하는 쪽은 사원입니다. FROM의 순서를 바꾸면 같은 보존 규칙을 반대 방향 JOIN으로 표현할 수 있습니다.',
  note:'RIGHT OUTER JOIN은 ABAP 7.40 SP05부터 지원하는 엄격 표기 대상입니다. 구문법 예시는 사원을 왼쪽에 둔 동등한 LEFT JOIN입니다.',
  rules:[keepEmployee],
  codeNotes:[['FROM zemployee AS e','구문법에서 사원을 왼쪽에 둡니다.'],['ON e~emp_id = c~emp_id','현재 클라이언트 안에서 사원 번호로 카드 발급 정보를 연결합니다.']],
 },{from:['  FROM zemp_card AS c','  RIGHT OUTER JOIN zemployee AS e','    ON c~emp_id = e~emp_id']}),
 Q091:solution({
  fields:[['f~carrid','carrid','sflight-carrid'],['f~fldate','fldate','sflight-fldate'],['b~bookid','bookid','sbook-bookid'],['f~seatsmax','seatsmax','sflight-seatsmax']],
  from:['  FROM sflight AS f','  INNER JOIN sbook AS b','    ON f~carrid = b~carrid','   AND f~connid = b~connid','   AND f~fldate = b~fldate'],
 },{
  concept:'복합 키는 몇 개의 열을 함께 비교해야 같은 행을 찾을 수 있는 식별자입니다.',
  takeaway:'항공사와 노선만 같으면 다른 날짜 예약도 붙습니다. 현재 클라이언트를 적용한 뒤에도 운항일을 ON에서 함께 비교하세요.',
  rules:[bookingFlight],
  codeNotes:[['FROM sflight AS f','날짜별 항공편과 좌석 수를 저장합니다.'],['INNER JOIN sbook AS b','운항편에 연결된 예약만 가져옵니다.'],
   ['ON CARRID · CONNID · FLDATE','동일 항공사, 노선, 날짜를 모두 확인합니다.']],
 }),
 Q092:solution({
  fields:[['h~order_id','order_id','zorder_h-order_id'],['COUNT( * ) AS joined_rows','joined_rows','i'],['COUNT( DISTINCT i~item_no ) AS actual_items','actual_items','i']],
  from:['  FROM zorder_h AS h','  LEFT OUTER JOIN zorder_i AS i','    ON h~order_id = i~order_id'],tail:['  GROUP BY h~order_id'],
 },{
  concept:'COUNT(*)는 연결 결과의 행을 세고, COUNT(DISTINCT 필드)는 NULL을 제외한 서로 다른 값을 셉니다.',
  takeaway:'품목 번호는 주문 안에서 유일합니다. O03은 JOIN에서 한 행을 유지해도 실제 품목 수는 0입니다.',
  rules:[keepOrder],
  codeNotes:[['LEFT OUTER JOIN zorder_i','품목이 없는 주문 헤더도 남깁니다.'],['COUNT( * )','NULL로 채워진 행도 한 줄로 셉니다.'],
   ['COUNT( DISTINCT i~item_no )','품목 번호가 있는 실제 행만 셉니다.'],['GROUP BY h~order_id','주문마다 두 수를 따로 계산합니다.']],
 }),
 Q093:solution({
  fields:[['b~bookid','bookid','sbook-bookid'],['c~name','name','scustom-name'],['r~cityfrom','cityfrom','spfli-cityfrom']],
  from:['  FROM sbook AS b','  INNER JOIN scustom AS c','    ON c~id = b~customid','  INNER JOIN spfli AS r',
   '    ON r~carrid = b~carrid','   AND r~connid = b~connid'],
 },{
  concept:'한 조회에서 두 표 이상을 연결할 때는 각 관계의 키를 따로 확인합니다. 참조 값과 원본 값의 필드명은 다를 수 있습니다.',
  takeaway:'노선 번호는 항공사 안에서만 유일합니다. 항공사를 생략하면 다른 항공사의 출발 도시가 붙습니다.',
  rules:[bookingCustomer,join('inner','SBOOK','SPFLI',['CARRID','CONNID'],'노선을 연결하는 ON에서 항공사와 노선 번호를 모두 비교하세요.')],
  codeNotes:[['JOIN scustom AS c','예약 고객 번호와 고객 테이블의 ID를 연결합니다.'],['JOIN spfli AS r','항공사와 노선의 조합으로 출발 도시를 찾습니다.']],
 }),
 Q094:solution({
  fields:[['h~customer_id','customer_id','zorder_h-customer_id'],['COUNT( DISTINCT h~order_id ) AS order_count','order_count','i'],['SUM( i~qty ) AS total_qty','total_qty','i']],
  from:['  FROM zorder_h AS h','  INNER JOIN zorder_i AS i','    ON h~order_id = i~order_id'],tail:['  GROUP BY h~customer_id'],
 },{
  concept:'헤더를 품목과 연결하면 한 주문이 여러 행으로 펼쳐집니다. 주문 건수와 품목 수량은 서로 다른 기준으로 계산합니다.',
  takeaway:'주문 번호에서만 중복을 제거합니다. 서로 다른 품목의 같은 수량도 합계에는 모두 반영합니다.',
  rules:[join('inner','ZORDER_H','ZORDER_I',['ORDER_ID'],'품목이 있는 주문만 집계하도록 헤더와 품목을 ORDER_ID로 INNER JOIN하세요.')],
  codeNotes:[['COUNT( DISTINCT h~order_id )','같은 주문이 여러 행이어도 한 번 셉니다.'],['SUM( i~qty )','모든 실제 품목의 수량을 합칩니다.'],
   ['GROUP BY h~customer_id','거래처별로 별도 집계합니다.']],
 }),
 Q095:solution({
  fields:[['m~material_id','material_id','zmaterial-material_id'],['t~mat_name','mat_name','zmat_text-mat_name']],
  from:['  FROM zmaterial AS m','  LEFT OUTER JOIN zmat_text AS t','    ON m~material_id = t~material_id',"   AND '3' = t~spras"],
 },{
  concept:'ON은 조인 상대를 고르고, WHERE는 조인 결과 행 자체를 거릅니다.',
  takeaway:'한국어 번역이 없는 자재를 남기려면 언어를 ON에서 제한합니다.',
  note:'구문법 예시에서는 이전 ON 비교의 오른쪽 피연산자 제약을 고려해 t~spras를 오른쪽에 둡니다. 이 과제에서 lv_langu와 sy-langu는 한국어 키 3으로 제공됩니다.',
  bindings:{lv_langu:'3','sy-langu':'3'},
  rules:[keepMaterial],
  codeNotes:[['LEFT OUTER JOIN zmat_text','번역이 없어도 모든 자재를 남깁니다.'],["AND '3' = t~spras",'한국어 번역만 매치합니다. WHERE에 넣으면 번역이 없는 자재까지 빠질 수 있습니다.']],
 },{from:['  FROM zmaterial AS m','  LEFT OUTER JOIN zmat_text AS t','    ON m~material_id = t~material_id',"   AND t~spras = '3'"]}),
 Q100:solution({
  fields:customerFields,from:customerFrom,tail:['  GROUP BY c~customer_id c~customer_name','  HAVING COUNT( DISTINCT h~order_id ) = 0'],
 },{
  concept:'LEFT OUTER JOIN은 주문 없는 거래처도 남깁니다. 집계에서 NULL 주문 번호는 유효 주문으로 계산하지 않습니다.',
  takeaway:'먼저 모든 거래처를 보존하고, 실 주문 건수가 0인 거래처만 남깁니다.',
  note:'구문법 예시는 WHERE에서 LEFT JOIN의 오른쪽 열을 직접 검사하지 않고 그룹별 주문 건수를 비교합니다. 신문법은 오른쪽 주문 번호가 NULL인 행을 바로 고릅니다.',
  rules:[keepCustomer],
  codeNotes:[['LEFT OUTER JOIN zorder_h','주문 없는 거래처도 후보로 남깁니다.'],
   ['HAVING COUNT( DISTINCT h~order_id ) = 0','거래처별 실제 주문 건수가 없을 때만 반환합니다.']],
 },{tail:['  WHERE h~order_id IS NULL']}),
 Q104:solution({
  fields:[['s~supplier_id','supplier_id','zsupplier-supplier_id'],['s~supplier_name','supplier_name','zsupplier-supplier_name'],['SUM( i~qty ) AS total_qty','total_qty','i']],
  from:['  FROM zorder_i AS i','  INNER JOIN zmaterial AS m','    ON i~material_id = m~material_id',
   '  INNER JOIN zsupplier AS s','    ON m~supplier_id = s~supplier_id'],tail:['  GROUP BY s~supplier_id s~supplier_name'],
 },{
  concept:'한 품목에서 자재를 거쳐 주 공급업체를 한 곳씩 찾고, 공급업체별 수량을 더합니다.',
  takeaway:'같은 숫자가 들어 있는 별도 품목은 각각 합산합니다. 품목별 조회 결과가 여러 행으로 늘어나지 않는지도 확인하세요.',
  rules:[join('inner','ZORDER_I','ZMATERIAL',['MATERIAL_ID'],'품목의 자재 코드를 자재 테이블의 MATERIAL_ID와 ON에서 연결하세요.'),
   join('inner','ZMATERIAL','ZSUPPLIER',['SUPPLIER_ID'],'자재의 주 공급업체 코드를 공급업체 테이블의 SUPPLIER_ID와 ON에서 연결하세요.')],
  codeNotes:[['JOIN zmaterial → JOIN zsupplier','품목에서 자재를 찾고 자재에서 공급업체를 찾습니다.'],['SUM( i~qty )','공급업체가 같은 각 품목 수량을 더합니다.'],
   ['GROUP BY 공급업체 번호·이름','보고서에는 공급업체 단위로 한 행을 만듭니다.']],
 },{tail:['  GROUP BY s~supplier_id, s~supplier_name']}),
}
