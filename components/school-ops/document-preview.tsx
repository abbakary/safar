'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2, ChevronLeft, ChevronRight, Download, FileSpreadsheet, FileText,
  Image as ImageIcon, Loader2, ShieldAlert, ZoomIn, ZoomOut,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { DocumentAttachment } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

export interface UploadedFilePayload {
  fileName: string
  fileFormat: DocumentAttachment['fileFormat']
  fileSizeKb: number
  mimeType: string
  dataUrl: string
}

export function detectFileFormat(fileName: string, mimeType?: string): DocumentAttachment['fileFormat'] {
  const lower = fileName.toLowerCase()
  const mime = (mimeType ?? '').toLowerCase()
  if (lower.endsWith('.jpg') || mime === 'image/jpg') return 'JPG'
  if (lower.endsWith('.jpeg') || mime === 'image/jpeg') return 'JPEG'
  if (lower.endsWith('.png') || mime === 'image/png') return 'PNG'
  if (lower.endsWith('.docx') || mime.includes('wordprocessingml')) return 'DOCX'
  if (lower.endsWith('.xlsx') || mime.includes('spreadsheetml')) return 'XLSX'
  return 'PDF'
}

export function readUploadedFile(file: File): Promise<UploadedFilePayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      resolve({
        fileName: file.name,
        fileFormat: detectFileFormat(file.name, file.type),
        fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
        mimeType: file.type || inferMimeFromFormat(detectFileFormat(file.name, file.type)),
        dataUrl: typeof reader.result === 'string' ? reader.result : '',
      })
    }
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

function inferMimeFromFormat(fmt: DocumentAttachment['fileFormat']): string {
  if (fmt === 'JPG' || fmt === 'JPEG') return 'image/jpeg'
  if (fmt === 'PNG') return 'image/png'
  if (fmt === 'DOCX') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  if (fmt === 'XLSX') return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  return 'application/pdf'
}

function dataUrlToBytes(dataUrl: string): { mime: string; bytes: Uint8Array } | null {
  try {
    const commaIdx = dataUrl.indexOf(',')
    if (commaIdx === -1) return null
    const header = dataUrl.slice(0, commaIdx)
    const payload = dataUrl.slice(commaIdx + 1)
    const mimeMatch = header.match(/data:([^;]+)/)
    const mime = mimeMatch?.[1] ?? 'application/octet-stream'
    if (header.includes(';base64')) {
      const binary = atob(payload)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
      }
      return { mime, bytes }
    }
    const text = decodeURIComponent(payload)
    const bytes = new TextEncoder().encode(text)
    return { mime, bytes }
  } catch {
    return null
  }
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  const parsed = dataUrlToBytes(dataUrl)
  if (!parsed) return null
  const copy = new Uint8Array(parsed.bytes.length)
  copy.set(parsed.bytes)
  return new Blob([copy.buffer], { type: parsed.mime })
}

