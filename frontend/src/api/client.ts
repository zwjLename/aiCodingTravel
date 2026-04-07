import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '@/stores/authStore'
import { toast } from 'sonner'

const API_URL = import.meta.env.VITE_API_URL || '/'
console.log('....API_URL', API_URL)
class ApiClient {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    this.setupInterceptors()
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const token = useAuthStore.getState().token
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }
        return config
      },
      (error: AxiosError) => {
        return Promise.reject(error)
      }
    )

    // Response interceptor
    this.client.interceptors.response.use(
      response => response,
      (error: AxiosError<{ message?: string }>) => {
        const message = error.response?.data?.message || '请求失败，请稍后重试'

        if (error.response?.status === 401) {
          useAuthStore.getState().logout()
          toast.error('登录已过期，请重新登录')
          window.location.href = '/login'
        } else if (error.response?.status === 403) {
          toast.error('没有权限执行此操作')
        } else if (error.response?.status === 404) {
          toast.error('请求的资源不存在')
        } else if (error.response?.status === 500) {
          toast.error('服务器错误，请稍后重试')
        } else {
          toast.error(message)
        }

        return Promise.reject(error)
      }
    )
  }

  get instance() {
    return this.client
  }
}

export const apiClient = new ApiClient().instance
