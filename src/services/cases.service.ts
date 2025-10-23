import api from '../config/api'
import type { Case } from '../Tables/CasesTable'

export interface CreateCaseData {
  title: string
  caseType: string
  plaintiff: string
  defendant: string
  description: string
  facts: string
  legalBasis?: string
  evidence?: File[]
}

export interface CaseAnalysis {
  id: number
  case_id: number
  status: 'processing' | 'completed' | 'failed'
  precedents: any[]
  strategies: any[]
  created_at: string
  updated_at: string
}

// Laravel backend response format
interface LaravelResponse<T> {
  success: boolean
  message?: string
  data: T
}

class CasesService {
  async getAllCases(): Promise<Case[]> {
    try {
      const response = await api.get('/cases')
      console.log('📦 Respuesta del backend:', {
        status: response.status,
        hasData: !!response.data,
        dataType: typeof response.data
      })

      // Manejar diferentes formatos de respuesta de Laravel
      let casesArray: any[] = []

      // Formato 1: Laravel con paginación -> response.data.data.data
      if (response.data?.data?.data && Array.isArray(response.data.data.data)) {
        casesArray = response.data.data.data
        console.log('✅ Casos encontrados (paginados):', casesArray.length)
      }
      // Formato 2: Laravel sin paginación -> response.data.data
      else if (response.data?.data && Array.isArray(response.data.data)) {
        casesArray = response.data.data
        console.log('✅ Casos encontrados (array directo):', casesArray.length)
      }
      // Formato 3: Array directo -> response.data
      else if (Array.isArray(response.data)) {
        casesArray = response.data
        console.log('✅ Casos encontrados (response.data):', casesArray.length)
      }
      // No se encontró array válido
      else {
        console.error('❌ Formato de respuesta inesperado:', response.data)
        return []
      }

      // Validar y limpiar cada caso
      const validCases = casesArray
        .filter(c => {
          // Validar que sea un objeto válido
          if (!c || typeof c !== 'object') {
            console.warn('⚠️ Caso inválido (no es objeto):', c)
            return false
          }
          
          // Validar que tenga ID
          if (!c.id && !c.uuid) {
            console.warn('⚠️ Caso sin ID ni UUID:', c)
            return false
          }
          
          return true
        })
        .map(c => ({
          // Normalizar propiedades para compatibilidad
          ...c,
          // Asegurar que title siempre existe
          title: c.title || 'Sin título',
          // Normalizar status
          status: c.status || 'draft',
          // Asegurar parties como objeto
          parties: c.parties || {}
        }))

      console.log(`✅ ${validCases.length} casos válidos de ${casesArray.length} totales`)
      return validCases

    } catch (error: any) {
      console.error('❌ Error en getAllCases:', error)
      
      // Si es error de autenticación, lanzar error para manejarlo
      if (error.response?.status === 401) {
        console.error('❌ Error de autenticación - redirigir a login')
        throw error
      }
      
      // Para otros errores, retornar array vacío
      return []
    }
  }

  async getCaseById(uuid: string): Promise<Case> {
    try {
      const response = await api.get<LaravelResponse<Case>>(`/cases/${uuid}`)
      
      if (!response.data || !response.data.data) {
        throw new Error('Caso no encontrado')
      }
      
      return response.data.data
    } catch (error: any) {
      console.error('❌ Error obteniendo caso:', error)
      throw error
    }
  }

  async createCase(data: CreateCaseData): Promise<Case> {
    // Transform frontend format to backend format
    const caseData = {
      title: data.title,
      case_type: data.caseType,
      description: data.description,
      facts: data.facts,
      parties: {
        demandante: data.plaintiff,
        demandado: data.defendant
      }
    }

    const response = await api.post<LaravelResponse<Case>>('/cases', caseData)
    return response.data.data
  }

  async updateCase(uuid: string, data: Partial<CreateCaseData>): Promise<Case> {
    const updateData: any = {}
    if (data.title) updateData.title = data.title
    if (data.caseType) updateData.case_type = data.caseType
    if (data.description) updateData.description = data.description
    if (data.facts) updateData.facts = data.facts
    if (data.plaintiff || data.defendant) {
      updateData.parties = {}
      if (data.plaintiff) updateData.parties.demandante = data.plaintiff
      if (data.defendant) updateData.parties.demandado = data.defendant
    }

    const response = await api.put<LaravelResponse<Case>>(`/cases/${uuid}`, updateData)
    return response.data.data
  }

  async deleteCase(uuid: string): Promise<void> {
    await api.delete(`/cases/${uuid}`)
  }

  async analyzeCase(uuid: string): Promise<any> {
    try {
      const response = await api.post<LaravelResponse<any>>(`/cases/${uuid}/analyze`, {}, {
        timeout: 60000 // 60 segundos de timeout
      })
      return response.data.data || response.data
    } catch (error: any) {
      console.error('❌ Error analizando caso:', error)
      throw error
    }
  }

  async getCaseAnalysis(uuid: string): Promise<any> {
    const response = await api.get<LaravelResponse<any>>(`/cases/${uuid}/analysis/latest`)
    return response.data.data
  }

  async getCaseStats() {
    const response = await api.get('/cases/stats')
    return response.data
  }

  async getUserQuota() {
    const response = await api.get('/cases/quota')
    return response.data
  }
}

export default new CasesService()

