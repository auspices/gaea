import React from 'react'
import { ApolloProvider } from '@apollo/client'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'
import { ThemerProvider, useThemer } from '@auspices/eos'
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

const App = () => {
  const { theme } = useThemer()

  return (
    <ThemeProvider theme={theme}>
      <RefetchProvider>
        <Toaster>
          <Routes />

          <Locus />
        </Toaster>
      </RefetchProvider>
    </ThemeProvider>
  )
}

const init = () => {
  return (
    <BrowserRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ApolloProvider client={client}>
        <ContextualRefsProvider>
          <PaginationProvider>
            <LocusProvider>
              <ThemerProvider>
                <App />
              </ThemerProvider>
            </LocusProvider>
          </PaginationProvider>
        </ContextualRefsProvider>
      </ApolloProvider>
    </BrowserRouter>
  )
}

export default init
