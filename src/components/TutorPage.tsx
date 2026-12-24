import { Back } from './icons'
import { TutorSetup } from './TutorSetup'

export function TutorPage({ onClose }: { onClose: () => void }) {
  return (
    <main className="flex h-full flex-col">
      <div className="page-scroll flex min-h-0 flex-1 flex-col gap-6 px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-6">
        <h1 className="text-[30px] leading-none font-extrabold tracking-[-0.02em]">Ask Pip</h1>
        <TutorSetup />
      </div>
      <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">
        <button onClick={onClose} className="flex min-h-15 w-full items-center justify-center gap-1 rounded-pill bg-page text-[18px] font-bold"><Back size={22} />Back</button>
      </div>
    </main>
  )
}
