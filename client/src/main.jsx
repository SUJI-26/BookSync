import React from 'react'
import ReactDOM from 'react-dom/client'

import {
  BrowserRouter,
} from 'react-router'

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'

import App from './App.jsx'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,

      retry: (failureCount, error) => {
        if (
          error.status >= 400 &&
          error.status < 500
        ) {
          return false
        }

        return failureCount < 1
      },

      refetchOnWindowFocus: true,
    },

    mutations: {
      retry: false,
    },
  },
})

ReactDOM.createRoot(
  document.getElementById('root')
).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
)