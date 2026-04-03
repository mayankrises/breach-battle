import './globals.css'

export const metadata = {
  title: 'Breach Battle',
  description: 'Fast paced elimination tournament',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-100 text-slate-950 antialiased">{children}</body>
    </html>
  )
}