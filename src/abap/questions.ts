import type { Question } from '../bank/schema'

export const abapChapters = [
 'ABAP 프로그램 구조 및 Event', '데이터 타입 및 변수 선언', 'Selection Screen', 'RANGE 및 조회 조건',
 '문자열 및 날짜 처리', 'DB 데이터 조회 및 JOIN', 'Internal Table 및 Work Area', 'Function Module',
 'Domain Fixed Value 및 Text', '거리 단위 변환 및 분기', 'COLLECT 및 데이터 집계', '조건문 및 고객 등급',
 'SALV 및 Method 호출', '사원정보 조회 종합 실습', '고객 마일리지 종합 실습',
]

type Material = {sourceCode?:string;sample?:Question['sample']}
type Lesson = [id:string, title:string, context:string, task:string, hints:[string,string], explanation:string]
function base(chapter:number, [id,title,context,task,hints,explanation]:Lesson, material:Material) {
 return {id:'A'+id,displayId:'A'+id,chapter,title,context,task,hints,explanation,...material,
  level:(chapter>=14?'심화':chapter>=7?'중급':'기초') as Question['level'],goal:task,tables:[],extraData:{},curriculum:true,
  concept:abapChapters[chapter-1],resource:'https://github.com/SAP-samples/abap-cheat-sheets'}
}
function code(chapter:number, lesson:Lesson, solution:string, wrong:string, error:string, material:Material={}, alternatives:string[]=[]):Question<'abap'> {
 return {...base(chapter,lesson,material),kind:'abap',solution,wrong,error,alternatives,
  criteria:'구문 검증 · 제시된 변수와 문장을 확인합니다. 공백, 대소문자, 주석 및 등록된 대체 풀이를 허용합니다.'}
}
function choose(chapter:number, lesson:Lesson, solution:string, distractors:string[], error:string, material:Material={}):Question<'choice'> {
 return {...base(chapter,lesson,material),kind:'choice',solution,wrong:distractors[0],options:[solution,...distractors],error,
  criteria:'주어진 코드와 데이터에서 성립하는 결과를 선택합니다.'}
}

const genderRow = (value:string) => `rs_gesch-sign = 'I'.
rs_gesch-option = 'EQ'.
rs_gesch-low = '${value}'.
APPEND rs_gesch TO rt_gesch.`
const rangeDecl = 'DATA rt_gesch TYPE RANGE OF yt1001_f00-gesch.\nDATA rs_gesch LIKE LINE OF rt_gesch.'
const quarterCall = "CALL FUNCTION 'HR_99S_GET_QUARTER'\n  EXPORTING im_date = gs_data-fldate\n  IMPORTING ex_quarter = gs_quarter."
const gradeCode = `IF gs_output-mileage >= 100000 OR gs_output-book_cnt >= 50.
  gs_output-grade = 'P'.
ELSEIF gs_output-mileage >= 50000 OR gs_output-book_cnt >= 30.
  gs_output-grade = 'D'.
ELSEIF gs_output-mileage >= 30000 OR gs_output-book_cnt >= 20.
  gs_output-grade = 'G'.
ELSE.
  gs_output-grade = 'S'.
ENDIF.`
const viewFilter = `WHERE pernr IN so_pernr AND orgeh IN so_orgeh
  AND ename LIKE gv_name AND orgtx LIKE gv_orgtx
  AND gesch IN rt_gesch AND gbdat BETWEEN gv_begda AND gv_endda.`
const bookingFrom = `FROM scustom AS a INNER JOIN sbook AS b ON a~id = b~customid
  INNER JOIN spfli AS c ON b~carrid = c~carrid AND b~connid = c~connid`
const bookingWhere = `WHERE a~id IN @so_id AND b~fldate IN @so_fdt
  AND a~name LIKE @gv_name AND b~cancelled <> 'X'`
const bookingSelect = `SELECT a~id, a~name, b~fldate, c~distance, c~distid
  ${bookingFrom}
  ${bookingWhere}
  INTO CORRESPONDING FIELDS OF TABLE @gt_data.`
const bookingClassic = `SELECT a~id a~name b~fldate c~distance c~distid
  INTO CORRESPONDING FIELDS OF TABLE gt_data
  ${bookingFrom}
  ${bookingWhere.replaceAll('@','')}.`
const conversion = `CALL FUNCTION 'UNIT_CONVERSION_SIMPLE'
  EXPORTING input = gs_data-distance unit_in = 'KM' unit_out = 'MI'
  IMPORTING output = gs_output-mileage
  EXCEPTIONS OTHERS = 1.
IF sy-subrc <> 0.
  CONTINUE.
ENDIF.
gs_output-distid = 'MI'.`
const domainRead = `READ TABLE gt_gentext INTO gs_gentext
  WITH KEY domvalue_l = gs_data-gesch.
IF sy-subrc = 0.
  gs_output-gestx = gs_gentext-ddtext.
ENDIF.`
const factory = `CALL METHOD cl_salv_table=>factory
  IMPORTING r_salv_table = go_salv
  CHANGING t_table = gt_output.`
const columns = `go_columns = go_salv->get_columns( ).
go_columns->set_optimize( value = abap_true ).`
const dates = `so_fdt-sign = 'I'.
so_fdt-option = 'BT'.
so_fdt-low(4) = sy-datum(4) - 1.
so_fdt-low = so_fdt-low(4) && '0101'.
so_fdt-high = sy-datum.
APPEND so_fdt.`
const dateGuard = `IF so_fdt[] IS INITIAL.
  MESSAGE e009(zmessage_f00).
ENDIF.`
const nameGuard = `IF pa_name IS NOT INITIAL AND strlen( pa_name ) < 3.
  MESSAGE e010(zmessage_f00).
ENDIF.`
const age = `CALL FUNCTION 'Z_CALC_AGE_F00'
  EXPORTING iv_birth = gs_data-gbdat
  IMPORTING ev_lage = gs_output-age.`
const tenure = `CALL FUNCTION 'FIMA_DAYS_AND_MONTHS_AND_YEARS'
  EXPORTING i_date_from = gs_data-begda i_date_to = sy-datum
  IMPORTING e_years = gv_wyear.`
const quarterFields = `CASE gs_quarter-q.
  WHEN '01'.
    gs_output-quater1 = gs_output-mileage.
  WHEN '02'.
    gs_output-quater2 = gs_output-mileage.
  WHEN '03'.
    gs_output-quater3 = gs_output-mileage.
  WHEN '04'.
    gs_output-quater4 = gs_output-mileage.
ENDCASE.`
const collect = `gs_output-book_cnt = 1.
COLLECT gs_output INTO gt_output.
CLEAR gs_output.`

