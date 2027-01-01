import { useToast } from '@auspices/iris'
import { useLazyQuery } from '@apollo/client'
import { useNavigate } from 'react-router-dom'
import { gql } from 'graphql-tag'
import {
  SampleCollectionContentQuery,
  SampleCollectionContentQueryVariables,
} from '../generated/graphql'
import { errorMessage } from '../util/errors'
import { useHrefs } from './useHrefs'

export const SAMPLE_COLLECTION_CONTENT_QUERY = gql`
  query SampleCollectionContentQuery($id: ID!) {
    me {
      id
      slug
      collection(id: $id) {
        id
        contents: sample(amount: 1) {
          id
        }
      }
    }
  }
`

export function useSampleCollectionContent() {
  const { toast } = useToast()
  const hrefs = useHrefs()
  const navigate = useNavigate()
  const [sample, { loading }] = useLazyQuery<
    SampleCollectionContentQuery,
    SampleCollectionContentQueryVariables
  >(SAMPLE_COLLECTION_CONTENT_QUERY, { fetchPolicy: 'no-cache' })
  async function openRandom(id: string) {
    if (loading) return
    try {
      const { data, error } = await sample({ variables: { id } })
      if (error) throw error
      const item = data?.me.collection.contents[0]
      if (item) navigate(hrefs.content(item.id))
    } catch (error) {
      toast({ tone: 'error', title: errorMessage(error) })
    }
  }
  return { openRandom, sampling: loading }
}
