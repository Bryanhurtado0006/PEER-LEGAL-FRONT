import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import Login from './Login'
import api from '../config/api'

// ============================================
// 📝 EXPLICACIÓN: Tests de Componente React
// ============================================
// Este archivo prueba el componente Login (UI + interacción)
// Simula lo que haría un usuario real: escribir, hacer click, etc.
// ============================================

// MOCK: Simula el módulo de API
vi.mock('../config/api')

// MOCK: Simula la navegación de React Router
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    BrowserRouter: actual.BrowserRouter
  }
})

// Helper: Renderiza componente con Router (necesario para que funcione)
const renderWithRouter = (component: React.ReactElement) => {
  return render(<BrowserRouter>{component}</BrowserRouter>)
}

describe('Login Component', () => {
  
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mockNavigate.mockClear()
  })

  // ============================================
  // TEST 1: Renderizado básico
  // ============================================
  it('✅ Renderiza el formulario correctamente', () => {
    // ARRANGE + ACT: Renderizar el componente
    renderWithRouter(<Login />)

    // ASSERT: Verificar que aparecen los elementos esperados
    expect(screen.getByText(/bienvenido de nuevo/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument()
  })

  // ============================================
  // TEST 2: Validación de formulario
  // ============================================
  it('🔴 Muestra error cuando email es inválido', async () => {
    // ARRANGE: Setup de userEvent (simula usuario real)
    const user = userEvent.setup()
    renderWithRouter(<Login />)

    // ACT: Usuario escribe email inválido
    const emailInput = screen.getByLabelText(/correo electrónico/i)
    await user.type(emailInput, 'invalid-email')  // Sin @
    await user.tab()  // Sale del campo (blur)

    // ASSERT: Debe aparecer mensaje de error
    await waitFor(() => {
      expect(screen.getByText(/correo electrónico inválido/i)).toBeInTheDocument()
    }, { timeout: 2000 })
  })

  // ============================================
  // TEST 3: Flujo completo de login exitoso
  // ============================================
  it('✅ Login exitoso: Navega al dashboard', async () => {
    // 1️⃣ ARRANGE: Setup
    const user = userEvent.setup()
    
    // Simular respuesta exitosa del backend Laravel
    vi.mocked(api.post).mockResolvedValue({
      data: {
        success: true,
        message: 'Login exitoso',
        data: {
          access_token: 'mock-token-12345',
          token_type: 'Bearer',
          user: {
            id: 1,
            name: 'Test User',
            email: 'test@example.com',
            created_at: '2025-10-23T00:00:00.000Z'
          }
        }
      },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {} as any
    })
    
    renderWithRouter(<Login />)

    // 2️⃣ ACT: Usuario interactúa con el formulario
    const emailInput = screen.getByLabelText(/correo electrónico/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    await user.type(emailInput, 'test@example.com')    // Escribe email
    await user.type(passwordInput, 'password123')      // Escribe contraseña
    await user.click(submitButton)                     // Click en botón

    // 3️⃣ ASSERT: Verificar que navegó al dashboard
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard')
    }, { timeout: 3000 })
  })
})

// ============================================
// 📚 CONCEPTOS CLAVE DE TESTS DE COMPONENTES
// ============================================
// 
// 1. render(): Renderiza el componente
// 2. screen: Busca elementos en el DOM
// 3. userEvent: Simula interacciones de usuario
// 4. waitFor(): Espera cambios asíncronos
//
// 5. getByText(): Busca por texto visible
// 6. getByRole(): Busca por rol (button, input, etc)
// 7. getByLabelText(): Busca input por su label
//
// 8. toBeInTheDocument(): Verifica que existe
// 9. toHaveBeenCalled(): Verifica que se llamó función
// ============================================
