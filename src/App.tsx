import React from 'react'
import { ApolloProvider } from '@apollo/client'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'
import { Box, GlobalStyles, ThemerProvider, useThemer } from '@auspices/eos'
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
          <Box
            display="flex"
            flexDirection="column"
            p={[0, 0, 2, 4]}
            minHeight="100vh"
          >
            <GlobalStyles />

            <Routes />

            <Locus />
          </Box>
        </Toaster>
      </RefetchProvider>
    </ThemeProvider>
  )
}

const init = () => {
  return (
    <BrowserRouter>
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
