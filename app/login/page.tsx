'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { authService, API_BASE_URL } from '@/lib/api';
import { Lock, User, AlertCircle, Eye, EyeOff } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import InstallAppBanner from '@/components/InstallAppBanner';
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration';

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentAPI, setCurrentAPI] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    // Mostrar la URL actual que se está usando
    setCurrentAPI(API_BASE_URL);

    // Si ya está autenticado, redirigir al dashboard
    const token = localStorage.getItem('authToken');
    if (token) {
      router.push('/dashboard');
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await authService.login(
        formData.email,
        formData.password
      );

      // El servidor ahora establece la cookie httpOnly automáticamente
      // Solo guardamos el token en localStorage para compatibilidad y middleware
      const token =
        response.accessToken || response.access_token || response.token;

      if (token) {
        // Guardar en localStorage (para compatibilidad con código existente)
        localStorage.setItem('authToken', token);

        // Guardar en cookie regular para el middleware de Next.js
        document.cookie = `authToken=${token}; path=/; max-age=${
          60 * 60 * 24 * 7
        }; SameSite=Strict`; // 7 días
      }

      if (response.user) {
        localStorage.setItem('user', JSON.stringify(response.user));
      }

      // Verificar si hay una URL de redirección
      const searchParams = new URLSearchParams(window.location.search);
      const redirectUrl = searchParams.get('redirect') || '/dashboard';

      // Usar replace en lugar de push para evitar volver atrás al login
      router.replace(redirectUrl);
    } catch (err: any) {
      console.error('Error en login:', err);

      let errorMessage = 'Error al iniciar sesión. Verifica tus credenciales.';

      if (err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
        errorMessage = `No se pudo conectar con la API en ${currentAPI}. Verifica que el servidor esté corriendo o cambia a otra API.`;
      } else if (err.response?.status === 400) {
        const serverMessage = err.response?.data?.message;
        if (Array.isArray(serverMessage)) {
          errorMessage = `Error de validación: ${serverMessage.join(', ')}`;
        } else {
          errorMessage =
            serverMessage ||
            'Datos inválidos. Verifica tu correo y contraseña.';
        }
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      }

      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-primary-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      {/* Theme Toggle - Posición absoluta arriba a la derecha */}
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <Image
              src="/logo_mipc_tec.png"
              alt="MIPC Logo"
              width={180}
              height={180}
              priority
              className="object-contain"
            />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 dark:text-white">
            Bienvenido
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Sistema de Gestión MIPC
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-red-700 dark:text-red-300">
                  {error}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
            >
              Correo Electrónico
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-gray-400 dark:text-gray-500" />
              </div>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={formData.email}
                onChange={handleChange}
                className="block w-full pl-10 pr-3 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors"
                placeholder="Ingresa tu usuario"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
            >
              Contraseña
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Lock className="h-5 w-5 text-gray-400 dark:text-gray-500" />
              </div>
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.password}
                onChange={handleChange}
                className="block w-full pl-10 pr-12 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors"
                placeholder="Ingresa tu contraseña"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" />
                ) : (
                  <Eye className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-primary-500 hover:bg-primary-600 dark:bg-primary-600 dark:hover:bg-primary-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {isLoading ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Iniciando sesión...
              </>
            ) : (
              'Iniciar Sesión'
            )}
          </button>
        </form>

        <div className="mt-4">
          <InstallAppBanner app="panel" variant="inline" />
        </div>
        <ServiceWorkerRegistration scope="/" />

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            © {new Date().getFullYear()} MIPC. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </div>
  );
}
