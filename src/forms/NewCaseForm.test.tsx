import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { useNewCaseForm } from './NewCaseForm'

// ============================================
// 📝 EXPLICACIÓN: Tests de Custom Hooks
// ============================================
// Este archivo prueba un hook personalizado de React
// Los hooks no se pueden renderizar directamente, usamos renderHook()
// ============================================

// Mock de useNavigate
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    BrowserRouter: actual.BrowserRouter
  }
})

// Wrapper: Los hooks necesitan estar dentro de un componente
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <BrowserRouter>{children}</BrowserRouter>
)

describe('useNewCaseForm Hook', () => {
  
  beforeEach(() => {
    vi.clearAllMocks()
    mockNavigate.mockClear()
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.confirm = vi.fn(() => false)
    window.alert = vi.fn()
  })

  // ============================================
  // TEST 1: Valores iniciales
  // ============================================
  it('✅ Inicializa con valores por defecto', () => {
    // ARRANGE + ACT: Renderizar el hook
    const { result } = renderHook(() => useNewCaseForm(), { wrapper })

    // ASSERT: Verificar estado inicial
    expect(result.current.currentStep).toBe(1)           // Empieza en paso 1
    expect(result.current.uploadedFiles).toEqual([])     // Sin archivos
    expect(result.current.isSubmitting).toBe(false)      // No está enviando
  })

  // ============================================
  // TEST 2: Navegación entre pasos
  // ============================================
  it('➡️ Avanza al siguiente paso', () => {
    const { result } = renderHook(() => useNewCaseForm(), { wrapper })

    // ACT: Llamar función nextStep()
    act(() => {
      result.current.nextStep()
    })

    // ASSERT: Paso debe cambiar de 1 a 2
    expect(result.current.currentStep).toBe(2)
  })

  // ============================================
  // TEST 3: Utilidad de formateo
  // ============================================
  it('📏 Formatea tamaño de archivos correctamente', () => {
    const { result } = renderHook(() => useNewCaseForm(), { wrapper })

    // ASSERT: Verificar conversión de bytes
    expect(result.current.formatFileSize(0)).toBe('0 Bytes')
    expect(result.current.formatFileSize(1024)).toBe('1 KB')        // 1 KB
    expect(result.current.formatFileSize(1048576)).toBe('1 MB')     // 1 MB
  })
})

// ============================================
// 📚 CONCEPTOS CLAVE DE TESTS DE HOOKS
// ============================================
//
// 1. renderHook(): Renderiza un hook custom
// 2. result.current: Accede al valor actual del hook
// 3. act(): Envuelve cambios de estado
// 4. wrapper: Provee context necesario (Router, etc)
//
// DIFERENCIAS CON COMPONENTES:
// - No hay render() ni screen
// - Se accede directo a valores del hook
// - Se prueban funciones y estado interno
// ============================================
