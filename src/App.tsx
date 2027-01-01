import { ApolloProvider } from '@apollo/client'
import { BrowserRouter } from 'react-router-dom'
import {
  ContextualRefsProvider,
  PaginationProvider,
  RefetchProvider,
} from './hooks'
import { initClient } from './apollo/initClient'
import { Routes } from './Routes'
import { Toaster } from '@auspices/iris'
import { Locus, LocusProvider } from './components/Locus'

const client = initClient()

export default function App() {
  return (
    <BrowserRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ApolloProvider client={client}>
        <ContextualRefsProvider>
          <PaginationProvider>
            <LocusProvider>
              <RefetchProvider>
                <Toaster>
                  <Routes />
                  <Locus />
                </Toaster>
              </RefetchProvider>
            </LocusProvider>
          </PaginationProvider>
        </ContextualRefsProvider>
      </ApolloProvider>
    </BrowserRouter>
  )
}
