import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import api from '../config/api'

export interface RegisterFormData {
  fullName: string
  email: string
  password: string
  confirmPassword: string
}

export const useRegisterForm = () => {
  const navigate = useNavigate()
  
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<RegisterFormData>({
    mode: 'onBlur'
  })

  const password = watch('password')

  const onSubmit = async (data: RegisterFormData) => {
    try {
      // Usar auth.service.ts para manejar el registro
      const response = await api.post('/auth/register', {
        name: data.fullName,
        email: data.email,
        password: data.password,
        password_confirmation: data.confirmPassword
      })

      // Guardar el token y rol en localStorage
      // El backend Laravel devuelve: { success, message, data: { user, access_token, token_type } }
      if (response.data.data?.access_token) {
        localStorage.setItem('auth_token', response.data.data.access_token)
      }
      // Guardar email del usuario
      if (response.data.data?.user?.email) {
        localStorage.setItem('user_email', response.data.data.user.email)
      }
      if (response.data.data?.user?.name) {
        localStorage.setItem('user_name', response.data.data.user.name)
      }
      // Por defecto todos son profesionales
      localStorage.setItem('user_role', 'professional')

      // Redirigir al dashboard
      navigate('/dashboard')
    } catch (error: any) {
      console.error('Error al registrar:', error)
      
      // Manejar errores de validación del backend
      if (error.response?.data?.errors) {
        const backendErrors = error.response.data.errors
        Object.keys(backendErrors).forEach((key) => {
          setError(key as keyof RegisterFormData, {
            type: 'server',
            message: backendErrors[key][0]
          })
        })
      } else {
        setError('email', {
          type: 'server',
          message: error.response?.data?.message || 'Error al crear la cuenta'
        })
      }
    }
  }

  return {
    register,
    handleSubmit: handleSubmit(onSubmit),
    errors,
    isSubmitting,
    password
  }
}

