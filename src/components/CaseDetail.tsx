import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import casesService from '../services/cases.service'
import { generateAnalysisPDF } from '../utils/pdfGenerator'
import type { Case } from '../Tables/CasesTable'

interface AnalysisData {
  caseTitle: string
  caseType: string
  summary: {
    parties: string
    facts: string[]
    legalConcepts: string[]
  }
  visualAnalysis?: {
    filename: string
    observations: string[]
    legalRelevance: string
  }
  precedents: Array<{
    id: number
    name: string
    similarity: number
    summary?: string
    relevance: string
  }>
  strategies: Array<{
    id: number
    title: string
    strengths: string[]
    weaknesses: string[]
    recommendation: string
  }>
}

const CaseDetail = () => {
  const { uuid } = useParams<{ uuid: string }>()
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  
  const [caseData, setCaseData] = useState<Case | null>(null)
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [analyzing, setAnalyzing] = useState(false)

  // Funciones de extracción de datos (igual que en AnalysisResult)
  const extractFacts = (analysis: any, caseInfo: Case): string[] => {
    const facts: string[] = []
    
    if (caseInfo.facts) {
      facts.push(caseInfo.facts)
    }
    
    if (analysis.coordinator_result?.facts) {
      if (Array.isArray(analysis.coordinator_result.facts)) {
        facts.push(...analysis.coordinator_result.facts)
      }
    }
    
    if (analysis.legal_elements) {
      if (Array.isArray(analysis.legal_elements)) {
        facts.push(...analysis.legal_elements.slice(0, 3).map((el: any) => el.description || el))
      }
    }
    
    return facts.length > 0 ? facts : ['No se especificaron hechos relevantes']
  }

  const extractLegalConcepts = (analysis: any): string[] => {
    const concepts: string[] = []
    
    if (analysis.coordinator_result?.legal_concepts) {
      if (Array.isArray(analysis.coordinator_result.legal_concepts)) {
        concepts.push(...analysis.coordinator_result.legal_concepts)
      }
    }
    
    if (analysis.legal_elements) {
      if (Array.isArray(analysis.legal_elements)) {
        concepts.push(...analysis.legal_elements.slice(0, 5).map((el: any) => el.name || el.concept || el))
      }
    }
    
    return concepts.length > 0 ? concepts : ['Sin conceptos jurídicos identificados']
  }

  const extractVisualAnalysis = (analysis: any): AnalysisData['visualAnalysis'] | undefined => {
    if (!analysis.visual_analysis_result) return undefined
    
    const visualResult = analysis.visual_analysis_result
    
    return {
      filename: visualResult.filename || visualResult.evidence_name || 'Evidencia visual',
      observations: Array.isArray(visualResult.observations) 
        ? visualResult.observations 
        : (visualResult.key_findings ? [visualResult.key_findings] : ['Análisis visual completado']),
      legalRelevance: visualResult.legal_relevance || visualResult.relevance || 'Evidencia relevante para el caso'
    }
  }

  const extractPrecedents = (analysis: any): AnalysisData['precedents'] => {
    const precedents: AnalysisData['precedents'] = []
    
    if (analysis.relevant_precedents && Array.isArray(analysis.relevant_precedents)) {
      analysis.relevant_precedents.forEach((prec: any, index: number) => {
        precedents.push({
          id: prec.id || index + 1,
          name: prec.case_title || prec.name || `Precedente ${index + 1}`,
          similarity: Math.round((prec.similarity || prec.similarity_score || 0.75) * 100),
          summary: prec.summary || prec.ruling || 'Precedente relevante para el caso',
          relevance: prec.relevance || prec.legal_reasoning || 'Aplicable al caso actual'
        })
      })
    }
    
    if (analysis.jurisprudence_result?.precedents && Array.isArray(analysis.jurisprudence_result.precedents)) {
      analysis.jurisprudence_result.precedents.forEach((prec: any, index: number) => {
        if (!precedents.find(p => p.id === prec.id)) {
          precedents.push({
            id: prec.id || precedents.length + index + 1,
            name: prec.case_title || prec.name || `Precedente ${precedents.length + index + 1}`,
            similarity: Math.round((prec.similarity || prec.score || 0.7) * 100),
            summary: prec.summary || prec.ruling || 'Precedente jurisprudencial',
            relevance: prec.relevance || prec.why_relevant || 'Relevante para fundamentar argumentos'
          })
        }
      })
    }
    
    return precedents
  }

  const extractStrategies = (analysis: any): AnalysisData['strategies'] => {
    const strategies: AnalysisData['strategies'] = []
    
    if (analysis.defense_lines && Array.isArray(analysis.defense_lines)) {
      analysis.defense_lines.forEach((line: any, index: number) => {
        strategies.push({
          id: index + 1,
          title: line.title || line.strategy || `Estrategia ${index + 1}`,
          strengths: Array.isArray(line.strengths) ? line.strengths : (line.advantages ? [line.advantages] : ['Línea de defensa viable']),
          weaknesses: Array.isArray(line.weaknesses) ? line.weaknesses : (line.risks ? [line.risks] : ['Requiere análisis adicional']),
          recommendation: line.recommendation || (line.priority === 'high' ? 'Altamente recomendada' : 'Opción viable')
        })
      })
    }
    
    if (analysis.arguments_result?.strategies && Array.isArray(analysis.arguments_result.strategies)) {
      analysis.arguments_result.strategies.forEach((strat: any, index: number) => {
        if (!strategies.find(s => s.title === strat.title)) {
          strategies.push({
            id: strategies.length + index + 1,
            title: strat.title || strat.name || `Estrategia Argumental ${strategies.length + index + 1}`,
            strengths: Array.isArray(strat.strengths) ? strat.strengths : ['Fundamentada en el análisis'],
            weaknesses: Array.isArray(strat.weaknesses) ? strat.weaknesses : ['Evaluar riesgos específicos'],
            recommendation: strat.recommendation || 'Opción viable'
          })
        }
      })
    }
    
    return strategies
  }

  // Cargar datos del caso y análisis
  useEffect(() => {
    const loadCaseAndAnalysis = async () => {
      if (!uuid) {
        setError('UUID del caso no proporcionado')
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        console.log('📋 Cargando caso:', uuid)
        
        // Cargar datos del caso
        const data = await casesService.getCaseById(uuid)
        console.log('✅ Caso cargado:', data)
        setCaseData(data)

        // Si el caso está analizado, cargar el análisis
        if (data.status === 'analyzed' || data.status === 'completed') {
          try {
            console.log('📊 Cargando análisis del caso...')
            const analysis = await casesService.getCaseAnalysis(uuid)
            console.log('✅ Análisis cargado:', analysis)

            // Mapear datos del análisis
            const mappedData: AnalysisData = {
              caseTitle: data.title || 'Sin título',
              caseType: data.caseType || data.case_type || 'No especificado',
              summary: {
                parties: `Demandante: ${data.plaintiff || 'No especificado'} vs Demandado: ${data.defendant || 'No especificado'}`,
                facts: extractFacts(analysis, data),
                legalConcepts: extractLegalConcepts(analysis)
              },
              visualAnalysis: extractVisualAnalysis(analysis),
              precedents: extractPrecedents(analysis),
              strategies: extractStrategies(analysis)
            }

            setAnalysisData(mappedData)
          } catch (analysisError: any) {
            console.warn('⚠️ No se pudo cargar el análisis:', analysisError)
            // No mostrar error, simplemente no hay análisis disponible
          }
        }
      } catch (err: any) {
        console.error('❌ Error cargando caso:', err)
        setError(err.message || 'Error al cargar el caso')
      } finally {
        setLoading(false)
      }
    }

    loadCaseAndAnalysis()
  }, [uuid])

  // Función para analizar el caso
  const handleAnalyze = async () => {
    if (!uuid || !caseData) return

    const confirmAnalyze = window.confirm('¿Deseas analizar este caso con IA?\n\nEsto puede tardar 10-30 segundos.')
    if (!confirmAnalyze) return

    try {
      setAnalyzing(true)
      console.log('🤖 Iniciando análisis del caso:', uuid)
      const result = await casesService.analyzeCase(uuid)
      console.log('✅ Análisis completado:', result)
      
      alert('✅ Análisis completado exitosamente!')
      
      // Recargar página para mostrar el análisis
      window.location.reload()
    } catch (error: any) {
      console.error('❌ Error al analizar:', error)
      alert('Error al analizar el caso: ' + (error.response?.data?.message || error.message))
    } finally {
      setAnalyzing(false)
    }
  }

  // Función para exportar PDF
  const handleExportPDF = () => {
    if (analysisData) {
      generateAnalysisPDF(analysisData)
    } else {
      alert('No hay análisis disponible para exportar')
    }
  }

  // Función para eliminar el caso
  const handleDelete = async () => {
    if (!uuid) return

    const confirmDelete = window.confirm('¿Estás seguro de que quieres eliminar este caso?\n\nEsta acción no se puede deshacer.')
    if (!confirmDelete) return

    try {
      await casesService.deleteCase(uuid)
      alert('✅ Caso eliminado exitosamente')
      navigate('/dashboard')
    } catch (error: any) {
      console.error('❌ Error al eliminar:', error)
      alert('Error al eliminar el caso: ' + (error.response?.data?.message || error.message))
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('user_role')
    localStorage.removeItem('user_email')
    localStorage.removeItem('user_name')
    navigate('/login')
  }

  const userData = {
    username: localStorage.getItem('user_name') || 'Usuario',
    email: localStorage.getItem('user_email') || 'usuario@legal-ia.com'
  }

  const formatDate = (dateString: string | undefined | null) => {
    if (!dateString) return 'No especificada'
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return 'No especificada'
      return date.toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    } catch {
      return 'No especificada'
    }
  }

  // Estados de carga y error
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400 text-lg">Cargando caso...</p>
        </div>
      </div>
    )
  }

  if (error || !caseData) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center p-8 bg-white dark:bg-gray-800 rounded-lg shadow-md max-w-md">
          <div className="text-red-600 dark:text-red-400 mb-4">
            <p className="text-lg font-semibold mb-2">Error</p>
            <p className="text-sm">{error || 'Caso no encontrado'}</p>
          </div>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-6 py-3 bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors"
          >
            Volver al Dashboard
          </button>
        </div>
      </div>
    )
  }

  const isAnalyzed = caseData.status === 'analyzed' || caseData.status === 'completed'
  const hasAnalysis = analysisData !== null

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-700 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2L4 7v10l8 5 8-5V7l-8-5zm0 2.18l6 3.75v7.14l-6 3.75-6-3.75V7.93l6-3.75z"/>
                  <path d="M11 11h2v6h-2v-6zm0-4h2v2h-2V7z"/>
                </svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">PEER-LEGAL</h1>
            </div>

            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium flex items-center gap-2 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Dashboard
              </button>

              <button
                onClick={toggleTheme}
                className="p-2 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                {theme === 'light' ? (
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                )}
              </button>

              <div className="flex items-center space-x-3 pl-4 border-l border-gray-200 dark:border-gray-700">
                <div className="text-right">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">{userData.username}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{userData.email}</p>
                </div>

                <button
                  onClick={handleLogout}
                  className="p-2 text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Header con título y estado */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">{caseData.title}</h2>
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                  isAnalyzed
                    ? 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300'
                    : caseData.status === 'draft'
                    ? 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                    : 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300'
                }`}>
                  {isAnalyzed ? '✓ Analizado' : caseData.status === 'draft' ? 'Borrador' : 'En proceso'}
                </span>
                <span className="text-gray-600 dark:text-gray-400">
                  Tipo: {caseData.caseType || caseData.case_type}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              {!isAnalyzed && (
                <button
                  onClick={handleAnalyze}
                  disabled={analyzing}
                  className="px-4 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {analyzing ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Analizando...
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                      Analizar con IA
                    </>
                  )}
                </button>
              )}
              
              {hasAnalysis && (
                <button
                  onClick={handleExportPDF}
                  className="px-4 py-2 bg-green-700 text-white rounded-lg hover:bg-green-800 transition-colors flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Exportar PDF
                </button>
              )}
              
              <button
                onClick={handleDelete}
                className="px-4 py-2 border border-red-600 text-red-600 dark:border-red-400 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Eliminar
              </button>
            </div>
          </div>
        </div>

        {/* Información General del Caso */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">📋 Información General</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400">Demandante</label>
                <p className="text-gray-900 dark:text-white">{caseData.plaintiff || caseData.parties?.demandante || 'No especificado'}</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400">Demandado</label>
                <p className="text-gray-900 dark:text-white">{caseData.defendant || caseData.parties?.demandado || 'No especificado'}</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400">Fecha de Creación</label>
                <p className="text-gray-900 dark:text-white">{formatDate(caseData.created_at || caseData.createdAt)}</p>
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400">Tipo de Caso</label>
                <p className="text-gray-900 dark:text-white">{caseData.caseType || caseData.case_type}</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400">Fecha del Incidente</label>
                <p className="text-gray-900 dark:text-white">{formatDate(caseData.incident_date)}</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400">UUID</label>
                <p className="text-sm text-gray-600 dark:text-gray-400 font-mono">{caseData.uuid}</p>
              </div>
            </div>
          </div>
          
          <div className="mt-6 space-y-3">
            <div>
              <label className="text-sm font-semibold text-gray-600 dark:text-gray-400">Descripción</label>
              <p className="text-gray-900 dark:text-white mt-1">{caseData.description}</p>
            </div>
            {caseData.facts && (
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400">Hechos Relevantes</label>
                <p className="text-gray-900 dark:text-white mt-1">{caseData.facts}</p>
              </div>
            )}
          </div>
        </div>

        {/* ANÁLISIS - Solo si existe */}
        {hasAnalysis && analysisData && (
          <>
            {/* Resumen del Caso Analizado */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">🤖 Resumen del Análisis IA</h3>
              
              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Partes Involucradas</h4>
                  <p className="text-gray-700 dark:text-gray-300">{analysisData.summary.parties}</p>
                </div>

                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Hechos Relevantes Identificados</h4>
                  <ul className="space-y-2">
                    {analysisData.summary.facts.map((fact, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="text-blue-700 dark:text-blue-400 mt-1">•</span>
                        <span className="text-gray-700 dark:text-gray-300">{fact}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Conceptos Jurídicos Aplicables</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysisData.summary.legalConcepts.map((concept, index) => (
                      <span key={index} className="px-3 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-full text-sm font-medium">
                        {concept}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Análisis Visual */}
            {analysisData.visualAnalysis && (
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">🖼️ Análisis de Evidencia Visual</h3>
                
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/50 rounded-lg flex items-center justify-center">
                      <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{analysisData.visualAnalysis.filename}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">Analizado con IA</p>
                    </div>
                  </div>

                  <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Elementos Observados</h4>
                  <ul className="space-y-2 mb-4">
                    {analysisData.visualAnalysis.observations.map((obs, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="text-blue-700 dark:text-blue-400 mt-1">✓</span>
                        <span className="text-gray-700 dark:text-gray-300">{obs}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-sm text-blue-900 dark:text-blue-200">
                      <strong>Relevancia Legal:</strong> {analysisData.visualAnalysis.legalRelevance}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Precedentes */}
            {analysisData.precedents.length > 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">⚖️ Precedentes Jurídicos Relevantes</h3>
                
                <div className="space-y-4">
                  {analysisData.precedents.map((precedent) => (
                    <div key={precedent.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:shadow-md dark:hover:shadow-gray-900/50 transition-shadow">
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-bold text-gray-900 dark:text-white flex-1">{precedent.name}</h4>
                        <span className="px-3 py-1 bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 rounded-full text-sm font-semibold">
                          {precedent.similarity}% similar
                        </span>
                      </div>
                      {precedent.summary && (
                        <p className="text-gray-700 dark:text-gray-300 mb-2">{precedent.summary}</p>
                      )}
                      <div className="bg-yellow-50 dark:bg-yellow-900/20 border-l-4 border-yellow-400 dark:border-yellow-600 p-3">
                        <p className="text-sm text-yellow-900 dark:text-yellow-200">
                          <strong>Por qué es relevante:</strong> {precedent.relevance}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Estrategias */}
            {analysisData.strategies.length > 0 && (
              <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">💡 Estrategias Argumentales Recomendadas</h3>
                
                <div className="space-y-6">
                  {analysisData.strategies.map((strategy) => (
                    <div key={strategy.id} className="border-2 border-gray-200 dark:border-gray-700 rounded-xl p-6">
                      <div className="flex items-start justify-between mb-4">
                        <h4 className="text-xl font-bold text-gray-900 dark:text-white">{strategy.title}</h4>
                        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                          strategy.recommendation === 'Altamente recomendada' 
                            ? 'bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300' 
                            : 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                        }`}>
                          {strategy.recommendation}
                        </span>
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <h5 className="font-semibold text-green-700 dark:text-green-400 mb-2 flex items-center gap-2">
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            Fortalezas
                          </h5>
                          <ul className="space-y-2">
                            {strategy.strengths.map((strength, index) => (
                              <li key={index} className="text-sm text-gray-700 dark:text-gray-300 flex items-start gap-2">
                                <span className="text-green-600 dark:text-green-400">+</span>
                                <span>{strength}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <h5 className="font-semibold text-red-700 dark:text-red-400 mb-2 flex items-center gap-2">
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                            Debilidades
                          </h5>
                          <ul className="space-y-2">
                            {strategy.weaknesses.map((weakness, index) => (
                              <li key={index} className="text-sm text-gray-700 dark:text-gray-300 flex items-start gap-2">
                                <span className="text-red-600 dark:text-red-400">-</span>
                                <span>{weakness}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Mensaje si no hay análisis */}
        {!hasAnalysis && isAnalyzed && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6 text-center">
            <svg className="w-16 h-16 text-yellow-600 dark:text-yellow-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="text-yellow-800 dark:text-yellow-200 font-medium">
              El caso está marcado como analizado pero no se encontró el análisis completo
            </p>
            <button
              onClick={handleAnalyze}
              className="mt-4 px-4 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors"
            >
              Volver a analizar
            </button>
          </div>
        )}

        {!isAnalyzed && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6 text-center">
            <svg className="w-16 h-16 text-blue-600 dark:text-blue-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            <p className="text-blue-800 dark:text-blue-200 font-medium mb-2">
              Este caso aún no ha sido analizado con IA
            </p>
            <p className="text-blue-600 dark:text-blue-300 text-sm mb-4">
              Analiza el caso para obtener precedentes, estrategias argumentales y recomendaciones legales
            </p>
            <button
              onClick={handleAnalyze}
              disabled={analyzing}
              className="px-6 py-3 bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-50 flex items-center gap-2 mx-auto"
            >
              {analyzing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Analizando...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Analizar Ahora
                </>
              )}
            </button>
          </div>
        )}
      </main>
    </div>
  )
}

export default CaseDetail
