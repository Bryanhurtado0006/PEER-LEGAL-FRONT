import api from '../config/api'

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData {
  name: string
  email: string
  password: string
  password_confirmation: string
  role: 'student' | 'professional'
}

export interface AuthResponse {
  token: string
  user: {
    id: number
    name: string
    email: string
    role?: 'student' | 'professional'
  }
}

// Backend Laravel response format
interface LaravelAuthResponse {
  success: boolean
  message: string
  data: {
    user: {
      id: number
      name: string
      email: string
      created_at: string
    }
    access_token: string
    token_type: string
  }
}

class AuthService {
  private saveAuth(data: AuthResponse) {
    if (data.token) localStorage.setItem('auth_token', data.token)
    if (data.user?.role) localStorage.setItem('user_role', data.user.role)
  }

  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await api.post<LaravelAuthResponse>('/auth/login', credentials)

    // Transform Laravel response to frontend format
    const authData: AuthResponse = {
      token: response.data.data.access_token,
      user: {
        id: response.data.data.user.id,
        name: response.data.data.user.name,
        email: response.data.data.user.email,
        role: 'professional' // Default role
      }
    }

    this.saveAuth(authData)
    return authData
  }

  async register(data: RegisterData): Promise<AuthResponse> {
    const response = await api.post<LaravelAuthResponse>('/auth/register', data)

    // Transform Laravel response to frontend format
    const authData: AuthResponse = {
      token: response.data.data.access_token,
      user: {
        id: response.data.data.user.id,
        name: response.data.data.user.name,
        email: response.data.data.user.email,
        role: data.role
      }
    }

    this.saveAuth(authData)
    return authData
  }

  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout')
    } finally {
      localStorage.removeItem('auth_token')
      localStorage.removeItem('user_role')
    }
  }

  async getCurrentUser() {
    const response = await api.get('/auth/me')
    return response.data
  }

  isAuthenticated(): boolean {
    return !!localStorage.getItem('auth_token')
  }

  getUserRole(): 'student' | 'professional' | null {
    return localStorage.getItem('user_role') as 'student' | 'professional' | null
  }
}

export default new AuthService()

