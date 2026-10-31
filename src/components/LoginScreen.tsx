import React, { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Lock, Mail, Loader2, ShieldCheck } from 'lucide-react'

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
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-500/30 mb-4">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Soma Imóveis</h1>
          <p className="text-sm font-medium text-blue-600 mt-1 tracking-wide uppercase">
            Gestão de Terrenos &bull; CRM Imobiliário
          </p>
        </div>

        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl font-semibold text-slate-800">Acessar Sistema</CardTitle>
            <CardDescription className="text-slate-500">
              Entre com suas credenciais corporativas para gerenciar a carteira de terrenos.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="text-slate-700">
                  E-mail corporativo
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu.email@somaimoveis.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9 bg-slate-50 border-slate-200 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-slate-700">
                  Senha de acesso
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 bg-slate-50 border-slate-200 focus:bg-white"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm transition-all"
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

            <div className="mt-6 pt-4 border-t border-slate-100">
              <div className="rounded-lg bg-blue-50/60 p-3 border border-blue-100/70 text-xs text-slate-600">
                <div className="flex items-center gap-1.5 font-semibold text-blue-900 mb-1">
                  <ShieldCheck className="w-4 h-4 text-blue-600" /> Acesso Administrador Inicial
                </div>
                <p className="mb-2">Usuário padrão configurado na plataforma Skip Cloud:</p>
                <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-blue-200/60 text-slate-700 font-mono text-[11px]">
                  <span>ricardos.martins@hotmail.com</span>
                  <button
                    type="button"
                    onClick={fillDemoAdmin}
                    className="text-blue-600 hover:underline font-sans font-medium"
                  >
                    Usar dados
                  </button>
                </div>

                <div className="mt-2 pt-2 border-t border-blue-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-600">Portal do Parceiro:</span>
                  <button
                    type="button"
                    onClick={fillDemoPartner}
                    className="text-indigo-600 hover:underline font-medium"
                  >
                    Entrar como Parceiro (Habita Eng.)
                  </button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-400 mt-6">
          &copy; {new Date().getFullYear()} Soma Imóveis. Todos os direitos reservados.
        </p>
      </div>
    </div>
  )
}
