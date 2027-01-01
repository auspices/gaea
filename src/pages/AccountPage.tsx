import { readTheme, saveTheme } from '../util/theme'
import {
  Icon,
  Cell,
  DefinitionList,
  LoadingCell,
  Joined,
  ThemeSwitch,
} from '@auspices/iris'
import React from 'react'
import { gql } from 'graphql-tag'
import { NavButton } from '../components/NavButton'
import { useQuery } from '@apollo/client'
import { useHrefs } from '../hooks'
import { AccountPageQuery } from '../generated/graphql'

export const ACCOUNT_PAGE_QUERY = gql`
  query AccountPageQuery {
    me {
      id
      slug
      username
      email
      createdAt(relative: true)
    }
  }
`

export const AccountPage: React.FC = () => {
  const [theme, setTheme] = React.useState(readTheme)

  const hrefs = useHrefs()

  const { data, error, loading } =
    useQuery<AccountPageQuery>(ACCOUNT_PAGE_QUERY)

  if (error) {
    throw error
  }

  if (loading || !data) {
    return <LoadingCell />
  }

  const { me } = data

  return (
    <>
      <title>{['account', me.username, 'auspices'].join(' / ')}</title>

      <Joined direction="vertical">
        <Joined>
          <NavButton to={hrefs.collections()}>
            <Icon name="left" />
            {me.username}
          </NavButton>

          <Cell className="grow">settings</Cell>
        </Joined>

        <DefinitionList>
          <dt>username</dt>
          <dd>{me.username}</dd>
          <dt>email</dt>
          <dd>{me.email}</dd>
          <dt>created</dt>
          <dd>{me.createdAt}</dd>
        </DefinitionList>
        <Joined direction="responsive" className="account-theme">
          <Cell className="grow">color scheme</Cell>
          <ThemeSwitch
            value={theme}
            size="large"
            onValueChange={(value) => {
              saveTheme(value)
              setTheme(value)
            }}
          />
        </Joined>
      </Joined>
    </>
  )
}
