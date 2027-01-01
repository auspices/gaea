import { ButtonLink } from '@auspices/iris'
import type { ComponentProps } from 'react'
import { useHref, useLinkClickHandler } from 'react-router-dom'

type Props = Omit<ComponentProps<typeof ButtonLink>, 'href' | 'onClick'> & {
  to: string
}
export function NavButton({ to, ...props }: Props) {
  const href = useHref(to)
  const onClick = useLinkClickHandler<HTMLAnchorElement>(to)
  return <ButtonLink {...props} href={href} onClick={onClick} />
}
