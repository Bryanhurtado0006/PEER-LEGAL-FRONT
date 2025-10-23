// ============================================
// 📝 ARCHIVO DE MOCKS REUTILIZABLES
// ============================================
// Contiene respuestas simuladas del backend
// Evita duplicar código en cada test
// ============================================

// ============================================
// 1️⃣ RESPUESTAS DE AUTENTICACIÓN
// ============================================

// Respuesta exitosa de LOGIN
export const mockAuthResponse = {
  success: true,
  message: 'Login exitoso',
  data: {
    user: {
      id: 1,
      name: 'Test User',
      email: 'test@example.com',
      created_at: '2025-10-23T00:00:00.000Z'
    },
    access_token: 'mock-token-12345',
    token_type: 'Bearer'
  }
}

// Respuesta exitosa de REGISTER
export const mockRegisterResponse = {
  success: true,
  message: 'Registro exitoso',
  data: {
    user: {
      id: 2,
      name: 'New User',
      email: 'newuser@example.com',
      created_at: '2025-10-23T00:00:00.000Z'
    },
    access_token: 'mock-token-67890',
    token_type: 'Bearer'
  }
}

// ============================================
// 2️⃣ RESPUESTAS DE CASOS
// ============================================

// Respuesta de crear/obtener CASO
export const mockCaseResponse = {
  success: true,
  message: 'Caso creado exitosamente',
  data: {
    id: 1,
    uuid: 'test-uuid-1234',
    title: 'Caso de prueba',
    case_type: 'civil',
    description: 'Descripción del caso',
    facts: 'Hechos relevantes',
    status: 'draft',
    parties: {
      demandante: 'Juan Pérez',
      demandado: 'María García'
    },
    created_at: '2025-10-23T00:00:00.000Z',
    updated_at: '2025-10-23T00:00:00.000Z'
  }
}

// Respuesta de LISTA de casos
export const mockCasesListResponse = {
  success: true,
  data: [
    {
      id: 1,
      uuid: 'test-uuid-1234',
      title: 'Caso de prueba 1',
      case_type: 'civil',
      status: 'draft',
      parties: {
        demandante: 'Juan Pérez',
        demandado: 'María García'
      },
      created_at: '2025-10-23T00:00:00.000Z'
    },
    {
      id: 2,
      uuid: 'test-uuid-5678',
      title: 'Caso de prueba 2',
      case_type: 'penal',
      status: 'completed',
      parties: {
        demandante: 'Pedro López',
        demandado: 'Ana Martínez'
      },
      created_at: '2025-10-22T00:00:00.000Z'
    }
  ]
}

// ============================================
// 3️⃣ RESPUESTAS DE ANÁLISIS
// ============================================

// Respuesta de ANÁLISIS de caso
export const mockAnalysisResponse = {
  success: true,
  data: {
    id: 1,
    case_id: 1,
    status: 'completed',
    precedents: [
      {
        id: 1,
        title: 'Sentencia ejemplo',
        relevance: 0.95
      }
    ],
    strategies: [
      {
        title: 'Estrategia 1',
        description: 'Descripción de la estrategia'
      }
    ],
    created_at: '2025-10-23T00:00:00.000Z',
    updated_at: '2025-10-23T00:00:00.000Z'
  }
}

// ============================================
// 4️⃣ HELPERS: Funciones para crear mocks
// ============================================

/**
 * Crea una respuesta exitosa de Axios
 * @param data - Datos de la respuesta
 * @param status - Código HTTP (default 200)
 */
export const mockAxiosResponse = (data: any, status = 200) => ({
  data,
  status,
  statusText: 'OK',
  headers: {},
  config: {} as any
})

/**
 * Crea un error de Axios
 * @param message - Mensaje de error
 * @param status - Código HTTP de error
 * @param data - Datos adicionales del error
 */
export const mockAxiosError = (message: string, status = 500, data?: any) => ({
  message,
  response: {
    data: data || { message },
    status,
    statusText: status === 401 ? 'Unauthorized' : 'Internal Server Error',
    headers: {},
    config: {} as any
  },
  isAxiosError: true
})

// ============================================
// 📚 CÓMO USAR ESTOS MOCKS
// ============================================
//
// EJEMPLO 1: Simular respuesta exitosa
// vi.mocked(api.post).mockResolvedValue(mockAxiosResponse(mockAuthResponse))
//
// EJEMPLO 2: Simular error
// vi.mocked(api.post).mockRejectedValue(mockAxiosError('Error', 401))
//
// EJEMPLO 3: Crear respuesta custom
// vi.mocked(api.get).mockResolvedValue(mockAxiosResponse({ custom: 'data' }))
// ============================================
