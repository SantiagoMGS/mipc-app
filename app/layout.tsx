import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';
import { Toaster } from '@/components/ui/toaster';

const inter = Inter({ subsets: ['latin'] });

// El panel del personal se instala como app (PWA) desde /login o /dashboard.
// El portal de clientes es otra app instalable: app/portal/layout.tsx
// reemplaza el manifest, el título y los íconos.
export const metadata: Metadata = {
  title: 'MIPC - Sistema de Gestión',
  description: 'Sistema de gestión de clientes y dispositivos',
  applicationName: 'MiPC Gestión',
  manifest: '/manifest-panel.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'MiPC Gestión',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: { url: '/icons/apple-touch-icon.png', sizes: '180x180' },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1f2937' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className={inter.className}>
        {/* Chrome puede ofrecer la instalación antes de que React hidrate: se
            guarda el evento para que InstallAppBanner lo use después */}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__mipcInstallPrompt=e;window.dispatchEvent(new Event('mipc-installable'));});`,
          }}
        />
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
