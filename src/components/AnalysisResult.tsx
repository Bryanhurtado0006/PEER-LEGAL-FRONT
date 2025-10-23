import { useEffect, useState } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { generateAnalysisPDF } from '../utils/pdfGenerator'
import casesService from '../services/cases.service'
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

const AnalysisResult = () => {
  const navigate = useNavigate()
  const { uuid } = useParams<{ uuid: string }>()
  const location = useLocation()
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null)
  const [, setCaseData] = useState<Case | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Obtener UUID del caso: primero de params, luego de location state
  const caseUuid = uuid || location.state?.caseUuid

  useEffect(() => {
    const fetchAnalysisData = async () => {
      if (!caseUuid) {
        setError('No se proporcionó UUID del caso')
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        console.log('📊 Cargando análisis del caso:', caseUuid)

        // Obtener datos del caso
        const caseInfo = await casesService.getCaseById(caseUuid)
        setCaseData(caseInfo)
        console.log('✅ Datos del caso cargados:', caseInfo)

        // Obtener análisis del caso
        const analysis = await casesService.getCaseAnalysis(caseUuid)
        console.log('✅ Análisis cargado:', analysis)

        // Mapear datos del backend al formato del frontend
        const mappedData: AnalysisData = {
          caseTitle: caseInfo.title || 'Sin título',
          caseType: caseInfo.caseType || caseInfo.case_type || 'No especificado',
    summary: {
            parties: `Demandante: ${caseInfo.plaintiff || 'No especificado'} vs Demandado: ${caseInfo.defendant || 'No especificado'}`,
            facts: extractFacts(analysis, caseInfo),
            legalConcepts: extractLegalConcepts(analysis)
          },
          visualAnalysis: extractVisualAnalysis(analysis),
          precedents: extractPrecedents(analysis),
          strategies: extractStrategies(analysis)
        }

        setAnalysisData(mappedData)
        console.log('✅ Datos mapeados para visualización:', mappedData)

      } catch (err: any) {
        console.error('❌ Error al cargar análisis:', err)
        setError(err.message || 'Error al cargar el análisis del caso')
      } finally {
        setLoading(false)
      }
    }

    fetchAnalysisData()
  }, [caseUuid])

  // Funciones para extraer y mapear datos del análisis del backend
  const extractFacts = (analysis: any, caseInfo: Case): string[] => {
    const facts: string[] = []
    
    // Usar los hechos del caso original
    if (caseInfo.facts) {
      facts.push(caseInfo.facts)
    }
    
    // Extraer hechos del coordinator_result
    if (analysis.coordinator_result?.facts) {
      if (Array.isArray(analysis.coordinator_result.facts)) {
        facts.push(...analysis.coordinator_result.facts)
      }
    }
    
    // Extraer elementos legales relevantes
    if (analysis.legal_elements) {
      if (Array.isArray(analysis.legal_elements)) {
        facts.push(...analysis.legal_elements.slice(0, 3).map((el: any) => el.description || el))
      }
    }
    
    return facts.length > 0 ? facts : ['No se especificaron hechos relevantes']
  }

  const extractLegalConcepts = (analysis: any): string[] => {
    const concepts: string[] = []
    
    // Extraer de coordinator_result
    if (analysis.coordinator_result?.legal_concepts) {
      if (Array.isArray(analysis.coordinator_result.legal_concepts)) {
        concepts.push(...analysis.coordinator_result.legal_concepts)
      }
    }
    
    // Extraer de legal_elements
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
    
    // Extraer de relevant_precedents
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
    
    // Extraer de jurisprudence_result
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
    
    return precedents.length > 0 ? precedents : [{
      id: 1,
      name: 'No se encontraron precedentes específicos',
      similarity: 0,
      summary: 'El análisis no identificó precedentes directamente relacionados',
      relevance: 'Se recomienda búsqueda manual adicional'
    }]
  }

  const extractStrategies = (analysis: any): AnalysisData['strategies'] => {
    const strategies: AnalysisData['strategies'] = []
    
    // Extraer de defense_lines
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
    
    // Extraer de arguments_result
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
    
    return strategies.length > 0 ? strategies : [{
      id: 1,
      title: 'Estrategia basada en el análisis realizado',
      strengths: ['Análisis completo del caso', 'Revisión de evidencia disponible'],
      weaknesses: ['Requiere validación legal profesional'],
      recommendation: 'Consultar con abogado especializado'
    }]
  }

  const handleExportPDF = () => {
    if (analysisData) {
      generateAnalysisPDF(analysisData)
    }
  }

  // Estados de carga y error
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400 text-lg">Cargando análisis del caso...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center p-8 bg-white dark:bg-gray-800 rounded-lg shadow-md max-w-md">
          <div className="text-red-600 dark:text-red-400 mb-4">
            <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-lg font-semibold mb-2">Error al cargar análisis</p>
            <p className="text-sm">{error}</p>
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

  if (!analysisData) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center p-8 bg-white dark:bg-gray-800 rounded-lg shadow-md max-w-md">
          <p className="text-gray-600 dark:text-gray-400 text-lg mb-4">No se encontró análisis para este caso</p>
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

            <button
              onClick={() => navigate('/dashboard')}
              className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white font-medium flex items-center gap-2 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Volver al Dashboard
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
            <span className="text-sm text-green-600 dark:text-green-400 font-medium">Análisis completado</span>
          </div>
          <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">{analysisData.caseTitle}</h2>
          <p className="text-gray-600 dark:text-gray-400">Tipo: {analysisData.caseType} • Analizado con IA</p>
        </div>

        {/* 1. Resumen del Caso */}
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">📋 Resumen del Caso</h3>
          
          <div className="space-y-4">
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Partes Involucradas</h4>
              <p className="text-gray-700 dark:text-gray-300">{analysisData.summary.parties}</p>
            </div>

            <div>
              <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Hechos Relevantes</h4>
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
        </section>

        {/* 2. Análisis de Evidencia Visual */}
        {analysisData.visualAnalysis && (
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">🖼️ Análisis de Evidencia Visual</h3>
          
          <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 mb-4">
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
                <p className="text-sm text-blue-900 dark:text-blue-200"><strong>Relevancia Legal:</strong> {analysisData.visualAnalysis.legalRelevance}</p>
            </div>
          </div>
        </section>
        )}

        {/* 3. Precedentes Jurídicos */}
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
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
                  <p className="text-sm text-yellow-900 dark:text-yellow-200"><strong>Por qué es relevante:</strong> {precedent.relevance}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Estrategias Argumentales */}
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">💡 Estrategias Argumentales</h3>
          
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
        </section>

        {/* Actions */}
        <div className="flex gap-4 justify-center">
          <button
            onClick={() => navigate('/dashboard')}
            className="px-6 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Volver al Dashboard
          </button>
          <button 
            onClick={handleExportPDF}
            className="px-6 py-3 bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-semibold transition-colors shadow-lg hover:shadow-xl"
          >
            Exportar PDF
          </button>
        </div>
      </main>
    </div>
  )
}

export default AnalysisResult

