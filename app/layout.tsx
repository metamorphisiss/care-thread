import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Public_Sans } from 'next/font/google'
import './globals.css'
import './ct.css'
import './theme.css'
import { DemoBanner } from '../components/DemoBanner'
import { DemoGuide } from '../components/DemoGuide'
import { ScrollMotion } from '../components/ScrollMotion'

const display = Bricolage_Grotesque({ subsets: ['latin'], weight: ['500', '700', '800'], variable: '--font-display' })
const body = Public_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body' })

export const metadata: Metadata = {
  title: 'CareThread — Track the pattern',
  description: 'Daily check-ins that show how sleep, psychological load and body signals move together, for people, HR teams and researchers.',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
}

export const viewport: Viewport = {
  themeColor: '#F2F4F1',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="antialiased">
        <DemoBanner />
        {children}
        <footer className="ct-footer">Non-diagnostic wellness tool.</footer>
        <DemoGuide />
        <ScrollMotion />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
