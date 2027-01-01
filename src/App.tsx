import { ApolloProvider } from '@apollo/client'
import { BrowserRouter } from 'react-router-dom'
import { ContextualRefsProvider, RefetchProvider } from './hooks'
import { initClient } from './apollo/initClient'
import { Routes } from './Routes'
import { Suspense } from 'react'
import { LoadingCell, Toaster } from '@auspices/iris'
import { Locus, LocusProvider } from './components/Locus'

const client = initClient()

export default function App() {
  return (
    <BrowserRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ApolloProvider client={client}>
        <ContextualRefsProvider>
          <LocusProvider>
            <RefetchProvider>
              <Toaster>
                {/* The router transitions between pages. Keep the current view
                    mounted while the destination's query is pending. */}
                <Suspense fallback={<LoadingCell />}>
                  <Routes />
                </Suspense>
                <Locus />
              </Toaster>
            </RefetchProvider>
          </LocusProvider>
        </ContextualRefsProvider>
      </ApolloProvider>
    </BrowserRouter>
  )
}