const questions:Question[] = [
 choose(1,['001','처음 화면의 조회 기간','YEXAM_02_ABAP_F00에서 날짜를 입력하기 전에 기본 조회 기간을 채웁니다.','기본값을 설정할 Event를 고르세요.',['기본값은 화면을 처음 표시할 때 필요합니다.','입력 후 검증하는 Event와 구분하세요.'],'INITIALIZATION에서 Selection Screen이 표시되기 전에 기본값을 준비합니다.'],'INITIALIZATION',['AT SELECTION-SCREEN','START-OF-SELECTION'],'입력값을 받고 실행하는 시점과 처음 화면을 준비하는 시점을 구분하세요.'),
 choose(1,['002','리포트 실행 흐름','사용자가 초기 화면에서 입력을 마친 뒤 정상적으로 실행합니다.','Event 호출 순서를 고르세요.',['시작 전에 기본 입력값을 준비합니다.','입력이 올바르면 본 조회로 넘어갑니다.'],'기본값을 준비한 뒤 화면 입력을 검증합니다. 검증에 성공한 실행 요청에서 START-OF-SELECTION으로 넘어갑니다.'],'INITIALIZATION → AT SELECTION-SCREEN → START-OF-SELECTION',['INITIALIZATION → START-OF-SELECTION → AT SELECTION-SCREEN','AT SELECTION-SCREEN → INITIALIZATION → START-OF-SELECTION'],'DB 조회가 입력 오류 검증보다 먼저 실행되는지 다시 확인하세요.'),
 code(1,['003','입력값 검증 위치','고객 이름 검증에 사용하는 실행문은 제공합니다.','이 검증을 실행할 Event 헤더만 작성하세요.',['조회 실행 전에 화면 입력을 검사합니다.','Event 헤더 자체가 ABAP 문장입니다.'],'AT SELECTION-SCREEN에서 E 타입 메시지가 발생하면 실행을 중단하고 입력 화면에서 수정할 수 있습니다.'],'AT SELECTION-SCREEN.','START-OF-SELECTION.','화면 입력 처리 단계의 Event를 사용하세요.',{sourceCode:nameGuard}),
 code(2,['004','출력 테이블의 행 타입','YSSAWON_F00은 활성화된 전역 구조이고 GT_OUTPUT은 Standard Table입니다.','GT_OUTPUT과 그 한 행을 담을 GS_OUTPUT을 선언하세요.',['구조 타입으로 내부 테이블을 만듭니다.','Work Area는 테이블의 한 행과 같은 타입입니다.'],'테이블은 여러 행을 담고 Work Area는 한 행을 담습니다. LIKE LINE OF로 행 타입을 따라갑니다.'],'DATA gt_output TYPE TABLE OF yssawon_f00.\nDATA gs_output LIKE LINE OF gt_output.','DATA gs_output LIKE gt_output.','LIKE GT_OUTPUT은 테이블 자체의 타입을 참조합니다.',{},[
  'DATA: gt_output TYPE TABLE OF yssawon_f00, gs_output LIKE LINE OF gt_output.',
  'DATA gt_output TYPE STANDARD TABLE OF yssawon_f00 WITH DEFAULT KEY.\nDATA gs_output TYPE yssawon_f00.',
 ]),
 code(2,['005','조회 구조로 내부 테이블 선언','GS_DATA는 고객 ID와 비행일을 담도록 선언했습니다.','GS_DATA와 같은 행 구조의 GT_DATA를 선언하세요.',['GS_DATA는 타입 이름이 아니라 데이터 객체입니다.','한 구조를 행으로 사용하는 테이블을 선언합니다.'],'LIKE TABLE OF는 기존 데이터 객체의 타입을 새로운 내부 테이블의 행 타입으로 사용합니다.'],'DATA gt_data LIKE TABLE OF gs_data.','DATA gt_data LIKE gs_data.','조회 결과 여러 행을 담을 테이블이 필요합니다.',{sourceCode:'DATA: BEGIN OF gs_data,\n        id     TYPE scustom-id,\n        fldate TYPE sbook-fldate,\n      END OF gs_data.'}),
 code(2,['006','로컬 구조 타입 만들기','고객 ID는 SCUSTOM-ID, 이름은 SCUSTOM-NAME과 같은 타입이어야 합니다.','TS_CUSTOMER 로컬 구조 타입을 정의하세요. 필드 순서는 ID, NAME입니다.',['먼저 타입을 만들고 이후에 변수를 선언할 수 있습니다.','BEGIN OF와 END OF의 이름은 같습니다.'],'TYPES로 정의한 구조는 값이 없는 타입입니다. DATA 선언에서 이 타입을 재사용할 수 있습니다.'],'TYPES: BEGIN OF ts_customer, id TYPE scustom-id, name TYPE scustom-name, END OF ts_customer.','DATA: BEGIN OF ts_customer, id TYPE scustom-id, name TYPE scustom-name, END OF ts_customer.','현재 요구사항은 값을 저장하는 구조 변수가 아니라 로컬 타입 정의입니다.'),
 code(3,['007','사원번호 범위 입력','GS_OUTPUT-PERNR은 사원번호와 동일한 타입입니다.','여러 사원번호나 범위를 받을 SO_PERNR를 선언하세요.',['결과는 단일 값 대신 조건 테이블이 됩니다.','타입을 참조할 기존 필드가 제공되어 있습니다.'],'SELECT-OPTIONS는 SIGN, OPTION, LOW, HIGH로 구성된 조건 테이블을 만듭니다.'],'SELECT-OPTIONS so_pernr FOR gs_output-pernr.','PARAMETERS so_pernr TYPE gs_output-pernr.','여러 조건을 받을 입력과 단일 값 입력을 구분하세요.'),
 code(3,['008','이름 입력 필드 하나 만들기','SCUSTOM-NAME은 고객명 필드입니다.','고객명 단일 입력 PA_NAME을 선언하세요.',['LOW/HIGH가 필요한지 확인하세요.','DDIC 필드 타입을 직접 참조하세요.'],'PARAMETERS는 단일 값을 받습니다. 이후 이 값을 문자열 검색 패턴으로 가공합니다.'],'PARAMETERS pa_name TYPE scustom-name.','SELECT-OPTIONS pa_name FOR gs_output-name.','고객명은 조건 테이블이 아닌 한 입력값입니다.'),
 code(3,['009','비행일 입력 화면 제한','GS_DATA-FLDATE는 날짜 타입입니다.','SO_FDT에 시작일과 종료일을 표시하되 다중 선택 버튼은 숨기세요.',['시작일과 종료일을 유지합니다.','다중 선택 버튼과 HIGH 필드는 서로 다른 옵션입니다.'],'NO-EXTENSION은 다중 선택 버튼을 숨깁니다. NO INTERVALS는 HIGH 입력을 숨기므로 목적이 다릅니다.'],'SELECT-OPTIONS so_fdt FOR gs_data-fldate NO-EXTENSION.','SELECT-OPTIONS so_fdt FOR gs_data-fldate NO INTERVALS.','종료일을 입력할 수 있어야 합니다.'),
 code(3,['010','성별 라디오 버튼','사원 리포트에서는 전체, 남성, 여성 중 하나만 선택합니다.','PA_ALL, PA_MAN, PA_WON을 한 그룹 RB1로 선언하고 전체를 기본으로 선택하세요.',['세 버튼이 그룹명을 공유해야 합니다.','기본 선택에는 X를 전달합니다.'],'같은 RADIOBUTTON GROUP 안에서는 하나만 선택됩니다. PA_ALL이 선택되면 성별 조건을 추가하지 않습니다.'],"PARAMETERS: pa_all RADIOBUTTON GROUP rb1 DEFAULT 'X', pa_man RADIOBUTTON GROUP rb1, pa_won RADIOBUTTON GROUP rb1.","PARAMETERS: pa_all RADIOBUTTON GROUP rb1, pa_man RADIOBUTTON GROUP rb1 DEFAULT 'X', pa_won RADIOBUTTON GROUP rb1.",'기본 선택은 남성이 아닌 전체입니다.'),
 choose(3,['011','조건 테이블과 Header Line','SO_FDT의 본문에는 이미 날짜 조건 한 행이 있습니다. 화면 처리 중 Header Line의 필드만 CLEAR했습니다.','SO_FDT[]의 행 수는 얼마일까요?',['대괄호는 테이블 본문에 접근합니다.','Header Line은 한 행의 작업 공간입니다.'],'Header Line을 비워도 이미 APPEND한 행은 본문에 남습니다.'],'1행',['0행','날짜 필드 수만큼 4행'],'Header Line의 변경이 본문으로 자동 전달되는지 확인하세요.'),
 code(4,['012','성별 Range 정의','성별 코드는 YT1001_F00-GESCH 타입입니다.','조건 테이블 RT_GESCH와 작업 행 RS_GESCH를 선언하세요.',['조건 테이블에 네 컴포넌트가 자동으로 생깁니다.','작업 행은 조건 테이블의 한 행입니다.'],'TYPE RANGE OF가 SIGN, OPTION, LOW, HIGH를 포함한 테이블 타입을 만듭니다.'],rangeDecl,'DATA rt_gesch TYPE TABLE OF yt1001_f00-gesch.','코드 목록 대신 SELECT의 IN에 사용할 범위 조건 구조가 필요합니다.',{},['DATA: rt_gesch TYPE RANGE OF yt1001_f00-gesch, rs_gesch LIKE LINE OF rt_gesch.']),
 code(4,['013','선택한 성별 조건 한 행 추가','여성 버튼 처리 분기입니다. RS_GESCH와 RT_GESCH는 초기 상태입니다. 여성 코드는 2입니다.','여성만 포함하도록 작업 행을 구성해 테이블에 추가하세요.',['포함 조건과 단일 값 비교를 조합합니다.','필드에 값을 채운 뒤 실제 테이블에 전달해야 합니다.'],'I/EQ/2는 2와 일치하는 값을 포함합니다. APPEND 뒤에 SELECT가 조건을 볼 수 있습니다.'],genderRow('2'),genderRow('1'),'LOW에 여성 코드를 넣고 작업 행 전체를 RT_GESCH에 추가하세요.'),
 choose(4,['014','빈 Range의 의미','전체 성별에서 RT_GESCH는 비어 있고 WHERE에 GESCH IN RT_GESCH를 사용합니다.','성별 조건은 어떤 결과를 만들까요?',['ABAP SQL의 Range 조건을 생각하세요.','나머지 WHERE 조건은 유지됩니다.'],'빈 Range의 IN 조건은 참입니다. 다른 조건을 만족하는 모든 성별을 조회합니다.'],'성별로 제한하지 않는다.',['어느 성별도 조회하지 않는다.','초기값인 성별만 조회한다.'],'빈 IN Range와 초기값 한 행이 담긴 Range를 구분하세요.'),
 choose(4,['015','포함 범위에서 한 값 제외','PERNR가 1001~1004인 사원 네 명이 있습니다. 아래 조건을 사용합니다.','조회할 사원번호 조합을 고르세요.',['I 행의 범위를 먼저 확인하세요.','E 행은 찾은 집합에서 값을 제외합니다.'],'I/BT는 1001~1003을 포함하고 E/EQ는 그중 1002를 제외합니다.'],'1001, 1003',['1001, 1002, 1003','1002, 1004'], '1004는 포함 범위 밖이고, 1002는 제외 조건에 해당합니다.',{sample:{columns:['SIGN','OPTION','LOW','HIGH'],rows:[['I','BT','1001','1003'],['E','EQ','1002','']]}}),
 choose(5,['016','뒤쪽 와일드카드가 잘리는 경우','YCONVER_KM_MI에서 검색 패턴을 CHAR 5 변수에 넣는 축소 예제입니다. 입력은 ABCD입니다.','조건 변수에 실제로 무엇이 저장될까요?',['연결 결과는 총 여섯 글자입니다.','고정 길이 대상에는 처음 다섯 글자만 들어갑니다.'],'앞쪽 %와 ABCD가 다섯 자리를 차지합니다. 끝의 %가 잘려 포함 검색이 접미 검색처럼 바뀝니다.'],'%ABCD',['%ABCD%','ABCD%'],'할당 대상 GV_NAME의 길이를 기준으로 판단하세요.',{sourceCode:"DATA gv_name TYPE c LENGTH 5.\n\ngv_name = '%' && pa_name && '%'."}),
 code(5,['017','부분 검색 패턴 수정','PA_NAME에는 고객명이 들어 있고, 검색 패턴은 GV_NAME으로 넘깁니다. 25자 이름에 와일드카드 두 개가 필요합니다.','GV_NAME을 가변 길이로 선언하고 양쪽에 %를 붙이세요.',['입력 길이보다 결과 길이가 깁니다.','LIKE의 양쪽 경계를 확인하세요.'],'STRING은 고정 길이 필드에서 마지막 %가 잘리는 문제를 피합니다. LIKE는 %와 _를 패턴으로 해석합니다.'], "DATA gv_name TYPE string.\ngv_name = '%' && pa_name && '%'.","DATA gv_name TYPE scustom-name.\ngv_name = '%' && pa_name && '%'.",'두 와일드카드를 포함한 전체 패턴을 저장해야 합니다.'),
 choose(5,['018','전년도 1월 1일 계산','SY-DATUM을 20261209로 고정한 교육용 테스트입니다.','초기 비행일의 LOW와 HIGH를 고르세요.',['현재 연도에서 1을 뺍니다.','HIGH는 현재일입니다.'],'2026의 전년도는 2025이므로 20250101부터 20261209까지입니다.'],'20250101 ~ 20261209',['20260101 ~ 20261209','20251209 ~ 20261209'],'정확히 1년 전 날짜 대신 전년도 1월 1일을 계산하세요.',{sourceCode:dates}),
 code(5,['019','고객명 길이 검사','입력값은 PA_NAME입니다. 비어 있으면 이름 조건을 적용하지 않고, 한두 글자라면 오류 E010을 표시합니다.','IF 문으로 입력 길이를 검사하세요.',['공란의 허용 여부와 길이 조건을 나눕니다.','두 조건을 모두 만족할 때만 오류입니다.'],'IS NOT INITIAL과 STRLEN < 3을 AND로 묶으면 빈 이름은 통과하고 한두 글자만 거절됩니다.'],nameGuard,nameGuard.replace(' AND ',' OR '),'공란도 실패하거나 모든 이름이 실패하지 않도록 논리 연산자를 확인하세요.'),
 code(6,['020','조회 목적에 맞는 대상 지정','YVSAWON_F00에서 PERNR와 ENAME만 읽습니다. GT_OUTPUT 행에는 동일한 이름의 필드와 다른 출력용 필드가 있습니다.','두 필드만 이름으로 매핑해 GT_OUTPUT에 직접 조회하세요.',['대상 행과 조회 열의 위치를 독립적으로 유지해야 합니다.','동일 이름에 매핑하는 INTO 구문이 있습니다.'],'CORRESPONDING FIELDS는 필드 이름으로 매핑합니다. 조회하지 않은 가공 필드는 이어지는 루프에서 채웁니다.'],'SELECT pernr ename INTO CORRESPONDING FIELDS OF TABLE gt_output FROM yvsawon_f00.','SELECT pernr ename INTO TABLE gt_output FROM yvsawon_f00.','위치 기준 대입 대신 이름 기준 대입을 지정하세요.',{},['SELECT pernr, ename FROM yvsawon_f00 INTO CORRESPONDING FIELDS OF TABLE @gt_output.']),
 choose(6,['021','항공 노선의 복합 JOIN 키','예약은 LJ 항공사 0017편입니다. 서로 다른 항공사가 동일한 노선 번호를 사용합니다.','CONNID만 연결하면 몇 행이고, CARRID까지 연결하면 몇 행일까요?',['예약의 CONNID와 일치하는 행을 먼저 셉니다.','그중 CARRID까지 일치하는 행을 다시 세세요.'],'번호만 비교하면 두 항공사의 거리가 모두 연결됩니다. 항공사와 노선번호를 모두 비교하면 LJ 행만 남습니다.'],'2행 → 1행',['1행 → 2행','1행 → 1행'],'노선 번호는 항공사 안에서 구별하는 값입니다.',{sample:{columns:['CARRID','CONNID','DISTANCE'],rows:[['LJ','0017','700'],['AA','0017','900'],['LJ','0018','450']]}}),
 choose(6,['022','JOIN과 내부 검색의 행 수','사원 1001은 연락처가 2건, 사원 1002는 연락처가 0건입니다. 부서 매칭은 모두 성공합니다. 중복 연락처는 교육용 반례입니다.','연락처 INNER JOIN과, 사원별 READ TABLE 한 번으로 보강하는 방식의 행 구성을 고르세요.',['INNER JOIN은 매치되는 조합마다 행을 만듭니다.','내부 검색 실패 시 사원 행을 그대로 둔다고 가정합니다.'],'INNER JOIN은 1001을 두 번 반환하고 1002를 제외합니다. READ TABLE 한 번은 1001의 한 연락처만 읽고, 1002는 빈 연락처로 유지합니다.'],'JOIN: 1001 두 행 / READ: 1001·1002 각 한 행',['JOIN: 1001·1002 각 한 행 / READ: 1001 두 행','두 방식 모두 1001·1002 각 한 행'],'매치가 여러 건이거나 없는 경우에는 두 방식의 결과가 달라집니다.'),
 choose(7,['023','Work Area를 바꾸면','GT_OUTPUT의 첫 행 AGE는 0입니다. 제시된 루프를 실행합니다.','루프 종료 직후 첫 행 AGE를 고르세요.',['INTO는 행을 작업 공간으로 복사합니다.','테이블에 쓰는 실행문이 있는지 확인하세요.'],'GS_OUTPUT의 AGE는 바뀌지만 변경된 행을 테이블로 돌려보내는 동작은 실행하지 않았습니다. 테이블 AGE는 0입니다.'],'0',['31','첫 행이 삭제된다.'],'INTO 대상의 변경과 테이블 행 수정을 구분하세요.',{sourceCode:'LOOP AT gt_output INTO gs_output.\n  gs_output-age = 31.\nENDLOOP.'}),
 code(7,['024','출력 행의 나이만 바꾸기','YEXAM_01_ABAP_F00_01의 LOOP AT GT_OUTPUT INTO GS_OUTPUT 내부입니다. GS_OUTPUT-AGE는 계산을 마쳤습니다.','현재 행에 AGE만 반영하는 문장을 작성하세요.',['원래 행의 다른 필드는 유지해야 합니다.','변경된 필드 이름을 지정하세요.'],'같은 테이블을 LOOP AT 하는 동안 인덱스 없는 MODIFY가 현재 행을 갱신합니다. TRANSPORTING으로 AGE만 전달합니다.'],'MODIFY gt_output FROM gs_output TRANSPORTING age.','APPEND gs_output TO gt_output.','APPEND는 새 행을 추가합니다. 현재 행 중 AGE만 수정하세요.'),
 code(7,['025','사번 이진 검색 준비','GT_T1003은 정렬되지 않은 Standard Table이고 GS_T1003은 작업 행입니다.','PERNR 오름차순으로 정렬하고 GS_OUTPUT-PERNR를 이진 검색하세요.',['검색 키와 정렬 키가 같습니다.','검색 결과는 GS_T1003에 저장합니다.'],'BINARY SEARCH는 Standard Table이 검색 키의 순서대로 오름차순 정렬되어야 올바르게 동작합니다.'],'SORT gt_t1003 BY pernr.\nREAD TABLE gt_t1003 INTO gs_t1003 WITH KEY pernr = gs_output-pernr BINARY SEARCH.','SORT gt_t1003 BY pernr DESCENDING.\nREAD TABLE gt_t1003 INTO gs_t1003 WITH KEY pernr = gs_output-pernr BINARY SEARCH.','검색 대상과 동일한 키로 오름차순 정렬하세요.',{},['SORT gt_t1003 BY pernr ASCENDING.\nREAD TABLE gt_t1003 INTO gs_t1003 WITH KEY pernr = gs_output-pernr BINARY SEARCH.']),
 choose(7,['026','READ 실패와 이전 값','GS_T1003에 1001의 기존 연락처가 있고 다음 READ TABLE은 사원 1002를 찾지 못합니다.','GS_OUTPUT에 1001의 연락처가 들어가는 문제를 막으려면 어떻게 해야 할까요?',['READ 실패 뒤 작업 행 값이 유효한지 확인합니다.','SY-SUBRC는 바로 검사합니다.'],'READ 실패 후 새 행이 읽히지 않으므로 기존 작업 행을 사용하지 않습니다. SY-SUBRC = 0일 때만 필드를 옮깁니다.'],'검색 성공일 때만 MOVE-CORRESPONDING을 실행한다.',['READ 직후 아무 경우나 MOVE-CORRESPONDING을 실행한다.','SY-TABIX가 0이 아니면 항상 매치가 성공했다고 본다.'],'이진 검색 실패 시 SY-TABIX에 삽입 위치가 들어갈 수 있습니다.'),
 code(8,['027','생년월일을 넘기고 만나이 받기','수업의 Z_CALC_AGE_F00은 IV_BIRTH를 받고 EV_LAGE에 만나이를 반환합니다.','GS_DATA-GBDAT를 입력으로 전달하고 GS_OUTPUT-AGE에 받으세요.',['EXPORTING은 호출자가 함수에 보내는 값입니다.','IMPORTING의 오른쪽은 결과를 담을 실제 변수입니다.'],'IV_BIRTH와 EV_LAGE는 함수의 형식 파라미터입니다. 오른쪽의 구조 컴포넌트는 프로그램의 실제 파라미터입니다.'],age,age.replace('gs_data-gbdat','gs_data-begda'),'만나이는 입사일 BEGDA가 아닌 생년월일 GBDAT에서 계산합니다.'),
 code(8,['028','근속 완료 연수 받기','FIMA_DAYS_AND_MONTHS_AND_YEARS의 입력은 I_DATE_FROM과 I_DATE_TO, 출력 연수는 E_YEARS입니다.','입사일 GS_DATA-BEGDA부터 SY-DATUM까지의 연수를 GV_WYEAR에 받으세요.',['시작일과 종료일을 각각 넘깁니다.','함수가 반환하는 연수를 수신합니다.'],'입사일부터 기준일까지의 연수를 함수에서 받아 둡니다. 화면용 년 접미사는 이후에 붙일 수 있습니다.'],tenure,tenure.replace('gs_data-begda','gs_data-gbdat'),'근속 연수 계산은 입사일부터 시작합니다.'),
 choose(8,['029','함수 예외의 SY-SUBRC','학습용 Mock에서 함수는 단위를 찾지 못하면 UNIT_IN_NOT_FOUND 예외를 냅니다. 호출부에서 해당 예외를 8로 매핑했습니다.','예외 직후 어떤 상태를 확인해야 할까요?',['숫자는 호출부에서 지정했습니다.','정상 완료에 해당하는 값은 0입니다.'],'예외에 대응한 SY-SUBRC는 8입니다. 다른 실행문이 값을 바꾸기 전에 확인해야 합니다.'],'SY-SUBRC = 8',['SY-SUBRC = 0','거리 반환값이 항상 8'],'예외 코드와 거리 반환값은 별개입니다.'),
 code(9,['030','성별 Domain 값과 텍스트 읽기','GET_DOMAIN_VALUES는 DOMNAME과 테이블 파라미터 VALUES_TAB을 사용합니다. GT_GENTEXT의 행 타입은 DD07V입니다.','YDGESCH_F00의 값을 읽으세요. NO_VALUES_FOUND는 1, OTHERS는 2로 매핑하세요.',['도메인 이름을 함수에 보냅니다.','고정값 목록은 테이블 파라미터입니다.'],'GET_DOMAIN_VALUES가 코드와 텍스트를 DD07V 형식의 테이블로 제공합니다. 호출 오류는 이후 SY-SUBRC로 검사합니다.'],"CALL FUNCTION 'GET_DOMAIN_VALUES'\n  EXPORTING domname = 'YDGESCH_F00'\n  TABLES values_tab = gt_gentext\n  EXCEPTIONS no_values_found = 1 OTHERS = 2.","CALL FUNCTION 'GET_DOMAIN_VALUES' EXPORTING domname = 'YDGESCH_F00' IMPORTING values_tab = gt_gentext EXCEPTIONS no_values_found = 1 OTHERS = 2.",'제공된 인터페이스에서 VALUES_TAB은 TABLES 파라미터입니다.'),
 code(9,['031','코드에서 텍스트 찾기','GT_GENTEXT는 DD07V 목록이고, 이번 사원의 성별코드는 GS_DATA-GESCH에 있습니다.','GS_GENTEXT에서 찾은 텍스트를 성공한 경우 GS_OUTPUT-GESTX에 넣으세요.',['비교에 사용할 코드는 DOMVALUE_L입니다.','출력에 필요한 것은 DDTEXT입니다.'],'코드로 찾고 텍스트를 옮깁니다. 검색에 실패하면 이전 GS_GENTEXT 내용은 사용하지 않습니다.'],domainRead,domainRead.replace('domvalue_l =','ddtext ='),'검색 키는 언어별 텍스트가 아니라 도메인의 고정값입니다.',{sample:{columns:['DOMVALUE_L','DDTEXT'],rows:[['1','Male'],['2','Female']]}}),
 choose(10,['032','단위가 다른 거리 합산','고객이 160.9344 KM 노선과 50 MI 노선을 예약했습니다. 학습용 Mock은 첫 거리를 정확히 100 MI로 반환합니다.','고객의 합계와 단위를 고르세요.',['KM 행을 먼저 변환합니다.','이미 MI인 행은 유지합니다.'],'거리의 단위를 통일한 뒤 더합니다. 100 MI + 50 MI = 150 MI입니다.'],'150 MI',['210.9344 MI','150 KM'],'거리 숫자만 더하거나 결과의 단위만 바꾸면 다른 길이를 집계합니다.'),
 code(10,['033','변환 성공한 경우만 단위 변경','현재 예약은 KM이고 LOOP 안입니다. UNIT_CONVERSION_SIMPLE은 INPUT, UNIT_IN, UNIT_OUT을 받고 OUTPUT을 반환합니다. 실패한 예약은 이 실습에서 건너뜁니다.','변환을 호출하고 예외를 OTHERS = 1로 매핑하세요. 실패 시 다음 예약으로 넘어가고 성공했을 때 DISTID에 MI를 대입하세요.',['성공 여부는 호출 직후 검사합니다.','MI를 쓰는 시점은 실패 분기 다음입니다.'],'변환 실패 시 CONTINUE로 집계를 건너뜁니다. 성공한 변환에만 MI를 표시합니다.'],conversion,conversion.replace('  CONTINUE.','  gs_output-distid = \'MI\'.'),'실패한 값은 집계 루프의 다음 처리로 넘기면 안 됩니다.'),
 code(10,['034','비행일의 분기 받기','HR_99S_GET_QUARTER의 IM_DATE가 입력, EX_QUARTER가 P99SG_QUARTER 구조 반환값입니다.','GS_DATA-FLDATE를 전달하고 GS_QUARTER에 받으세요.',['예약 등록일이 아닌 비행일을 사용합니다.','반환 구조를 받고 이후 Q 필드를 읽습니다.'],'함수 호출은 구조를 반환합니다. 분기 코드 01~04는 GS_QUARTER-Q에서 확인합니다.'],quarterCall,quarterCall.replace('gs_quarter.','gs_quarter-q.'),'EX_QUARTER는 Q 필드 하나가 아닌 구조 전체를 반환합니다.'),
 choose(10,['035','분기 경계와 연도','교육용 Mock은 20260331에 01, 20260401에 02, 20270401에 02를 돌려줍니다. 각 예약은 100 MI입니다.','전체 기간을 연도 없이 분기별로 집계할 때 결과를 고르세요.',['3월 말과 4월 초는 분기가 다릅니다.','출력 키에 연도가 없음을 확인하세요.'],'연도 없이 분기 번호만 사용하므로 Q1은 100, Q2는 2026년과 2027년 합계 200입니다.'],'Q1 100 MI, Q2 200 MI',['Q1 200 MI, Q2 100 MI','Q1 100 MI, Q2 100 MI'],'다른 연도라도 같은 분기 번호인 예약은 같은 숫자 필드에 더해집니다.'),
 choose(11,['036','COLLECT에서 실제로 사용하는 키','GT_OUTPUT은 표준 키를 사용합니다. ID는 NUMC, NAME과 DISTID는 CHAR, MILEAGE와 BOOK_CNT는 숫자형입니다. 같은 ID로 DISTID가 다른 두 행을 COLLECT합니다.','결과 행 수를 고르세요.',['표준 키의 문자형 필드를 확인하세요.','NUMC는 숫자 문자 필드입니다.'],'표준 키는 ID, NAME, DISTID의 값을 사용합니다. 거리 단위가 다르면 다른 키이므로 두 행이 남습니다.'],'2행',['1행','0행'],'ID가 같더라도 표준 키에 들어가는 다른 필드가 다르면 합치지 않습니다.'),
 choose(11,['037','예약 두 건의 집계 결과','GT_OUTPUT의 명시적 키는 ID, NAME, DISTID입니다. 네 숫자 필드는 합산 대상입니다. 아래 입력을 한 행씩 COLLECT합니다.','고객 0001의 Q1, Q2, 총거리, 건수를 차례로 예측하세요.',['같은 키의 숫자 필드는 각각 더합니다.','다른 고객은 별도 행입니다.'],'0001 첫 예약의 Q1은 120, 두 번째 예약의 Q2는 80입니다. 총거리는 200, 예약 수는 2입니다.'],'120, 80, 200, 2',['200, 200, 200, 2','120, 80, 120, 1'],'분기 열과 총거리 열은 각각 독립적으로 더해집니다.',{sample:{columns:['ID','NAME','DISTID','Q1','Q2','MILEAGE','BOOK_CNT'],rows:[['0001','Kim','MI','120','0','120','1'],['0001','Kim','MI','0','80','80','1'],['0002','Lee','MI','40','0','40','1']]}}),
 code(11,['038','예약을 집계하고 다음 작업 행 준비','GS_OUTPUT의 ID, NAME, DISTID 키와 숫자형 거리 및 분기 필드를 채웠습니다. BOOK_CNT는 숫자형입니다.','한 건으로 세고 COLLECT로 합산한 뒤 작업 행을 비우세요.',['현재 한 예약의 기여분만 만들면 됩니다.','다음 반복에서 이전 분기 값이 남지 않아야 합니다.'],'BOOK_CNT에 1을 넣으면 COLLECT가 여러 예약의 건수를 더합니다. CLEAR는 채워지지 않을 다른 분기 값이 다음 예약에 섞이지 않도록 합니다.'],collect,collect.replace('COLLECT gs_output INTO gt_output.','APPEND gs_output TO gt_output.'),'같은 키를 합산해야 하고, 집계 후 작업 행을 비워야 합니다.'),
 choose(12,['039','예약 수만으로 Platinum','총 마일리지는 29,999이고 예약 건수는 50건입니다.','최종 등급을 고르세요.',['각 등급은 두 기준 중 하나면 됩니다.','50은 Platinum의 최소 건수입니다.'],'마일리지가 낮아도 건수가 50이면 Platinum 조건 중 하나를 만족합니다.'],'Platinum',['Gold','Silver'],'두 기준을 모두 충족해야 하는지 다시 확인하세요.'),
 code(12,['040','등급 우선순위 구현','GS_OUTPUT 집계가 끝났습니다. Platinum은 100000 MI 또는 50건, Diamond는 50000 MI 또는 30건, Gold는 30000 MI 또는 20건 이상입니다.','높은 등급부터 IF/ELSEIF로 검사해 GRADE에 P, D, G 또는 S를 저장하세요.',['한 번 조건이 충족되면 뒤의 ELSEIF를 실행하지 않습니다.','두 기준 중 하나만 만족해도 승급합니다.'],'낮은 경계는 높은 등급 고객에게도 참입니다. 높은 등급부터 OR 조건으로 비교해야 정확한 한 등급을 배정합니다.'],gradeCode,gradeCode.replaceAll(' OR ',' AND '),'경계값 이상을 포함하고 두 기준을 OR로 결합하세요.'),
 code(13,['041','SALV 객체 생성','GO_SALV는 TYPE REF TO CL_SALV_TABLE이고 GT_OUTPUT에는 최종 행이 있습니다. FACTORY의 R_SALV_TABLE과 T_TABLE을 사용합니다.','GT_OUTPUT을 전달하고 생성된 객체를 GO_SALV에 받으세요.',['객체가 생성되기 전에 호출하므로 클래스 정적 메서드입니다.','T_TABLE은 CHANGING 파라미터입니다.'],'클래스의 FACTORY가 ALV 인스턴스를 생성하여 참조를 돌려줍니다. 이 참조로 이후 컬럼 설정과 출력을 실행합니다.'],factory,factory.replace('CHANGING','EXPORTING'),'FACTORY의 T_TABLE을 CHANGING으로 전달하세요.',{},['cl_salv_table=>factory( IMPORTING r_salv_table = go_salv CHANGING t_table = gt_output ).']),
 code(13,['042','SALV 컬럼 최적화','GO_SALV가 생성됐고 GO_COLUMNS는 컬럼 객체 참조입니다.','컬럼 객체를 받아 너비를 자동 최적화하세요.',['먼저 GET_COLUMNS의 반환 참조를 저장합니다.','최적화는 컬럼 객체에 적용합니다.'],'GET_COLUMNS는 컬럼 객체를 반환합니다. SET_OPTIMIZE의 VALUE에 ABAP_TRUE를 넘기면 컬럼 너비를 자동 최적화합니다.'],columns,columns.replace('go_columns->set_optimize','go_salv->set_optimize'),'SET_OPTIMIZE를 호출할 객체가 컬럼 객체인지 확인하세요.',{},[columns.replace('go_columns->set_optimize( value = abap_true ).','CALL METHOD go_columns->set_optimize EXPORTING value = abap_true.')]),
 code(13,['043','SALV 표시 호출','GO_SALV 생성과 컬럼 최적화가 끝났습니다.','SALV 화면을 표시하는 메서드 한 문장을 작성하세요.',['생성된 객체에 호출합니다.','인수가 없는 메서드입니다.'],'DISPLAY는 GO_SALV 인스턴스 메서드입니다. CALL METHOD 구문과 괄호 호출 모두 사용할 수 있습니다.'],'go_salv->display( ).','go_salv->get_columns( ).','컬럼을 가져오는 대신 이미 준비된 출력 화면을 표시하세요.',{},['CALL METHOD go_salv->display.']),
]

