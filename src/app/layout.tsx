import type { Metadata, Viewport } from 'next'
import './globals.css'
import '@/styles/design-system.css'
import { inter, playfair } from './fonts'

export const metadata: Metadata = {
  title: 'Selekta Cakes',
  description: 'Sistema de gestão de pedidos, entregas e estoque da confeitaria',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${playfair.variable}`}>
      <body className="bg-brand-50 min-h-screen font-sans antialiased">
        {children}
      </body>
    </html>
  )
}
