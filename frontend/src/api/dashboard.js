import { http } from './request'

export function dashboardApi(client = http) {
  return { overview: () => client.get('/api/dashboard') }
}