const employeeData = `DATA gt_data TYPE TABLE OF yvsawon_f00.
DATA gs_data LIKE LINE OF gt_data.
DATA gt_output TYPE TABLE OF yssawon_f00.
DATA gs_output LIKE LINE OF gt_output.`
const employeeScreen = `SELECT-OPTIONS so_pernr FOR gs_data-pernr.
SELECT-OPTIONS so_orgeh FOR gs_data-orgeh.
SELECT-OPTIONS so_year FOR gs_data-gbdat(4) NO-EXTENSION.`
const employeeCheck = `IF pa_ename IS NOT INITIAL AND strlen( pa_ename ) < 3.
  MESSAGE e007(zmessage_f00).
ENDIF.
IF pa_orgtx IS NOT INITIAL AND strlen( pa_orgtx ) < 3.
  MESSAGE e008(zmessage_f00).
ENDIF.`
const employeeGender = `IF pa_man = 'X'.
  ${genderRow('1').replaceAll('\n','\n  ')}
ELSEIF pa_won = 'X'.
  ${genderRow('2').replaceAll('\n','\n  ')}
ENDIF.`
const birthRange = `gv_begda = so_year-low && '0101'.
gv_endda = so_year-high && '1231'.`
const employeeSelect = `SELECT * INTO TABLE gt_data
  FROM yvsawon_f00
  ${viewFilter}`
