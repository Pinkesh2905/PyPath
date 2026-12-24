import type { ReactNode } from 'react'

const TOKENS =
  /(?<comment>#.*)|(?<string>"[^"\n]*"|'[^'\n]*')|(?<number>\b\d+(?:\.\d+)?\b)|(?<keyword>\b(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|None|True|False)\b)|(?<builtin>\b(?:dict|enumerate|id|int|len|list|print|range|repr|set|sorted|str|sum|tuple|type|zip)(?=\())/g

/** Colours one piece of Python. Small on purpose: it only needs to handle lesson-size code. */
export function highlight(code: string): ReactNode[] {
  const parts: ReactNode[] = []
  let last = 0
  for (const match of code.matchAll(TOKENS)) {
    const kind = Object.entries(match.groups!).find(([, value]) => value !== undefined)![0]
    parts.push(code.slice(last, match.index))
    parts.push(
      <span key={match.index} className={`tok-${kind}`}>
        {match[0]}
      </span>,
    )
    last = match.index + match[0].length
  }
  parts.push(code.slice(last))
  return parts
}

export const codeText = 'font-mono text-[14px] leading-[1.7] whitespace-pre-wrap break-words'

/** One line of code. When it is too long, the rest hangs under its own line, so the indentation stays clear. */
export function CodeLine({ text, blank }: { text: string; blank?: ReactNode }) {
  const [before, after] = blank === undefined ? [text] : text.split('___')
  const hang = text.length - text.trimStart().length + 2
  return (
    <span className="block" style={{ paddingLeft: `${hang}ch`, textIndent: `${-hang}ch` }}>
      {highlight(before!)}
      {after !== undefined && (
        <>
          {blank}
          {highlight(after)}
        </>
      )}
      {text === '' && '\n'}
    </span>
  )
}

export function CodeBlock({ code, blank }: { code: string; blank?: ReactNode }) {
  return (
    <pre className={`${codeText} rounded-well bg-well px-3 py-4`}>
      {code.split('\n').map((line, i) => (
        <CodeLine key={i} text={line} blank={line.includes('___') ? blank : undefined} />
      ))}
    </pre>
  )
}
