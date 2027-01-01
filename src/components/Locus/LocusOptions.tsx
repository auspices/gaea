import { Joined, JoinedProps, Button } from '@auspices/iris'
import React from 'react'
import { useKeyboardListNavigation } from 'use-keyboard-list-navigation'
import { LocusLabel } from './LocusLabel'

export enum Kind {
  ACTION,
  MUTATION,
  SEARCH,
}

export type LocusOption = {
  key: string
  label: React.ReactNode
  kind: Kind
  onClick(done: () => void): void
}

export type LocusOptionsProps = JoinedProps & {
  options: LocusOption[]
  onEnter(): void
}

export const LocusOptions: React.FC<LocusOptionsProps> = ({
  options,
  onEnter,
  ...rest
}) => {
  const { index } = useKeyboardListNavigation({
    list: options,
    waitForInteractive: false,
    onEnter: ({ element: { onClick } }) => {
      onClick(onEnter)
    },
  })

  return (
    <Joined direction="vertical" {...rest}>
      {options.map(({ onClick, label, kind }, i) => {
        return (
          <Button
            key={i}
            data-highlighted={index === i || undefined}
            onClick={() => onClick(onEnter)}
            className="command"
          >
            <LocusLabel isMutation={kind === Kind.MUTATION}>{label}</LocusLabel>
          </Button>
        )
      })}
    </Joined>
  )
}
