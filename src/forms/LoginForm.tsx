import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import api from '../config/api'

export interface LoginFormData {
  email: string
  password: string
}

export const useLoginForm = () => {
  const navigate = useNavigate()
  
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormData>({
    mode: 'onBlur'
  })

  const onSubmit = async (data: LoginFormData) => {
    try {
      // Usar auth.service.ts para manejar el login
      const response = await api.post('/auth/login', {
        email: data.email,
        password: data.password
      })

      // Guardar el token y datos del usuario en localStorage
      // El backend Laravel devuelve: { success, message, data: { user, access_token, token_type } }
      if (response.data.data?.access_token) {
        localStorage.setItem('auth_token', response.data.data.access_token)
      }
      if (response.data.data?.user?.email) {
        localStorage.setItem('user_email', response.data.data.user.email)
      }
      if (response.data.data?.user?.name) {
        localStorage.setItem('user_name', response.data.data.user.name)
      }
      // Por defecto asignar rol profesional
      localStorage.setItem('user_role', 'professional')

      // Redirigir al dashboard
      navigate('/dashboard')
    } catch (error: any) {
      console.error('Error al iniciar sesión:', error)
      
      // Mostrar mensaje de error
      setError('email', {
        type: 'server',
        message: error.response?.data?.message || 'Credenciales incorrectas'
      })
    }
  }

  return {
    register,
    handleSubmit: handleSubmit(onSubmit),
    errors,
    isSubmitting
  }
}

