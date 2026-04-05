import './globals.css'

export const metadata = {
  title: 'Breach Battle',
  description: 'Fast-paced CTF knockout tournament',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-white antialiased">{children}</body>
    </html>
  )
}
