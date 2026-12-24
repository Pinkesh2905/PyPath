/** Lesson text. Words inside `backticks` are shown as code. */
export function Rich({ children }: { children: string }) {
  return children.split('`').map((part, i) =>
    i % 2 ? (
      <code key={i} className={`${part.length <= 20 ? 'whitespace-nowrap' : ''} rounded-[5px] bg-current/12 px-[0.3em] py-[0.05em] font-mono text-[0.92em] font-semibold`}>
        {part}
      </code>
    ) : (
      part
    ),
  )
}
