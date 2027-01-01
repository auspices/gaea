import {
  Button,
  Icon,
  Menu,
  MenuContent,
  MenuTrigger,
  Truncate,
} from '@auspices/iris'
import type { ReactNode } from 'react'

export function ActionMenu({
  label,
  children,
  expand = true,
}: {
  label: string
  children: ReactNode
  expand?: boolean
}) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button className={expand ? 'menu-trigger grow' : 'menu-trigger'}>
          <Truncate title={label}>{label}</Truncate>
          <Icon name="down" />
        </Button>
      </MenuTrigger>
      <MenuContent align="center">{children}</MenuContent>
    </Menu>
  )
}
