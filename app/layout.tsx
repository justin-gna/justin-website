import type { Metadata } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import localFont from 'next/font/local'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import Providers from './Providers'
import ScrollManager from './ScrollManager'
import './globals.scss'

const inter = Inter({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-inter',
  display: 'swap',
})

// Google fonts doesn't have ← and →, so it falls back to Arial.
// This file is Inter subset to just those two arrow symbols
const interArrows = localFont({
  src: './fonts/inter-arrows.woff2',
  weight: '100 900',
  variable: '--font-inter-arrows',
  display: 'swap',
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+2190, U+2192' }],
})

const playfair = Playfair_Display({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-playfair',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'justin gnananadchtheram',
  description: "justin gnananadchtheram's personal website",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${interArrows.variable} ${playfair.variable}`}>
      <body>
        <Providers>
          <ScrollManager />
          <Navbar />
          <div style={{ background: '#121212', overflow: 'hidden' }}>
            {children}
            <Footer />
          </div>
        </Providers>
      </body>
    </html>
  )
}
