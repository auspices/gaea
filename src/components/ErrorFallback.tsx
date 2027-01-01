import { Joined, Cell } from '@auspices/iris'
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

  const errorStack = (error.stack || componentStack)
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .join('\n')

  const stackTrace = [
    error.graphQLErrors && JSON.stringify(error.graphQLErrors, null, 2),
    errorStack,
  ]
    .filter(Boolean)
    .join('\n\n')

  const requireLogin = error.graphQLErrors?.some(
    (err) => err.extensions.code === 'UNAUTHORIZED'
  )

  return (
    <>
      <title>error / auspices</title>

      <Joined direction="vertical">
        {error && (
          <Cell role="alert" className="danger">
            {errorMessage(error)}
          </Cell>
        )}

        <Cell>
          <span>
            could a version perhaps be false somewhat in the way a jigsaw puzzle
            can be wrongly put together, or a motor fail to run, a poster to
            attract attention, or a camouflage to conceal?{' '}
            {requireLogin ? (
              <a
                className="danger"
                href={hrefs.login(
                  [location.pathname, location.search].join('')
                )}
              >
                login
              </a>
            ) : (
              <a className="danger" href="/">
                go home
              </a>
            )}
          </span>
        </Cell>

        {isDevelopment && <pre className="error-stack">{stackTrace}</pre>}
      </Joined>
    </>
  )
}
