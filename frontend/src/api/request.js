import axios from 'axios'

export const http=axios.create({timeout:18000})
export const sessionKey='medical.accessToken'
export function logout(){
  sessionStorage.removeItem(sessionKey)
  location.reload()
}
http.interceptors.request.use(config=>{
  const token=sessionStorage.getItem(sessionKey)
  if(token && config.url!='/api/auth/login') config.headers.Authorization='Bearer '+token
  return config
})
http.interceptors.response.use(r=>r,e=>{
  if(e.response?.status===401 && sessionStorage.getItem(sessionKey)) logout()
  return Promise.reject(e)
})
