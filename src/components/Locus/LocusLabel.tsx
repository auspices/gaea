import React from 'react'

type LocusLabelProps = {
  isMutation: boolean
  children: React.ReactNode
}

export const LocusLabel: React.FC<LocusLabelProps> = ({
  children,
  isMutation,
}) => {
  return isMutation ? (
    <span className="accent">
      {'<'}
      {children}
      {'>'}
    </span>
  ) : (
    <>{children}</>
  )
}
