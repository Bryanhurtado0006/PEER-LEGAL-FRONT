import { describe, it, expect, beforeEach, vi } from 'vitest'
import authService from './auth.service'
import api from '../config/api'
import { mockAuthResponse, mockRegisterResponse, mockAxiosResponse, mockAxiosError } from '../test/mocks/apiMocks'

// ============================================
// 📝 EXPLICACIÓN DEL ARCHIVO DE TESTS
// ============================================
// Este archivo prueba el servicio de autenticación (login, register, logout)
// Usamos el patrón AAA: Arrange (preparar), Act (actuar), Assert (verificar)
// ============================================

// MOCK: Simula la API sin hacer llamadas reales al backend
vi.mock('../config/api')

describe('AuthService', () => {
  // BEFORE EACH: Se ejecuta antes de cada test
  // Limpia mocks y localStorage para que cada test empiece limpio
  beforeEach(() => {
    vi.clearAllMocks()      // Resetea contadores de llamadas a funciones
    localStorage.clear()     // Limpia datos guardados
  })

  // ============================================
  // TESTS DE LOGIN
  // ============================================
  describe('login', () => {
    
    it('✅ CASO EXITOSO: Login con credenciales correctas', async () => {
      // 1️⃣ ARRANGE: Preparar datos y mocks
      const credentials = { email: 'test@example.com', password: 'password123' }
      // Simular respuesta exitosa del backend
      vi.mocked(api.post).mockResolvedValue(mockAxiosResponse(mockAuthResponse))

      // 2️⃣ ACT: Ejecutar la función que queremos probar
      const result = await authService.login(credentials)

      // 3️⃣ ASSERT: Verificar que todo funcionó como esperamos
      expect(api.post).toHaveBeenCalledWith('/auth/login', credentials) // ¿Se llamó a la API?
      expect(result.token).toBe('mock-token-12345')                     // ¿Retorna el token?
      expect(localStorage.getItem('auth_token')).toBe('mock-token-12345') // ¿Se guardó en localStorage?
    })

    it('❌ CASO ERROR: Login con credenciales incorrectas', async () => {
      // Preparar credenciales incorrectas
      const credentials = { email: 'wrong@example.com', password: 'wrongpassword' }
      // Simular error 401 del backend
      vi.mocked(api.post).mockRejectedValue(
        mockAxiosError('Credenciales inválidas', 401)
      )

      // Verificar que lance error
      await expect(authService.login(credentials)).rejects.toThrow()
      // Verificar que NO guardó token
      expect(localStorage.getItem('auth_token')).toBeNull()
    })

    it('💾 Debe guardar datos en localStorage', async () => {
      const credentials = { email: 'test@example.com', password: 'password123' }
      vi.mocked(api.post).mockResolvedValue(mockAxiosResponse(mockAuthResponse))

      await authService.login(credentials)

      // Verificar que guardó token Y rol
      expect(localStorage.getItem('auth_token')).toBe('mock-token-12345')
      expect(localStorage.getItem('user_role')).toBe('professional')
    })
  })

  // ============================================
  // TESTS DE REGISTER
  // ============================================
  describe('register', () => {
    
    it('✅ CASO EXITOSO: Registro de nuevo usuario', async () => {
      const registerData = {
        name: 'New User',
        email: 'newuser@example.com',
        password: 'password123',
        password_confirmation: 'password123',
        role: 'student' as const
      }
      vi.mocked(api.post).mockResolvedValue(mockAxiosResponse(mockRegisterResponse))

      const result = await authService.register(registerData)

      expect(api.post).toHaveBeenCalledWith('/auth/register', registerData)
      expect(result.user.email).toBe('newuser@example.com')
      expect(result.user.role).toBe('student')
    })

    it('❌ CASO ERROR: Email ya existe', async () => {
      const registerData = {
        name: 'New User',
        email: 'existing@example.com',
        password: 'password123',
        password_confirmation: 'password123',
        role: 'professional' as const
      }
      // Simular error 422 (validación fallida)
      vi.mocked(api.post).mockRejectedValue(
        mockAxiosError('El email ya está registrado', 422)
      )

      await expect(authService.register(registerData)).rejects.toThrow()
      expect(localStorage.getItem('auth_token')).toBeNull()
    })
  })

  // ============================================
  // TESTS DE LOGOUT
  // ============================================
  describe('logout', () => {
    
    it('✅ CASO EXITOSO: Cerrar sesión y limpiar datos', async () => {
      // Primero guardamos datos (simular usuario logueado)
      localStorage.setItem('auth_token', 'mock-token')
      localStorage.setItem('user_role', 'professional')
      vi.mocked(api.post).mockResolvedValue(mockAxiosResponse({ success: true }))

      // Hacer logout
      await authService.logout()

      // Verificar que llamó a la API y limpió localStorage
      expect(api.post).toHaveBeenCalledWith('/auth/logout')
      expect(localStorage.getItem('auth_token')).toBeNull()
      expect(localStorage.getItem('user_role')).toBeNull()
    })

    it('🛡️ CASO ESPECIAL: Limpia localStorage incluso si API falla', async () => {
      // Caso real: backend caído pero queremos cerrar sesión de todas formas
      localStorage.setItem('auth_token', 'mock-token')
      localStorage.setItem('user_role', 'professional')
      
      // Simular error del servidor
      vi.mocked(api.post).mockRejectedValue({
        message: 'Server error',
        response: { status: 500 }
      })

      // Hacer logout (puede lanzar error)
      try {
        await authService.logout()
      } catch (error) {
        // Se espera error, pero debe limpiar de todas formas
      }

      // LO IMPORTANTE: localStorage debe estar limpio
      expect(localStorage.getItem('auth_token')).toBeNull()
      expect(localStorage.getItem('user_role')).toBeNull()
    })
  })

  // ============================================
  // TESTS DE UTILIDADES
  // ============================================
  describe('isAuthenticated', () => {
    
    it('✅ Retorna TRUE si hay token', () => {
      localStorage.setItem('auth_token', 'mock-token')
      expect(authService.isAuthenticated()).toBe(true)
    })

    it('❌ Retorna FALSE si NO hay token', () => {
      expect(authService.isAuthenticated()).toBe(false)
    })
  })

  describe('getUserRole', () => {
    
    it('✅ Retorna el rol cuando existe', () => {
      localStorage.setItem('user_role', 'professional')
      expect(authService.getUserRole()).toBe('professional')
    })

    it('❌ Retorna NULL cuando no existe', () => {
      expect(authService.getUserRole()).toBeNull()
    })
  })

  describe('getCurrentUser', () => {
    
    it('✅ Obtiene información del usuario actual', async () => {
      const mockUserData = {
        data: {
          id: 1,
          name: 'Test User',
          email: 'test@example.com',
          role: 'professional'
        }
      }
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse(mockUserData))

      const result = await authService.getCurrentUser()

      expect(api.get).toHaveBeenCalledWith('/auth/me')
      expect(result).toEqual(mockUserData)
    })

    it('❌ Error cuando no está autenticado', async () => {
      vi.mocked(api.get).mockRejectedValue(mockAxiosError('Unauthorized', 401))
      await expect(authService.getCurrentUser()).rejects.toThrow()
    })
  })
})

// ============================================
// 📚 CONCEPTOS CLAVE
// ============================================
// 1. ARRANGE: Preparar datos de prueba
// 2. ACT: Ejecutar la función
// 3. ASSERT: Verificar resultados
// 
// 4. MOCK: Simular dependencias (API, DB)
// 5. EXPECT: Verificar valores esperados
// 6. beforeEach: Limpiar antes de cada test
//
// 7. mockResolvedValue: Simular éxito
// 8. mockRejectedValue: Simular error
// ============================================
