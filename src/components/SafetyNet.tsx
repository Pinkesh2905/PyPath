import { Component, type ReactNode } from 'react'

/** If a screen breaks, show a way back instead of a blank page. */
export class SafetyNet extends Component<{ children: ReactNode; onLeave: () => void }, { broken: boolean }> {
  state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="flex h-full flex-col justify-end gap-4 px-6 pb-[calc(env(safe-area-inset-bottom)+20px)]">
        <h1 className="text-[32px] leading-tight font-extrabold">This screen broke</h1>
        <p className="text-[18px] text-soft">Your progress is safe. Go back and open the lesson again.</p>
        <button
          onClick={() => {
            this.setState({ broken: false })
            this.props.onLeave()
          }}
          className="mt-4 min-h-15 rounded-pill bg-trail px-6 text-[18px] font-bold text-trail-ink"
        >
          Trail map
        </button>
      </main>
    )
  }
}
