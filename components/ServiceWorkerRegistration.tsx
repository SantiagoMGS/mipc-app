'use client';

import { useEffect } from 'react';

/**
 * Registra el service worker de la app instalable (PWA): "/portal" para el
 * portal de clientes, "/" para el panel del personal.
 * Solo en producción: en desarrollo serviría archivos viejos de la caché.
 */
export default function ServiceWorkerRegistration({
  scope,
}: {
  scope: '/' | '/portal';
}) {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== 'production' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }

    navigator.serviceWorker.register('/sw.js', { scope }).catch((error) => {
      console.error('Error al registrar el service worker:', error);
    });
  }, [scope]);

  return null;
}
