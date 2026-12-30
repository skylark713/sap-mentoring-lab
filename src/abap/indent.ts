import {abapLine} from './highlight'

// Work on the selected lines only. A selection ending at column 0 excludes that line.
export function indent(value:string,start:number,end:number,outdent:boolean){
 const from=value.slice(0,start).lastIndexOf('\n')+1
 if(!outdent&&start===end) return {from:start,to:end,text:'  ',start:start+2,end:end+2}
 const to=end>start&&value[end-1]==='\n'?end-1:end
 const lines=value.slice(from,to).split('\n')
 let firstShift=0
 const text=lines.map((line,i)=>{
  const next=outdent?line.replace(/^(?: {1,2}|\t)/,''):'  '+line
  if(i===0) firstShift=next.length-line.length
  return next
 }).join('\n')
 return {from,to,text,start:Math.max(from,start+firstShift),end:Math.max(from,end+text.length-(to-from))}
}

export function newline(prefix:string,abap:boolean){
 const spaces=prefix.match(/^[ \t]*/)?.[0]??''
 const code=abap?abapLine(prefix).filter(t=>t.style!=='comment').map(t=>t.text).join('').trim():''
 const block=/^(?:LOOP|IF|ELSEIF|ELSE|FORM|DO|WHILE|CASE|WHEN|TRY|CATCH|METHOD|FUNCTION)\b.*\.$/i.test(code)
 return '\n'+spaces+(block?'  ':'')
}