const employeeMove = `MOVE-CORRESPONDING gs_data TO gs_output.
${domainRead}
${age}
${tenure}
gs_output-wyear = gv_wyear && \`년\`.
APPEND gs_output TO gt_output.
CLEAR gs_output.`
const display = `TRY.
  ${factory.replaceAll('\n','\n  ')}
  ${columns.replaceAll('\n','\n  ')}
  go_salv->display( ).
CATCH cx_salv_msg.
  MESSAGE 'ALV 표시 실패' TYPE 'S' DISPLAY LIKE 'E'.
ENDTRY.`
const flightScreen = `SELECT-OPTIONS so_id FOR gs_output-id.
SELECT-OPTIONS so_fdt FOR gs_data-fldate NO-EXTENSION.
PARAMETERS pa_name TYPE scustom-name.`
const bookingData = `DATA: BEGIN OF gs_data,
        id       TYPE scustom-id,
        name     TYPE scustom-name,
        fldate   TYPE sbook-fldate,
        distance TYPE spfli-distance,
        distid   TYPE spfli-distid,
      END OF gs_data.
DATA gt_data LIKE TABLE OF gs_data.`
const mileageLoop = `LOOP AT gt_data INTO gs_data.
  CLEAR gs_output.
  MOVE-CORRESPONDING gs_data TO gs_output.
  gs_output-mileage = gs_data-distance.
  IF gs_data-distid = 'KM'.
    ${conversion.replaceAll('\n','\n    ')}
  ELSEIF gs_data-distid <> 'MI'.
    CONTINUE.
  ENDIF.
  ${quarterCall.replaceAll('\n','\n  ')}
  ${quarterFields.replaceAll('\n','\n  ')}
  gs_output-book_cnt = 1.
  COLLECT gs_output INTO gt_output.
ENDLOOP.`
const gradeLoop = `LOOP AT gt_output INTO gs_output.
  ${gradeCode.replaceAll('\n','\n  ')}
  CASE gs_output-grade.
    WHEN 'P'.
      gs_output-grade_txt = 'Platinum'.
    WHEN 'D'.
      gs_output-grade_txt = 'Diamond'.
    WHEN 'G'.
      gs_output-grade_txt = 'Gold'.
    WHEN 'S'.
      gs_output-grade_txt = 'Silver'.
  ENDCASE.
  MODIFY gt_output FROM gs_output TRANSPORTING grade grade_txt.
ENDLOOP.`

