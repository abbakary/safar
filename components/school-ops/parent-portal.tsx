'use client'

import { useMemo, useState } from 'react'
import {
  AlertCircle, Bell, Building2, Bus, CheckCircle2, Clock3, Download,
  GraduationCap, KeyRound, Lock, MapPin, Navigation, Phone, QrCode,
  ShieldCheck, UserCheck, Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { FleetGpsMap } from '@/components/school-ops/fleet-gps-map'
import { StudentPhotoAvatar, StudentQrCardDialog } from '@/components/school-ops/student-qr-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TODAY_ISO } from '@/lib/school-ops/seed-data'
import { daysUntil, useSchoolOps } from '@/lib/school-ops/store'
import type { ParentChangeRequest, TransportEventType } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

const STAGES: TransportEventType[] = [
  'Morning boarding',
  'Arrival at school',
  'Afternoon boarding',
  'Arrival at home stop',
]

const CHANNELS: ('SMS' | 'WhatsApp' | 'Email' | 'Push')[] = ['Push', 'SMS', 'WhatsApp', 'Email']

export function ParentPortal() {
  const {
    guardians,
    activeParentId,
    setActiveParentId,
    parentInvitations,
    vehicles,
    drivers,
    routes,
    attendanceEvents,
    legalDocuments,
    notificationLogs,
    pickupAuthorizations,
    pickupHandovers,
    parentChangeRequests,
    getStudentsForGuardian,
    canParentTrackBusLive,
    verifyInvitationOtp,
    activateParentAccount,
    updateParentProfile,
    submitParentChangeRequest,
    acknowledgeNotification,
  } = useSchoolOps()

  const guardian = guardians.find((g) => g.id === activeParentId) ?? guardians[0]
  const linkedChildren = useMemo(
    () => (guardian ? getStudentsForGuardian(guardian.id) : []),
    [guardian, getStudentsForGuardian],
  )

  const [selectedChildId, setSelectedChildId] = useState<string | null>(null)
  const activeItem = linkedChildren.find((c) => c.student.id === selectedChildId) ?? linkedChildren[0] ?? null
  const activeChild = activeItem?.student ?? null
  const activeLink = activeItem?.link ?? null

  const [historyPeriod, setHistoryPeriod] = useState<'Day' | 'Week' | 'Month' | 'Year'>('Day')
  const [otpInput, setOtpInput] = useState('')
  const [qrPassOpen, setQrPassOpen] = useState(false)

  // Change request form state
  const [reqType, setReqType] = useState<ParentChangeRequest['type']>('Stop / pickup change')
  const [reqSummary, setReqSummary] = useState('')
  const [reqDetails, setReqDetails] = useState('')

  // Profile preferences state (synced smoothly on save)
  const [notifyMin, setNotifyMin] = useState<number>(guardian?.notifyBeforeBusArrivalMin ?? 10)
  const [lang, setLang] = useState<'English' | 'Kiswahili'>(guardian?.preferredLanguage ?? 'English')
  const [channels, setChannels] = useState<('SMS' | 'WhatsApp' | 'Email' | 'Push')[]>(
    guardian?.notificationChannels ?? ['Push', 'SMS'],
  )

  const pendingInvite = guardian
    ? parentInvitations.find((inv) => inv.guardianId === guardian.id && inv.status !== 'Active')
    : undefined

  const liveGate = useMemo(() => {
    if (!guardian || !activeChild) {
      return { allowed: false, reason: 'No linked student profile selected.' }
    }
    return canParentTrackBusLive(guardian.id, activeChild.id)
  }, [guardian, activeChild, canParentTrackBusLive])

  const childBus = activeChild ? vehicles.find((v) => v.id === activeChild.assignedVehicleId) : undefined
  const childDriver = childBus ? drivers.find((d) => d.id === childBus.assignedDriverId) : undefined
  const childRoute = activeChild ? routes.find((r) => r.code === activeChild.routeCode) : undefined
  const childStopInfo = childRoute?.stops.find(
    (st) => st.name === (activeChild?.pickupStop || activeChild?.assignedStop),
  )

  const todayEvents = useMemo(
    () => (activeChild ? attendanceEvents.filter((e) => e.studentId === activeChild.id && e.eventDate === TODAY_ISO) : []),
    [attendanceEvents, activeChild],
  )

  const periodEvents = useMemo(() => {
    if (!activeChild) return []
    return attendanceEvents.filter((e) => {
      if (e.studentId !== activeChild.id) return false
      if (historyPeriod === 'Day') return e.eventDate === TODAY_ISO
      if (historyPeriod === 'Week') {
        const diff = daysUntil(e.eventDate)
        return diff !== null && diff <= 0 && diff >= -7
      }
      if (historyPeriod === 'Month') return e.eventDate.startsWith('2026-12')
      return e.eventDate.startsWith('2026')
    })
  }, [attendanceEvents, activeChild, historyPeriod])

  const parentNotifications = useMemo(() => {
    if (!guardian) return []
    return notificationLogs.filter((n) => {
      if (n.audience !== 'Parents') return false
      if (activeChild && n.relatedEntity?.type === 'STUDENT' && n.relatedEntity.id === activeChild.id) return true
      if (n.recipientName.toLowerCase().includes(guardian.fullName.toLowerCase())) return true
      if (activeChild && n.message.toLowerCase().includes(activeChild.fullName.toLowerCase())) return true
      return false
    })
  }, [notificationLogs, guardian, activeChild])

  const childPickupAuths = useMemo(
    () => (activeChild ? pickupAuthorizations.filter((p) => p.studentId === activeChild.id) : []),
    [pickupAuthorizations, activeChild],
  )

  const childHandovers = useMemo(
    () => (activeChild ? pickupHandovers.filter((h) => h.studentId === activeChild.id) : []),
    [pickupHandovers, activeChild],
  )

  const myChangeRequests = useMemo(
    () => (guardian ? parentChangeRequests.filter((r) => r.guardianId === guardian.id) : []),
    [parentChangeRequests, guardian],
  )

  const busComplianceBadges = useMemo(() => {
    if (!childBus) return []
    return legalDocuments
      .filter((d) => d.vehicleId === childBus.id)
      .slice(0, 4)
      .map((d) => ({
        id: d.id,
        title: d.category,
        status: d.verificationStatus,
        expiryDate: d.expiryDate,
      }))
  }, [legalDocuments, childBus])

  const latestTodayEvent = todayEvents[0]

  const handleSavePreferences = () => {
    if (!guardian) return
    updateParentProfile(guardian.id, {
      notifyBeforeBusArrivalMin: notifyMin,
      preferredLanguage: lang,
      notificationChannels: channels.length > 0 ? channels : ['Push'],
    })
    toast.success('Notification preferences saved.')
  }

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!guardian || !activeChild) return
    if (!reqSummary.trim() || !reqDetails.trim()) {
      toast.error('Provide both a short summary and the requested details.')
      return
    }
    submitParentChangeRequest({
      guardianId: guardian.id,
      studentId: activeChild.id,
      type: reqType,
      summary: reqSummary.trim(),
      requestedDetails: reqDetails.trim(),
    })
    setReqSummary('')
    setReqDetails('')
    toast.success('Request submitted for school transport approval.')
  }

  const downloadChildCsv = () => {
    if (!activeChild) return
    const lines = [
      ['Date', 'Stage', 'Status', 'Method', 'Time', 'Bus'].join(','),
      ...periodEvents.map((ev) => {
        const b = vehicles.find((v) => v.id === ev.vehicleId)
        return [
          ev.eventDate,
          `"${ev.eventType}"`,
          `"${ev.evidenceState}"`,
          `"${ev.method}"`,
          ev.timestamp,
          `"${b?.registrationNumber ?? ev.vehicleId}"`,
        ].join(',')
      }),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `go-drop-parent-${activeChild.admissionNumber}-${historyPeriod.toLowerCase()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Downloaded ${historyPeriod.toLowerCase()} transport history for ${activeChild.fullName}.`)
  }

  if (!guardian) {
    return (
      <Card className="records-card">
        <CardContent className="p-8 text-center text-[12px] text-[#76857f]">
          No guardian profiles registered yet.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Top Parent Header + Preview Switcher */}
      <div className="welcome-row module-welcome">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> PARENT &amp; GUARDIAN PORTAL · {guardian.accountCode}
          </div>
          <h1>Welcome, {guardian.fullName}</h1>
          <p className="welcome-subtitle">
            Strict parent-isolated portal: only your linked children&apos;s transport evidence, active bus progress and approved pickup contacts are accessible.
          </p>
        </div>
        <div className="welcome-actions">
          <Select
            value={guardian.id}
            onValueChange={(v) => {
              if (!v) return
              setActiveParentId(v)
              setSelectedChildId(null)
              const nextG = guardians.find((g) => g.id === v)
              if (nextG) {
                setNotifyMin(nextG.notifyBeforeBusArrivalMin ?? 10)
                setLang(nextG.preferredLanguage)
                setChannels(nextG.notificationChannels)
              }
            }}
          >
            <SelectTrigger className="h-9 w-[240px] bg-white text-[11px]" aria-label="Switch guardian preview">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {guardians.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.fullName} ({g.accountStatus})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => setQrPassOpen(true)} disabled={!activeChild}>
            <QrCode data-icon="inline-start" />Child QR Pass
          </Button>
          <Button variant="outline" onClick={downloadChildCsv} disabled={!activeChild}>
            <Download data-icon="inline-start" />Export child report
          </Button>
        </div>
      </div>

      {/* Activation Gate if Account is not Active */}
      {guardian.accountStatus !== 'Active' && (
        <Card className="border-[#e8dec5] bg-[#fcfaf3]">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[12px] font-bold text-[#8f5e3b]">
                <KeyRound className="h-4 w-4" />
                Account status: {guardian.accountStatus} · Activation required for live bus tracking
              </div>
              <p className="text-[10px] text-[#6d5c46]">
                Parents never receive plaintext passwords. Enter the 6-digit OTP from your single-use activation SMS/email
                {pendingInvite ? ` (demo OTP: ${pendingInvite.otpCode})` : ''}.
              </p>
            </div>
            {pendingInvite && (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  className="h-8 w-36 bg-white font-mono text-[11px]"
                />
                {pendingInvite.status === 'OTP Verified' ? (
                  <Button
                    size="sm"
                    className="h-8 bg-[#176f5f] text-[10px] text-white hover:bg-[#135c4f]"
                    onClick={() => {
                      activateParentAccount(pendingInvite.id)
                      toast.success('Parent portal activated! Live tracking and notifications unlocked.')
                    }}
                  >
                    Activate Account
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="h-8 bg-[#176f5f] text-[10px] text-white hover:bg-[#135c4f]"
                    onClick={() => {
                      const res = verifyInvitationOtp(pendingInvite.id, otpInput)
                      if (!res.ok) {
                        toast.error(res.message)
                        return
                      }
                      activateParentAccount(pendingInvite.id)
                      setOtpInput('')
                      toast.success('OTP verified & account activated!')
                    }}
                  >
                    Verify OTP &amp; Activate
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Linked Children Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e6ece8] bg-white px-3.5 py-2.5">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#76857f]">
          <Users className="h-3.5 w-3.5 text-[#176f5f]" /> My linked children ({linkedChildren.length}):
        </span>
        {linkedChildren.length === 0 ? (
          <span className="text-[11px] text-[#bd5c4d]">
            No approved children linked yet. Contact school admissions or check pending approval.
          </span>
        ) : (
          linkedChildren.map(({ student, link }) => {
            const active = activeChild?.id === student.id
            return (
              <button
                key={student.id}
                onClick={() => setSelectedChildId(student.id)}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-[11px] transition',
                  active
                    ? 'border-[#176f5f] bg-[#e8f3ee] font-semibold text-[#176f5f]'
                    : 'border-[#e6ece8] bg-[#f8faf9] text-[#19332e] hover:bg-[#eef5f1]',
                )}
              >
                <StudentPhotoAvatar student={student} size="xs" />
                <span>{student.fullName}</span>
                <Badge variant="outline" className="text-[8px] font-normal">
                  {student.className} · {link.accessLevel}
                </Badge>
              </button>
            )
          })
        )}
      </div>

      {activeChild && (
        <>
          {/* 4-Question Parent Instant Answer Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="records-card">
              <CardContent className="p-3.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#76857f]">
                  1. Where is my child&apos;s bus now?
                </div>
                {liveGate.allowed && liveGate.gps ? (
                  <div className="mt-1.5 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#176f5f]">
                      <Navigation className="h-3.5 w-3.5" />
                      {liveGate.gps.currentStopName ?? 'En route'}
                    </div>
                    <p className="text-[10px] text-[#52645e]">
                      Bus {liveGate.vehicle?.registrationNumber} · {liveGate.gps.currentSpeedKmh ?? 0} km/h · Updated {liveGate.gps.gpsTimestamp ?? liveGate.gps.lastUpdateAt}
                    </p>
                  </div>
                ) : (
                  <div className="mt-1.5 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#8f5e3b]">
                      <Lock className="h-3.5 w-3.5" /> Live map gated
                    </div>
                    <p className="text-[10px] text-[#76857f]">{liveGate.reason}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardContent className="p-3.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#76857f]">
                  2. Boarded or arrived today?
                </div>
                <div className="mt-1.5 space-y-1">
                  <div className="text-[12px] font-bold text-[#19332e]">
                    {todayEvents.filter((e) => e.evidenceState !== 'Missing evidence').length} / 4 stages recorded
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {todayEvents.slice(0, 2).map((ev) => (
                      <Badge
                        key={ev.id}
                        variant="outline"
                        className={cn(
                          'text-[8px]',
                          ev.evidenceState === 'Missing evidence'
                            ? 'border-[#ebc8be] bg-[#fdf4f1] text-[#bd5c4d]'
                            : 'border-[#c8dfd3] bg-[#edf6f1] text-[#176f5f]',
                        )}
                      >
                        {ev.eventType.split(' ')[0]}: {ev.timestamp !== '—' ? ev.timestamp : 'Missing'}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardContent className="p-3.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#76857f]">
                  3. Stop &amp; scheduled pickup
                </div>
                <div className="mt-1.5 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#19332e]">
                    <MapPin className="h-3.5 w-3.5 text-[#176f5f]" />
                    {activeChild.pickupStop || activeChild.assignedStop}
                  </div>
                  <p className="text-[10px] text-[#52645e]">
                    Route {activeChild.routeCode} · Stop ETA {childStopInfo?.etaMorning ?? '06:30'} EAT
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardContent className="p-3.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#76857f]">
                  4. What happened today?
                </div>
                <div className="mt-1.5 space-y-0.5">
                  <div className="text-[12px] font-bold text-[#19332e]">
                    {latestTodayEvent ? latestTodayEvent.evidenceState : 'No scan recorded yet'}
                  </div>
                  <p className="text-[10px] text-[#52645e]">
                    {latestTodayEvent
                      ? `${latestTodayEvent.eventType} via ${latestTodayEvent.method} (${latestTodayEvent.timestamp})`
                      : 'School transport will alert you when boarding begins.'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Portal Feature Tabs */}
          <Tabs defaultValue="live" className="space-y-3">
            <TabsList className="flex-wrap">
              <TabsTrigger value="live">Live Bus Tracking</TabsTrigger>
              <TabsTrigger value="evidence">Today &amp; History ({periodEvents.length})</TabsTrigger>
              <TabsTrigger value="notifications">Notifications ({parentNotifications.length})</TabsTrigger>
              <TabsTrigger value="pickup">Authorized Pickup &amp; Requests</TabsTrigger>
              <TabsTrigger value="school">School Info &amp; Approved Docs</TabsTrigger>
            </TabsList>

            {/* Tab 1: Gated Live Bus Tracking */}
            <TabsContent value="live" className="space-y-3">
              {liveGate.allowed && liveGate.vehicle ? (
                <FleetGpsMap
                  vehicleId={liveGate.vehicle.id}
                  highlightStopName={activeChild.pickupStop || activeChild.assignedStop}
                />
              ) : (
                <Card className="records-card">
                  <CardContent className="flex flex-col items-center justify-center gap-2 p-8 text-center">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f8eee8] text-[#a85e3d]">
                      <Lock className="h-5 w-5" />
                    </div>
                    <h3 className="text-[14px] font-bold text-[#19332e]">Live Bus Location Locked</h3>
                    <p className="max-w-lg text-[11px] text-[#52645e]">{liveGate.reason}</p>
                    <div className="mt-2 flex flex-wrap justify-center gap-2 text-[9px] text-[#76857f]">
                      <Badge variant="outline">Account: {guardian.accountStatus}</Badge>
                      <Badge variant="outline">
                        Live Bus Permission: {activeLink?.permissions.canViewLiveBus ? 'Enabled' : 'Disabled'}
                      </Badge>
                      <Badge variant="outline">Assigned Bus: {childBus?.registrationNumber ?? 'None'}</Badge>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Tab 2: Today's 4-Stage Status & Transport History */}
            <TabsContent value="evidence" className="space-y-3">
              <Card className="records-card">
                <CardHeader className="records-header">
                  <div>
                    <CardTitle className="text-[13px]">Today&apos;s transport checkpoints · {activeChild.fullName}</CardTitle>
                    <p>Boarding and arrival are verified independently via QR scan or fallback log.</p>
                  </div>
                  <div className="flex rounded-lg border border-[#e6ece8] bg-[#f4f7f5] p-0.5">
                    {(['Day', 'Week', 'Month', 'Year'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => setHistoryPeriod(p)}
                        className={cn(
                          'rounded-md px-2.5 py-1 text-[10px] font-medium transition',
                          historyPeriod === p ? 'bg-white text-[#176f5f] shadow-xs' : 'text-[#76857f]',
                        )}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {STAGES.map((stage, idx) => {
                      const ev = todayEvents.find((e) => e.eventType === stage)
                      const isMissing = ev?.evidenceState === 'Missing evidence'
                      const isVerified = ev?.evidenceState === 'Verified'
                      return (
                        <div
                          key={stage}
                          className={cn(
                            'rounded-xl border p-3 text-[10px]',
                            isMissing
                              ? 'border-[#ebc8be] bg-[#fdf4f1]'
                              : isVerified
                                ? 'border-[#d6e7dd] bg-[#f5faf7]'
                                : 'border-[#e6ece8] bg-[#fafcfb]',
                          )}
                        >
                          <div className="font-bold text-[#19332e]">{idx + 1}. {stage}</div>
                          <div className="mt-1 text-[11px] font-semibold text-[#176f5f]">
                            {ev ? ev.evidenceState : 'Awaiting scan'}
                          </div>
                          <div className="mt-0.5 text-[9px] text-[#52645e]">
                            {ev ? `${ev.timestamp} EAT · ${ev.method}` : 'Not recorded yet'}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#76857f]">
                      {historyPeriod} evidence log ({periodEvents.length})
                    </div>
                    {periodEvents.length === 0 ? (
                      <p className="py-4 text-center text-[11px] text-[#76857f]">No stored events in this period.</p>
                    ) : (
                      periodEvents.map((ev) => {
                        const b = vehicles.find((v) => v.id === ev.vehicleId)
                        return (
                          <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6ece8] bg-white px-3.5 py-2.5 text-[10px]">
                            <div>
                              <strong className="text-[#19332e]">{ev.eventDate} · {ev.eventType}</strong>
                              <div className="text-[9px] text-[#76857f]">
                                Bus {b?.registrationNumber ?? ev.vehicleId} · {ev.method}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[#52645e]">{ev.timestamp} EAT</span>
                              <Badge variant="outline" className="text-[8px]">{ev.evidenceState}</Badge>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 3: Notifications & Preferences */}
            <TabsContent value="notifications" className="space-y-3">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <Card className="records-card lg:col-span-7">
                  <CardHeader>
                    <CardTitle className="text-[13px]">Transport alerts for {activeChild.fullName}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {parentNotifications.length === 0 ? (
                      <p className="py-6 text-center text-[11px] text-[#76857f]">No notifications for this student yet.</p>
                    ) : (
                      parentNotifications.map((log) => (
                        <div key={log.id} className="flex items-start justify-between gap-2 rounded-xl border border-[#e6ece8] bg-white p-3 text-[10px]">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Bell className="h-3.5 w-3.5 text-[#176f5f]" />
                              <strong className="text-[#19332e]">{log.eventTitle}</strong>
                              <Badge variant="outline" className="text-[8px]">{log.channel}</Badge>
                            </div>
                            <p className="text-[#52645e]">{log.message}</p>
                            <div className="text-[8px] text-[#8a9690]">{log.sentAt} · {log.deliveryStatus}</div>
                          </div>
                          {log.acknowledged ? (
                            <Badge variant="secondary" className="shrink-0 text-[8px]">Read</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 shrink-0 text-[9px]"
                              onClick={() => {
                                acknowledgeNotification(log.id)
                                toast.success('Notification marked read.')
                              }}
                            >
                              Acknowledge
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card className="records-card lg:col-span-5">
                  <CardHeader>
                    <CardTitle className="text-[13px]">Alert channels &amp; language preferences</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-[11px]">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold text-[#52645e]">Preferred language</label>
                      <Select value={lang} onValueChange={(v) => setLang((v ?? 'English') as 'English' | 'Kiswahili')}>
                        <SelectTrigger className="h-8 bg-white text-[11px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="Kiswahili">Kiswahili</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-semibold text-[#52645e]">Notify before bus arrival at stop</label>
                      <Select value={String(notifyMin)} onValueChange={(v) => setNotifyMin(Number(v ?? 10))}>
                        <SelectTrigger className="h-8 bg-white text-[11px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5">5 minutes before</SelectItem>
                          <SelectItem value="10">10 minutes before</SelectItem>
                          <SelectItem value="15">15 minutes before</SelectItem>
                          <SelectItem value="20">20 minutes before</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-semibold text-[#52645e]">Notification channels</label>
                      {CHANNELS.map((ch) => {
                        const checked = channels.includes(ch)
                        return (
                          <div key={ch} className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-1.5">
                            <span>{ch}</span>
                            <Switch
                              checked={checked}
                              onCheckedChange={(val) => {
                                setChannels((prev) => (val ? Array.from(new Set([...prev, ch])) : prev.filter((c) => c !== ch)))
                              }}
                            />
                          </div>
                        )
                      })}
                    </div>

                    <Button className="w-full bg-[#176f5f] text-[11px] text-white hover:bg-[#135c4f]" onClick={handleSavePreferences}>
                      Save parent preferences
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Tab 4: Authorized Pickup Contacts & School-Approval Requests */}
            <TabsContent value="pickup" className="space-y-3">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <Card className="records-card lg:col-span-7">
                  <CardHeader>
                    <CardTitle className="text-[13px]">Authorized pickup persons &amp; handover log</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-[10px]">
                    {childPickupAuths.length === 0 ? (
                      <p className="text-[#76857f]">No secondary pickup persons configured yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {childPickupAuths.map((auth) => (
                          <div key={auth.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6ece8] bg-white p-3">
                            <div>
                              <strong className="text-[11px] text-[#19332e]">{auth.personName} ({auth.relationship})</strong>
                              <div className="text-[9px] text-[#76857f]">{auth.phone} · ID {auth.nationalIdOrBadge}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="font-mono text-[9px]">PIN: {auth.verificationCode}</Badge>
                              <Badge variant={auth.approvalStatus === 'Approved' ? 'secondary' : 'outline'} className="text-[8px]">
                                {auth.approvalStatus}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="pt-2">
                      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#76857f]">
                        Verified school/bus pickup handovers ({childHandovers.length})
                      </div>
                      {childHandovers.length === 0 ? (
                        <p className="text-[#76857f]">No handover records logged yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {childHandovers.map((h) => (
                            <div key={h.id} className="flex items-center justify-between rounded-lg border border-[#d6e7dd] bg-[#f5faf7] px-3 py-2">
                              <div>
                                <strong className="text-[#19332e]">Collected by {h.collectedByName}</strong> ({h.relationship})
                                <div className="text-[9px] text-[#52645e]">
                                  {h.verificationMethod} · Verified by {h.verifiedByStaff}
                                </div>
                              </div>
                              <span className="font-mono text-[9px] text-[#176f5f]">{h.date} {h.timestamp}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card className="records-card lg:col-span-5">
                  <CardHeader>
                    <CardTitle className="text-[13px]">Request a stop or pickup change</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-[10px]">
                    <div className="rounded-lg border border-[#e8dec5] bg-[#fcfaf3] px-3 py-2 text-[#8f5e3b]">
                      Requests never modify live routes automatically — school Transport Manager approval is required.
                    </div>
                    <form onSubmit={handleRequestSubmit} className="space-y-2.5">
                      <div>
                        <label className="mb-1 block font-semibold text-[#52645e]">Request type</label>
                        <Select value={reqType} onValueChange={(v) => v && setReqType(v as ParentChangeRequest['type'])}>
                          <SelectTrigger className="h-8 bg-white text-[10px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Stop / pickup change">Stop / pickup change</SelectItem>
                            <SelectItem value="Add authorized pickup person">Add authorized pickup person</SelectItem>
                            <SelectItem value="Update guardian contact">Update guardian contact</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[#52645e]">Summary</label>
                        <Input
                          value={reqSummary}
                          onChange={(e) => setReqSummary(e.target.value)}
                          placeholder="e.g. Temporary pickup by uncle on Friday"
                          className="h-8 text-[10px]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-[#52645e]">Details (name, phone, ID, or new stop)</label>
                        <Input
                          value={reqDetails}
                          onChange={(e) => setReqDetails(e.target.value)}
                          placeholder="Full details for transport office review…"
                          className="h-8 text-[10px]"
                        />
                      </div>
                      <Button type="submit" className="w-full bg-[#176f5f] text-[10px] text-white hover:bg-[#135c4f]">
                        Submit for school approval
                      </Button>
                    </form>

                    {myChangeRequests.length > 0 && (
                      <div className="space-y-1.5 pt-2">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-[#76857f]">My requests</div>
                        {myChangeRequests.map((r) => (
                          <div key={r.id} className="rounded-lg border border-[#e6ece8] bg-white px-2.5 py-2">
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-[#19332e]">{r.summary}</strong>
                              <Badge variant="outline" className="text-[8px]">{r.status}</Badge>
                            </div>
                            <div className="text-[9px] text-[#76857f]">{r.requestedDetails}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Tab 5: School Info & Read-Only Safety Verification Badges */}
            <TabsContent value="school" className="space-y-3">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Card className="records-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-[13px]">
                      <Building2 className="h-4 w-4 text-[#176f5f]" /> School &amp; transport office contacts
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-[11px]">
                    <div className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2">
                      <span>Campus</span>
                      <strong>{activeChild.branch} · Mwangaza Academy</strong>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2">
                      <span>Transport Desk Hotline</span>
                      <strong className="flex items-center gap-1"><Phone className="h-3 w-3 text-[#176f5f]" /> +255 22 270 1140</strong>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2">
                      <span>Assigned Bus</span>
                      <strong>
                        {childBus ? `${childBus.registrationNumber} (${childBus.make} ${childBus.model})` : 'Not assigned'}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2">
                      <span>Assigned Driver</span>
                      <strong>{childDriver?.fullName ?? 'Assigned school driver'}</strong>
                    </div>
                  </CardContent>
                </Card>

                <Card className="records-card">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-[13px]">
                      <ShieldCheck className="h-4 w-4 text-[#176f5f]" /> Approved bus compliance badges
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-[10px]">
                    <p className="text-[#76857f]">
                      Parents see high-level verified compliance status only; private driver records, licence numbers and financial accounts remain restricted to school staff.
                    </p>
                    {busComplianceBadges.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2">
                        <strong className="text-[#19332e]">{doc.title}</strong>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[8px]',
                            doc.status === 'Verified'
                              ? 'border-[#c8dfd3] bg-[#edf6f1] text-[#176f5f]'
                              : 'border-[#ebc8be] bg-[#fdf4f1] text-[#bd5c4d]',
                          )}
                        >
                          {doc.status} {doc.expiryDate ? `· exp ${doc.expiryDate}` : ''}
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}

      <StudentQrCardDialog
        studentId={activeChild?.id ?? null}
        open={qrPassOpen && Boolean(activeChild)}
        onOpenChange={setQrPassOpen}
      />
    </div>
  )
}
