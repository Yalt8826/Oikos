import './By.css'

/** 'Added by Noesis', after what an agent wrote. What you wrote yourself says nothing. */
export function By({ name, after = '' }: { name: string; after?: string }) {
  if (!name) return after
  return (
    <>
      {after && `${after}. `}Added by <strong className="agent">{name}</strong>
    </>
  )
}