export function triggerAttachmentDownload(doc: DocumentAttachment) {
  if (typeof window === 'undefined') return
  let href = doc.dataUrl ?? ''
  let revokeAfter = false

  if (href) {
    const blob = dataUrlToBlob(href)
    if (blob) {
      href = URL.createObjectURL(blob)
      revokeAfter = true
    }
  } else {
    const summaryText = [
      'MWANGAZA ACADEMY · GO DROP TRANSPORT & EVIDENCE VAULT',
      '======================================================',
      `Document Title : ${doc.title}`,
      `File Name      : ${doc.fileName}`,
      `Format         : ${doc.fileFormat} (${doc.fileSizeKb} KB)`,
      `Module         : ${doc.entityType} (${doc.entityLabel})`,
      `Category       : ${doc.category}`,
      `Reference No.  : ${doc.referenceNumber}`,
      `Issue Date     : ${doc.issueDate}`,
      `Expiry Date    : ${doc.expiryDate ?? 'N/A'}`,
      `Uploaded By    : ${doc.uploadedBy} on ${doc.uploadedAt}`,
      `Status         : ${doc.verificationStatus}`,
      doc.verifiedBy ? `Verified By    : ${doc.verifiedBy} (${doc.verifiedAt ?? ''})` : '',
      doc.notes ? `Notes          : ${doc.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n')
    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' })
    href = URL.createObjectURL(blob)
    revokeAfter = true
  }

  const a = document.createElement('a')
  a.href = href
  a.download = doc.dataUrl ? doc.fileName : `${doc.fileName.replace(/\.[^.]+$/, '')}_record.txt`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  if (revokeAfter) {
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
}

function PdfCanvasViewer({
  dataUrl,
  fileName,
  fileSizeKb,
  onDownload,
}: {
  dataUrl: string
  fileName: string
  fileSizeKb: number
  onDownload?: () => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [zoom, setZoom] = useState(1.1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showAllPages, setShowAllPages] = useState(true)

  useEffect(() => {
    setCurrentPage(1)
  }, [dataUrl])

  useEffect(() => {
    let cancelled = false
    const renderTasks: Array<{ cancel?: () => void }> = []
    let pdfDoc: { destroy?: () => Promise<void> } | null = null

    async function renderPdf() {
      setLoading(true)
      setError(null)
      const container = containerRef.current
      if (!container) return
      container.innerHTML = ''

      const parsed = dataUrlToBytes(dataUrl)
      if (!parsed || parsed.bytes.length === 0) {
        setError('Unable to read the PDF bytes from this attachment.')
        setLoading(false)
        return
      }

      try {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

        const loadingTask = pdfjs.getDocument({ data: parsed.bytes })
        const doc = await loadingTask.promise
        pdfDoc = doc as unknown as { destroy?: () => Promise<void> }
        if (cancelled) return

        setNumPages(doc.numPages)

        const pagesToRender =
          showAllPages && doc.numPages <= 10
            ? Array.from({ length: doc.numPages }, (_, i) => i + 1)
            : [Math.min(Math.max(1, currentPage), doc.numPages)]

        const availableWidth = Math.max(320, (container.clientWidth || 640) - 24)
        const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1

        for (const pageNum of pagesToRender) {
          if (cancelled) return
          const page = await doc.getPage(pageNum)
          if (cancelled) return

          const baseViewport = page.getViewport({ scale: 1 })
          const fitScale = (availableWidth / baseViewport.width) * zoom
          const viewport = page.getViewport({ scale: fitScale })

          const pageWrap = document.createElement('div')
          pageWrap.className = 'relative mx-auto mb-3 overflow-hidden rounded-md border border-[#d6e1db] bg-white shadow-xs'
          pageWrap.style.width = `${Math.floor(viewport.width)}px`

          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(viewport.width * dpr)
          canvas.height = Math.floor(viewport.height * dpr)
          canvas.style.width = `${Math.floor(viewport.width)}px`
          canvas.style.height = `${Math.floor(viewport.height)}px`
          canvas.style.display = 'block'

          const ctx = canvas.getContext('2d')
          if (!ctx) continue
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

          if (doc.numPages > 1) {
            const label = document.createElement('div')
            label.className = 'border-b border-[#eef2ef] bg-[#f7faf8] px-2.5 py-1 text-[11.5px] font-semibold text-[#66776f]'
            label.textContent = `Page ${pageNum} of ${doc.numPages}`
            pageWrap.appendChild(label)
          }
          pageWrap.appendChild(canvas)
          container.appendChild(pageWrap)

          const task = page.render({ canvasContext: ctx, viewport, canvas })
          renderTasks.push(task)
          await task.promise
        }
        if (!cancelled) setLoading(false)
      } catch (err) {
        if (cancelled) return
        const msg = err instanceof Error ? err.message : 'PDF preview unavailable'
        setError(msg)
        setLoading(false)
      }
    }

    renderPdf()

    return () => {
      cancelled = true
      renderTasks.forEach((t) => {
        try {
          t.cancel?.()
        } catch {
          // ignore cancellation errors
        }
      })
      try {
        pdfDoc?.destroy?.()
      } catch {
        // ignore cleanup errors
      }
    }
  }, [dataUrl, zoom, currentPage, showAllPages])

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d9e4de] bg-white px-3 py-1.5 text-[12px]">
        <div className="flex items-center gap-2 text-[#52645e]">
          <FileText className="h-3.5 w-3.5 text-[#176f5f]" />
          <span className="font-semibold text-[#19332e]">{fileName}</span>
          <span className="text-[#76857f]">({fileSizeKb} KB{numPages ? ` · ${numPages} page${numPages > 1 ? 's' : ''}` : ''})</span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {numPages > 1 && (!showAllPages || numPages > 10) && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-1.5 text-[11.5px]"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3 w-3" />
              </Button>
              <span className="px-1 text-[11.5px] font-medium text-[#52645e]">
                {currentPage} / {numPages}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-1.5 text-[11.5px]"
                disabled={currentPage >= numPages}
                onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
              >
                <ChevronRight className="h-3 w-3" />
              </Button>
            </>
          )}
          {numPages > 1 && numPages <= 10 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[11.5px]"
              onClick={() => setShowAllPages((v) => !v)}
            >
              {showAllPages ? 'Single page' : 'All pages'}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-1.5 text-[11.5px]"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
          >
            <ZoomOut className="h-3 w-3" />
          </Button>
          <span className="min-w-[36px] text-center text-[11.5px] font-semibold text-[#19332e]">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-1.5 text-[11.5px]"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
          >
            <ZoomIn className="h-3 w-3" />
          </Button>
        </div>
      </div>

      <div className="relative max-h-[440px] min-h-[240px] overflow-auto rounded-lg border border-[#d9e4de] bg-[#eef2ef] p-3">
        {loading && (
          <div className="flex h-[220px] items-center justify-center gap-2 text-[13px] text-[#52645e]">
            <Loader2 className="h-4 w-4 animate-spin text-[#176f5f]" />
            Rendering PDF pages in browser canvas…
          </div>
        )}
        {error && !loading && (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg bg-white p-6 text-center">
            <FileText className="h-8 w-8 text-[#a85e3d]" />
            <strong className="text-[14.5px] text-[#19332e]">Could not render PDF inline</strong>
            <p className="max-w-sm text-[12px] text-[#76857f]">{error}</p>
            {onDownload && (
              <Button size="sm" variant="outline" className="mt-1 h-7 text-[12px]" onClick={onDownload}>
                <Download className="mr-1.5 h-3.5 w-3.5" /> Download PDF file
              </Button>
            )}
          </div>
        )}
        <div ref={containerRef} className={cn(loading || error ? 'hidden' : 'block')} />
      </div>
    </div>
  )
}

export function DocumentPreviewBody({
  doc,
  onDownload,
}: {
  doc: DocumentAttachment
  onDownload?: (doc: DocumentAttachment) => void
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)

  const isImage =
    doc.fileFormat === 'JPG' ||
    doc.fileFormat === 'JPEG' ||
    doc.fileFormat === 'PNG' ||
    Boolean(doc.mimeType?.startsWith('image/'))

  const isPdf = doc.fileFormat === 'PDF' || doc.mimeType === 'application/pdf'
  const isText = Boolean(doc.mimeType?.startsWith('text/'))

  const decodedText = useMemo(() => {
    if (!doc.dataUrl || !isText) return null
    try {
      const commaIdx = doc.dataUrl.indexOf(',')
      if (commaIdx === -1) return null
      const header = doc.dataUrl.slice(0, commaIdx)
      const payload = doc.dataUrl.slice(commaIdx + 1)
      return header.includes(';base64') ? atob(payload) : decodeURIComponent(payload)
    } catch {
      return null
    }
  }, [doc.dataUrl, isText])

  useEffect(() => {
    if (!doc.dataUrl || !isImage) {
      setBlobUrl(null)
      return
    }
    const blob = dataUrlToBlob(doc.dataUrl)
    if (!blob) {
      setBlobUrl(null)
      return
    }
    const url = URL.createObjectURL(blob)
    setBlobUrl(url)
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [doc.dataUrl, isImage])

  const statusTone =
    doc.verificationStatus === 'Verified'
      ? 'text-[#176f5f] bg-[#e8f3ee] border-[#b8d8c8]'
      : doc.verificationStatus === 'Expired' || doc.verificationStatus === 'Rejected'
        ? 'text-[#bd5c4d] bg-[#fdf3f0] border-[#ebc8be]'
        : 'text-[#a85e3d] bg-[#f8eee8] border-[#e6ccb9]'

  return (
    <div className="space-y-3 rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3.5 text-[13px]">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div>
          <span className="text-[11.5px] text-[#76857f]">Category</span>
          <div className="font-semibold text-[#19332e]">{doc.category}</div>
        </div>
        <div>
          <span className="text-[11.5px] text-[#76857f]">Reference</span>
          <div className="font-mono font-semibold text-[#19332e]">{doc.referenceNumber}</div>
        </div>
        <div>
          <span className="text-[11.5px] text-[#76857f]">Uploaded</span>
          <div className="text-[#19332e]">{doc.uploadedBy} ({doc.uploadedAt})</div>
        </div>
        <div>
          <span className="text-[11.5px] text-[#76857f]">Verification</span>
          <div className="font-semibold text-[#19332e]">{doc.verificationStatus}</div>
        </div>
      </div>

      {/* Actual uploaded file content preview */}
      {doc.dataUrl ? (
        isImage ? (
          <div className="overflow-hidden rounded-lg border border-[#d9e4de] bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={blobUrl ?? doc.dataUrl}
              alt={doc.fileName}
              className="mx-auto max-h-[420px] w-full rounded object-contain"
            />
          </div>
        ) : isPdf ? (
          <PdfCanvasViewer
            dataUrl={doc.dataUrl}
            fileName={doc.fileName}
            fileSizeKb={doc.fileSizeKb}
            onDownload={onDownload ? () => onDownload(doc) : undefined}
          />
        ) : decodedText !== null ? (
          <pre className="max-h-[380px] overflow-auto rounded-lg border border-[#d9e4de] bg-white p-3 font-mono text-[12px] text-[#19332e] whitespace-pre-wrap">
            {decodedText}
          </pre>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-[#d9e4de] bg-white p-6 text-center">
            {doc.fileFormat === 'XLSX' ? (
              <FileSpreadsheet className="h-9 w-9 text-[#176f5f]" />
            ) : (
              <FileText className="h-9 w-9 text-[#176f5f]" />
            )}
            <strong className="text-[14px] text-[#19332e]">{doc.fileName}</strong>
            <p className="max-w-md text-[12px] text-[#76857f]">
              {doc.fileFormat} file ({doc.fileSizeKb} KB) is attached and ready. Browser inline rendering is limited for {doc.fileFormat} files—download to open the full spreadsheet or document.
            </p>
            {onDownload && (
              <Button size="sm" variant="outline" className="mt-1 h-7 text-[12px]" onClick={() => onDownload(doc)}>
                <Download className="mr-1.5 h-3.5 w-3.5" /> Download {doc.fileFormat}
              </Button>
            )}
          </div>
        )
      ) : (
        /* Pre-seeded sample record formatted document sheet preview */
        <div className="rounded-lg border border-[#d6e1db] bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#e6ece8] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#e8f3ee] text-[#176f5f]">
                {isImage ? (
                  <ImageIcon className="h-4 w-4" />
                ) : doc.fileFormat === 'XLSX' ? (
                  <FileSpreadsheet className="h-4 w-4" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#76857f]">
                  MWANGAZA ACADEMY · OFFICIAL DOCUMENT RECORD
                </div>
                <strong className="text-[14.5px] text-[#19332e]">{doc.title}</strong>
              </div>
            </div>
            <Badge variant="outline" className={cn('text-[11.5px]', statusTone)}>
              {doc.verificationStatus === 'Verified' ? (
                <CheckCircle2 className="mr-1 h-3 w-3" />
              ) : (
                <ShieldAlert className="mr-1 h-3 w-3" />
              )}
              {doc.verificationStatus}
            </Badge>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 text-[12px] sm:grid-cols-3">
            <div><span className="block text-[11px] uppercase text-[#89958f]">Linked entity</span><strong>{doc.entityLabel}</strong></div>
            <div><span className="block text-[11px] uppercase text-[#89958f]">Reference number</span><strong className="font-mono">{doc.referenceNumber}</strong></div>
            <div><span className="block text-[11px] uppercase text-[#89958f]">File format &amp; size</span><strong>{doc.fileFormat} · {doc.fileSizeKb} KB</strong></div>
            <div><span className="block text-[11px] uppercase text-[#89958f]">Issue date</span><strong>{doc.issueDate}</strong></div>
            <div><span className="block text-[11px] uppercase text-[#89958f]">Expiry date</span><strong>{doc.expiryDate ?? 'No expiry'}</strong></div>
            <div><span className="block text-[11px] uppercase text-[#89958f]">Version</span><strong>v{doc.version}</strong></div>
          </div>

          {doc.notes && (
            <div className="mt-3 rounded-md bg-[#f7faf8] px-3 py-2 text-[12px] text-[#52645e]">
              <strong>Notes:</strong> {doc.notes}
            </div>
          )}

          <div className="mt-3 border-t border-dashed border-[#e6ece8] pt-2 text-[11.5px] text-[#76857f]">
            Sample seeded record. Upload or replace with a local PDF/image file to inspect the raw scanned document inline.
          </div>
        </div>
      )}
    </div>
  )
}

export function DocumentPreviewDialog({
  doc,
  onClose,
  onDownload,
}: {
  doc: DocumentAttachment | null
  onClose: () => void
  onDownload: (doc: DocumentAttachment) => void
}) {
  return (
    <Dialog open={Boolean(doc)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="action-dialog max-w-3xl">
        <DialogHeader>
          <DialogTitle>{doc?.fileName}</DialogTitle>
          <DialogDescription>
            {doc?.entityLabel} · Version {doc?.version} · {doc?.fileFormat} ({doc?.fileSizeKb} KB)
          </DialogDescription>
        </DialogHeader>
        {doc && <DocumentPreviewBody doc={doc} onDownload={onDownload} />}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          {doc && (
            <Button className="primary-action" onClick={() => onDownload(doc)}>
              <Download className="mr-1.5 h-3.5 w-3.5" /> Log &amp; Download
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
