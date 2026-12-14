'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import QRCode from 'qrcode'
import {
  Bus, Camera, Check, Copy, Download, ExternalLink, GraduationCap,
  MapPin, Phone, Printer, QrCode, RefreshCw, Route as RouteIcon, ShieldCheck, Sparkles, Upload, User,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { Student, TransportRoute, Vehicle } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

export function getStudentQrToken(student: Pick<Student, 'qrCodeToken' | 'admissionNumber' | 'id'>): string {
  if (student.qrCodeToken?.trim()) return student.qrCodeToken.trim()
  const clean = student.admissionNumber.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(-8)
  return `GD-PASS-${clean || student.id.slice(-6).toUpperCase()}`
}

export function buildStudentQrPayload(student: Pick<Student, 'qrCodeToken' | 'admissionNumber' | 'id'>): string {
  const token = getStudentQrToken(student)
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/?qr=${encodeURIComponent(token)}`
  }
  return `GODROP:PASS:${token}`
}

export function extractStudentQrToken(rawInput: string): string {
  const trimmed = rawInput.trim()
  if (!trimmed) return ''
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed)
      const q = url.searchParams.get('qr') || url.searchParams.get('pass') || url.searchParams.get('token')
      if (q) return q.trim()
    }
  } catch {
    // Fall back to pattern matching below
  }
  const qrParamMatch = trimmed.match(/[?&](?:qr|pass|token)=([^&\s]+)/i)
  if (qrParamMatch?.[1]) {
    try {
      return decodeURIComponent(qrParamMatch[1]).trim()
    } catch {
      return qrParamMatch[1].trim()
    }
  }
  if (trimmed.toUpperCase().startsWith('GODROP:PASS:')) {
    return trimmed.slice('GODROP:PASS:'.length).trim()
  }
  return trimmed
}

export function resolveStudentByQr(students: Student[], rawInput: string): Student | undefined {
  const extracted = extractStudentQrToken(rawInput)
  if (!extracted) return undefined
  const needle = extracted.toLowerCase()
  return (
    students.find((s) => (s.qrCodeToken ?? '').toLowerCase() === needle) ??
    students.find((s) => getStudentQrToken(s).toLowerCase() === needle) ??
    students.find((s) => s.admissionNumber.toLowerCase() === needle) ??
    students.find((s) => s.id.toLowerCase() === needle)
  )
}

export async function resizeStudentPhotoToDataUrl(
  file: File,
  maxSize = 320,
): Promise<{ photoName: string; photoDataUrl: string }> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('Failed to read selected photo file.'))
    reader.readAsDataURL(file)
  })

  if (!rawDataUrl) {
    throw new Error('Selected photo could not be read.')
  }

  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const w = img.naturalWidth || maxSize
      const h = img.naturalHeight || maxSize
      const scale = Math.min(1, maxSize / Math.max(w, h))
      const targetW = Math.max(1, Math.round(w * scale))
      const targetH = Math.max(1, Math.round(h * scale))

      const canvas = document.createElement('canvas')
      canvas.width = targetW
      canvas.height = targetH
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve({ photoName: file.name, photoDataUrl: rawDataUrl })
        return
      }
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, targetW, targetH)
      ctx.drawImage(img, 0, 0, targetW, targetH)
      const optimized = canvas.toDataURL('image/jpeg', 0.85)
      resolve({ photoName: file.name, photoDataUrl: optimized })
    }
    img.onerror = () => resolve({ photoName: file.name, photoDataUrl: rawDataUrl })
    img.src = rawDataUrl
  })
}

export function StudentPhotoAvatar({
  student,
  size = 'md',
  className,
}: {
  student: Pick<Student, 'fullName' | 'photoDataUrl'>
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'card'
  className?: string
}) {
  const initials = student.fullName
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'ST'

  const sizeClass =
    size === 'xs'
      ? 'h-7 w-7 text-[12px] rounded-full'
      : size === 'sm'
        ? 'h-9 w-9 text-[12.5px] rounded-xl'
        : size === 'md'
          ? 'h-11 w-11 text-[12.5px] rounded-xl'
          : size === 'lg'
            ? 'h-16 w-16 text-[18px] rounded-2xl'
            : 'h-[98px] w-[82px] text-[24px] rounded-xl'

  if (student.photoDataUrl) {
    return (
      <img
        src={student.photoDataUrl}
        alt={student.fullName}
        className={cn(
          'shrink-0 border border-[#d6e4dc] bg-[#f4f7f5] object-cover shadow-xs',
          sizeClass,
          className,
        )}
      />
    )
  }

  return (
    <div
      className={cn(
        'grid shrink-0 place-items-center border border-[#cde0d5] bg-gradient-to-br from-[#e8f3ee] to-[#d6eae0] font-bold text-[#176f5f]',
        sizeClass,
        className,
      )}
    >
      {initials}
    </div>
  )
}

function useQrDataUrl(payload: string, size = 240) {
  const [dataUrl, setDataUrl] = useState<string>('')

  useEffect(() => {
    let active = true
    QRCode.toDataURL(payload, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#124c42', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setDataUrl(url)
      })
      .catch(() => {
        if (active) setDataUrl('')
      })
    return () => {
      active = false
    }
  }, [payload, size])

  return dataUrl
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

export async function downloadStudentQrCardPng(
  student: Student,
  bus?: Vehicle,
  route?: TransportRoute,
): Promise<void> {
  const width = 1040
  const height = 640
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Outer card background
  ctx.fillStyle = '#f4f7f5'
  ctx.fillRect(0, 0, width, height)

  roundRectPath(ctx, 20, 20, width - 40, height - 40, 32)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#cfe0d6'
  ctx.stroke()

  // Top emerald header banner
  ctx.save()
  roundRectPath(ctx, 20, 20, width - 40, 146, 32)
  ctx.clip()
  const grad = ctx.createLinearGradient(20, 20, width - 20, 166)
  grad.addColorStop(0, '#124c42')
  grad.addColorStop(1, '#176f5f')
  ctx.fillStyle = grad
  ctx.fillRect(20, 20, width - 40, 146)
  ctx.restore()

  // Lanyard slot cutout graphic
  roundRectPath(ctx, width / 2 - 58, 36, 116, 18, 9)
  ctx.fillStyle = '#0d3b33'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.lineWidth = 2
  ctx.stroke()

  // Header brand text
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 28px Arial, sans-serif'
  ctx.fillText('MWANGAZA ACADEMY', 54, 92)
  ctx.fillStyle = '#cfe8dd'
  ctx.font = 'bold 16px Arial, sans-serif'
  ctx.fillText('GO DROP · REUSABLE STUDENT TRANSPORT PASS', 54, 124)

  // Right status pill
  roundRectPath(ctx, width - 266, 70, 212, 46, 23)
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 15px Arial, sans-serif'
  ctx.fillText('LIVE SYNCED QR CARD', width - 242, 98)

  // Photo box (left)
  const px = 54
  const py = 196
  const pw = 194
  const ph = 236
  roundRectPath(ctx, px, py, pw, ph, 22)
  ctx.fillStyle = '#edf5f0'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#c5dcd0'
  ctx.stroke()

  if (student.photoDataUrl) {
    await new Promise<void>((resolve) => {
      const photo = new Image()
      photo.onload = () => {
        ctx.save()
        roundRectPath(ctx, px, py, pw, ph, 22)
        ctx.clip()
        const ratio = Math.max(pw / (photo.naturalWidth || pw), ph / (photo.naturalHeight || ph))
        const drawW = (photo.naturalWidth || pw) * ratio
        const drawH = (photo.naturalHeight || ph) * ratio
        ctx.drawImage(photo, px + (pw - drawW) / 2, py + (ph - drawH) / 2, drawW, drawH)
        ctx.restore()
        resolve()
      }
      photo.onerror = () => resolve()
      photo.src = student.photoDataUrl!
    })
  } else {
    const initials = student.fullName
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
    ctx.fillStyle = '#176f5f'
    ctx.font = 'bold 64px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(initials || 'ST', px + pw / 2, py + ph / 2 + 22)
    ctx.textAlign = 'left'
  }

  // Student info middle column
  const ix = 278
  ctx.fillStyle = '#19332e'
  ctx.font = 'bold 34px Arial, sans-serif'
  ctx.fillText(student.fullName.slice(0, 28), ix, 232)

  ctx.fillStyle = '#176f5f'
  ctx.font = 'bold 19px monospace'
  ctx.fillText(`ADM: ${student.admissionNumber}`, ix, 266)

  const infoRows: Array<[string, string]> = [
    ['Class / Campus', `${student.className} · ${student.branch}`],
    ['Assigned Route', student.requiresTransport === false ? 'Day scholar (No bus)' : `${student.routeCode}${route ? ` · ${route.name}` : ''}`],
    ['Bus & Stop', student.requiresTransport === false ? 'Campus Drop-off' : `${bus?.registrationNumber ?? 'Pending'} · ${student.pickupStop || student.assignedStop}`],
    ['Guardian Phone', `${student.guardianName} · ${student.guardianPhone}`],
  ]

  let rowY = 304
  infoRows.forEach(([label, val]) => {
    ctx.fillStyle = '#76857f'
    ctx.font = 'bold 13px Arial, sans-serif'
    ctx.fillText(label.toUpperCase(), ix, rowY)
    ctx.fillStyle = '#19332e'
    ctx.font = 'bold 18px Arial, sans-serif'
    ctx.fillText(val.slice(0, 34), ix, rowY + 22)
    rowY += 50
  })

  // QR Box on the right
  const qx = 716
  const qy = 196
  const qw = 270
  const qh = 316
  roundRectPath(ctx, qx, qy, qw, qh, 24)
  ctx.fillStyle = '#f8fbf9'
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = '#cfe0d6'
  ctx.stroke()

  const payload = buildStudentQrPayload(student)
  const qrDataUrl = await QRCode.toDataURL(payload, {
    width: 240,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#124c42', light: '#ffffff' },
  })
  await new Promise<void>((resolve) => {
    const qrImg = new Image()
    qrImg.onload = () => {
      ctx.drawImage(qrImg, qx + 25, qy + 20, 220, 220)
      resolve()
    }
    qrImg.onerror = () => resolve()
    qrImg.src = qrDataUrl
  })

  ctx.fillStyle = '#19332e'
  ctx.font = 'bold 15px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Scan to view student info', qx + qw / 2, qy + 266)
  ctx.fillStyle = '#176f5f'
  ctx.font = 'bold 15px monospace'
  ctx.fillText(getStudentQrToken(student), qx + qw / 2, qy + 294)
  ctx.textAlign = 'left'

  // Bottom strip
  roundRectPath(ctx, 54, 534, 932, 56, 14)
  ctx.fillStyle = '#eef5f1'
  ctx.fill()
  ctx.fillStyle = '#31584e'
  ctx.font = 'bold 15px Arial, sans-serif'
  ctx.fillText('REUSABLE PASS: Route, class, and bus updates sync automatically on scan — no card reprint needed.', 76, 567)

  const pngUrl = canvas.toDataURL('image/png')
  const a = document.createElement('a')
  a.href = pngUrl
  a.download = `${student.admissionNumber.replace(/[^a-zA-Z0-9-_]/g, '_')}-qr-pass.png`
  a.click()
}

export function StudentQrPassCard({
  student,
  bus,
  route,
  compact = false,
  className,
}: {
  student: Student
  bus?: Vehicle
  route?: TransportRoute
  compact?: boolean
  className?: string
}) {
  const token = getStudentQrToken(student)
  const payload = useMemo(() => buildStudentQrPayload(student), [token, student.id, student.admissionNumber])
  const qrDataUrl = useQrDataUrl(payload, compact ? 180 : 240)

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-[#c6dcd0] bg-white shadow-sm',
        compact ? 'text-[11.5px]' : 'text-[13.5px]',
        className,
      )}
    >
      {/* Top Lanyard Header */}
      <div className={cn('relative bg-gradient-to-r from-[#124c42] via-[#176f5f] to-[#1e8370] text-white', compact ? 'px-3.5 pb-2.5 pt-3.5' : 'px-5 pb-3.5 pt-5')}>
        {/* Lanyard slot */}
        <div className="mx-auto mb-2 h-2 w-16 rounded-full border border-white/25 bg-[#0c352d]" />
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className={cn('font-bold tracking-tight', compact ? 'text-[13.5px]' : 'text-[15px]')}>
              MWANGAZA ACADEMY
            </div>
            <div className="text-[10.5px] font-semibold tracking-wider text-[#cde7dc]">
              GO DROP · REUSABLE STUDENT PASS
            </div>
          </div>
          <span className="rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11.5px] font-bold tracking-wide text-white">
            LIVE SYNCED
          </span>
        </div>
      </div>

      {/* Main Card Body */}
      <div className={cn('grid gap-3', compact ? 'grid-cols-1 p-3 sm:grid-cols-[1fr_118px]' : 'grid-cols-1 p-4 sm:grid-cols-[92px_1fr_144px]')}>
        {!compact && (
          <div className="flex flex-col items-center gap-1.5">
            <StudentPhotoAvatar student={student} size="card" />
            <span className="rounded-md bg-[#eef5f1] px-2 py-0.5 font-mono text-[11.5px] font-bold text-[#176f5f]">
              {student.status.toUpperCase()}
            </span>
          </div>
        )}

        <div className="min-w-0 space-y-2">
          <div className="flex items-start gap-2.5">
            {compact && <StudentPhotoAvatar student={student} size="md" />}
            <div className="min-w-0">
              <div className={cn('truncate font-bold text-[#19332e]', compact ? 'text-[15px]' : 'text-[16px]')}>
                {student.fullName || 'Unnamed Student'}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                <span className="font-mono font-semibold text-[#176f5f]">{student.admissionNumber}</span>
                <span className="text-[#9aa7a1]">·</span>
                <span className="font-medium text-[#52645e]">{student.className}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-[#e6ece8] bg-[#f8fbf9] p-2.5 text-[11.5px] sm:grid-cols-2">
            <div>
              <span className="block text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Route &amp; Campus</span>
              <strong className="block truncate text-[#19332e]">
                {student.requiresTransport === false
                  ? 'Day scholar · No bus'
                  : `${student.routeCode}${route ? ` · ${route.name}` : ''}`}
              </strong>
              <span className="block truncate text-[10.5px] text-[#52645e]">{student.branch}</span>
            </div>
            <div>
              <span className="block text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Bus &amp; Stop</span>
              <strong className="block truncate text-[#19332e]">
                {student.requiresTransport === false ? 'Campus gate' : bus?.registrationNumber ?? 'Pending bus'}
              </strong>
              <span className="block truncate text-[10.5px] text-[#52645e]">
                {student.pickupStop || student.assignedStop}
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="block text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Guardian Emergency Contact</span>
              <strong className="block truncate text-[#19332e]">
                {student.guardianName} ({student.relationship}) · {student.guardianPhone || '—'}
              </strong>
            </div>
          </div>
        </div>

        {/* Scannable QR Side Panel */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#d6e4dc] bg-[#f7fbf8] p-2 text-center">
          <div className="relative rounded-lg border border-[#dce8e1] bg-white p-1.5 shadow-2xs">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${student.fullName}`}
                className={compact ? 'h-[92px] w-[92px]' : 'h-[112px] w-[112px]'}
              />
            ) : (
              <div className={cn('grid place-items-center text-[#176f5f]', compact ? 'h-[92px] w-[92px]' : 'h-[112px] w-[112px]')}>
                <QrCode className="h-8 w-8" />
              </div>
            )}
          </div>
          <div className="mt-1.5 text-[10.5px] font-bold text-[#19332e]">Scan to view student info</div>
          <div className="font-mono text-[11.5px] font-semibold text-[#176f5f]">{token}</div>
        </div>
      </div>

      {/* Reusable Note Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e6ece8] bg-[#f2f7f4] px-4 py-2 text-[10.5px] text-[#31584e]">
        <span className="flex items-center gap-1 font-medium">
          <RefreshCw className="h-3 w-3 text-[#176f5f]" />
          Reusable card · Automatically reflects route, class &amp; bus changes
        </span>
        <span className="font-mono text-[11.5px] text-[#52645e]">{student.academicYear}</span>
      </div>
    </div>
  )
}

export function StudentQrCardDialog({
  studentId,
  open,
  onOpenChange,
  onOpenStudentEvidence,
}: {
  studentId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenStudentEvidence?: (studentId: string) => void
}) {
  const { students, vehicles, routes, canEditModule, updateStudent } = useSchoolOps()
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [viewMode, setViewMode] = useState<'card' | 'scan-preview'>('card')
  const [copied, setCopied] = useState(false)

  const student = students.find((s) => s.id === studentId) ?? null
  const bus = student ? vehicles.find((v) => v.id === student.assignedVehicleId) : undefined
  const route = student ? routes.find((r) => r.code === student.routeCode) : undefined
  const allowEdit = canEditModule('Students')

  if (!student) return null

  const token = getStudentQrToken(student)
  const scanUrl = buildStudentQrPayload(student)

  const handlePhotoUpload = async (file?: File) => {
    if (!file) return
    try {
      const resized = await resizeStudentPhotoToDataUrl(file)
      updateStudent(student.id, {
        photoName: resized.photoName,
        photoDataUrl: resized.photoDataUrl,
      })
      toast.success(`Updated card photo for ${student.fullName}.`)
    } catch {
      toast.error('Could not process that image file.')
    }
  }

  const handleCopyToken = async () => {
    try {
      await navigator.clipboard.writeText(token)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
      toast.success(`Copied permanent pass ID ${token}`)
    } catch {
      toast.info(`Pass ID: ${token}`)
    }
  }

  const handleDownloadPng = async () => {
    await downloadStudentQrCardPng(student, bus, route)
    toast.success(`Downloaded QR Bus Pass PNG for ${student.fullName}.`)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="action-dialog max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-[#176f5f]" />
                Student QR Transport Pass · {student.fullName}
              </DialogTitle>
              <DialogDescription>
                Permanent reusable ID card. If the student changes route, class, stop, or bus, the same printed QR code automatically displays updated info when scanned.
              </DialogDescription>
            </div>
            <div className="flex rounded-lg border border-[#e6ece8] bg-[#f4f7f5] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('card')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[12px] font-semibold transition',
                  viewMode === 'card' ? 'bg-white text-[#176f5f] shadow-2xs' : 'text-[#76857f]',
                )}
              >
                Printable Card
              </button>
              <button
                type="button"
                onClick={() => setViewMode('scan-preview')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[12px] font-semibold transition',
                  viewMode === 'scan-preview' ? 'bg-white text-[#176f5f] shadow-2xs' : 'text-[#76857f]',
                )}
              >
                Scan Result View
              </button>
            </div>
          </div>
        </DialogHeader>

        {viewMode === 'card' ? (
          <div className="space-y-3 print-qr-area">
            <StudentQrPassCard student={student} bus={bus} route={route} />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6ece8] bg-[#f8faf8] px-3.5 py-2.5 text-[12px]">
              <div className="flex items-center gap-2 text-[#52645e]">
                <Camera className="h-4 w-4 text-[#176f5f]" />
                <span>
                  {student.photoDataUrl
                    ? `Photo embedded on card (${student.photoName || 'Student portrait'})`
                    : 'No photo uploaded yet — initials badge shown on card.'}
                </span>
              </div>
              {allowEdit && (
                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      void handlePhotoUpload(file)
                      e.target.value = ''
                    }}
                  />
                  <Button type="button" size="sm" variant="outline" className="h-7 bg-white text-[12px]" onClick={() => fileRef.current?.click()}>
                    <Upload className="mr-1 h-3 w-3" /> {student.photoDataUrl ? 'Change Photo' : 'Upload Photo'}
                  </Button>
                  {student.photoDataUrl && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-[12px] text-[#bd5c4d]"
                      onClick={() => {
                        updateStudent(student.id, { photoDataUrl: undefined, photoName: undefined })
                        toast.info('Student photo removed from card.')
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-2xl border border-[#d6e4dc] bg-[#f7faf8] p-4">
            <div className="flex items-center gap-3">
              <StudentPhotoAvatar student={student} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-[#e8f3ee] text-[11.5px] text-[#176f5f]">
                    <ShieldCheck className="mr-1 h-3 w-3" /> Verified Pass Scan
                  </Badge>
                  <span className="font-mono text-[12px] text-[#52645e]">{token}</span>
                </div>
                <h3 className="mt-1 text-[16px] font-bold text-[#19332e]">{student.fullName}</h3>
                <p className="text-[13px] text-[#52645e]">
                  {student.admissionNumber} · {student.className} · {student.branch}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#e6ece8] bg-white p-3 text-[13px] sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <RouteIcon className="mt-0.5 h-4 w-4 text-[#176f5f]" />
                <div>
                  <span className="block text-[11.5px] uppercase text-[#76857f]">Live Route</span>
                  <strong>{student.requiresTransport === false ? 'Day scholar (No bus)' : `${student.routeCode} · ${route?.name ?? ''}`}</strong>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Bus className="mt-0.5 h-4 w-4 text-[#176f5f]" />
                <div>
                  <span className="block text-[11.5px] uppercase text-[#76857f]">Live Assigned Bus</span>
                  <strong>{bus ? `${bus.registrationNumber} (${bus.fleetNumber})` : 'Unassigned'}</strong>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 text-[#176f5f]" />
                <div>
                  <span className="block text-[11.5px] uppercase text-[#76857f]">Pickup &amp; Drop-off Stop</span>
                  <strong>{student.pickupStop || student.assignedStop}</strong>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Phone className="mt-0.5 h-4 w-4 text-[#176f5f]" />
                <div>
                  <span className="block text-[11.5px] uppercase text-[#76857f]">Guardian Emergency Contact</span>
                  <strong>{student.guardianName} · {student.guardianPhone}</strong>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-white px-3 py-2 font-mono text-[11.5px] text-[#52645e] break-all">
              QR Payload: {scanUrl}
            </div>
          </div>
        )}

        <DialogFooter className="flex-wrap justify-between gap-2 pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={handleCopyToken}>
              {copied ? <Check className="mr-1 h-3.5 w-3.5 text-[#176f5f]" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
              {copied ? 'Copied ID' : 'Copy Pass ID'}
            </Button>
            {onOpenStudentEvidence && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onOpenChange(false)
                  onOpenStudentEvidence(student.id)
                }}
              >
                <ExternalLink className="mr-1 h-3.5 w-3.5" /> Student Evidence
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1 h-3.5 w-3.5" /> Print Card
            </Button>
            <Button type="button" className="primary-action" size="sm" onClick={handleDownloadPng}>
              <Download className="mr-1 h-3.5 w-3.5" /> Download PNG Card
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function BatchQrCardsDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { students, vehicles, routes, activeBranch } = useSchoolOps()
  const [routeFilter, setRouteFilter] = useState('All routes')
  const [classFilter, setClassFilter] = useState('All classes')

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))).sort(),
    [students],
  )

  const filtered = useMemo(
    () =>
      students.filter((s) => {
        if (activeBranch !== 'All campuses' && s.branch !== activeBranch) return false
        if (routeFilter !== 'All routes' && s.routeCode !== routeFilter) return false
        if (classFilter !== 'All classes' && s.className !== classFilter) return false
        return true
      }),
    [students, activeBranch, routeFilter, classFilter],
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="action-dialog max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#176f5f]" />
                Batch Printable Student QR Pass Cards ({filtered.length})
              </DialogTitle>
              <DialogDescription>
                Filter by route or class and print reusable lanyard pass cards. Photos, route assignments, and guardian emergency contacts stay live-synced on scan.
              </DialogDescription>
            </div>
            <Button type="button" className="primary-action" size="sm" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-3.5 w-3.5" /> Print {filtered.length} Card(s)
            </Button>
          </div>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e6ece8] bg-[#f7faf8] p-2.5">
          <Select value={routeFilter} onValueChange={(v) => setRouteFilter(v ?? 'All routes')}>
            <SelectTrigger className="h-8 w-[180px] bg-white text-[12px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All routes">All routes</SelectItem>
              {routes.map((r) => (
                <SelectItem key={r.code} value={r.code}>
                  {r.code} · {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={classFilter} onValueChange={(v) => setClassFilter(v ?? 'All classes')}>
            <SelectTrigger className="h-8 w-[180px] bg-white text-[12px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All classes">All classes</SelectItem>
              {classOptions.map((cls) => (
                <SelectItem key={cls} value={cls}>{cls}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <span className="ml-auto text-[12px] text-[#52645e]">
            Showing <strong>{filtered.length}</strong> reusable pass(es)
          </span>
        </div>

        <div className="print-qr-area grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((stu) => {
            const bus = vehicles.find((v) => v.id === stu.assignedVehicleId)
            const route = routes.find((r) => r.code === stu.routeCode)
            return (
              <div key={stu.id} className="space-y-1.5 break-inside-avoid">
                <StudentQrPassCard student={stu} bus={bus} route={route} compact />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11.5px]"
                    onClick={async () => {
                      await downloadStudentQrCardPng(stu, bus, route)
                      toast.success(`Downloaded PNG pass for ${stu.fullName}`)
                    }}
                  >
                    <Download className="mr-1 h-3 w-3" /> Save PNG
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
