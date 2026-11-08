import { Link } from 'react-router-dom'
import { LogoMark } from '@/components/brand/LogoMark'

export default function NotFound() {
  return (
    <div className="min-h-screen login-hero flex items-center justify-center p-4">
      <div className="text-center">
        <LogoMark className="h-12 w-auto mx-auto mb-6" />
        <p className="text-sm tracking-[0.3em] uppercase text-brand-orange font-semibold">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[0.2em] uppercase text-brand-ivory">
          Terreno não conectado
        </h1>
        <p className="mt-3 text-sm text-brand-muted">
          A página que você procura não existe ou foi movida.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-brand-orange px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-orange-hover transition-colors"
        >
          Voltar ao início
        </Link>
      </div>
    </div>
  )
}
