import { useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useState, useEffect } from 'react'
import casesService from '../services/cases.service'
import type { Case } from '../Tables/CasesTable'

const Dashboard = () => {
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()

  // Estados para los casos
  const [allCases, setAllCases] = useState<Case[]>([])
  const [loading, setLoading] = useState(true)

  // Obtener datos del usuario desde localStorage
  const userData = {
    username: localStorage.getItem('user_name') || 'Usuario',
    email: localStorage.getItem('user_email') || 'usuario@legal-ia.com'
  }

  // Obtener rol del usuario desde localStorage
  const userRole = localStorage.getItem('user_role') as 'student' | 'professional' || 'professional'
  const roleLabel = userRole === 'student' ? 'Estudiante' : 'Profesional'

  // Cargar casos desde la API
  useEffect(() => {
    const loadCases = async () => {
      try {
        setLoading(true)
        console.log('📊 Cargando casos para el dashboard...')
        const cases = await casesService.getAllCases()
        console.log('✅ Casos cargados en Dashboard:', cases)
        console.log('✅ Es un array?', Array.isArray(cases))

        // Asegurar que siempre sea un array
        if (Array.isArray(cases)) {
          setAllCases(cases)
        } else {
          console.error('❌ getAllCases no devolvió un array:', cases)
          setAllCases([])
        }
      } catch (error: any) {
        console.error('❌ Error cargando casos:', error)
        setAllCases([])
      } finally {
        setLoading(false)
      }
    }
    loadCases()
  }, [])

  // Calcular estadísticas - con validación extra
  const totalCases = Array.isArray(allCases) ? allCases.length : 0
  const analyzedCases = Array.isArray(allCases) ? allCases.filter(c => c.status === 'analyzed' || c.status === 'completed').length : 0
  const pendingCases = Array.isArray(allCases) ? allCases.filter(c => c.status === 'draft' || c.status === 'analyzing').length : 0

  const handleLogout = () => {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('user_role')
    localStorage.removeItem('user_email')
    localStorage.removeItem('user_name')
    navigate('/login')
  }

  const formatDate = (dateString: string | undefined | null) => {
    if (!dateString) return 'Sin fecha'
    try {
      const date = new Date(dateString)
      // Validar que la fecha es válida
      if (isNaN(date.getTime())) {
        return 'Sin fecha'
      }
      return date.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    } catch (error) {
      console.error('Error formateando fecha:', error)
      return 'Sin fecha'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'analyzed':
      case 'completed':
        return 'Analizado'
      case 'analyzing':
        return 'Analizando'
      case 'draft':
        return 'Borrador'
      default:
        return 'Desconocido'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'analyzed':
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'analyzing':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'draft':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-400'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-50 dark:from-gray-900 dark:to-gray-800">
      {/* Header/Navbar */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-700 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2L4 7v10l8 5 8-5V7l-8-5zm0 2.18l6 3.75v7.14l-6 3.75-6-3.75V7.93l6-3.75z"/>
                  <path d="M11 11h2v6h-2v-6zm0-4h2v2h-2V7z"/>
                </svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">LEGAL-IA</h1>
            </div>

            {/* Actions */}
            <div className="flex items-center space-x-4">
              {/* Botón Nuevo Caso */}
              <button
                onClick={() => navigate('/casos/nuevo')}
                className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Nuevo Caso
              </button>

              {/* Botón Tema */}
              <button
                onClick={toggleTheme}
                className="p-2 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                title={theme === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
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

              {/* User Info */}
              <div className="flex items-center space-x-3 pl-4 border-l border-gray-200 dark:border-gray-700">
                <div className="text-right">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">{userData.username}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{userData.email}</p>
                </div>

                {/* Botón Logout */}
                <button
                  onClick={handleLogout}
                  className="p-2 text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  title="Cerrar sesión"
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
        {/* Page Title */}
        <div className="mb-8">
          <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">Dashboard</h2>
          <p className="text-gray-600 dark:text-gray-400">Resumen de tus casos y análisis legales - {roleLabel}</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Total de Casos */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-gray-600 dark:text-gray-400 font-medium">Total de Casos</h3>
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
            <p className="text-4xl font-bold text-blue-700 dark:text-blue-400 mb-2">
              {loading ? '...' : totalCases}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Casos registrados</p>
          </div>

          {/* Casos Analizados */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-gray-600 dark:text-gray-400 font-medium">Analizados</h3>
              <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <p className="text-4xl font-bold text-green-600 dark:text-green-400 mb-2">
              {loading ? '...' : analyzedCases}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Análisis completados</p>
          </div>

          {/* Pendientes */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-gray-600 dark:text-gray-400 font-medium">Pendientes</h3>
              <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/30 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-orange-600 dark:text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <p className="text-4xl font-bold text-orange-600 dark:text-orange-400 mb-2">
              {loading ? '...' : pendingCases}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Por analizar</p>
          </div>
        </div>

        {/* Casos Recientes */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">Casos Recientes</h3>
            <button
              onClick={() => navigate('/casos')}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium transition-colors text-sm"
            >
              Ver todos →
            </button>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="text-center py-12">
              <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-gray-500 dark:text-gray-400">Cargando casos...</p>
            </div>
          )}

          {/* Empty State */}
          {!loading && totalCases === 0 && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <p className="text-gray-600 dark:text-gray-400 font-medium mb-2">No hay casos registrados</p>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">Crea tu primer caso para comenzar con el análisis legal</p>
              <button
                onClick={() => navigate('/casos/nuevo')}
                className="bg-blue-700 hover:bg-blue-800 text-white px-6 py-3 rounded-lg font-semibold transition-colors inline-flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Crear Caso
              </button>
            </div>
          )}

          {/* Recent Cases List - últimos 5 casos */}
          {!loading && totalCases > 0 && Array.isArray(allCases) && (
            <div className="space-y-3">
              {allCases.slice(0, 5).map((caseItem) => {
                // Validar que caseItem existe y tiene las propiedades mínimas
                if (!caseItem || !caseItem.id) return null

                const plaintiff = caseItem.plaintiff || caseItem.parties?.demandante || 'No especificado'
                const defendant = caseItem.defendant || caseItem.parties?.demandado || 'No especificado'
                const createdDate = caseItem.created_at || caseItem.createdAt || ''
                const title = caseItem.title || 'Sin título'
                const status = caseItem.status || 'draft'

                return (
                  <div
                    key={caseItem.id}
                    onClick={() => caseItem.uuid && navigate(`/casos/${caseItem.uuid}`)}
                    className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-gray-900 dark:text-white mb-1 truncate">
                          {title}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 truncate">
                          {plaintiff} vs {defendant}
                        </p>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-gray-500 dark:text-gray-400">
                            {formatDate(createdDate)}
                          </span>
                          <span className={`px-2 py-1 rounded-full font-medium ${getStatusColor(status)}`}>
                            {getStatusLabel(status)}
                          </span>
                        </div>
                      </div>
                      <svg className="w-5 h-5 text-gray-400 flex-shrink-0 mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default Dashboard
