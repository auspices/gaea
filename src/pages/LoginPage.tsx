import { Button, Input, Joined, PasswordInput, useToast } from '@auspices/iris'
import React, { useCallback, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { gql } from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { useHrefs } from '../hooks'
import { errorMessage } from '../util/errors'
import {
  LoginPageMutation,
  LoginPageMutationVariables,
} from '../generated/graphql'
import { parse } from 'qs'
import { AUTOFOCUS } from '../util/autoFocus'

const LOGIN_PAGE_MUTATION = gql`
  mutation LoginPageMutation($username: String!, $password: String!) {
    login(input: { username: $username, password: $password }) {
      jwt
      user {
        id
        slug
      }
    }
  }
`

enum Mode {
  Resting,
  Loading,
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const hrefs = useHrefs()

  const [mode, setMode] = useState(Mode.Resting)

  const [login] = useMutation<LoginPageMutation, LoginPageMutationVariables>(
    LOGIN_PAGE_MUTATION
  )

  const { toast } = useToast()
  const [state, setState] = useState<{ username: string; password: string }>({
    username: '',
    password: '',
  })

  const handleChange = useCallback(
    ({ target: { name, value } }: React.ChangeEvent<HTMLInputElement>) => {
      setState((prevState) => ({ ...prevState, [name]: value }))
    },
    []
  )

  const handleSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      toast({ title: 'logging in' })
      setMode(Mode.Loading)
      try {
        const { data } = await login({ variables: state })
        const { jwt } = data!.login!

        localStorage.setItem('jwt', jwt)

        toast({ title: 'successfully logged in' })

        const { redirectTo } = parse(location.search.slice(1))
        navigate(redirectTo ? String(redirectTo) : hrefs.collections())
      } catch (err) {
        toast({ tone: 'error', title: errorMessage(err) })
      }
      setMode(Mode.Resting)
    },
    [toast, login, state, location.search, navigate, hrefs]
  )

  return (
    <>
      <title>login / auspices</title>

      <form onSubmit={handleSubmit}>
        <Joined direction="responsive" className="login-fields">
          <Input
            className="grow"
            name="username"
            autoComplete="username"
            placeholder="username"
            aria-label="username"
            onChange={handleChange}
            required
            autoFocus={AUTOFOCUS}
            autoCorrect="off"
            autoCapitalize="none"
          />

          <PasswordInput
            className="grow"
            name="password"
            placeholder="password"
            aria-label="password"
            autoComplete="current-password"
            onChange={handleChange}
            required
          />

          <Button
            type="submit"
            className="grow"
            disabled={mode === Mode.Loading}
          >
            login
          </Button>
        </Joined>
      </form>
    </>
  )
}
