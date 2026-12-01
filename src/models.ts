export type Cell = string | number | null
export type Row = Record<string, Cell>
export type Field = { name: string; type: string; length: number; key: boolean; label: string }
export type Reference = { parent: string; mapping: Record<string, string>; optional?: boolean }
export type Table = { model: string; label: string; rule: string; fields: Field[]; rows: Row[]; extra: Row[]; refs: Reference[] }

const types: Record<string, [string, number, string]> = {
 MANDT:['CLNT',3,'클라이언트'], CARRID:['CHAR',3,'항공사 코드'], CARRNAME:['CHAR',20,'항공사명'],
 CONNID:['NUMC',4,'노선 번호'], CITYFROM:['CHAR',20,'출발 도시'], CITYTO:['CHAR',20,'도착 도시'],
 FLDATE:['DATS',8,'운항일'], SEATSMAX:['INT4',10,'좌석 수'], BOOKID:['NUMC',8,'예약 번호'],
 CUSTOMID:['NUMC',8,'예약 고객 번호'], ID:['NUMC',8,'고객 번호'], NAME:['CHAR',25,'고객명'],
 EMP_ID:['CHAR',6,'사원 번호'], EMP_NAME:['CHAR',40,'사원명'], DEPT_ID:['CHAR',4,'부서 코드'],
 DEPT_NAME:['CHAR',40,'부서명'], DEPT_TEL:['CHAR',16,'부서 전화'], MANAGER_ID:['CHAR',6,'상사 번호'],
 CARD_NO:['CHAR',10,'카드 번호'], SPRAS:['LANG',1,'언어 키'],
 STUDENT_ID:['CHAR',6,'학생 번호'], STUDENT_NAME:['CHAR',40,'학생명'], COURSE_ID:['CHAR',6,'과목 코드'],
 COURSE_NAME:['CHAR',40,'과목명'], TERM_ID:['CHAR',6,'학기 코드'], GRADE:['CHAR',2,'성적'],
 CUSTOMER_ID:['CHAR',6,'거래처 번호'], CUSTOMER_NAME:['CHAR',40,'거래처명'],
 ORDER_ID:['CHAR',8,'주문 번호'], ITEM_NO:['NUMC',3,'품목 순번'], MATERIAL_ID:['CHAR',6,'자재 코드'],
 QTY:['INT4',10,'주문 수량'], SUPPLIER_ID:['CHAR',6,'공급업체 번호'], SUPPLIER_NAME:['CHAR',40,'공급업체명'],
 MAT_NAME:['CHAR',40,'자재명'], ORDER_DATE:['DATS',8,'주문일'],
}
const ref = (parent: string, mapping: Record<string,string>, optional = false): Reference => ({ parent, mapping, optional })
const same = (parent: string, keys: string, optional = false) => ref(parent,Object.fromEntries(keys.split(' ').map(k=>[k,k])),optional)
function table(model: string, label: string, rule: string, key: string, rest: string, samples: Cell[][], checks: Cell[][], refs: Reference[] = []): Table {
 const names = [key,rest].filter(Boolean).join(' ').split(' ')
 const rows = (values: Cell[][]) => values.map(row=>Object.fromEntries(names.map((name,i)=>[name,row[i]])))
 return {model,label,rule,fields:names.map(name=>({name,type:types[name][0],length:types[name][1],label:types[name][2],key:key.split(' ').includes(name)})),rows:rows(samples),extra:rows(checks),refs}
}
export const models = {
 A:'SAP 항공 예약', B:'회사 조직 및 사원', C:'대학교 수강 신청', D:'ERP 판매 및 자재',
}
export const tables: Record<string, Table> = {
 SCARR:table('A','항공사','클라이언트 안에서 항공사 코드를 관리한다.','MANDT CARRID','CARRNAME',[
 ['100','KA','한빛항공'],['100','BA','바다항공'],['200','KA','타 클라이언트 항공']], [['100','SA','산들항공']]),
 SPFLI:table('A','항공 노선','항공사마다 같은 노선 번호를 독립적으로 발급한다.','MANDT CARRID CONNID','CITYFROM CITYTO',[
 ['100','KA','0010','서울','제주'],['100','BA','0010','부산','제주'],['200','KA','0010','타서울','타제주']], [['100','SA','0010','서울','부산']], [same('SCARR','MANDT CARRID')]),
 SFLIGHT:table('A','날짜별 항공편','같은 노선을 날짜별로 여러 번 운항할 수 있다.','MANDT CARRID CONNID FLDATE','SEATSMAX',[
 ['100','KA','0010','20261101',120],['100','KA','0010','20261102',150],['100','BA','0010','20261101',90],['200','KA','0010','20261101',200]], [['100','SA','0010','20261101',160],['100','BA','0010','20261102',95]], [same('SPFLI','MANDT CARRID CONNID')]),
 SCUSTOM:table('A','예약 고객','같은 고객 번호라도 클라이언트가 다르면 독립된 고객이다.','MANDT ID','NAME',[
 ['100','00000001','김하늘'],['100','00000002','이바다'],['200','00000001','타 고객']], [['100','00000003','박노을']]),
 SBOOK:table('A','항공편 예약','예약 번호는 한 항공편 안에서 발급된다.','MANDT CARRID CONNID FLDATE BOOKID','CUSTOMID',[
 ['100','KA','0010','20261101','00000001','00000001'],['100','KA','0010','20261101','00000002','00000002'],['100','BA','0010','20261101','00000001','00000001'],['200','KA','0010','20261101','00000001','00000001']], [['100','SA','0010','20261101','00000001','00000003']], [same('SFLIGHT','MANDT CARRID CONNID FLDATE'),ref('SCUSTOM',{MANDT:'MANDT',CUSTOMID:'ID'})]),
 ZDEPARTMENT:table('B','부서','부서가 먼저 생길 수 있으며 사원이 없어도 유지된다.','MANDT DEPT_ID','DEPT_NAME DEPT_TEL',[
 ['100','D10','교육','02-110'],['100','D20','운영','02-220'],['100','D30','기획','02-330'],['200','D10','타 부서','02-001']], [['100','D40','지원','02-440']]),
 ZEMPLOYEE:table('B','사원','사원 번호로 식별한다. 소속은 필수이고 상사는 선택이다.','MANDT EMP_ID','EMP_NAME DEPT_ID MANAGER_ID',[
 ['100','E01','김민준','D10',null],['100','E02','김민준','D10','E01'],['100','E03','최유진','D20','E01'],['200','E01','타 사원','D10',null]], [['100','E04','오지우','D40',null],['100','E05','이서진','D10','E02']], [same('ZDEPARTMENT','MANDT DEPT_ID'),ref('ZEMPLOYEE',{MANDT:'MANDT',MANAGER_ID:'EMP_ID'},true)]),
 ZEMP_CARD:table('B','사원증','발급 전에는 행이 없고 사원당 최대 한 장이다.','MANDT EMP_ID','CARD_NO',[
 ['100','E01','CARD-1'],['100','E03','CARD-3']], [['100','E05','CARD-5']], [same('ZEMPLOYEE','MANDT EMP_ID')]),
 ZDEPT_TEXT:table('B','부서 번역','부서마다 언어별 설명을 한 행씩 둔다.','MANDT DEPT_ID SPRAS','DEPT_NAME',[
 ['100','D10','3','교육'],['100','D10','E','Training'],['100','D20','3','운영']], [['100','D40','E','Support']], [same('ZDEPARTMENT','MANDT DEPT_ID')]),
 ZEMPLOYEE_ALL:table('B','통합 사원대장','정규화 전 설계로 부서 전화와 이름이 사원마다 반복된다.','MANDT EMP_ID','EMP_NAME DEPT_ID DEPT_NAME DEPT_TEL',[
 ['100','E01','김민준','D10','교육','02-110'],['100','E02','김민준','D10','교육','02-110'],['100','E03','최유진','D20','운영','02-220']], [['100','E05','이서진','D10','교육','02-110']]),
 ZSTUDENT:table('C','학생','학번은 학교 전역에서 고유하다.','STUDENT_ID','STUDENT_NAME',[['S01','문지수'],['S02','윤도현'],['S03','천서윤']],[['S04','한지안']]),
 ZCOURSE:table('C','과목','과목 코드는 과목 하나를 식별한다.','COURSE_ID','COURSE_NAME',[['C01','ABAP'],['C02','데이터 모델링'],['C03','회계']],[['C04','물류']]),
 ZENROLLMENT:table('C','수강 신청','한 학생은 같은 과목을 다른 학기에 다시 들을 수 있다.','STUDENT_ID COURSE_ID TERM_ID','GRADE',[
 ['S01','C01','26S1','B'],['S01','C01','26S2','A'],['S01','C02','26S1','A'],['S02','C01','26S1',null]], [['S04','C04','26S2','A']], [same('ZSTUDENT','STUDENT_ID'),same('ZCOURSE','COURSE_ID')]),
 ZCUSTOMER:table('D','거래처','주문 이력이 없는 거래처도 유지한다.','CUSTOMER_ID','CUSTOMER_NAME',[['K01','한강상사'],['K02','바다유통'],['K03','푸른상회']],[['K04','새벽물산']]),
 ZORDER_H:table('D','주문 헤더','한 주문에 거래처 한 곳을 기록하며 작성 중인 주문은 품목이 없을 수 있다.','ORDER_ID','CUSTOMER_ID ORDER_DATE',[
 ['O01','K01','20261101'],['O02','K01','20261102'],['O03','K02','20261103']], [['O04','K04','20261101'],['O05','K04','20261107']], [same('ZCUSTOMER','CUSTOMER_ID')]),
 ZORDER_I:table('D','주문 품목','순번은 주문마다 001부터 다시 발급한다.','ORDER_ID ITEM_NO','MATERIAL_ID QTY',[
 ['O01','001','M01',3],['O01','002','M02',3],['O02','001','M01',2]], [['O04','001','M03',7],['O04','002','M03',7],['O05','001','M01',4]], [same('ZORDER_H','ORDER_ID'),same('ZMATERIAL','MATERIAL_ID')]),
 ZMATERIAL:table('D','자재','이 실습에서 자재는 주 공급업체 한 곳을 참조한다.','MATERIAL_ID','SUPPLIER_ID',[['M01','V01'],['M02','V02'],['M03','V01']],[['M04','V03']], [same('ZSUPPLIER','SUPPLIER_ID')]),
 ZSUPPLIER:table('D','공급업체','자재 납품 이력이 없는 공급업체도 유지한다.','SUPPLIER_ID','SUPPLIER_NAME',[['V01','한강부품'],['V02','미래기계'],['V03','동해산업']],[['V04','동산기술']]),
 ZMAT_TEXT:table('D','자재 번역','자재마다 언어별 설명을 최대 한 행씩 둔다.','MATERIAL_ID SPRAS','MAT_NAME',[
 ['M01','3','나사'],['M01','E','Screw'],['M02','3','와셔']], [['M03','3','볼트'],['M03','E','Bolt']], [same('ZMATERIAL','MATERIAL_ID')]),
}
export const primary = (name:string) => tables[name].fields.filter(f=>f.key).map(f=>f.name)