questions.push(
 code(14,['044','사원 리포트 1단계 · 조회와 출력 분리','YVSAWON_F00은 조회용 Database View이고 YSSAWON_F00은 ALV 출력용 DDIC 구조입니다. 두 테이블은 Standard Table입니다.','GT_DATA·GS_DATA와 GT_OUTPUT·GS_OUTPUT을 각각 선언하세요.',['뷰와 출력 구조는 행 타입이 다릅니다.','각 Work Area는 해당 테이블의 행과 일치해야 합니다.'],'조회 구조는 원본 필드를 담고 출력 구조는 성별명, 나이, 근속연수처럼 계산한 필드까지 담습니다.'],employeeData,employeeData.replace('gt_data TYPE TABLE OF yvsawon_f00','gt_data TYPE TABLE OF yssawon_f00'),'GT_DATA는 뷰의 조회 구조를 기준으로 선언하세요.'),
 code(14,['045','사원 리포트 2단계 · 조회 입력','GS_DATA에는 PERNR, ORGEH, GBDAT가 있습니다.','SO_PERNR, SO_ORGEH를 선언한 뒤 SO_YEAR는 GBDAT 앞 네 자리로 선언하세요. SO_YEAR에만 NO-EXTENSION을 적용합니다.',['생년월일의 처음 네 자리만 사용합니다.','연도는 LOW와 HIGH를 모두 입력할 수 있어야 합니다.'],'출생년도는 GBDAT에서 얻습니다. SO_YEAR에서 다중 선택 버튼을 숨겨도 LOW/HIGH는 유지됩니다.'],employeeScreen,employeeScreen.replace('gbdat(4)','begda(4)'),'조회하는 연도는 입사년도가 아니라 출생년도입니다.'),
 code(14,['046','사원 리포트 3단계 · 이름 검증','PA_ENAME과 PA_ORGTX는 각각 사원명과 부서명입니다. AT SELECTION-SCREEN 내부입니다.','두 입력을 각각 검사하세요. 공란은 허용하고 3자 미만이면 사원명은 E007, 부서명은 E008을 ZMESSAGE_F00에서 표시하세요.',['각 필드의 값을 따로 검사합니다.','공란과 길이 조건을 모두 확인하세요.'],'두 이름 조건을 독립적으로 검증합니다. E 메시지로 허용되지 않는 입력에서 조회를 막습니다.'],employeeCheck,employeeCheck.replace("pa_orgtx IS NOT INITIAL AND","pa_orgtx IS NOT INITIAL OR"),'공란 허용과 최소 길이는 각 필드에 독립적으로 적용합니다.'),
 code(14,['047','사원 리포트 4단계 · 성별 조건','PA_MAN과 PA_WON은 같은 라디오 그룹입니다. RT_GESCH와 RS_GESCH는 초기 상태입니다.','IF/ELSEIF로 남성(1)과 여성(2)의 포함 조건을 넣고 전체에서는 그대로 두세요.',['선택한 라디오 버튼은 X입니다.','전체인 경우 테이블에 행을 추가하지 않습니다.'],'남성과 여성에서만 단일 포함 행을 추가합니다. 빈 Range는 성별 조건을 적용하지 않습니다.'],employeeGender,employeeGender.replace("rs_gesch-low = '2'","rs_gesch-low = '1'"),'각 버튼의 값과 LOW에 들어가는 성별 코드가 일치해야 합니다.'),
 code(14,['048','사원 리포트 5단계 · 출생년도 범위','SO_YEAR는 검증된 포함 범위 한 행이고 Header Line으로 읽은 상태입니다. LOW 1990, HIGH 1999로 실습합니다. GV_BEGDA와 GV_ENDDA는 DATS입니다.','출생기간의 시작과 끝을 만드세요.',['처음 연도의 첫날과 마지막 연도의 마지막 날이 필요합니다.','DATS 내부 형식은 YYYYMMDD입니다.'],'1990과 0101, 1999와 1231을 연결해 19900101~19991231을 만듭니다. 이 단계에서는 검증을 마친 BT만 다룹니다.'],birthRange,birthRange.replace('so_year-high','so_year-low'),'종료일은 HIGH에 입력된 마지막 연도에서 만드세요.'),
 code(14,['049','사원 리포트 6단계 · 필터를 DB에 전달','앞 단계에서 SO_PERNR, SO_ORGEH, GV_NAME, GV_ORGTX, RT_GESCH, GV_BEGDA, GV_ENDDA를 준비했습니다. GT_DATA의 행은 뷰와 동일합니다.','YVSAWON_F00의 전 필드를 사번·부서 범위, 이름·부서명 패턴, 성별 범위, 생년월일 구간 순으로 필터링해 GT_DATA에 읽으세요.',['범위에는 IN, 패턴에는 LIKE를 사용합니다.','출생기간으로 비교하는 필드는 GBDAT입니다.'],'SQL에서 필요한 행을 골라 GT_DATA에 저장하고 다음 단계에서 출력값을 가공합니다.'],employeeSelect,employeeSelect.replace('gbdat BETWEEN','begda BETWEEN'),'날짜 조건은 생년월일에 적용합니다.',{},[
  `SELECT * FROM yvsawon_f00 ${viewFilter.slice(0,-1).replace(/\b(so_pernr|so_orgeh|gv_name|gv_orgtx|rt_gesch|gv_begda|gv_endda)\b/g,'@$1')} INTO TABLE @gt_data.`,
 ]),
 code(14,['050','사원 리포트 7단계 · 주소 보강','YEXAM_01_ABAP_F00_03에서 GT_T1004를 PERNR 오름차순 정렬했습니다. LOOP AT GT_OUTPUT INTO GS_OUTPUT 안에서 주소를 보강합니다.','사번으로 GS_T1004에 이진 검색하고 성공했을 때 공통 필드를 GS_OUTPUT으로 옮기세요.',['현재 출력 행에 사원번호가 있습니다.','실패한 READ의 작업 행은 사용하지 않습니다.'],'_03 방식은 사원·부서를 먼저 읽고 주소를 내부 검색으로 보강합니다. 주소가 없는 사원 행은 유지합니다.'],`READ TABLE gt_t1004 INTO gs_t1004 WITH KEY pernr = gs_output-pernr BINARY SEARCH.
IF sy-subrc = 0.
  MOVE-CORRESPONDING gs_t1004 TO gs_output.
ENDIF.`,'MOVE-CORRESPONDING gs_t1004 TO gs_output.','검색을 먼저 하고 성공 여부를 확인한 뒤 대입하세요.'),
 code(14,['051','사원 리포트 8단계 · 근속연수 표시','근속연수 함수를 호출해 GV_WYEAR에 정수 7을 받았습니다. GS_OUTPUT-WYEAR는 표시용 문자 필드입니다.','GV_WYEAR 뒤에 년을 붙여 GS_OUTPUT-WYEAR에 넣으세요.',['표시 문자열은 숫자값과 접미사를 연결합니다.','함수 입력인 입사일과 출력에 표시할 연수는 다릅니다.'],'함수 반환값 7을 표시용 문자열 7년으로 변환합니다.'], 'gs_output-wyear = gv_wyear && `년`.','gs_output-wyear = gv_wyear.','표시 필드에는 단위 년을 추가하세요.',{},["gs_output-wyear = gv_wyear && '년'."]),
 code(14,['052','사원 리포트 9단계 · 출력 행 구성','원본 방식의 GT_DATA 루프 내부입니다. DD07V 목록과 두 Function Module 인터페이스를 제공합니다.','공통 필드 복사, 성별명 조회, 만나이·근속연수 계산, 년 접미사 추가 순으로 처리하고 출력 행을 추가한 뒤 비우세요.',['성별명은 검색 성공 시에만 대입합니다.','GT_OUTPUT에는 아직 현재 사원 행이 없습니다.'],'원본 방식은 GT_DATA를 읽고 GS_OUTPUT을 조립해 APPEND합니다. 작업 행을 비우면 성별 텍스트를 찾지 못한 다음 사원에게 이전 텍스트가 전달되지 않습니다.'],employeeMove,employeeMove.replace('APPEND gs_output TO gt_output.','MODIFY gt_output FROM gs_output.'),'분리 방식에서는 아직 없는 출력 행을 추가해야 합니다.',{sourceCode:'GET_DOMAIN_VALUES → GT_GENTEXT: DOMVALUE_L, DDTEXT\nZ_CALC_AGE_F00: IV_BIRTH → EV_LAGE\nFIMA_DAYS_AND_MONTHS_AND_YEARS: I_DATE_FROM, I_DATE_TO → E_YEARS'}),
 choose(14,['053','사원 리포트 10단계 · 네 구현 비교','가공 및 SALV 출력 전, 조회 방식에 따라 출력 행을 만드는 전략이 달라집니다.','원본, _01, _02, _03의 차이를 정확히 설명한 문장을 고르세요.',['원본과 _01은 뷰를 공유합니다.','_02는 DB에서 네 테이블을 JOIN하고 _03은 일부 행을 내부 검색합니다.'],'원본은 뷰 → GT_DATA → APPEND, _01은 뷰 → GT_OUTPUT → MODIFY입니다. _02는 직접 JOIN, _03은 사원·부서 JOIN 뒤 필요 필드를 READ TABLE로 채웁니다. 모두 가공이 끝난 뒤 SALV로 출력합니다.'],'원본은 APPEND, _01은 MODIFY, _02는 직접 JOIN, _03은 내부 검색으로 보강',['원본과 _01은 모두 GT_DATA에서 시작하고 _02와 _03은 모두 뷰를 읽는다.','_02와 _03은 주소 누락이나 중복이 있어도 항상 같은 행을 반환한다.'],'조회 대상과 출력 행의 생성 시점을 비교하세요.'),
 code(15,['054','마일리지 리포트 1단계 · 조회 행','조회용 GS_DATA에는 ID, NAME, FLDATE, DISTANCE, DISTID가 차례대로 필요합니다. 출력용 YCUST_MAILAGE_F00은 별도로 준비합니다.','SCUSTOM, SBOOK, SPFLI의 동일 이름 필드 타입으로 GS_DATA를 정의하고 GT_DATA를 선언하세요.',['고객 정보는 SCUSTOM, 비행일은 SBOOK에 있습니다.','SPFLI의 거리와 거리 단위를 함께 읽습니다.'],'원시 조회에 필요한 타입과 집계 출력에 필요한 타입을 분리합니다. GT_DATA는 GS_DATA 타입의 행을 담습니다.'],bookingData,bookingData.replace('fldate   TYPE sbook-fldate','fldate   TYPE sy-datum'),'예약의 비행일과 같은 필드 타입을 참조하세요.'),
 code(15,['055','마일리지 리포트 2단계 · 검색 화면','GS_OUTPUT-ID와 GS_DATA-FLDATE를 사용할 수 있습니다. 이 문제는 수업 리포트처럼 비행일의 다중 선택만 숨깁니다.','SO_ID, SO_FDT, PA_NAME을 순서대로 선언하세요. PA_NAME 타입은 SCUSTOM-NAME입니다.',['번호와 날짜는 조건 테이블입니다.','고객명은 하나의 값입니다.'],'고객과 날짜의 여러 검색 가능성을 범위로 표현합니다. 날짜는 다중 선택 버튼을 숨겨도 종료일을 받을 수 있습니다.'],flightScreen,flightScreen.replace('NO-EXTENSION','NO INTERVALS'),'날짜의 HIGH를 없애면 초기 기본 기간을 화면에 입력할 수 없습니다.'),
 code(15,['056','마일리지 리포트 3단계 · 기본 기간','INITIALIZATION 안이며 SO_FDT가 선언되어 있습니다. 예시 기준일 20261209의 기대 범위는 20250101~20261209입니다.','SO_FDT의 Header Line을 포함 범위로 채운 뒤 본문에 추가하세요.',['현재 연도를 4자리로 읽어 1을 뺍니다.','시작일은 전년 1월 1일, 종료일은 기준일입니다.'],'기본값을 상수로 고정하지 않고 SY-DATUM에서 계산합니다. APPEND 뒤에는 날짜 조건이 테이블 본문에 있습니다.'],dates,dates.replace('sy-datum(4) - 1','sy-datum(4) - 2'),'전년도 1월 1일을 사용하고 계산한 조건 행을 추가하세요.'),
 code(15,['057','마일리지 리포트 4단계 · 빈 날짜 거절','AT SELECTION-SCREEN 내부입니다. SO_FDT의 Header Line에는 이전 데이터가 남아 있을 수 있습니다.','SO_FDT의 본문이 비었을 때 E009(ZMESSAGE_F00)를 표시하세요.',['조건 행이 있는지를 확인합니다.','Header Line만 검사하면 이전 값에 의존할 수 있습니다.'],'SO_FDT[]는 테이블 본문입니다. 빈 화면 조건을 검사할 때 이전 작업 행의 값과 분리할 수 있습니다.'],dateGuard,dateGuard.replace('so_fdt[]','so_fdt'),'대괄호로 테이블 본문을 지정하세요.'),
 code(15,['058','마일리지 리포트 5단계 · 예약 조회','GT_DATA에는 ID, NAME, FLDATE, DISTANCE, DISTID가 있습니다. 별칭은 SCUSTOM A, SBOOK B, SPFLI C를 사용합니다.','세 테이블을 INNER JOIN하고 SO_ID, SO_FDT, GV_NAME과 취소 제외 조건을 적용하세요. 열과 조건은 위 순서대로 적고 이름 기준으로 GT_DATA에 받으세요.',['고객 키와 예약의 고객 키를 연결합니다.','노선은 CARRID와 CONNID를 함께 비교합니다.'],'예약행이 여러 건인 고객은 집계 전 여러 행을 반환합니다. 두 노선 키와 취소 조건을 적용해야 잘못된 거리와 예약 건수 증가를 막습니다.'],bookingSelect,bookingSelect.replace(' AND b~connid = c~connid',''),'항공사와 노선 번호가 모두 같아야 하고 취소된 예약은 제외해야 합니다.',{},[bookingClassic]),
 code(15,['059','마일리지 리포트 6단계 · 분기 열 채우기','GS_QUARTER-Q가 01~04를 담고 GS_OUTPUT-MILEAGE는 MI입니다. 출력 구조의 필드명은 원본과 같이 QUATER1~QUATER4입니다.','CASE로 해당 분기의 열에만 마일리지를 대입하세요.',['조건을 분기 코드별로 나눕니다.','각 WHEN에서 같은 순번의 출력 열 하나만 수정합니다.'],'분기마다 한 필드에만 마일리지를 넣습니다. COLLECT에서 각 필드가 독립적으로 합산됩니다.'],quarterFields,quarterFields.replace('gs_output-quater2 =','gs_output-quater1 ='),'분기 코드와 대상 열 번호가 일치해야 합니다.'),
 choose(15,['060','마일리지 리포트 7단계 · 오류 포함 검산','교육용 데이터입니다. 취소 예약과 단위 변환 실패 예약은 처리에서 건너뜁니다. 대시(—)는 변환값이 없음을 뜻합니다.','0001의 1분기, 2분기, 총 마일리지, 예약 건수를 차례로 고르세요.',['취소 행과 변환 실패 행을 빼세요.','2025년과 2026년의 2분기는 같은 분기 필드에 들어갑니다.'],'성공한 예약 세 건만 집계합니다. Q1은 100, Q2는 80 + 20, 총거리는 200, 건수는 3입니다.'],'100, 100, 200, 3',['100, 130, 230, 4','100, 100, 200, 5'],'건너뛴 예약은 거리와 건수 모두에서 제외하는 실습 정책입니다.',{sample:{columns:['ID','FLDATE','DISTID','MI로 정규화','취소'],rows:[['0001','20250331','KM','100',''],['0001','20250401','MI','80',''],['0001','20260401','MI','20',''],['0001','20260402','MI','30','X'],['0001','20260403','KM','—','']]}}),
 code(15,['061','마일리지 리포트 8단계 · 예약 처리 루프','GT_DATA에는 취소 제외된 조회 결과가 있습니다. GT_OUTPUT은 Standard Table의 표준 키를 사용합니다. 키는 ID(NUMC), NAME·DISTID·GRADE·GRADE_TXT(CHAR)입니다. 거리, 분기와 예약 건수는 숫자형입니다. 집계 중 두 등급 필드는 공란입니다.','GT_DATA를 순회해 작업 행 초기화, 공통 필드 복사, MI 변환과 실패 처리를 하세요. 이후 분기 계산, 예약 1건 설정, COLLECT를 수행하세요.',['각 예약을 처리하기 전에 작업 행을 비웁니다.','KM은 변환하고 MI는 유지합니다. 다른 단위 또는 변환 오류는 다음 반복으로 넘어갑니다.'],'각 예약을 기준으로 한 행의 기여분을 만들고 단위를 통일한 행만 집계합니다. 초기화 위치가 앞에 있으면 CONTINUE을 타도 다음 반복이 깨끗한 상태에서 시작합니다.'],mileageLoop,mileageLoop.replace('  CLEAR gs_output.\n',''),'작업 행 초기화부터 단위 성공 여부, 분기별 값, 건수, 집계 순서를 확인하세요.',{sourceCode:'UNIT_CONVERSION_SIMPLE: INPUT, UNIT_IN, UNIT_OUT → OUTPUT (OTHERS = 1)\nHR_99S_GET_QUARTER: IM_DATE → EX_QUARTER (Q: 01~04)\n분기 필드: QUATER1, QUATER2, QUATER3, QUATER4'}),
 code(15,['062','마일리지 리포트 9단계 · 등급 반영','GT_OUTPUT에 집계가 끝났습니다. GRADE와 GRADE_TXT가 초기 상태입니다.','한 행씩 높은 등급부터 검사하고, CASE로 등급명 Platinum, Diamond, Gold, Silver를 설정한 뒤 두 필드만 반영하세요.',['마일리지 100000/50000/30000 또는 건수 50/30/20을 사용합니다.','코드와 화면용 텍스트를 모두 갱신합니다.'],'예약당 등급을 산정하면 고객의 총 마일리지나 예약 수를 사용할 수 없습니다. 집계가 끝난 뒤 두 표시 필드만 수정합니다.'],gradeLoop,gradeLoop.replace("'Silver'","'Solver'"),'등급 경계, OR 조건과 Silver 표기, 수정할 두 필드를 확인하세요.'),
 code(15,['063','마일리지 리포트 10단계 · 완성한 표 출력','앞 단계에서 고객 집계 및 등급 반영이 끝났습니다. GO_SALV와 GO_COLUMNS를 선언했습니다.','고객 ID로 정렬하고 TRY 안에서 SALV 생성, 컬럼 최적화, 표시를 수행하세요. CX_SALV_MSG를 잡아 ALV 표시 실패를 S 메시지로 E처럼 표시하세요.',['정렬은 화면 표시 전에 합니다.','FACTORY, GET_COLUMNS, SET_OPTIMIZE, DISPLAY를 순서대로 호출합니다.'],'ID로 정렬하면 결과를 확인하기 쉽습니다. 생성한 SALV 객체에 설정과 표시를 적용하고 SALV 예외를 처리합니다.'],`SORT gt_output BY id.
${display}`,`SORT gt_output BY name.
${display}`,'정렬 열, 참조를 만드는 순서, 예외 처리 범위를 확인하세요.'),
)

