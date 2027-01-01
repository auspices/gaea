import { ButtonLink } from '@auspices/iris'
import type { ComponentProps } from 'react'
import { useHref, useLinkClickHandler } from 'react-router-dom'

type Props = Omit<ComponentProps<typeof ButtonLink>, 'href' | 'onClick'> & {
  to: string
  state?: unknown
}
export function NavButton({ to, state, ...props }: Props) {
  const href = useHref(to)
  const navigate = useLinkClickHandler<HTMLAnchorElement>(to, { state })
  return (
    <ButtonLink
      {...props}
      href={href}
      onClick={(event) => {
        // History updates before the destination renders. Ignore a second
        // activation of the same link while its route is still loading.
        if (
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.shiftKey &&
          event.currentTarget.href === window.location.href &&
          state === undefined
        ) {
          event.preventDefault()
          return
        }
        navigate(event)
      }}
    />
  )
}
