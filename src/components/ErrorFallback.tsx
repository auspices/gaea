import { ButtonLink, Joined, Cell, Notice } from '@auspices/iris'
import React from 'react'
import { errorMessage, GraphQLError } from '../util/errors'
import { useLocation } from 'react-router-dom'
import { useHrefs } from '../hooks'

const isDevelopment = import.meta.env.DEV

export type ErrorFallbackProps = {
  error: Error & { graphQLErrors?: GraphQLError[] }
  componentStack: string
}

export const ErrorFallback: React.FC<ErrorFallbackProps> = ({
  componentStack,
  error,
}) => {
  const location = useLocation()
  const hrefs = useHrefs()

  const requireLogin = error.graphQLErrors?.some(
    (err) => err.extensions?.code === 'UNAUTHORIZED'
  )
  const destination = requireLogin
    ? hrefs.login(location.pathname + location.search + location.hash)
    : hrefs.root()

  return (
    <>
      <title>error / auspices</title>

      <Joined direction="vertical" className="page-error">
        <Joined>
          <Notice role="alert" className="error-message grow">
            {requireLogin ? 'log in to continue' : errorMessage(error)}
          </Notice>
          <ButtonLink href={destination}>
            {requireLogin ? 'login' : 'go home'}
          </ButtonLink>
        </Joined>
        {!requireLogin && (
          <Cell size="medium" className="muted">
            could a version perhaps be false somewhat in the way a jigsaw puzzle
            can be wrongly put together, or a motor fail to run, a poster to
            attract attention, or a camouflage to conceal?
          </Cell>
        )}
        {isDevelopment && !requireLogin && (
          <Cell size="small">
            <details>
              <summary>error details</summary>
              <pre>
                {[
                  error.graphQLErrors &&
                    JSON.stringify(error.graphQLErrors, null, 2),
                  error.stack || componentStack,
                ]
                  .filter(Boolean)
                  .join('\n\n')}
              </pre>
            </details>
          </Cell>
        )}
      </Joined>
    </>
  )
}
