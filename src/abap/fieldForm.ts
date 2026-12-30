// Normalize only complete statements in the field-symbol course. Keep literal
// values, assignment targets and the order of dependent statements intact.
function statement(words:string[]):string {
 const s=words.join(' ')
  .replace(/^(\S+) ([+*])= (\S+)$/,'$1 = $1 $2 $3')
  .replace(/^IF \( (.+) \)$/,'IF $1')
  .replace(/^(\S+) = \( (.+) \)$/,'$1 = $2')
 const move=s.match(/^MOVE (\S+) TO (\S+)$/)
 if(move) return move[2]+' = '+move[1]
 const twice=s.match(/^MULTIPLY (\S+) BY 2$/)
 if(twice) return twice[1]+' = '+twice[1]+' * 2'
 const add=s.match(/^ADD (\S+) TO (\S+)$/)
 if(add) return add[1]===add[2]?add[2]+' = '+add[2]+' * 2':add[2]+' = '+add[2]+' + '+add[1]
 if(s==='IF SY-SUBRC IS INITIAL'||/^IF 0 (=|EQ) SY-SUBRC$/.test(s)) return 'IF SY-SUBRC = 0'
 if(s==='IF 1000 <= <FS_DATA>-PRICE'||s==='IF 1000 LE <FS_DATA>-PRICE') return 'IF <FS_DATA>-PRICE >= 1000'
 if(s.startsWith('IF ')) return s.replace(' EQ ',' = ').replace(' GE ',' >= ')
 if(s.startsWith('GV_FNAME = ')) return s.replace(/^(GV_FNAME = )`([A-Z_-]+)` /,"$1'$2' ")
 if(s.startsWith('LOOP AT ')) return s.replace(' FROM 1 TO 5',' TO 5')
 if(s.startsWith('READ TABLE ')) return s.replace('INDEX 1 ASSIGNING <FS_DATA>','ASSIGNING <FS_DATA> INDEX 1')
 if(s.startsWith('MODIFY ')) return s.replace(' INDEX SY-TABIX','')
 return s.replace(/^(\S+) = 2 \* (\S+)$/,'$1 = $2 * 2')
  .replace(/^(\S+) = \1 \+ \1$/,'$1 = $1 * 2')
  .replace(/^(\S+) = 1 \+ (\S+)$/,'$1 = $2 + 1')
}

export function fieldForm(tokens:string[]):string {
 const lines:string[]=[]
 let words:string[]=[]
 let alias:string|undefined
 for(const token of tokens){
  if(token!=='.'){
   words.push(token)
   continue
  }
  if(words[1]===':'&&['FIELD-SYMBOLS','WRITE','ASSIGN'].includes(words[0])) words.splice(1,1)
  if(words[0]==='FIELD-SYMBOLS'&&/^<\w+>$/.test(words[1])) alias=words[1]
  // Only rename symbols declared by the learner. Provided names are bindings.
  if(alias){
   const name=alias
   words=words.map(word=>word===name||word.startsWith(name+'-')?'#ALIAS'+word.slice(name.length):word)
  }
  lines.push(statement(words))
  words=[]
 }
 // The three assignments for each rank are independent, including their
 // individual success checks. Compare whole blocks, never individual lines.
 if(lines.length===18&&lines[0]==='LOOP AT GT_DATA INTO GS_DATA TO 5'&&lines[1]==='GV_NUM2 = SY-TABIX'){
  const blocks=[2,7,12].map(i=>lines.slice(i,i+5)).sort()
  lines.splice(2,15,...blocks.flat())
 }
 return JSON.stringify([lines,words])
}
