import React, { useState, useRef, useEffect, useMemo } from 'react'
import {
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  RefreshCw,
  Building2,
  Mail,
  User,
  Phone,
  FileText,
  AlertCircle,
  Layers,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import { parseSpreadsheetFile } from '@/services/salesTableImportService'
import {
  type PartnerColumnMapping,
  type PartnerFilePreview,
  type PartnerParsedRow,
  detectPartnerHeaderRow,
  guessPartnerColumnMapping,
  buildPartnerPreview,
  isEmailValid,
} from '@/services/partnerImportParser'
import { usersAdminService, type PartnerImportResult } from '@/services/usersService'

interface PartnerImportModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (result: PartnerImportResult) => void
}

export function PartnerImportModal({ isOpen, onClose, onSuccess }: PartnerImportModalProps) {
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [loadingFile, setLoadingFile] = useState(false)
  const [rawGrid, setRawGrid] = useState<string[][]>([])
  const [headerRowIdx, setHeaderRowIdx] = useState(0)
  const [mapping, setMapping] = useState<PartnerColumnMapping>({
    name: -1,
    email: -1,
    phone: -1,
    company: -1,
    creci: -1,
  })
  const [existingDbEmails, setExistingDbEmails] = useState<Set<string>>(new Set())
  const [editableRows, setEditableRows] = useState<PartnerParsedRow[]>([])
  const [importing, setImporting] = useState(false)
  const [importSummary, setImportSummary] = useState<PartnerImportResult | null>(null)

  // Carregar e-mails já existentes no banco quando abrir o modal
  useEffect(() => {
    if (isOpen) {
      usersAdminService
        .getExistingEmails()
        .then(setExistingDbEmails)
        .catch(() => {})
      setImportSummary(null)
    }
  }, [isOpen])

  const handleReset = () => {
    setFile(null)
    setRawGrid([])
    setHeaderRowIdx(0)
    setMapping({ name: -1, email: -1, phone: -1, company: -1, creci: -1 })
    setEditableRows([])
    setImportSummary(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleClose = () => {
    handleReset()
    onClose()
  }

  const handleFileChange = async (selectedFile: File) => {
    if (!selectedFile) return
    const isCsv = /\.csv$/i.test(selectedFile.name)
    const isXlsx = /\.xlsx$/i.test(selectedFile.name)
    if (!isCsv && !isXlsx) {
      toast({
        variant: 'destructive',
        title: 'Formato não suportado',
        description: 'Envie um arquivo no formato Excel (.xlsx) ou CSV.',
      })
      return
    }

    setFile(selectedFile)
    setLoadingFile(true)
    try {
      const parsed = await parseSpreadsheetFile(selectedFile)
      if (parsed.rows.length === 0) {
        throw new Error('A planilha está vazia ou não pôde ser lida.')
      }
      setRawGrid(parsed.rows)

      const detectedHeader = detectPartnerHeaderRow(parsed.rows)
      setHeaderRowIdx(detectedHeader)

      const headerLine = parsed.rows[detectedHeader] || []
      const guessed = guessPartnerColumnMapping(headerLine)
      setMapping(guessed)

      const preview = buildPartnerPreview(parsed.rows, detectedHeader, guessed, existingDbEmails)
      setEditableRows(preview.dataRows)

      toast({
        title: 'Planilha processada',
        description: `Cabeçalho detectado na linha ${detectedHeader + 1}. Mapeamento de colunas sugerido automaticamente.`,
      })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Erro ao processar arquivo',
        description: err instanceof Error ? err.message : 'Falha ao ler planilha.',
      })
      handleReset()
    } finally {
      setLoadingFile(false)
    }
  }

  // Recalcular quando mapeamento ou headerRowIdx mudar
  const previewData: PartnerFilePreview | null = useMemo(() => {
    if (rawGrid.length === 0) return null
    return buildPartnerPreview(rawGrid, headerRowIdx, mapping, existingDbEmails)
  }, [rawGrid, headerRowIdx, mapping, existingDbEmails])

  // Manter editableRows em sincronia com previewData se não tiverem sido editadas manualmente
  useEffect(() => {
    if (previewData) {
      setEditableRows(previewData.dataRows)
    }
  }, [previewData])

  const handleUpdateRowCell = (rowIndex: number, field: keyof PartnerParsedRow, value: string) => {
    setEditableRows((prev) => {
      const copy = [...prev]
      const target = { ...copy[rowIndex], [field]: value }
      if (field === 'email') {
        target.isEmailValid = isEmailValid(value)
        target.isAlreadyInDb = existingDbEmails.has(value.trim().toLowerCase())
      }
      copy[rowIndex] = target
      return copy
    })
  }

  // Totais atualizados considerando as edições do usuário
  const stats = useMemo(() => {
    let valid = 0
    let pending = 0
    let alreadyInDb = 0
    let duplicates = 0

    const seenEmails = new Set<string>()

    editableRows.forEach((r) => {
      const email = r.email.trim().toLowerCase()
      const emailValid = isEmailValid(email)
      const hasName = Boolean(r.name.trim())

      if (!emailValid || !hasName) {
        pending++
      } else if (seenEmails.has(email)) {
        duplicates++
      } else if (r.isAlreadyInDb || existingDbEmails.has(email)) {
        alreadyInDb++
        seenEmails.add(email)
      } else {
        valid++
        seenEmails.add(email)
      }
    })

    return {
      total: editableRows.length,
      valid,
      pending,
      alreadyInDb,
      duplicates,
      discardedEmpty: previewData?.discardedEmpty || 0,
      discardedDuplicates: (previewData?.discardedDuplicates || 0) + duplicates,
    }
  }, [editableRows, existingDbEmails, previewData])

  const handleConfirmImport = async () => {
    // Filtrar apenas linhas com nome e e-mail válido que NÃO existam no banco
    const readyToImport: PartnerParsedRow[] = []
    const seen = new Set<string>()

    editableRows.forEach((r) => {
      const email = r.email.trim().toLowerCase()
      if (!isEmailValid(email) || !r.name.trim()) return
      if (seen.has(email)) return
      seen.add(email)
      if (existingDbEmails.has(email) || r.isAlreadyInDb) return
      readyToImport.push(r)
    })

    if (readyToImport.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Nenhum parceiro novo para importar',
        description:
          'Todos os parceiros válidos já estão cadastrados ou as linhas possuem dados pendentes.',
      })
      return
    }

    setImporting(true)
    try {
      const payload = readyToImport.map((r) => ({
        name: r.name.trim(),
        email: r.email.trim().toLowerCase(),
        phone: r.phone.trim(),
        company: r.company.trim(),
        creci: r.creci.trim(),
        partner_type: r.creci
          ? 'Corretor Parceiro'
          : r.company
            ? 'Imobiliária Parceira'
            : 'Corretor Parceiro',
      }))

      const res = await usersAdminService.importPartners(payload)
      setImportSummary(res)
      toast({
        title: 'Importação concluída',
        description: `${res.created} cadastrados, ${res.skipped + stats.alreadyInDb} pulados, ${res.errors} erros.`,
      })
      onSuccess(res)
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Falha na importação',
        description: err instanceof Error ? err.message : 'Erro ao importar parceiros.',
      })
    } finally {
      setImporting(false)
    }
  }

  const headerOptions = useMemo(() => {
    if (!previewData?.headers) return []
    return previewData.headers.map((h, i) => ({
      index: i,
      label: h ? `Col ${i + 1}: ${h}` : `Col ${i + 1} (vazia)`,
    }))
  }, [previewData?.headers])

  return (
    <Dialog open={isOpen} onOpenChange={(open) => (!open ? handleClose() : null)}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-5 pb-3 border-b border-slate-200 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-100">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Importar Parceiros via Planilha
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Cadastre parceiros em lote com login e perfil de parceiro a partir de Excel ou CSV.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-5 overflow-y-auto flex-1 space-y-5 text-xs">
          {/* Se exibindo resumo pós-importação */}
          {importSummary ? (
            <div className="space-y-4 py-4">
              <div className="p-5 rounded-xl border border-emerald-200 bg-emerald-50/60 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Importação Concluída com Sucesso
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  Os parceiros foram processados e vinculados à rede com acesso ao CRM.
                </p>
              </div>

              {/* Cards de Resumo: X cadastrados, Y pulados, Z com erro */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50 text-center">
                  <div className="text-2xl font-bold text-emerald-700">{importSummary.created}</div>
                  <div className="text-xs font-medium text-emerald-900 mt-0.5">Cadastrados</div>
                  <div className="text-[10px] text-emerald-700">Novos usuários criados</div>
                </div>
                <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50 text-center">
                  <div className="text-2xl font-bold text-amber-700">{importSummary.skipped}</div>
                  <div className="text-xs font-medium text-amber-900 mt-0.5">Pulados</div>
                  <div className="text-[10px] text-amber-700">Já existiam no sistema</div>
                </div>
                <div className="p-3.5 rounded-lg border border-rose-200 bg-rose-50 text-center">
                  <div className="text-2xl font-bold text-rose-700">{importSummary.errors}</div>
                  <div className="text-xs font-medium text-rose-900 mt-0.5">Com Erro</div>
                  <div className="text-[10px] text-rose-700">E-mail inválido ou falha</div>
                </div>
              </div>

              {/* Detalhamento */}
              {importSummary.details.length > 0 && (
                <div className="space-y-1.5 border border-slate-200 rounded-lg overflow-hidden">
                  <div className="bg-slate-100 px-3 py-2 font-semibold text-slate-700 text-xs">
                    Detalhes dos registros processados ({importSummary.details.length})
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                    {importSummary.details.map((d, i) => (
                      <div
                        key={i}
                        className="px-3 py-1.5 flex items-center justify-between text-[11px]"
                      >
                        <div className="flex items-center gap-2 truncate">
                          {d.status === 'created' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                          {d.status === 'skipped' && (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          )}
                          {d.status === 'error' && (
                            <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          )}
                          <span className="font-medium text-slate-800 truncate">{d.name}</span>
                          <span className="text-slate-400">({d.email})</span>
                        </div>
                        <div className="text-slate-500 shrink-0">
                          {d.status === 'created' && (
                            <span className="text-emerald-700 font-medium">Cadastrado</span>
                          )}
                          {d.status === 'skipped' && (
                            <span className="text-amber-700 font-medium">
                              {d.message || 'Já existia'}
                            </span>
                          )}
                          {d.status === 'error' && (
                            <span className="text-rose-700 font-medium">{d.message || 'Erro'}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Passo 1: Upload ou arquivo carregado */}
              {!file ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-xl p-8 text-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-indigo-50/30 space-y-3"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleFileChange(f)
                    }}
                  />
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto shadow-2xs">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Clique para escolher a planilha ou arraste o arquivo aqui
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Suporte a Excel (.xlsx) e CSV com colunas de Nome, E-mail, Telefone, Empresa e
                      CRECI
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-slate-400">
                    <Badge variant="outline" className="font-normal text-[10px]">
                      Excel (.xlsx)
                    </Badge>
                    <Badge variant="outline" className="font-normal text-[10px]">
                      CSV (.csv)
                    </Badge>
                    <Badge variant="outline" className="font-normal text-[10px]">
                      Detecção automática de cabeçalho
                    </Badge>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="flex items-center gap-2.5 truncate">
                    <FileSpreadsheet className="w-5 h-5 text-indigo-600 shrink-0" />
                    <div className="truncate">
                      <div className="font-semibold text-slate-800 truncate">{file.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {(file.size / 1024).toFixed(1)} KB • {rawGrid.length} linhas lidas
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                    className="text-xs text-slate-500 hover:text-rose-600"
                  >
                    Trocar planilha
                  </Button>
                </div>
              )}

              {/* Passo 2: Mapeamento de Colunas e Cabeçalho */}
              {rawGrid.length > 0 && (
                <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-indigo-600" />
                        Mapeamento de Colunas
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Confirme ou ajuste a linha de cabeçalho e a coluna correspondente a cada
                        dado.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-slate-600 whitespace-nowrap">
                        Linha de Cabeçalho:
                      </Label>
                      <Select
                        value={String(headerRowIdx)}
                        onValueChange={(val) => setHeaderRowIdx(Number(val))}
                      >
                        <SelectTrigger className="h-8 w-28 text-xs bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {rawGrid.slice(0, 10).map((_, i) => (
                            <SelectItem key={i} value={String(i)}>
                              Linha {i + 1}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-1">
                    <div>
                      <Label className="text-[11px] text-slate-700 flex items-center gap-1 mb-1 font-medium">
                        <User className="w-3 h-3 text-indigo-600" />
                        Nome *
                      </Label>
                      <Select
                        value={String(mapping.name)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, name: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-slate-700 flex items-center gap-1 mb-1 font-medium">
                        <Mail className="w-3 h-3 text-indigo-600" />
                        E-mail *
                      </Label>
                      <Select
                        value={String(mapping.email)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, email: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-slate-700 flex items-center gap-1 mb-1 font-medium">
                        <Phone className="w-3 h-3 text-indigo-600" />
                        Telefone
                      </Label>
                      <Select
                        value={String(mapping.phone)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, phone: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-slate-700 flex items-center gap-1 mb-1 font-medium">
                        <Building2 className="w-3 h-3 text-indigo-600" />
                        Empresa / Imob.
                      </Label>
                      <Select
                        value={String(mapping.company)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, company: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] text-slate-700 flex items-center gap-1 mb-1 font-medium">
                        <FileText className="w-3 h-3 text-indigo-600" />
                        CRECI
                      </Label>
                      <Select
                        value={String(mapping.creci)}
                        onValueChange={(v) => setMapping((m) => ({ ...m, creci: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs bg-white">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="-1">Não mapear</SelectItem>
                          {headerOptions.map((opt) => (
                            <SelectItem key={opt.index} value={String(opt.index)}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {/* Indicadores de status da prévia */}
              {rawGrid.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Badge
                    variant="outline"
                    className="bg-emerald-50 text-emerald-800 border-emerald-200"
                  >
                    <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                    {stats.valid} prontos p/ cadastrar
                  </Badge>

                  {stats.alreadyInDb > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-amber-50 text-amber-800 border-amber-200"
                    >
                      <AlertTriangle className="w-3 h-3 mr-1 text-amber-600" />
                      {stats.alreadyInDb} já no banco (serão pulados)
                    </Badge>
                  )}

                  {stats.pending > 0 && (
                    <Badge variant="outline" className="bg-rose-50 text-rose-800 border-rose-200">
                      <AlertCircle className="w-3 h-3 mr-1 text-rose-600" />
                      {stats.pending} com e-mail/nome pendente
                    </Badge>
                  )}

                  {stats.discardedDuplicates > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-slate-100 text-slate-700 border-slate-200"
                    >
                      {stats.discardedDuplicates} duplicadas no arquivo (descartadas)
                    </Badge>
                  )}

                  {stats.discardedEmpty > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-slate-100 text-slate-700 border-slate-200"
                    >
                      {stats.discardedEmpty} linhas vazias descartadas
                    </Badge>
                  )}
                </div>
              )}

              {/* Tabela de Prévia Editável */}
              {editableRows.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                  <div className="bg-slate-100 px-3.5 py-2 font-bold text-slate-700 text-xs flex items-center justify-between">
                    <span>
                      Prévia dos Dados ({editableRows.length} linhas) — Edite diretamente nas
                      células se necessário
                    </span>
                    <span className="text-[11px] font-normal text-slate-500">
                      Linhas destacadas em vermelho têm e-mail ausente ou inválido
                    </span>
                  </div>

                  <div className="max-h-64 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200 z-10">
                        <tr>
                          <th className="py-2 px-2.5 w-12 text-center text-slate-400">#</th>
                          <th className="py-2 px-2.5">Nome *</th>
                          <th className="py-2 px-2.5">E-mail *</th>
                          <th className="py-2 px-2.5">Telefone</th>
                          <th className="py-2 px-2.5">Empresa</th>
                          <th className="py-2 px-2.5 w-24">CRECI</th>
                          <th className="py-2 px-2.5 w-32 text-center">Situação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {editableRows.map((row, idx) => {
                          const isInvalid = !row.isEmailValid || !row.name.trim()
                          const isAlready =
                            row.isAlreadyInDb ||
                            existingDbEmails.has(row.email.trim().toLowerCase())

                          let rowClass = 'hover:bg-slate-50/70'
                          if (isInvalid) rowClass = 'bg-rose-50/50 hover:bg-rose-50/80'
                          else if (isAlready) rowClass = 'bg-amber-50/40 hover:bg-amber-50/70'

                          return (
                            <tr key={idx} className={rowClass}>
                              <td className="py-1 px-2.5 text-center text-slate-400 font-mono text-[10px]">
                                {row.rowNumber}
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={row.name}
                                  onChange={(e) => handleUpdateRowCell(idx, 'name', e.target.value)}
                                  className="h-7 text-xs bg-white/80"
                                  placeholder="Nome obrigatório"
                                />
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={row.email}
                                  onChange={(e) =>
                                    handleUpdateRowCell(idx, 'email', e.target.value)
                                  }
                                  className={`h-7 text-xs ${
                                    !row.isEmailValid
                                      ? 'border-rose-400 bg-rose-50/60 focus-visible:ring-rose-400'
                                      : 'bg-white/80'
                                  }`}
                                  placeholder="email@exemplo.com"
                                />
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={row.phone}
                                  onChange={(e) =>
                                    handleUpdateRowCell(idx, 'phone', e.target.value)
                                  }
                                  className="h-7 text-xs bg-white/80"
                                  placeholder="(00) 00000-0000"
                                />
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={row.company}
                                  onChange={(e) =>
                                    handleUpdateRowCell(idx, 'company', e.target.value)
                                  }
                                  className="h-7 text-xs bg-white/80"
                                  placeholder="Imobiliária / Empresa"
                                />
                              </td>
                              <td className="py-1 px-1.5">
                                <Input
                                  value={row.creci}
                                  onChange={(e) =>
                                    handleUpdateRowCell(idx, 'creci', e.target.value)
                                  }
                                  className="h-7 text-xs bg-white/80"
                                  placeholder="CRECI"
                                />
                              </td>
                              <td className="py-1 px-2 text-center whitespace-nowrap">
                                {isInvalid ? (
                                  <span className="inline-flex items-center text-[10px] text-rose-700 bg-rose-100/70 px-2 py-0.5 rounded-full font-medium">
                                    <XCircle className="w-3 h-3 mr-1" /> Pendente
                                  </span>
                                ) : isAlready ? (
                                  <span className="inline-flex items-center text-[10px] text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded-full font-medium">
                                    <AlertTriangle className="w-3 h-3 mr-1" /> Já existe
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center text-[10px] text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full font-medium">
                                    <CheckCircle2 className="w-3 h-3 mr-1" /> Válido
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="p-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between sm:justify-between">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={importing}>
            {importSummary ? 'Fechar' : 'Cancelar'}
          </Button>

          {!importSummary && (
            <div className="flex items-center gap-2">
              <Button
                onClick={handleConfirmImport}
                disabled={importing || stats.valid === 0 || loadingFile}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-9 gap-1.5 shadow-xs"
              >
                {importing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Importando...
                  </>
                ) : (
                  <>
                    <span>Confirmar Cadastro ({stats.valid})</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
