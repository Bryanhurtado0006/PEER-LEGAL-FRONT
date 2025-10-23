import { describe, it, expect, beforeEach, vi } from 'vitest'
import casesService from './cases.service'
import api from '../config/api'
import {
  mockCaseResponse,
  mockCasesListResponse,
  mockAnalysisResponse,
  mockAxiosResponse,
  mockAxiosError
} from '../test/mocks/apiMocks'

// Mock del módulo api
vi.mock('../config/api')

describe('CasesService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Mock de console.log y console.error para evitar ruido en tests
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  describe('getAllCases', () => {
    it('debería obtener todos los casos exitosamente', async () => {
      // Arrange
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse(mockCasesListResponse))

      // Act
      const result = await casesService.getAllCases()

      // Assert
      expect(api.get).toHaveBeenCalledWith('/cases')
      expect(result).toHaveLength(2)
      expect(result[0]).toHaveProperty('uuid', 'test-uuid-1234')
      expect(result[0]).toHaveProperty('title', 'Caso de prueba 1')
    })

    it('debería manejar respuesta con paginación', async () => {
      // Arrange
      const paginatedResponse = {
        success: true,
        data: {
          data: mockCasesListResponse.data, // Laravel pagination format
          current_page: 1,
          last_page: 1
        }
      }
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse(paginatedResponse))

      // Act
      const result = await casesService.getAllCases()

      // Assert
      expect(result).toHaveLength(2)
      expect(result[0]).toHaveProperty('title')
    })

    it('debería retornar array vacío en caso de error', async () => {
      // Arrange
      vi.mocked(api.get).mockRejectedValue(mockAxiosError('Server error', 500))

      // Act
      const result = await casesService.getAllCases()

      // Assert
      expect(result).toEqual([])
    })

    it('debería lanzar error en caso de autenticación fallida', async () => {
      // Arrange
      vi.mocked(api.get).mockRejectedValue(mockAxiosError('Unauthorized', 401))

      // Act & Assert
      await expect(casesService.getAllCases()).rejects.toThrow()
    })

    it('debería filtrar casos inválidos', async () => {
      // Arrange
      const responseWithInvalidCases = {
        success: true,
        data: [
          { id: 1, uuid: 'valid-1', title: 'Valid Case' },
          null, // Caso nulo
          { title: 'No ID' }, // Sin ID ni UUID
          { id: 2, uuid: 'valid-2', title: 'Another Valid Case' }
        ]
      }
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse(responseWithInvalidCases))

      // Act
      const result = await casesService.getAllCases()

      // Assert
      expect(result).toHaveLength(2)
      expect(result[0].uuid).toBe('valid-1')
      expect(result[1].uuid).toBe('valid-2')
    })
  })

  describe('getCaseById', () => {
    it('debería obtener un caso específico por UUID', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse(mockCaseResponse))

      // Act
      const result = await casesService.getCaseById(uuid)

      // Assert
      expect(api.get).toHaveBeenCalledWith(`/cases/${uuid}`)
      expect(result).toHaveProperty('uuid', 'test-uuid-1234')
      expect(result).toHaveProperty('title', 'Caso de prueba')
    })

    it('debería lanzar error cuando el caso no existe', async () => {
      // Arrange
      const uuid = 'non-existent-uuid'
      vi.mocked(api.get).mockRejectedValue(mockAxiosError('Caso no encontrado', 404))

      // Act & Assert
      await expect(casesService.getCaseById(uuid)).rejects.toThrow()
    })

    it('debería lanzar error cuando la respuesta no tiene data', async () => {
      // Arrange
      const uuid = 'test-uuid'
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse({ success: true }))

      // Act & Assert
      await expect(casesService.getCaseById(uuid)).rejects.toThrow('Caso no encontrado')
    })
  })

  describe('createCase', () => {
    it('debería crear un nuevo caso exitosamente', async () => {
      // Arrange
      const newCaseData = {
        title: 'Nuevo caso',
        caseType: 'civil',
        plaintiff: 'Juan Pérez',
        defendant: 'María García',
        description: 'Descripción del caso',
        facts: 'Hechos relevantes'
      }
      vi.mocked(api.post).mockResolvedValue(mockAxiosResponse(mockCaseResponse))

      // Act
      const result = await casesService.createCase(newCaseData)

      // Assert
      expect(api.post).toHaveBeenCalledWith('/cases', {
        title: 'Nuevo caso',
        case_type: 'civil',
        description: 'Descripción del caso',
        facts: 'Hechos relevantes',
        parties: {
          demandante: 'Juan Pérez',
          demandado: 'María García'
        }
      })
      expect(result).toHaveProperty('uuid', 'test-uuid-1234')
    })

    it('debería lanzar error cuando faltan campos requeridos', async () => {
      // Arrange
      const invalidCaseData = {
        title: '',
        caseType: 'civil',
        plaintiff: 'Juan Pérez',
        defendant: 'María García',
        description: '',
        facts: ''
      }
      vi.mocked(api.post).mockRejectedValue(
        mockAxiosError('Validation error', 422, {
          errors: { title: ['El título es requerido'] }
        })
      )

      // Act & Assert
      await expect(casesService.createCase(invalidCaseData)).rejects.toThrow()
    })
  })

  describe('updateCase', () => {
    it('debería actualizar un caso exitosamente', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      const updateData = {
        title: 'Título actualizado',
        description: 'Nueva descripción'
      }
      const updatedCaseResponse = {
        ...mockCaseResponse,
        data: {
          ...mockCaseResponse.data,
          title: 'Título actualizado'
        }
      }
      vi.mocked(api.put).mockResolvedValue(mockAxiosResponse(updatedCaseResponse))

      // Act
      const result = await casesService.updateCase(uuid, updateData)

      // Assert
      expect(api.put).toHaveBeenCalledWith(`/cases/${uuid}`, {
        title: 'Título actualizado',
        description: 'Nueva descripción'
      })
      expect(result.title).toBe('Título actualizado')
    })

    it('debería actualizar solo las partes del caso', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      const updateData = {
        plaintiff: 'Nuevo demandante',
        defendant: 'Nuevo demandado'
      }
      vi.mocked(api.put).mockResolvedValue(mockAxiosResponse(mockCaseResponse))

      // Act
      await casesService.updateCase(uuid, updateData)

      // Assert
      expect(api.put).toHaveBeenCalledWith(`/cases/${uuid}`, {
        parties: {
          demandante: 'Nuevo demandante',
          demandado: 'Nuevo demandado'
        }
      })
    })
  })

  describe('deleteCase', () => {
    it('debería eliminar un caso exitosamente', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      vi.mocked(api.delete).mockResolvedValue(mockAxiosResponse({ success: true }))

      // Act
      await casesService.deleteCase(uuid)

      // Assert
      expect(api.delete).toHaveBeenCalledWith(`/cases/${uuid}`)
    })

    it('debería lanzar error cuando el caso no existe', async () => {
      // Arrange
      const uuid = 'non-existent-uuid'
      vi.mocked(api.delete).mockRejectedValue(mockAxiosError('Caso no encontrado', 404))

      // Act & Assert
      await expect(casesService.deleteCase(uuid)).rejects.toThrow()
    })
  })

  describe('analyzeCase', () => {
    it('debería analizar un caso exitosamente', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      vi.mocked(api.post).mockResolvedValue(mockAxiosResponse(mockAnalysisResponse))

      // Act
      const result = await casesService.analyzeCase(uuid)

      // Assert
      expect(api.post).toHaveBeenCalledWith(
        `/cases/${uuid}/analyze`,
        {},
        { timeout: 60000 }
      )
      expect(result).toHaveProperty('status', 'completed')
      expect(result).toHaveProperty('precedents')
    })

    it('debería manejar timeout en el análisis', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      const timeoutError = {
        code: 'ECONNABORTED',
        message: 'timeout of 60000ms exceeded'
      }
      vi.mocked(api.post).mockRejectedValue(timeoutError)

      // Act & Assert
      await expect(casesService.analyzeCase(uuid)).rejects.toThrow()
    })

    it('debería lanzar error cuando el análisis falla', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      vi.mocked(api.post).mockRejectedValue(
        mockAxiosError('Error en análisis', 500)
      )

      // Act & Assert
      await expect(casesService.analyzeCase(uuid)).rejects.toThrow()
    })
  })

  describe('getCaseAnalysis', () => {
    it('debería obtener el último análisis de un caso', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse(mockAnalysisResponse))

      // Act
      const result = await casesService.getCaseAnalysis(uuid)

      // Assert
      expect(api.get).toHaveBeenCalledWith(`/cases/${uuid}/analysis/latest`)
      expect(result).toHaveProperty('status', 'completed')
    })

    it('debería lanzar error cuando no hay análisis', async () => {
      // Arrange
      const uuid = 'test-uuid-1234'
      vi.mocked(api.get).mockRejectedValue(
        mockAxiosError('No analysis found', 404)
      )

      // Act & Assert
      await expect(casesService.getCaseAnalysis(uuid)).rejects.toThrow()
    })
  })

  describe('getCaseStats', () => {
    it('debería obtener estadísticas de casos', async () => {
      // Arrange
      const statsResponse = {
        total: 10,
        draft: 3,
        completed: 7,
        analyzing: 0
      }
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse(statsResponse))

      // Act
      const result = await casesService.getCaseStats()

      // Assert
      expect(api.get).toHaveBeenCalledWith('/cases/stats')
      expect(result).toEqual(statsResponse)
    })
  })

  describe('getUserQuota', () => {
    it('debería obtener la cuota del usuario', async () => {
      // Arrange
      const quotaResponse = {
        used: 5,
        limit: 10,
        remaining: 5
      }
      vi.mocked(api.get).mockResolvedValue(mockAxiosResponse(quotaResponse))

      // Act
      const result = await casesService.getUserQuota()

      // Assert
      expect(api.get).toHaveBeenCalledWith('/cases/quota')
      expect(result).toEqual(quotaResponse)
    })
  })
})

