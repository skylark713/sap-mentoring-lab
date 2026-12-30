// Display only. Preserve every character, including partially typed literals.
const keywords=new Set(`DATA TYPES TYPE LIKE LINE OF FIELD-SYMBOLS FIELD-SYMBOL BEGIN END
STANDARD SORTED HASHED TABLE KEY NON-UNIQUE UNIQUE DEFAULT EMPTY WITH LENGTH DECIMALS VALUE ANY
ASSIGN COMPONENT STRUCTURE TO IS ASSIGNED UNASSIGN LOOP AT INTO ASSIGNING ENDLOOP READ MODIFY
APPEND INSERT DELETE COLLECT CLEAR SELECT ENDSELECT IF ELSE ELSEIF ENDIF FORM ENDFORM PERFORM
CALL METHOD FUNCTION ENDFUNCTION ENDMETHOD IMPORTING EXPORTING CHANGING RECEIVING EXCEPTIONS
OTHERS TABLES SORT ASCENDING DESCENDING BY INDEX FROM TRANSPORTING WHERE AND OR NOT INITIAL
EQ NE GT LT GE LE MOVE MOVE-CORRESPONDING ADD MULTIPLY WRITE REPORT PARAMETERS SELECT-OPTIONS
SELECTION-SCREEN AT START-OF-SELECTION INITIALIZATION NO-EXTENSION NO INTERVALS NO-INTERVALS
RADIOBUTTON GROUP SKIP REF RANGE FOR MESSAGE TRY CATCH ENDTRY CASE WHEN ENDCASE DO ENDDO
WHILE ENDWHILE CHECK CONTINUE EXIT RETURN JOIN INNER OUTER LEFT RIGHT ON AS IN BETWEEN
CORRESPONDING FIELDS DISTINCT UP ROWS ORDER HAVING USING CONSTANTS INCLUDE END-OF-SELECTION`.split(/\s+/))
const pattern=/"[^\n]*|'(?:''|[^'])*'?|`(?:``|[^`])*`?|<\w+>|[a-z_]\w*(?:-[a-z_]\w*)*|\d+(?:\.\d+)?|=>|->|&&|<>|>=|<=|\+=|\*=|\s+|./gi

export function abapLine(line:string){
 if(line.startsWith('*')) return [{text:line,style:'comment'}]
 const tokens:{text:string;style:string}[]=[]
 let previous=''
 for(const match of line.matchAll(pattern)){
  const text=match[0], upper=text.toUpperCase()
  let style=''
  if(text.startsWith('"')) style='comment'
  else if(/^['`]/.test(text)) style=previous==='FUNCTION'?'call-name':'literal'
  else if(/^<\w+>$/.test(text)) style='literal field-symbol'
  else if(/^\d/.test(text)) style='number'
  else if(/^SY-/.test(upper)) style='system-field'
  else if(['->','=>','METHOD','FUNCTION','PERFORM'].includes(previous)&&/^\w/.test(text)) style='call-name'
  else if(keywords.has(upper)) style='keyword'
  else if(/^\w/.test(text)){
   const parts=text.split('-')
   if(parts.length>1){
    tokens.push({text:parts.shift()!,style:'structure'},{text:'-'+parts.join('-'),style:'component'})
    previous=upper
    continue
   }
   if(previous==='-'||previous==='~') style='component'
   else if(line[match.index+text.length]==='('&&!/\d/.test(line[match.index+text.length+1])) style='call-name'
   else style='identifier'
  }else if(/^[=+*\-<>/&~]/.test(text)) style='operator'
  tokens.push({text,style})
  if(text.trim()) previous=upper
 }
 return tokens
}