const employeeJoinSources = `FROM yt1001_f00 AS a
  INNER JOIN yt1002_f00 AS b ON a~orgeh = b~orgeh
  INNER JOIN yt1003_f00 AS c ON a~pernr = c~pernr
  INNER JOIN yt1004_f00 AS d ON a~pernr = d~pernr`
const directJoin = `SELECT a~pernr, a~ename, b~orgtx
  ${employeeJoinSources}
  INTO CORRESPONDING FIELDS OF TABLE @gt_output.`
const employeeDate = `IF so_year[] IS INITIAL.
  gv_begda = '19000101'.
  gv_endda = '99991231'.
ELSE.
  READ TABLE so_year INDEX 1.
  gv_begda = so_year-low && '0101'.
  IF so_year-option = 'EQ'.
    gv_endda = so_year-low && '1231'.
  ELSE.
    gv_endda = so_year-high && '1231'.
  ENDIF.
ENDIF.`
const employeeValidate = `IF so_year[] IS NOT INITIAL.
  READ TABLE so_year INDEX 1.
  IF so_year-sign <> 'I' OR so_year-low IS INITIAL OR
     ( so_year-option <> 'EQ' AND so_year-option <> 'BT' ) OR
     ( so_year-option = 'BT' AND ( so_year-high IS INITIAL OR so_year-high < so_year-low ) ).
    MESSAGE '출생년도 조건을 확인하세요' TYPE 'E'.
  ENDIF.
ENDIF.`
const domainInit = `CALL FUNCTION 'GET_DOMAIN_VALUES'
  EXPORTING domname = 'YDGESCH_F00'
  TABLES values_tab = gt_gentext
  EXCEPTIONS no_values_found = 1 OTHERS = 2.
IF sy-subrc <> 0.
  CLEAR gt_gentext.
ENDIF.`
const salvRefs = `DATA go_salv TYPE REF TO cl_salv_table.
DATA go_columns TYPE REF TO cl_salv_columns.`
const employeeReportStart = `REPORT yexam_01_abap_f00.

${employeeData}

${rangeDecl}

${salvRefs}

DATA: gv_name TYPE string, gv_orgtx TYPE string,
      gv_begda TYPE d, gv_endda TYPE d, gv_wyear TYPE i.
DATA gt_gentext TYPE TABLE OF dd07v.
DATA gs_gentext LIKE LINE OF gt_gentext.

${employeeScreen}
PARAMETERS: pa_ename TYPE yvsawon_f00-ename,
            pa_orgtx TYPE yvsawon_f00-orgtx.
SELECTION-SCREEN SKIP 1.
PARAMETERS: pa_all RADIOBUTTON GROUP rb1 DEFAULT 'X',
            pa_man RADIOBUTTON GROUP rb1,
            pa_won RADIOBUTTON GROUP rb1.

INITIALIZATION.
${domainInit}

AT SELECTION-SCREEN.
${employeeCheck}
${employeeValidate}

START-OF-SELECTION.`
const employeeBody = `gv_name = '%' && pa_ename && '%'.
gv_orgtx = '%' && pa_orgtx && '%'.
${employeeGender}
${employeeDate}
${employeeSelect}
LOOP AT gt_data INTO gs_data.
  ${employeeMove.replaceAll('\n','\n  ')}
ENDLOOP.
${display}`
const mileageReportStart = `REPORT yexam_02_abap_f00.

DATA gt_output TYPE TABLE OF ycust_mailage_f00.
DATA gs_output LIKE LINE OF gt_output.

${bookingData}

${salvRefs}

DATA gv_name TYPE string.
DATA gs_quarter TYPE p99sg_quarter.

${flightScreen}

INITIALIZATION.
${dates}

AT SELECTION-SCREEN.
${dateGuard}
${nameGuard}

START-OF-SELECTION.`
const mileageBody = `gv_name = '%' && pa_name && '%'.
${bookingSelect}
${mileageLoop}
${gradeLoop}
SORT gt_output BY id.
${display}`
const smallConversion = `CALL FUNCTION 'UNIT_CONVERSION_SIMPLE'
  EXPORTING input = pa_dist unit_in = 'KM' unit_out = 'MI'
  IMPORTING output = gv_mile
  EXCEPTIONS OTHERS = 1.
IF sy-subrc = 0.
  WRITE / gv_mile.
ENDIF.`

