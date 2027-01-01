import type { ReactNode } from 'react'
export function BottomNav({ children }: { children: ReactNode }) {
  return <footer className="bottom-nav">{children}</footer>
}
