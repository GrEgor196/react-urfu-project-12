import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { reportUnexpectedError } from './monitoring.js'

export default function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => reportUnexpectedError(error, { area: 'query' }),
    }),
    mutationCache: new MutationCache({
      onError: (error) => reportUnexpectedError(error, { area: 'mutation' }),
    }),
  })
}