questions.push(
 code(6,['064','뷰 대신 네 테이블 직접 연결','YEXAM_01_ABAP_F00_02를 축소한 실습입니다. YT1001_F00 A는 사원, YT1002_F00 B는 부서, YT1003_F00 C는 연락처, YT1004_F00 D는 주소입니다.','이 순서로 INNER JOIN을 작성하세요. A의 사번·이름, B의 부서명을 뽑아 이름 기준으로 GT_OUTPUT에 담으세요.',['부서는 ORGEH로 연결합니다.','연락처와 주소는 각각 사번으로 연결합니다.'],'DB에서 필요한 행 조합을 만들고 이름이 같은 출력 필드에 대입합니다. 연락처나 주소가 없으면 이 INNER JOIN 결과에서는 사원 행이 빠집니다.'],directJoin,directJoin.replace('a~orgeh = b~orgeh','a~pernr = b~orgeh'),'부서는 사번이 아닌 부서 코드로 연결하세요.',{},[
  `SELECT a~pernr a~ename b~orgtx INTO CORRESPONDING FIELDS OF TABLE gt_output
  ${employeeJoinSources}.`,
 ]),
 code(10,['065','단위 변환 결과를 WRITE로 확인','YCONVER_KM_MI의 주석 처리된 변환 실습입니다. PA_DIST는 KM 입력, GV_MILE은 결과입니다. 함수 파라미터는 INPUT, UNIT_IN, UNIT_OUT, OUTPUT입니다.','함수를 호출하고 OTHERS = 1로 예외를 매핑하세요. 성공했을 때 GV_MILE을 새 줄에 출력하세요.',['IMPORTING으로 변환 결과를 받습니다.','실패하면 출력하지 않습니다.'],'성공 분기에서 반환값을 WRITE로 확인합니다. 원본의 SCUSTOM 검색 실습과 같은 리포트 안의 별도 코드 예제입니다.'],smallConversion,smallConversion.replace("unit_out = 'MI'","unit_out = 'KM'"),'입력과 출력 단위, 반환 대상 및 출력 조건을 확인하세요.'),
 code(14,['066','사원 리포트 응용 · 실행부 조립','제공된 선언과 Event를 바탕으로 START-OF-SELECTION의 본문을 작성합니다. 출생년도는 앞에서 빈 조건·I/EQ·I/BT 중 하나로 검증했습니다.','이름 패턴 두 개, 성별 범위, 출생 기간, 뷰 조회, 출력행 가공과 SALV를 이전 문항의 순서대로 조립하세요.',['기간 없음은 19000101~99991231, EQ는 해당 연도, BT는 LOW~HIGH를 사용합니다.','GT_DATA 루프에서 GS_OUTPUT을 채우고 APPEND한 뒤 초기화하세요.'],'뷰에서 조회한 행을 그대로 수정하는 대신 변환용 Work Area를 거쳐 출력 행을 만듭니다. 입사일은 근속연수에, 생년월일은 나이와 조회 범위에 사용합니다.'],employeeBody,employeeBody.replace('APPEND gs_output TO gt_output.','MODIFY gt_output FROM gs_output.'),'각 단계의 대상과 순서를 확인하세요. 분리 조회 방식은 GT_DATA를 순회해 GT_OUTPUT에 추가합니다.',{sourceCode:employeeReportStart}),
 code(15,['067','마일리지 리포트 응용 · 실행부 조립','제공된 선언과 Event를 바탕으로 START-OF-SELECTION의 본문을 작성합니다. GT_OUTPUT의 표준 키에 ID, NAME, DISTID, GRADE, GRADE_TXT가 들어갑니다.','이름 패턴, 예약 조회, 변환·분기·집계 루프, 등급 반영 루프, 정렬과 SALV를 이전 문항 순서대로 조립하세요.',['한 번의 조회와 두 번의 내부 테이블 순회로 나눕니다.','변환 실패 행은 제외하고, 등급은 집계 후에 채우세요.'],'수업의 보고서 흐름을 완성합니다. 먼저 예약을 고객별로 집계하고, 그 합계에서 등급을 판정해 최종 표를 표시합니다.'],mileageBody,mileageBody.replace("'Silver'","'Solver'"),'취소 제외, 성공한 MI 합산, 높은 등급부터 계산, 고객 ID 정렬의 순서를 확인하세요.',{sourceCode:mileageReportStart},[
  mileageBody.replace(bookingSelect,bookingClassic),
 ]),
)

export const abapQuestions = questions
 .sort((first,second)=>first.chapter-second.chapter)
 .map((question,index)=>({...question,displayId:'A'+String(index+1).padStart(3,'0')}))
