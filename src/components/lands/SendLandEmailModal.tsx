import React, { useState, useEffect, useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Mail,
  Paperclip,
  Send,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Eye,
  ArrowLeft,
  X,
  Loader2,
  Lock,
  Plus,
} from 'lucide-react'
import { Land, LandDocument } from '@/types/crm'
import { documentsService, emailSendsService } from '@/services/crmService'
import { useAuth } from '@/contexts/AuthContext'
import { listConnectors } from '@/lib/skipConnectors'
import { useToast } from '@/hooks/use-toast'
import { formatArea, formatCurrency, formatDateBr } from '@/lib/formatters'

interface SendLandEmailModalProps {
  land: Land | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  onNavigateToSettings?: () => void
}

export const SendLandEmailModal: React.FC<SendLandEmailModalProps> = ({
  land,
  open,
  onOpenChange,
  onSuccess,
  onNavigateToSettings,
}) => {
  const { user } = useAuth()
  const { toast } = useToast()

  const [step, setStep] = useState<'form' | 'preview'>('form')

  // Destinatários
  const [recipientInput, setRecipientInput] = useState('')
  const [recipients, setRecipients] = useState<string[]>([])
  const [recipientName, setRecipientName] = useState('')

  // CC e CCO
  const [showCc, setShowCc] = useState(false)
  const [showBcc, setShowBcc] = useState(false)
  const [ccInput, setCcInput] = useState('')
  const [ccList, setCcList] = useState<string[]>([])
  const [bccInput, setBccInput] = useState('')
  const [bccList, setBccList] = useState<string[]>([])

  // Conteúdo
  const [subject, setSubject] = useState('')
  const [complementaryMessage, setComplementaryMessage] = useState('')

  // Documentos
  const [documents, setDocuments] = useState<LandDocument[]>([])
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([])
  const [loadingDocs, setLoadingDocs] = useState(false)

  // Status de envio e conectividade
  const [isSending, setIsSending] = useState(false)
  const [isGmailConnected, setIsGmailConnected] = useState<boolean | null>(null)
  const [checkingConnector, setCheckingConnector] = useState(false)

  // Configurações do localStorage (remetente, assinatura, limite)
  const [settings, setSettings] = useState({
    senderName: '',
    defaultSignature: '',
    maxAttachmentsMb: 25,
  })

  // Carregar configurações locais
  useEffect(() => {
    try {
      const saved = localStorage.getItem('soma_email_settings')
      if (saved) {
        const parsed = JSON.parse(saved)
        setSettings({
          senderName: parsed.senderName || '',
          defaultSignature: parsed.defaultSignature || '',
          maxAttachmentsMb: Number(parsed.maxAttachmentsMb) || 25,
        })
      }
    } catch {
      /* ignore */
    }
  }, [open])

  // Checar se o Gmail está conectado para este usuário
  useEffect(() => {
    if (!open) return
    let isMounted = true
    setCheckingConnector(true)
    listConnectors()
      .then((conns) => {
        if (!isMounted) return
        const gmail = conns.find((c) => c.toolkit === 'gmail')
        setIsGmailConnected(gmail?.status === 'connected')
      })
      .catch(() => {
        if (!isMounted) return
        setIsGmailConnected(false)
      })
      .finally(() => {
        if (isMounted) setCheckingConnector(false)
      })
    return () => {
      isMounted = false
    }
  }, [open])

  // Quando o terreno muda ou modal abre, inicializar valores
  useEffect(() => {
    if (!land || !open) return

    setStep('form')
    setRecipientInput('')
    setRecipients([])
    setRecipientName('')
    setCcInput('')
    setCcList([])
    setBccInput('')
    setBccList([])
    setShowCc(false)
    setShowBcc(false)
    setComplementaryMessage('')

    // Assunto pré-preenchido editável
    const locationStr = land.city && land.state ? ` – ${land.city}/${land.state}` : ''
    const initialSubject = `Terreno Conectado | Apresentação de Terreno – ${land.name}${locationStr}`
    setSubject(initialSubject)

    // Carregar documentos do terreno
    setLoadingDocs(true)
    documentsService
      .listByLand(land.id)
      .then((docs) => {
        // Filtrar apenas formatos compatíveis (PDFs, imagens e documentos padrão)
        const compatibleDocs = docs.filter((d) => {
          const fn = (d.file || '').toLowerCase()
          return (
            fn.endsWith('.pdf') ||
            fn.endsWith('.jpg') ||
            fn.endsWith('.jpeg') ||
            fn.endsWith('.png') ||
            fn.endsWith('.webp') ||
            fn.endsWith('.docx') ||
            fn.endsWith('.xlsx')
          )
        })
        setDocuments(compatibleDocs)
        // Por padrão não seleciona todos automaticamente para dar controle ao usuário
        setSelectedDocIds([])
      })
      .catch(() => {
        setDocuments([])
      })
      .finally(() => {
        setLoadingDocs(false)
      })
  }, [land, open])

  // Helpers de adição de e-mails
  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  }

  const addRecipient = () => {
    const trimmed = recipientInput.trim()
    if (!trimmed) return
    if (!isValidEmail(trimmed)) {
      toast({
        title: 'E-mail inválido',
        description: 'Por favor, informe um endereço de e-mail válido.',
        variant: 'destructive',
      })
      return
    }
    if (!recipients.includes(trimmed)) {
      setRecipients([...recipients, trimmed])
    }
    setRecipientInput('')
  }

  const removeRecipient = (email: string) => {
    setRecipients(recipients.filter((e) => e !== email))
  }

  const addCc = () => {
    const trimmed = ccInput.trim()
    if (!trimmed) return
    if (!isValidEmail(trimmed)) {
      toast({
        title: 'E-mail CC inválido',
        description: 'Por favor, informe um endereço de e-mail válido.',
        variant: 'destructive',
      })
      return
    }
    if (!ccList.includes(trimmed)) {
      setCcList([...ccList, trimmed])
    }
    setCcInput('')
  }

  const removeCc = (email: string) => {
    setCcList(ccList.filter((e) => e !== email))
  }

  const addBcc = () => {
    const trimmed = bccInput.trim()
    if (!trimmed) return
    if (!isValidEmail(trimmed)) {
      toast({
        title: 'E-mail CCO inválido',
        description: 'Por favor, informe um endereço de e-mail válido.',
        variant: 'destructive',
      })
      return
    }
    if (!bccList.includes(trimmed)) {
      setBccList([...bccList, trimmed])
    }
    setBccInput('')
  }

  const removeBcc = (email: string) => {
    setBccList(bccList.filter((e) => e !== email))
  }

  // Toggle documentos
  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]))
  }

  const toggleSelectAll = () => {
    if (selectedDocIds.length === documents.length) {
      setSelectedDocIds([])
    } else {
      setSelectedDocIds(documents.map((d) => d.id))
    }
  }

  // Documentos selecionados e cálculo de tamanho
  const selectedDocs = useMemo(() => {
    return documents.filter((d) => selectedDocIds.includes(d.id))
  }, [documents, selectedDocIds])

  // Estimativa de tamanho dos anexos: se file_size_bytes existir usamos, caso contrário estimamos ~1.5 MB por documento
  const totalSizeBytes = useMemo(() => {
    return selectedDocs.reduce((acc, doc) => {
      const bytes = (doc as unknown as { file_size_bytes?: number }).file_size_bytes || 1_200_000
      return acc + bytes
    }, 0)
  }, [selectedDocs])

  const totalSizeMb = totalSizeBytes / (1024 * 1024)
  const isOverSizeLimit = totalSizeMb > settings.maxAttachmentsMb

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  // Validação para avançar para a pré-visualização
  const handleProceedToPreview = () => {
    // Se o usuário digitou e não apertou enter/adicionar, adicionar agora
    let finalRecipients = [...recipients]
    if (recipientInput.trim()) {
      if (isValidEmail(recipientInput.trim())) {
        if (!finalRecipients.includes(recipientInput.trim())) {
          finalRecipients.push(recipientInput.trim())
          setRecipients(finalRecipients)
          setRecipientInput('')
        }
      } else {
        toast({
          title: 'E-mail do destinatário inválido',
          description: 'Corrija o e-mail digitado antes de prosseguir.',
          variant: 'destructive',
        })
        return
      }
    }

    if (finalRecipients.length === 0) {
      toast({
        title: 'Destinatário obrigatório',
        description: 'Informe pelo menos um e-mail de destinatário.',
        variant: 'destructive',
      })
      return
    }

    if (!subject.trim()) {
      toast({
        title: 'Assunto obrigatório',
        description: 'O assunto do e-mail não pode ficar em branco.',
        variant: 'destructive',
      })
      return
    }

    if (isOverSizeLimit) {
      toast({
        title: 'Limite de anexos excedido',
        description: `O total de anexos selecionados (${totalSizeMb.toFixed(1)} MB) excede o limite prático do Gmail (${settings.maxAttachmentsMb} MB). Selecione menos arquivos.`,
        variant: 'destructive',
      })
      return
    }

    setStep('preview')
  }

  // Envio do e-mail
  const handleSendEmail = async () => {
    if (!land) return

    if (!isGmailConnected) {
      toast({
        title: 'Gmail não conectado',
        description:
          'Sua conta do Gmail não está conectada. Acesse Configurações > Configurações de E-mail para conectar sua conta antes de enviar.',
        variant: 'destructive',
      })
      return
    }

    if (isOverSizeLimit) {
      toast({
        title: 'Tamanho de anexos excedido',
        description: `Reduza a quantidade de arquivos para ficar abaixo de ${settings.maxAttachmentsMb} MB.`,
        variant: 'destructive',
      })
      return
    }

    setIsSending(true)

    try {
      const res = await emailSendsService.sendPresentation({
        landId: land.id,
        recipients,
        cc: ccList,
        bcc: bccList,
        recipientName: recipientName.trim(),
        subject: subject.trim(),
        complementaryMessage: complementaryMessage.trim(),
        selectedDocIds,
        customSignature: settings.defaultSignature,
        maxAttachmentsMb: settings.maxAttachmentsMb,
      })

      if (res.success) {
        toast({
          title: 'E-mail enviado com sucesso!',
          description: `Apresentação de "${land.name}" enviada para ${recipients.join(', ')} com ${selectedDocIds.length} anexo(s).`,
        })
        onOpenChange(false)
        if (onSuccess) onSuccess()
      } else {
        toast({
          title: 'Falha no envio',
          description: res.message || 'Não foi possível disparar o e-mail pelo Gmail.',
          variant: 'destructive',
        })
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Erro inesperado ao enviar e-mail.'
      toast({
        title: 'Erro ao enviar e-mail',
        description: errorMsg,
        variant: 'destructive',
      })
    } finally {
      setIsSending(false)
    }
  }

  const isRoleAllowed = user?.role === 'admin' || user?.role === 'gestor'

  return (
    <Dialog open={open} onOpenChange={(v) => !isSending && onOpenChange(v)}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b bg-slate-50/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-blue-100 text-blue-700">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  {step === 'form'
                    ? 'Enviar Apresentação por E-mail'
                    : 'Pré-visualização do E-mail'}
                </DialogTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Terreno: <strong className="text-slate-800">{land?.name}</strong> ({land?.code})
                </p>
              </div>
            </div>
            {isGmailConnected ? (
              <Badge
                variant="outline"
                className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1.5 py-1"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Gmail Conectado ({user?.email})
              </Badge>
            ) : checkingConnector ? (
              <Badge variant="outline" className="bg-slate-50 text-slate-500 gap-1 py-1">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Verificando Gmail...
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="bg-amber-50 text-amber-700 border-amber-200 gap-1 py-1"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Gmail Desconectado
              </Badge>
            )}
          </div>
        </DialogHeader>

        {!isRoleAllowed ? (
          <div className="p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Permissão Insuficiente</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto mt-1">
                Apenas usuários com perfil <strong>Administrador</strong> ou <strong>Gestor</strong>{' '}
                têm autorização para enviar e-mails de terrenos. Seu perfil atual é{' '}
                <strong>{user?.role}</strong>.
              </p>
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
          </div>
        ) : (
          <>
            <ScrollArea className="flex-1 p-6 max-h-[calc(90vh-140px)]">
              {/* Alerta de Gmail desconectado se houver */}
              {!checkingConnector && !isGmailConnected && (
                <Alert className="mb-6 bg-amber-50 border-amber-200 text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <AlertTitle className="font-semibold text-amber-900">
                    Conta Gmail não conectada
                  </AlertTitle>
                  <AlertDescription className="text-xs text-amber-800 mt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span>
                      Você precisa conectar sua conta do Gmail nas configurações para realizar
                      envios reais.
                    </span>
                    {onNavigateToSettings && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-white border-amber-300 text-amber-900 hover:bg-amber-100 h-7 text-xs font-semibold shrink-0"
                        onClick={() => {
                          onOpenChange(false)
                          onNavigateToSettings()
                        }}
                      >
                        Conectar Gmail agora
                      </Button>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {step === 'form' ? (
                <div className="space-y-6">
                  {/* Destinatários */}
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold text-slate-800 flex items-center justify-between">
                      <span>Destinatários (Para) *</span>
                      <span className="text-xs font-normal text-slate-500">
                        Pressione Enter ou clique em Adicionar
                      </span>
                    </Label>

                    <div className="flex gap-2">
                      <Input
                        placeholder="exemplo@cliente.com.br"
                        value={recipientInput}
                        onChange={(e) => setRecipientInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            addRecipient()
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={addRecipient}
                        className="gap-1"
                      >
                        <Plus className="h-4 w-4" /> Adicionar
                      </Button>
                    </div>

                    {recipients.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {recipients.map((em) => (
                          <Badge
                            key={em}
                            variant="secondary"
                            className="bg-blue-50 text-blue-800 border border-blue-200 pr-1 pl-2.5 py-1 text-xs gap-1"
                          >
                            <span>{em}</span>
                            <button
                              type="button"
                              onClick={() => removeRecipient(em)}
                              className="text-blue-600 hover:text-blue-900 rounded p-0.5 hover:bg-blue-200/50"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-3 pt-1 text-xs text-slate-600">
                      {!showCc && (
                        <button
                          type="button"
                          onClick={() => setShowCc(true)}
                          className="text-blue-600 hover:underline font-medium"
                        >
                          + Adicionar CC
                        </button>
                      )}
                      {!showBcc && (
                        <button
                          type="button"
                          onClick={() => setShowBcc(true)}
                          className="text-blue-600 hover:underline font-medium"
                        >
                          + Adicionar CCO
                        </button>
                      )}
                    </div>

                    {/* CC */}
                    {showCc && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <Label className="text-xs font-medium text-slate-700">
                          Com Cópia (CC):
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="copia@parceiro.com.br"
                            value={ccInput}
                            onChange={(e) => setCcInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addCc()
                              }
                            }}
                            className="h-8 text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={addCc}
                            className="h-8 text-xs"
                          >
                            Adicionar
                          </Button>
                        </div>
                        {ccList.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {ccList.map((em) => (
                              <Badge key={em} variant="outline" className="text-xs gap-1 py-0.5">
                                {em}
                                <X
                                  className="h-3 w-3 cursor-pointer"
                                  onClick={() => removeCc(em)}
                                />
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* CCO */}
                    {showBcc && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <Label className="text-xs font-medium text-slate-700">
                          Cópia Oculta (CCO):
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="contato@somainteligencia.com.br"
                            value={bccInput}
                            onChange={(e) => setBccInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addBcc()
                              }
                            }}
                            className="h-8 text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={addBcc}
                            className="h-8 text-xs"
                          >
                            Adicionar
                          </Button>
                        </div>
                        {bccList.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {bccList.map((em) => (
                              <Badge key={em} variant="outline" className="text-xs gap-1 py-0.5">
                                {em}
                                <X
                                  className="h-3 w-3 cursor-pointer"
                                  onClick={() => removeBcc(em)}
                                />
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Nome do destinatário */}
                    <div className="pt-2">
                      <Label className="text-xs font-medium text-slate-700">
                        Nome do Destinatário (opcional)
                      </Label>
                      <Input
                        placeholder="Ex: Dr. Roberto / Incorporadora Aliança"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        className="mt-1"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Usado na saudação personalizada do e-mail.
                      </p>
                    </div>
                  </div>

                  <Separator />

                  {/* Assunto e Mensagem */}
                  <div className="space-y-4">
                    <div>
                      <Label className="text-sm font-semibold text-slate-800">
                        Assunto do E-mail *
                      </Label>
                      <Input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="mt-1 font-medium"
                      />
                    </div>

                    <div>
                      <Label className="text-sm font-semibold text-slate-800">
                        Mensagem Complementar (opcional)
                      </Label>
                      <Textarea
                        placeholder="Insira observações particulares, contexto da reunião, destaques do zoneamento ou proposta para o cliente..."
                        value={complementaryMessage}
                        onChange={(e) => setComplementaryMessage(e.target.value)}
                        rows={3}
                        className="mt-1 text-sm"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Aparecerá com destaque visual no corpo do e-mail, logo acima do resumo do
                        terreno.
                      </p>
                    </div>
                  </div>

                  <Separator />

                  {/* Seleção de Anexos */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Paperclip className="h-4 w-4 text-blue-600" />
                        <Label className="text-sm font-semibold text-slate-800">
                          Documentos e Anexos da Ficha do Terreno
                        </Label>
                      </div>
                      <div className="flex items-center gap-2">
                        {documents.length > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-xs h-7 text-blue-600 hover:text-blue-800"
                            onClick={toggleSelectAll}
                          >
                            {selectedDocIds.length === documents.length
                              ? 'Desmarcar todos'
                              : 'Selecionar todos'}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-xs h-7 text-slate-500 hover:text-slate-800"
                          onClick={() => setSelectedDocIds([])}
                        >
                          Enviar sem anexos
                        </Button>
                      </div>
                    </div>

                    {loadingDocs ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        Carregando documentos do terreno...
                      </div>
                    ) : documents.length === 0 ? (
                      <div className="p-4 text-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500 bg-slate-50">
                        Nenhum documento cadastrado neste terreno. O e-mail será enviado apenas com
                        a apresentação visual.
                      </div>
                    ) : (
                      <div className="border rounded-lg divide-y max-h-56 overflow-y-auto">
                        {documents.map((doc) => {
                          const isSelected = selectedDocIds.includes(doc.id)
                          return (
                            <div
                              key={doc.id}
                              onClick={() => toggleDoc(doc.id)}
                              className={`flex items-center justify-between p-3 text-xs cursor-pointer hover:bg-slate-50 transition-colors ${
                                isSelected ? 'bg-blue-50/50' : ''
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 pr-2">
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={() => toggleDoc(doc.id)}
                                  onClick={(e) => e.stopPropagation()}
                                />
                                <FileText
                                  className={`h-4 w-4 shrink-0 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`}
                                />
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-800 truncate">
                                    {doc.title || doc.file}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {doc.category} • Incluído em {formatDateBr(doc.created)}
                                  </p>
                                </div>
                              </div>
                              <Badge variant="outline" className="text-[10px] shrink-0 font-normal">
                                Compatível
                              </Badge>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Resumo do tamanho dos anexos */}
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-slate-600">
                        {selectedDocs.length} arquivo(s) selecionado(s) •{' '}
                        <strong className={isOverSizeLimit ? 'text-red-600' : 'text-slate-800'}>
                          Tamanho total: {formatSize(totalSizeBytes)}
                        </strong>{' '}
                        (limite prático do Gmail: {settings.maxAttachmentsMb} MB)
                      </span>
                    </div>

                    {isOverSizeLimit && (
                      <Alert variant="destructive" className="py-2 text-xs">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle className="font-semibold">
                          Anexos ultrapassam o limite do Gmail
                        </AlertTitle>
                        <AlertDescription>
                          O total selecionado é de {totalSizeMb.toFixed(1)} MB, acima do limite
                          suportado de {settings.maxAttachmentsMb} MB. Desmarque alguns arquivos
                          para conseguir enviar.
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                </div>
              ) : (
                /* STEP: PREVIEW */
                <div className="space-y-6">
                  <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-lg text-xs space-y-1.5 text-blue-900">
                    <p className="font-semibold text-sm text-blue-950 flex items-center gap-1.5">
                      <Eye className="h-4 w-4 text-blue-700" />
                      Revisão dos Dados Antes do Envio
                    </p>
                    <p>
                      Verifique cuidadosamente os destinatários e o resumo do e-mail. O disparo real
                      ocorrerá imediatamente após clicar em <strong>Enviar e-mail</strong>.
                    </p>
                  </div>

                  {/* Metadados de Envio */}
                  <div className="bg-slate-50 p-4 rounded-lg border space-y-2 text-xs">
                    <div className="grid grid-cols-4 gap-2">
                      <span className="font-semibold text-slate-500">Para:</span>
                      <span className="col-span-3 font-medium text-slate-900">
                        {recipients.join(', ')} {recipientName ? `(${recipientName})` : ''}
                      </span>
                    </div>
                    {ccList.length > 0 && (
                      <div className="grid grid-cols-4 gap-2">
                        <span className="font-semibold text-slate-500">CC:</span>
                        <span className="col-span-3 text-slate-700">{ccList.join(', ')}</span>
                      </div>
                    )}
                    {bccList.length > 0 && (
                      <div className="grid grid-cols-4 gap-2">
                        <span className="font-semibold text-slate-500">CCO:</span>
                        <span className="col-span-3 text-slate-700">{bccList.join(', ')}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-4 gap-2">
                      <span className="font-semibold text-slate-500">Assunto:</span>
                      <span className="col-span-3 font-medium text-slate-900">{subject}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <span className="font-semibold text-slate-500">Remetente:</span>
                      <span className="col-span-3 text-slate-700">
                        {user?.name || 'SOMA Inteligência Imobiliária'} ({user?.email}) via Gmail
                        Pessoal
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      <span className="font-semibold text-slate-500">Anexos:</span>
                      <span className="col-span-3 text-slate-700">
                        {selectedDocs.length > 0
                          ? `${selectedDocs.length} arquivo(s) (${formatSize(totalSizeBytes)})`
                          : 'Sem anexos (apenas apresentação)'}
                      </span>
                    </div>
                  </div>

                  {/* Simulação do E-mail HTML */}
                  <div className="border rounded-xl overflow-hidden shadow-sm bg-white">
                    {/* Header */}
                    <div className="bg-brand-grafite text-white p-5">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-brand-terracota">
                        Terreno Conectado • by SOMA Inteligência Imobiliária
                      </span>
                      <h2 className="text-lg font-bold mt-1 text-white">Apresentação de Terreno</h2>
                    </div>

                    <div className="p-6 space-y-5 text-sm text-slate-800">
                      <p className="text-slate-600">
                        Olá, <strong>{recipientName || 'Prezado(a)'}</strong>,
                      </p>

                      <p className="text-slate-600">
                        Apresentamos a seguir o resumo executivo e os dados consolidados do terreno{' '}
                        <strong>{land?.name}</strong> sob gestão da SOMA Inteligência Imobiliária.
                      </p>

                      {complementaryMessage && (
                        <div className="p-3.5 bg-brand-papel border-l-4 border-brand-terracota rounded text-xs space-y-1">
                          <span className="font-bold text-brand-terracota uppercase tracking-wide text-[10px] block">
                            Mensagem de Acompanhamento
                          </span>
                          <p className="text-slate-700 whitespace-pre-wrap">
                            {complementaryMessage}
                          </p>
                        </div>
                      )}

                      {/* Resumo técnico */}
                      <div className="border border-brand-line rounded-lg overflow-hidden text-xs">
                        <div className="bg-brand-papel p-2.5 font-bold text-brand-terracota border-b border-brand-line uppercase tracking-wider text-[11px]">
                          Resumo Executivo do Terreno
                        </div>
                        <div className="divide-y">
                          <div className="flex p-2.5 bg-white">
                            <span className="w-1/3 text-slate-500 font-medium">Identificação</span>
                            <span className="w-2/3 font-semibold text-slate-900">
                              {land?.name} ({land?.code})
                            </span>
                          </div>
                          {(land?.address || land?.neighborhood) && (
                            <div className="flex p-2.5 bg-slate-50/50">
                              <span className="w-1/3 text-slate-500 font-medium">Endereço</span>
                              <span className="w-2/3 font-semibold text-slate-900">
                                {[land.address, land.address_number, land.neighborhood]
                                  .filter(Boolean)
                                  .join(', ')}
                              </span>
                            </div>
                          )}
                          {(land?.city || land?.state) && (
                            <div className="flex p-2.5 bg-white">
                              <span className="w-1/3 text-slate-500 font-medium">
                                Cidade / Estado
                              </span>
                              <span className="w-2/3 font-semibold text-slate-900">
                                {land.city}
                                {land.city && land.state ? '/' : ''}
                                {land.state}
                              </span>
                            </div>
                          )}
                          <div className="flex p-2.5 bg-slate-50/50">
                            <span className="w-1/3 text-slate-500 font-medium">Metragem Total</span>
                            <span className="w-2/3 font-semibold text-slate-900">
                              {land?.total_area ? formatArea(land.total_area) : 'Não informado'}
                            </span>
                          </div>
                          <div className="flex p-2.5 bg-white">
                            <span className="w-1/3 text-slate-500 font-medium">
                              Valor Total Pretendido
                            </span>
                            <span className="w-2/3 font-semibold text-slate-900">
                              {land?.total_price
                                ? formatCurrency(land.total_price)
                                : 'Não informado'}
                            </span>
                          </div>
                          {land?.sqm_price && land.sqm_price > 0 && (
                            <div className="flex p-2.5 bg-slate-50/50">
                              <span className="w-1/3 text-slate-500 font-medium">Valor do m²</span>
                              <span className="w-2/3 font-semibold text-slate-900">
                                {formatCurrency(land.sqm_price)}/m²
                              </span>
                            </div>
                          )}
                          {land?.product_faixa_display && (
                            <div className="flex p-2.5 bg-white">
                              <span className="w-1/3 text-slate-500 font-medium">
                                Tipo de Produto / Faixa
                              </span>
                              <span className="w-2/3 font-semibold text-slate-900">
                                {land.product_faixa_display}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Lista de anexos reais */}
                      {selectedDocs.length > 0 && (
                        <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-lg text-xs space-y-2">
                          <span className="font-bold text-blue-900 uppercase tracking-wide text-[10px] block">
                            Documentos Anexados ao E-mail ({selectedDocs.length})
                          </span>
                          <ul className="list-disc pl-4 space-y-1 text-blue-900">
                            {selectedDocs.map((d) => (
                              <li key={d.id}>
                                <strong>{d.title || d.file}</strong> ({d.category})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Assinatura */}
                      <div className="pt-3 border-t text-xs text-slate-600">
                        <p className="text-slate-500 mb-1">Atenciosamente,</p>
                        <p className="font-semibold text-slate-900">
                          {user?.name || 'SOMA Inteligência Imobiliária'}
                        </p>
                        <p className="text-slate-600">
                          Terreno Conectado — by SOMA Inteligência Imobiliária
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-50 p-3 border-t text-center text-[10px] text-slate-400">
                      Terreno Conectado — by SOMA Inteligência Imobiliária
                    </div>
                  </div>
                </div>
              )}
            </ScrollArea>

            <DialogFooter className="p-4 border-t bg-slate-50 flex items-center justify-between sm:justify-between">
              {step === 'form' ? (
                <>
                  <Button variant="outline" onClick={() => onOpenChange(false)}>
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    onClick={handleProceedToPreview}
                    disabled={isOverSizeLimit}
                    className="bg-blue-700 hover:bg-blue-800 gap-1.5"
                  >
                    <Eye className="h-4 w-4" />
                    Pré-visualizar E-mail
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setStep('form')}
                    disabled={isSending}
                    className="gap-1.5"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar e editar
                  </Button>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      onClick={() => onOpenChange(false)}
                      disabled={isSending}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      onClick={handleSendEmail}
                      disabled={isSending || !isGmailConnected}
                      className="bg-emerald-700 hover:bg-emerald-800 gap-1.5 text-white"
                    >
                      {isSending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Enviando via Gmail...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          Enviar e-mail
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
