import React, { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LogoMark } from '@/components/brand/LogoMark'
import { Lock, Mail, Loader2, ShieldCheck } from 'lucide-react'

export function LoginScreen() {
  const { login } = useAuth()
  const [email, setEmail] = useState('ricardos.martins@hotmail.com')
  const [password, setPassword] = useState('Skip@Pass')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      await login(email, password)
    } catch (err: any) {
      console.error(err)
      setError('Credenciais inválidas. Verifique seu e-mail e senha.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemoAdmin = () => {
    setEmail('ricardos.martins@hotmail.com')
    setPassword('Skip@Pass')
  }

  const fillDemoPartner = () => {
    setEmail('paulo@habitaeng.com.br')
    setPassword('Skip@Pass')
  }

  return (
    <div className="min-h-screen login-hero flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-5">
            <LogoMark className="h-16 w-auto" />
          </div>
          <h1 className="text-2xl font-semibold tracking-[0.3em] uppercase text-brand-ivory">
            Terreno
            <br />
            Conectado
          </h1>
          <p className="text-xs text-brand-muted mt-2 tracking-wide">
            by SOMA Inteligência Imobiliária
          </p>
        </div>

        <Card className="border-brand-line bg-brand-raised">
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl font-semibold text-brand-ivory">
              Acessar Sistema
            </CardTitle>
            <CardDescription className="text-brand-muted">
              Entre com suas credenciais corporativas para gerenciar a carteira de terrenos.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-red-300 bg-red-950/30 border border-red-800/60 rounded-lg">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="text-brand-muted">
                  E-mail corporativo
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-brand-muted" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu.email@somainteligencia.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9 bg-brand-bg border-brand-line text-brand-ivory placeholder:text-brand-muted/60"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-brand-muted">
                  Senha de acesso
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-brand-muted" />
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 bg-brand-bg border-brand-line text-brand-ivory placeholder:text-brand-muted/60"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-brand-orange hover:bg-brand-orange-hover text-white font-medium transition-all"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Entrando no sistema...
                  </>
                ) : (
                  'Entrar no Painel'
                )}
              </Button>
            </form>

            <div className="mt-6 pt-4 border-t border-brand-line">
              <div className="rounded-lg bg-brand-bg/60 p-3 border border-brand-line text-xs text-brand-muted">
                <div className="flex items-center gap-1.5 font-semibold text-brand-ivory mb-1">
                  <ShieldCheck className="w-4 h-4 text-brand-orange" /> Acesso Administrador Inicial
                </div>
                <p className="mb-2">Usuário padrão configurado na plataforma Skip Cloud:</p>
                <div className="flex items-center justify-between bg-brand-raised px-2.5 py-1.5 rounded border border-brand-line text-brand-ivory font-mono text-[11px]">
                  <span>ricardos.martins@hotmail.com</span>
                  <button
                    type="button"
                    onClick={fillDemoAdmin}
                    className="text-brand-orange hover:underline font-sans font-medium"
                  >
                    Usar dados
                  </button>
                </div>

                <div className="mt-2 pt-2 border-t border-brand-line flex items-center justify-between text-[11px]">
                  <span>Portal do Parceiro:</span>
                  <button
                    type="button"
                    onClick={fillDemoPartner}
                    className="text-brand-orange hover:underline font-medium"
                  >
                    Entrar como Parceiro (Habita Eng.)
                  </button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-brand-muted/70 mt-6">
          &copy; {new Date().getFullYear()} SOMA Inteligência Imobiliária. Todos os direitos
          reservados.
        </p>
      </div>
    </div>
  )
}
