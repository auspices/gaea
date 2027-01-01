import { ButtonLink } from '@auspices/iris'
import type { ComponentProps } from 'react'
import { useHref, useLinkClickHandler } from 'react-router-dom'

type Props = Omit<ComponentProps<typeof ButtonLink>, 'href' | 'onClick'> & {
  to: string
  state?: unknown
}
export function NavButton({ to, state, ...props }: Props) {
  const href = useHref(to)
  const onClick = useLinkClickHandler<HTMLAnchorElement>(to, { state })
  return <ButtonLink {...props} href={href} onClick={onClick} />
}
