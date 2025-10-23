import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import api from '../config/api'

export interface NewCaseFormData {
  title: string
  caseType: string
  plaintiff: string
  defendant: string
  incidentDate: string
  description: string
  relevantFacts: string
}

export interface UploadedFile {
  id: string
  name: string
  size: number
  file: File
}

export const useNewCaseForm = () => {
  const navigate = useNavigate()
  const [currentStep, setCurrentStep] = useState(1)
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<NewCaseFormData>({
    mode: 'onBlur'
  })

  const onSubmit = async (data: NewCaseFormData) => {
    try {
      console.log('📋 Creando caso...')

      // 1. Crear el caso
      const caseData = {
        title: data.title,
        case_type: data.caseType,
        description: data.description,
        facts: data.relevantFacts || data.description, // Fallback si relevantFacts está vacío
        parties: {
          demandante: data.plaintiff || 'No especificado',
          demandado: data.defendant || 'No especificado'
        },
        incident_date: data.incidentDate || null
      }

      const response = await api.post('/cases', caseData)
      
      if (!response.data || !response.data.data) {
        throw new Error('Respuesta inválida del servidor')
      }

      const createdCase = response.data.data
      const caseUuid = createdCase.uuid

      if (!caseUuid) {
        throw new Error('El caso se creó pero no tiene UUID')
      }

      console.log('✅ Caso creado exitosamente:', caseUuid)

      // 2. Preguntar si desea analizar
      const shouldAnalyze = window.confirm(
        '¿Deseas analizar este caso ahora con IA?\n\nEsto puede tardar 10-30 segundos.'
      )

      if (shouldAnalyze) {
        try {
          console.log('🤖 Iniciando análisis...')
          
          // Timeout de 60 segundos
          const analyzeResponse = await api.post(`/cases/${caseUuid}/analyze`, {}, {
            timeout: 60000
          })
          
          console.log('✅ Análisis completado:', analyzeResponse.data)
          alert('✅ Caso analizado exitosamente!\n\nPuedes ver los resultados en "Todos los Casos".')
          
          // Navegar al dashboard
          navigate('/dashboard')
          
        } catch (analyzeError: any) {
          console.error('❌ Error al analizar:', analyzeError)
          
          // Verificar tipo de error
          if (analyzeError.code === 'ECONNABORTED') {
            alert('⏱️ El análisis está tardando más de lo esperado.\n\nEl caso se guardó correctamente. Puedes ver el estado en "Todos los Casos".')
          } else if (analyzeError.response?.status === 500) {
            alert('⚠️ Caso creado correctamente.\n\nHubo un error en el análisis: ' + (analyzeError.response?.data?.message || 'Error del servidor'))
          } else {
            alert('⚠️ Caso creado correctamente.\n\nNo se pudo analizar automáticamente. Puedes analizarlo desde "Todos los Casos".')
          }
          
          // Navegar de todos modos
          navigate('/dashboard')
        }
      } else {
        // Usuario decidió no analizar
        console.log('✅ Caso guardado sin analizar')
        alert('✅ Caso guardado exitosamente!\n\nPuedes analizarlo después desde "Todos los Casos".')
        navigate('/dashboard')
      }

    } catch (error: any) {
      console.error('❌ Error al crear el caso:', error)
      
      // Mensaje de error más específico
      let errorMessage = 'Error al crear el caso'
      
      if (error.response?.status === 422) {
        errorMessage = 'Error de validación: ' + (error.response?.data?.message || 'Verifica los datos del formulario')
      } else if (error.response?.status === 401) {
        errorMessage = 'Sesión expirada. Por favor, inicia sesión nuevamente.'
        setTimeout(() => navigate('/login'), 2000)
      } else if (error.message) {
        errorMessage = error.message
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message
      }
      
      alert(errorMessage)
    }
  }

  const onSaveDraft = async (data: NewCaseFormData) => {
    try {
      console.log('💾 Guardando borrador:', data)
      console.log('📎 Archivos adjuntos:', uploadedFiles.length)
      
      // TODO: Cuando el backend esté listo:
      /*
      const formData = new FormData()
      formData.append('title', data.title)
      formData.append('caseType', data.caseType)
      formData.append('plaintiff', data.plaintiff)
      formData.append('defendant', data.defendant)
      formData.append('incidentDate', data.incidentDate)
      formData.append('description', data.description)
      formData.append('relevantFacts', data.relevantFacts)
      formData.append('status', 'draft')
      
      uploadedFiles.forEach((uploadedFile, index) => {
        formData.append(`files[${index}]`, uploadedFile.file)
      })
      
      const response = await api.post('/cases/draft', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      */
      
      // Mostrar mensaje de éxito y redirigir
      alert('Borrador guardado exitosamente')
      navigate('/dashboard')
    } catch (error: any) {
      console.error('Error al guardar borrador:', error)
    }
  }

  const nextStep = () => {
    if (currentStep < 2) {
      setCurrentStep(currentStep + 1)
    }
  }

  const previousStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleFileUpload = (files: FileList | null) => {
    if (!files) return

    const newFiles: UploadedFile[] = Array.from(files).map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      size: file.size,
      file
    }))

    setUploadedFiles(prev => [...prev, ...newFiles])
  }

  const removeFile = (id: string) => {
    setUploadedFiles(prev => prev.filter(file => file.id !== id))
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  return {
    register,
    handleSubmit,
    errors,
    isSubmitting,
    currentStep,
    nextStep,
    previousStep,
    onSubmit,
    onSaveDraft,
    uploadedFiles,
    handleFileUpload,
    removeFile,
    formatFileSize
  }
}

