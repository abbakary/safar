'use client'

import { useMemo, useState } from 'react'
import {
  CheckCircle2, Download, Eye, FileSpreadsheet, FileText,
  History, Image as ImageIcon, Plus, RefreshCw, ShieldAlert, Trash2, XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  DocumentPreviewDialog,
  detectFileFormat,
  readUploadedFile,
  triggerAttachmentDownload,
  type UploadedFilePayload,
} from '@/components/school-ops/document-preview'
import { daysUntil, useSchoolOps } from '@/lib/school-ops/store'
import type { AttachmentEntityType, DocumentAttachment, DocumentVerificationStatus } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

const ENTITY_TYPES: AttachmentEntityType[] = [
  'VEHICLE', 'DRIVER', 'MAINTENANCE', 'EXPENSE', 'TRIP', 'STUDENT', 'INCIDENT', 'NOTIFICATION',
]

const FORMATS: DocumentAttachment['fileFormat'][] = ['PDF', 'JPG', 'JPEG', 'PNG', 'DOCX', 'XLSX']

export function DocumentCenterModule() {
  const {
    attachments,
    auditLogs,
    vehicles,
    drivers,
    students,
    repairs,
    expenses,
    trips,
    driverIncidents,
    notificationLogs,
    activeRole,
    canCreateModule,
    canEditModule,
    canDeleteModule,
    hasPermission,
    uploadAttachment,
    replaceAttachment,
    verifyAttachment,
    deleteAttachment,
    logAttachmentDownload,
  } = useSchoolOps()

  const [search, setSearch] = useState('')
  const [entityFilter, setEntityFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')

  const [uploadOpen, setUploadOpen] = useState(false)
  const [uEntityType, setUEntityType] = useState<AttachmentEntityType>('VEHICLE')
  const [uEntityId, setUEntityId] = useState(vehicles[0]?.id ?? 'veh-001')
  const [uCategory, setUCategory] = useState('Insurance')
  const [uFilesText, setUFilesText] = useState('')
  const [uFormat, setUFormat] = useState<DocumentAttachment['fileFormat']>('PDF')
  const [uFileSizeKb, setUFileSizeKb] = useState(480)
  const [uRef, setURef] = useState('')
  const [uIssueDate, setUIssueDate] = useState('2026-12-12')
  const [uExpiry, setUExpiry] = useState('2027-12-31')
  const [uNotes, setUNotes] = useState('')
  const [uUploadedFiles, setUUploadedFiles] = useState<UploadedFilePayload[]>([])

  const [previewDoc, setPreviewDoc] = useState<DocumentAttachment | null>(null)
  const [replaceDoc, setReplaceDoc] = useState<DocumentAttachment | null>(null)
  const [repFileName, setRepFileName] = useState('')
  const [repFormat, setRepFormat] = useState<DocumentAttachment['fileFormat']>('PDF')
  const [repRef, setRepRef] = useState('')
  const [repExpiry, setRepExpiry] = useState('2027-12-31')
  const [repFileMeta, setRepFileMeta] = useState<UploadedFilePayload | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DocumentAttachment | null>(null)

  const canUpload = canCreateModule('Documents')
  const canEditDoc = canEditModule('Documents')
  const canDeleteDoc = canDeleteModule('Documents')
  const canVerify = hasPermission('docs.verify')

  const filteredDocs = useMemo(() => {
    return attachments.filter((doc) => {
      if (entityFilter !== 'ALL' && doc.entityType !== entityFilter) return false
      if (statusFilter === 'EXPIRING') {
        const d = daysUntil(doc.expiryDate)
        if (d === null || d > 30) return false
      } else if (statusFilter !== 'ALL' && doc.verificationStatus !== statusFilter) {
        return false
      }
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return `${doc.fileName} ${doc.entityLabel} ${doc.category} ${doc.referenceNumber}`.toLowerCase().includes(q)
    })
  }, [attachments, entityFilter, statusFilter, search])

  const entityOptions = useMemo(() => {
    if (uEntityType === 'VEHICLE') return vehicles.map((v) => ({ id: v.id, label: `Bus ${v.registrationNumber} (${v.fleetNumber})` }))
    if (uEntityType === 'DRIVER') return drivers.map((d) => ({ id: d.id, label: `Driver ${d.staffNumber} · ${d.fullName}` }))
    if (uEntityType === 'STUDENT') return students.map((s) => ({ id: s.id, label: `${s.fullName} (${s.admissionNumber})` }))
    if (uEntityType === 'MAINTENANCE') {
      return repairs.map((r) => {
        const bus = vehicles.find((v) => v.id === r.vehicleId)
        return { id: r.id, label: `${r.jobCode} · ${bus?.registrationNumber ?? r.vehicleId} (${r.status})` }
      })
    }
    if (uEntityType === 'EXPENSE') {
      return expenses.map((e) => {
        const bus = vehicles.find((v) => v.id === e.vehicleId)
        return { id: e.id, label: `${e.reference} · ${e.category} (${bus?.registrationNumber ?? e.vehicleId})` }
      })
    }
    if (uEntityType === 'TRIP') {
      return trips.map((t) => ({ id: t.id, label: `${t.name} (${t.date} · ${t.routeCode})` }))
    }
    if (uEntityType === 'INCIDENT') {
      return driverIncidents.map((inc) => {
        const drv = drivers.find((d) => d.id === inc.driverId)
        return { id: inc.id, label: `${inc.type} · ${drv?.fullName ?? inc.driverId} (${inc.date})` }
      })
    }
    if (uEntityType === 'NOTIFICATION') {
      return notificationLogs.map((n) => ({ id: n.id, label: `${n.eventTitle} · ${n.recipientName}` }))
    }
    return []
  }, [uEntityType, vehicles, drivers, students, repairs, expenses, trips, driverIncidents, notificationLogs])

  const effectiveEntityId = entityOptions.some((o) => o.id === uEntityId)
    ? uEntityId
    : (entityOptions[0]?.id ?? '')

  const handleUpload = () => {
    const fileNames = uFilesText.split(',').map((f) => f.trim()).filter(Boolean)
    if (fileNames.length === 0 || !uRef.trim()) {
      toast.error('Select or enter at least one file name and a reference number.')
      return
    }
    if (!effectiveEntityId) {
      toast.error('Select a valid linked record before uploading.')
      return
    }
    const label = entityOptions.find((o) => o.id === effectiveEntityId)?.label ?? effectiveEntityId
    fileNames.forEach((fileName, idx) => {
      const matched =
        uUploadedFiles.find((f) => f.fileName === fileName) ??
        (uUploadedFiles.length === fileNames.length ? uUploadedFiles[idx] : undefined)
      uploadAttachment({
        entityType: uEntityType,
        entityId: effectiveEntityId,
        entityLabel: label,
        title: fileName,
        category: uCategory,
        fileName,
        fileFormat: matched?.fileFormat ?? detectFileFormat(fileName) ?? uFormat,
        fileSizeKb: matched?.fileSizeKb ?? uFileSizeKb,
        mimeType: matched?.mimeType,
        dataUrl: matched?.dataUrl,
        referenceNumber: uRef.trim(),
        issueDate: uIssueDate || '2026-12-12',
        expiryDate: uExpiry || undefined,
        uploadedBy: activeRole,
        notes: uNotes.trim() || undefined,
      })
    })
    setUploadOpen(false)
    setUFilesText('')
    setUUploadedFiles([])
    setURef('')
    setUNotes('')
    toast.success(`Uploaded ${fileNames.length} file(s) as Pending Verification.`)
  }

  const handleReplace = () => {
    if (!replaceDoc || !repFileName.trim() || !repRef.trim()) {
      toast.error('Enter replacement file name and reference number.')
      return
    }
    replaceAttachment(
      replaceDoc.id,
      repFileName.trim(),
      repFileMeta?.fileFormat ?? repFormat,
      repRef.trim(),
      repExpiry,
      repFileMeta
        ? {
            fileSizeKb: repFileMeta.fileSizeKb,
            mimeType: repFileMeta.mimeType,
            dataUrl: repFileMeta.dataUrl,
          }
        : undefined,
    )
    setReplaceDoc(null)
    setRepFileName('')
    setRepFileMeta(null)
    setRepRef('')
    toast.success('Document replaced. Previous version marked Superseded.')
  }

  const handleDownload = (doc: DocumentAttachment) => {
    logAttachmentDownload(doc.id)
    triggerAttachmentDownload(doc)
    toast.success(`Secure download logged for ${doc.fileName}.`)
  }

  const renderIcon = (fmt: DocumentAttachment['fileFormat']) => {
    if (fmt === 'JPG' || fmt === 'JPEG' || fmt === 'PNG') return <ImageIcon className="h-4 w-4 text-[#176f5f]" />
    if (fmt === 'XLSX') return <FileSpreadsheet className="h-4 w-4 text-[#176f5f]" />
    return <FileText className="h-4 w-4 text-[#176f5f]" />
  }

  const pillTone = (st: DocumentVerificationStatus) =>
    st === 'Verified' ? 'status-positive' : st === 'Expired' || st === 'Rejected' ? 'status-negative' : st === 'Pending Verification' ? 'status-warning' : 'status-neutral'

  return (
    <div className="space-y-4">
      <div className="welcome-row module-welcome">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" />DOCUMENT MANAGEMENT &amp; AUDIT TRAILS</div>
          <h1>Documents &amp; evidence vault</h1>
          <p className="welcome-subtitle">
            Central attachment vault across buses, drivers, maintenance, expenses, trips and students with version history and verification controls.
          </p>
        </div>
        <div className="welcome-actions">
          {canUpload && (
            <Button className="primary-action" onClick={() => setUploadOpen(true)}>
              <Plus data-icon="inline-start" /> Upload attachments
            </Button>
          )}
        </div>
      </div>

      <div className="module-summary-grid">
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Stored documents</span>
            <strong>{attachments.length}</strong>
            <span className="summary-foot"><FileText /> Across {ENTITY_TYPES.length} system entity types</span>
          </CardContent>
        </Card>
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Pending verification / expired</span>
            <strong>{attachments.filter((a) => a.verificationStatus === 'Pending Verification' || a.verificationStatus === 'Expired').length}</strong>
            <span className="summary-foot warning-text"><ShieldAlert /> Authorised verification required</span>
          </CardContent>
        </Card>
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Audit trail entries</span>
            <strong>{auditLogs.length}</strong>
            <span className="summary-foot"><History /> Uploads, downloads, replacements &amp; approvals</span>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="vault">
        <TabsList className="flex h-auto w-fit gap-1 rounded-xl border border-[#e6ece8] bg-white p-1.5">
          <TabsTrigger value="vault" className="rounded-lg px-3 py-1.5 text-[12px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">Document Vault ({filteredDocs.length})</TabsTrigger>
          <TabsTrigger value="audit" className="rounded-lg px-3 py-1.5 text-[12px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">Audit Trail ({auditLogs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="vault" className="mt-3">
          <Card className="records-card">
            <CardHeader className="records-header">
              <div>
                <CardTitle>Attachment records</CardTitle>
                <p>Supports PDF, JPG, JPEG, PNG, DOCX and XLSX with school-level access restrictions.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Search title, ref, bus…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 w-[180px] text-[12px]"
                />
                <Select value={entityFilter} onValueChange={(v) => setEntityFilter(v ?? 'ALL')}>
                  <SelectTrigger className="h-8 w-[140px] text-[12px]">
                    <SelectValue>{(val: string | null) => (val === 'ALL' ? 'All modules' : val ?? 'All modules')}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All modules</SelectItem>
                    {ENTITY_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'ALL')}>
                  <SelectTrigger className="h-8 w-[165px] text-[12px]">
                    <SelectValue>
                      {(val: string | null) =>
                        val === 'ALL' ? 'All statuses' : val === 'EXPIRING' ? 'Expiring within 30d' : val ?? 'All statuses'
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All statuses</SelectItem>
                    <SelectItem value="Pending Verification">Pending Verification</SelectItem>
                    <SelectItem value="Verified">Verified</SelectItem>
                    <SelectItem value="Expired">Expired</SelectItem>
                    <SelectItem value="EXPIRING">Expiring within 30d</SelectItem>
                    <SelectItem value="Superseded">Superseded</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>

            <CardContent className="space-y-2.5">
              {filteredDocs.length === 0 && (
                <div className="rounded-xl border border-dashed border-[#dce5df] bg-[#f8faf8] py-8 text-center text-[13px] text-[#76857f]">
                  No documents match the current search or filters.
                </div>
              )}
              {filteredDocs.map((doc) => {
                const dLeft = daysUntil(doc.expiryDate)
                return (
                  <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6ece8] bg-white p-3.5">
                    <div className="flex items-start gap-3">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e8f3ee]">
                        {renderIcon(doc.fileFormat)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="text-left text-[12px] font-bold text-[#19332e] hover:text-[#176f5f] hover:underline"
                          >
                            {doc.fileName}
                          </button>
                          <Badge variant="secondary" className="text-[11px]">v{doc.version}</Badge>
                          <Badge variant="outline" className="text-[11px]">{doc.entityType}</Badge>
                          {doc.dataUrl && <Badge variant="secondary" className="bg-[#e8f3ee] text-[11px] text-[#176f5f]">Uploaded file</Badge>}
                        </div>
                        <div className="mt-0.5 text-[12px] text-[#52645e]">
                          {doc.entityLabel} · {doc.category} · Ref <span className="font-mono">{doc.referenceNumber}</span> · Uploaded {doc.uploadedAt} by {doc.uploadedBy}
                        </div>
                        {doc.expiryDate && (
                          <div className="mt-0.5 text-[11.5px] text-[#76857f]">
                            Expires: <strong>{doc.expiryDate}</strong>
                            {dLeft !== null && (
                              <span className={cn('ml-2 font-semibold', dLeft < 0 ? 'text-[#bd5c4d]' : dLeft <= 30 ? 'text-[#a85e3d]' : 'text-[#176f5f]')}>
                                ({dLeft < 0 ? `Expired ${Math.abs(dLeft)}d ago` : `${dLeft}d remaining`})
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={cn('status-pill', pillTone(doc.verificationStatus))}>
                        <i />{doc.verificationStatus}
                      </span>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px]" onClick={() => setPreviewDoc(doc)}>
                        <Eye className="mr-1 h-3 w-3" /> Preview
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px]" onClick={() => handleDownload(doc)}>
                        <Download className="mr-1 h-3 w-3" /> Download
                      </Button>
                      {(canEditDoc || canUpload) && doc.verificationStatus !== 'Superseded' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11.5px]"
                          onClick={() => {
                            setReplaceDoc(doc)
                            setRepFormat(doc.fileFormat)
                            setRepRef(doc.referenceNumber)
                            setRepExpiry(doc.expiryDate ?? '2027-12-31')
                          }}
                        >
                          <RefreshCw className="mr-1 h-3 w-3" /> Replace
                        </Button>
                      )}
                      {canVerify && doc.verificationStatus === 'Pending Verification' && (
                        <>
                          <Button size="sm" className="primary-action h-7 px-2 text-[11.5px]" onClick={() => { verifyAttachment(doc.id, 'Verified'); toast.success('Document verified.') }}>
                            <CheckCircle2 className="mr-1 h-3 w-3" /> Verify
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px] text-[#bd5c4d]" onClick={() => { verifyAttachment(doc.id, 'Rejected'); toast.info('Document rejected.') }}>
                            <XCircle className="mr-1 h-3 w-3" /> Reject
                          </Button>
                        </>
                      )}
                      {canDeleteDoc && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11.5px] text-[#bd5c4d] hover:text-[#bd5c4d]"
                          onClick={() => setDeleteTarget(doc)}
                        >
                          <Trash2 className="mr-1 h-3 w-3" /> Delete
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-3">
          <Card className="records-card">
            <CardHeader>
              <CardTitle className="text-[14px]">System-wide audit trail</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {auditLogs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#e6ece8] px-3 py-2 text-[12px]">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-[11px]">{log.module}</Badge>
                      <strong className="font-mono text-[#19332e]">{log.action}</strong>
                    </div>
                    <p className="mt-0.5 text-[#52645e]">{log.details}</p>
                  </div>
                  <div className="text-right text-[11.5px] text-[#8a9690]">
                    <div>{log.actorName} ({log.actorRole})</div>
                    <div>{log.timestamp}</div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Upload Attachment Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Upload record attachments</DialogTitle>
            <DialogDescription>
              Multiple comma-separated filenames can be uploaded at once. Uploaded files require staff verification before compliance clearance.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Module / entity type</label>
              <Select
                value={uEntityType}
                onValueChange={(v) => {
                  const next = (v ?? 'VEHICLE') as AttachmentEntityType
                  setUEntityType(next)
                  if (next === 'VEHICLE' && vehicles[0]) setUEntityId(vehicles[0].id)
                  else if (next === 'DRIVER' && drivers[0]) setUEntityId(drivers[0].id)
                  else if (next === 'STUDENT' && students[0]) setUEntityId(students[0].id)
                  else if (next === 'MAINTENANCE' && repairs[0]) setUEntityId(repairs[0].id)
                  else if (next === 'EXPENSE' && expenses[0]) setUEntityId(expenses[0].id)
                  else if (next === 'TRIP' && trips[0]) setUEntityId(trips[0].id)
                  else if (next === 'INCIDENT' && driverIncidents[0]) setUEntityId(driverIncidents[0].id)
                  else if (next === 'NOTIFICATION' && notificationLogs[0]) setUEntityId(notificationLogs[0].id)
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ENTITY_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Linked record</label>
              <Select value={effectiveEntityId} onValueChange={(v) => setUEntityId(v ?? effectiveEntityId)}>
                <SelectTrigger>
                  <SelectValue>{(val: string | null) => entityOptions.find((o) => o.id === val)?.label ?? 'Select record'}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {entityOptions.map((o) => <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Document category</label>
              <Input value={uCategory} onChange={(e) => setUCategory(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>File format</label>
              <Select value={uFormat} onValueChange={(v) => setUFormat((v ?? 'PDF') as DocumentAttachment['fileFormat'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FORMATS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Reference number <span>*</span></label>
              <Input placeholder="e.g. DOC-2026-881" value={uRef} onChange={(e) => setURef(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Issue date</label>
              <Input type="date" value={uIssueDate} onChange={(e) => setUIssueDate(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Expiry date (optional)</label>
              <Input type="date" value={uExpiry} onChange={(e) => setUExpiry(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Select files (multiple supported)</label>
              <Input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"
                onChange={async (e) => {
                  const files = Array.from(e.target.files ?? [])
                  if (files.length > 0) {
                    setUFilesText(files.map((f) => f.name).join(', '))
                    setUFormat(detectFileFormat(files[0].name, files[0].type))
                    setUFileSizeKb(Math.max(1, Math.round(files[0].size / 1024)))
                    try {
                      const payloads = await Promise.all(files.map((f) => readUploadedFile(f)))
                      setUUploadedFiles(payloads)
                    } catch {
                      toast.error('Could not read selected file contents.')
                    }
                  }
                }}
              />
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>File name(s) (comma-separated for multiple) <span>*</span></label>
              <Input placeholder="Insurance_2027.pdf, Receipt_2027.jpg" value={uFilesText} onChange={(e) => setUFilesText(e.target.value)} />
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Compliance / verification notes</label>
              <Input placeholder="Optional remarks for reviewers" value={uNotes} onChange={(e) => setUNotes(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleUpload}>Upload file(s)</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Replace Version Dialog */}
      <Dialog
        open={Boolean(replaceDoc)}
        onOpenChange={(o) => {
          if (!o) {
            setReplaceDoc(null)
            setRepFileMeta(null)
          }
        }}
      >
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Replace document (new version)</DialogTitle>
            <DialogDescription>
              Replacing {replaceDoc?.fileName} marks v{replaceDoc?.version} as Superseded and creates v{(replaceDoc?.version ?? 1) + 1} as Pending Verification.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Upload replacement file</label>
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (f) {
                    setRepFileName(f.name)
                    setRepFormat(detectFileFormat(f.name, f.type))
                    try {
                      const payload = await readUploadedFile(f)
                      setRepFileMeta(payload)
                    } catch {
                      toast.error('Could not read replacement file.')
                    }
                  }
                }}
              />
            </div>
            <div className="record-form-field">
              <label>File format</label>
              <Select value={repFormat} onValueChange={(v) => setRepFormat((v ?? 'PDF') as DocumentAttachment['fileFormat'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FORMATS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>New file name <span>*</span></label>
              <Input placeholder="Updated_Certificate_2027.pdf" value={repFileName} onChange={(e) => setRepFileName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>New reference number <span>*</span></label>
              <Input value={repRef} onChange={(e) => setRepRef(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>New expiry date</label>
              <Input type="date" value={repExpiry} onChange={(e) => setRepExpiry(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReplaceDoc(null)}>Cancel</Button>
            <Button className="primary-action" onClick={handleReplace}>Save new version</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <DocumentPreviewDialog
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownload={handleDownload}
      />

      {/* Delete Attachment Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Delete document {deleteTarget?.fileName}?</DialogTitle>
            <DialogDescription>
              This removes the attachment ({deleteTarget?.referenceNumber}) from the vault and logs the deletion in the audit trail.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!deleteTarget) return
                const name = deleteTarget.fileName
                deleteAttachment(deleteTarget.id)
                setDeleteTarget(null)
                toast.success(`Deleted ${name}.`)
              }}
            >
              Delete document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
