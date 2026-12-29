// A scanner for exercise snippets. It preserves quoted content and statement
// boundaries and never executes learner input.
export function abapTokens(source: string, fieldMode=false): string[] | undefined {
 const tokens: string[] = []
 for (const line of source.split(/\r?\n/)) {
  if (line.startsWith('*')) continue
  let rest = line
  while (rest.length) {
   rest = rest.trimStart()
   if (!rest || rest.startsWith('"')) break
   const fieldToken = fieldMode ? rest.match(/^(?:<[a-z_]\w*>(?:-[a-z_]\w*)?|[+*]=)/i) : null
   const match = fieldToken ?? rest.match(/^(?:'(?:[^']|'')*'|`(?:[^`]|``)*`|[A-Za-z_][\w]*(?:[-~][A-Za-z_][\w]*)*|\d+|=>|->|&&|<>|>=|<=|[\[\](),.:=<>+*/@-])/)
   if (!match) return undefined
   const token = match[0]
   tokens.push(token.startsWith("'") || token.startsWith('`') ? token : token.toUpperCase())
   rest = rest.slice(token.length)
  }
 }
 return tokens
}

export function abapForm(tokens: string[]): string {
 const normalized: string[] = []
 let start = 0
 tokens.forEach((token, index) => {
  if (token !== '.') return
  const statement = tokens.slice(start, index)
  const [keyword, second, ...rest] = statement
  if (keyword === 'CALL' && second === 'METHOD' && rest.length === 3 && ['->', '=>'].includes(rest[1])) {
   normalized.push(...rest, '(', ')', '.')
  } else if (['DATA', 'PARAMETERS', 'SELECT-OPTIONS'].includes(keyword) && second === ':' && !rest.includes('BEGIN')) {
   normalized.push(keyword)
   for (const token of rest) {
    if (token === ',') normalized.push('.', keyword)
    else normalized.push(token)
   }
   normalized.push('.')
  } else {
   normalized.push(...statement, '.')
  }
  start = index + 1
 })
 return JSON.stringify([...normalized, ...tokens.slice(start)])
}
