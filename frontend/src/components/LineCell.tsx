import type { ReactNode } from 'react'

/** One field of a document's row. On a narrow screen each row is a small card: the label shows above every field. */
export default function LineCell({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <span className="line-label">{label}</span>
      {children}
    </div>
  )
}
