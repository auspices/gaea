import { ButtonLink } from '@auspices/iris'
import type { ComponentProps, TransitionStartFunction } from 'react'
import { useHref, useLinkClickHandler } from 'react-router-dom'

type Props = Omit<ComponentProps<typeof ButtonLink>, 'href' | 'onClick'> & {
  to: string
  state?: unknown
  startTransition?: TransitionStartFunction
}
export function NavButton({ to, state, startTransition, ...props }: Props) {
  const href = useHref(to)
  const navigate = useLinkClickHandler<HTMLAnchorElement>(to, { state })
  return (
    <ButtonLink
      {...props}
      href={href}
      onClick={(event) => {
        // Preserve the browser's modified-click and new-tab behavior.
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.shiftKey ||
          event.button !== 0
        )
          return
        // History updates before the destination renders. Ignore repeat activations.
        if (
          event.currentTarget.href === window.location.href &&
          state === undefined
        ) {
          event.preventDefault()
          return
        }
        if (startTransition) startTransition(() => navigate(event))
        else navigate(event)
      }}
    />
  )
}
