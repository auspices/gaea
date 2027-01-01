import { Button, Input, Joined, useToast } from '@auspices/iris'
import React, { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { gql } from 'graphql-tag'
import { useMutation } from '@apollo/client'
import { useHrefs } from '../hooks'
import { errorMessage } from '../util/errors'
import {
  RegisterPageMutation,
  RegisterPageMutationVariables,
} from '../generated/graphql'
import { AUTOFOCUS } from '../util/autoFocus'

const REGISTER_PAGE_MUTATION = gql`
  mutation RegisterPageMutation(
    $secret: String!
    $username: String!
    $password: String!
    $passwordConfirmation: String!
    $email: String!
  ) {
    register(
      input: {
        secret: $secret
        username: $username
        password: $password
        passwordConfirmation: $passwordConfirmation
        email: $email
      }
    ) {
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

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate()

  const hrefs = useHrefs()

  const [mode, setMode] = useState(Mode.Resting)

  const [register] = useMutation<
    RegisterPageMutation,
    RegisterPageMutationVariables
  >(REGISTER_PAGE_MUTATION)

  const { toast } = useToast()
  const [state, setState] = useState<{
    secret: string
    username: string
    password: string
    passwordConfirmation: string
    email: string
  }>({
    secret: '',
    username: '',
    password: '',
    passwordConfirmation: '',
    email: '',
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
      toast({ title: 'creating account' })
      setMode(Mode.Loading)
      try {
        const { data } = await register({ variables: state })
        const { jwt } = data!.register!
        localStorage.setItem('jwt', jwt)
        toast({ title: 'successfully created account' })
        navigate(hrefs.collections())
      } catch (err) {
        toast({ tone: 'error', title: errorMessage(err) })
      }
      setMode(Mode.Resting)
    },
    [navigate, hrefs, register, toast, state]
  )

  return (
    <>
      <title>register / auspices</title>

      <form onSubmit={handleSubmit}>
        <Joined direction="vertical">
          <Input
            className="grow"
            placeholder="secret code"
            aria-label="secret code"
            name="secret"
            onChange={handleChange}
            required
            autoFocus={AUTOFOCUS}
            autoCorrect="off"
            autoCapitalize="none"
          />

          <Joined direction="responsive">
            <Input
              className="grow"
              name="username"
              autoComplete="username"
              placeholder="username"
              aria-label="username"
              onChange={handleChange}
              required
              autoCorrect="off"
              autoCapitalize="none"
            />

            <Input
              className="grow"
              name="email"
              placeholder="email"
              aria-label="email"
              type="email"
              onChange={handleChange}
              required
              autoCorrect="off"
              autoCapitalize="none"
            />
          </Joined>

          <Joined direction="responsive">
            <Input
              className="grow"
              name="password"
              placeholder="password"
              aria-label="password"
              type="password"
              autoComplete="new-password"
              onChange={handleChange}
              required
            />

            <Input
              className="grow"
              name="passwordConfirmation"
              placeholder="confirm password"
              aria-label="confirm password"
              type="password"
              autoComplete="new-password"
              onChange={handleChange}
              required
            />

            <Button
              type="submit"
              className="grow"
              disabled={mode === Mode.Loading}
            >
              register
            </Button>
          </Joined>
        </Joined>
      </form>
    </>
  )
}
