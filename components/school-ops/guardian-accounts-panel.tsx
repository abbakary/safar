'use client'

import { useState } from 'react'
import {
  Check, KeyRound, Mail, Plus, Send, ShieldAlert, ShieldCheck,
  UserCheck, UserX, Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useSchoolOps } from '@/lib/school-ops/store'
import type {
  GuardianAccessLevel,
  GuardianAccountStatus,
  GuardianPermissions,
  ParentInvitation,
} from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

const PERM_FIELDS: Array<{ key: keyof GuardianPermissions; label: string }> = [
  { key: 'canViewLiveBus', label: 'View live bus' },
  { key: 'canViewAttendanceHistory', label: 'View attendance history' },
  { key: 'canReceiveBoardingDropoffAlerts', label: 'Boarding & drop-off alerts' },
  { key: 'canReceiveTripArrivalNotifications', label: 'Trip arrival alerts' },
  { key: 'canReceiveSchoolNotices', label: 'School notices' },
  { key: 'canAuthorizedPickup', label: 'Authorized pickup' },
  { key: 'canUpdateOwnContactDetails', label: 'Update own contacts' },
  { key: 'canManageAdditionalContacts', label: 'Request pickup contacts' },
]

function statusPillClass(status: GuardianAccountStatus) {
  if (status === 'Active') return 'status-positive'
  if (status === 'Suspended' || status === 'Revoked') return 'status-negative'
  if (status === 'Invitation Sent' || status === 'OTP Verified') return 'status-warning'
  return 'status-neutral'
}

export function GuardianAccountsPanel() {
  const {
    guardians,
    guardianLinks,
    parentInvitations,
    pickupAuthorizations,
    pickupHandovers,
    parentChangeRequests,
    students,
    canEditModule,
    sendParentInvitation,
    verifyInvitationOtp,
    activateParentAccount,
    updateGuardianStatus,
    updateGuardianLinkPermissions,
    issuePickupAuthorization,
    recordPickupHandover,
    resolveParentChangeRequest,
  } = useSchoolOps()

  const canEditStudents = canEditModule('Students')

  const [selectedGuardianId, setSelectedGuardianId] = useState(guardians[0]?.id ?? 'par-001')
  const [otpModalInv, setOtpModalInv] = useState<ParentInvitation | null>(null)
  const [otpInput, setOtpInput] = useState('')
  const [passcodeInput, setPasscodeInput] = useState('')

  // Pickup authorization + handover state
  const [handoverStudentId, setHandoverStudentId] = useState(students[0]?.id ?? 'stu-001')
  const [handoverCollector, setHandoverCollector] = useState('Halima Abdallah')
  const [handoverRelationship, setHandoverRelationship] = useState('Aunt (Authorized Pickup)')
  const [handoverMethod, setHandoverMethod] = useState<'Pickup PIN / Code' | 'ID Check & Guardian Approval' | 'School Office Sign-off'>('Pickup PIN / Code')
  const [handoverNote, setHandoverNote] = useState('')

  const [newPickupPerson, setNewPickupPerson] = useState('')
  const [newPickupRel, setNewPickupRel] = useState('Grandparent')
  const [newPickupPhone, setNewPickupPhone] = useState('')
  const [newPickupId, setNewPickupId] = useState('')

  const validHandoverStudentId = students.some((s) => s.id === handoverStudentId)
    ? handoverStudentId
    : (students[0]?.id ?? '')

  const selectedGuardian = guardians.find((g) => g.id === selectedGuardianId) ?? guardians[0]
  const selectedLinks = selectedGuardian
    ? guardianLinks.filter((l) => l.guardianId === selectedGuardian.id)
    : []
  const selectedInvs = selectedGuardian
    ? parentInvitations.filter((i) => i.guardianId === selectedGuardian.id)
    : []

  const pendingApprovalsCount = parentChangeRequests.filter((r) => r.status === 'Pending School Approval').length

  const handleOpenOtpSimulator = (inv: ParentInvitation) => {
    setOtpModalInv(inv)
    setOtpInput(inv.otpCode)
    setPasscodeInput('Mwangaza@2026')
  }

  const handleVerifyOtp = () => {
    if (!otpModalInv) return
    const res = verifyInvitationOtp(otpModalInv.id, otpInput)
    if (!res.ok) {
      toast.error(res.message)
      return
    }
    setOtpModalInv((prev) => (prev ? { ...prev, status: 'OTP Verified' } : null))
    toast.success(res.message)
  }

  const handleActivateParent = () => {
    if (!otpModalInv) return
    if (passcodeInput.trim().length < 6) {
      toast.error('Please enter at least 6 characters for your parent portal passcode.')
      return
    }
    activateParentAccount(otpModalInv.id)
    setOtpModalInv(null)
    toast.success('Parent Portal account activated! Live tracking and alerts are now unlocked for linked children.')
  }

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="records-card">
          <CardContent className="p-3.5">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Parent accounts</span>
            <div className="mt-1 text-[20px] font-bold text-[#19332e]">{guardians.length}</div>
            <span className="text-[11.5px] text-[#176f5f]">
              {guardians.filter((g) => g.accountStatus === 'Active').length} Active ·{' '}
              {guardians.filter((g) => g.accountStatus === 'Invitation Sent' || g.accountStatus === 'Pending').length} Pending
            </span>
          </CardContent>
        </Card>
        <Card className="records-card">
          <CardContent className="p-3.5">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Guardian-student links</span>
            <div className="mt-1 text-[20px] font-bold text-[#19332e]">{guardianLinks.length}</div>
            <span className="text-[11.5px] text-[#76857f]">Multi-guardian &amp; multi-child linked</span>
          </CardContent>
        </Card>
        <Card className="records-card">
          <CardContent className="p-3.5">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Authorized pickup contacts</span>
            <div className="mt-1 text-[20px] font-bold text-[#19332e]">{pickupAuthorizations.length}</div>
            <span className="text-[11.5px] text-[#76857f]">{pickupHandovers.length} verified handovers logged</span>
          </CardContent>
        </Card>
        <Card className="records-card">
          <CardContent className="p-3.5">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Pending parent requests</span>
            <div className="mt-1 text-[20px] font-bold text-[#a85e3d]">{pendingApprovalsCount}</div>
            <span className="text-[11.5px] text-[#76857f]">Require school office approval</span>
          </CardContent>
        </Card>
      </div>

      {/* Main Split: Guardians Directory + Link/Permissions/Lifecycle */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="records-card lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-[14px]">Parent &amp; guardian accounts ({guardians.length})</CardTitle>
            <p className="text-[12px] text-[#76857f]">One unique account automatically links multiple siblings.</p>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {guardians.map((g) => {
              const linkedStuIds = guardianLinks.filter((l) => l.guardianId === g.id && l.approvalStatus !== 'Revoked').map((l) => l.studentId)
              const linkedNames = linkedStuIds.map((id) => students.find((s) => s.id === id)?.fullName).filter(Boolean)
              const selected = selectedGuardian?.id === g.id
              return (
                <button
                  key={g.id}
                  onClick={() => setSelectedGuardianId(g.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition',
                    selected ? 'border-[#176f5f] bg-[#e8f3ee]' : 'border-[#e6ece8] bg-white hover:bg-[#f7faf8]',
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <strong className="truncate text-[14.5px] text-[#19332e]">{g.fullName}</strong>
                      <Badge variant="outline" className="font-mono text-[11px]">{g.accountCode}</Badge>
                    </div>
                    <div className="truncate text-[11.5px] text-[#52645e]">{g.phone} · {g.email}</div>
                    <div className="truncate text-[13px] text-[#76857f]">
                      Children: {linkedNames.length > 0 ? linkedNames.join(', ') : 'None linked'}
                    </div>
                  </div>
                  <span className={cn('status-pill shrink-0', statusPillClass(g.accountStatus))}>
                    <i />{g.accountStatus}
                  </span>
                </button>
              )
            })}
          </CardContent>
        </Card>

        {/* Right: Selected Guardian Lifecycle, Invitations & Permissions */}
        <div className="space-y-4 lg:col-span-7">
          {selectedGuardian && (
            <Card className="records-card">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono text-[11.5px]">{selectedGuardian.accountCode}</Badge>
                      <span className={cn('status-pill', statusPillClass(selectedGuardian.accountStatus))}>
                        <i />{selectedGuardian.accountStatus}
                      </span>
                    </div>
                    <CardTitle className="mt-1 text-[15px]">{selectedGuardian.fullName}</CardTitle>
                    <p className="text-[12px] text-[#76857f]">
                      {selectedGuardian.phone} · {selectedGuardian.email} · Language: {selectedGuardian.preferredLanguage}
                    </p>
                  </div>

                  {canEditStudents && (
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11.5px]"
                      onClick={() => {
                        const inv = sendParentInvitation(
                          selectedGuardian.id,
                          selectedLinks.map((l) => l.studentId),
                          selectedGuardian.notificationChannels[0] === 'Email' ? 'Email' : 'SMS',
                        )
                        handleOpenOtpSimulator(inv)
                        toast.success(`Single-use activation link ${inv.token} sent via ${inv.channel}.`)
                      }}
                    >
                      <Send className="mr-1 h-3 w-3" /> Send OTP activation invite
                    </Button>
                    {selectedGuardian.accountStatus === 'Active' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11.5px] text-[#a85e3d]"
                        onClick={() => {
                          updateGuardianStatus(selectedGuardian.id, 'Suspended')
                          toast.warning(`${selectedGuardian.fullName} account suspended.`)
                        }}
                      >
                        Suspend
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11.5px] text-[#176f5f]"
                        onClick={() => {
                          updateGuardianStatus(selectedGuardian.id, 'Active')
                          toast.success(`${selectedGuardian.fullName} activated.`)
                        }}
                      >
                        Mark Active
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11.5px] text-[#bd5c4d]"
                      onClick={() => {
                        updateGuardianStatus(selectedGuardian.id, 'Revoked')
                        toast.error(`${selectedGuardian.fullName} access revoked.`)
                      }}
                    >
                      <UserX className="mr-1 h-3 w-3" /> Revoke
                    </Button>
                  </div>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Invitation tokens */}
                <div className="rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3">
                  <div className="mb-2 flex items-center justify-between text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">
                    <span>Activation Invitations &amp; OTP Verification (Zero plain-text passwords)</span>
                  </div>
                  {selectedInvs.length === 0 ? (
                    <p className="text-[12px] text-[#76857f]">No invitation issued yet — click &ldquo;Send OTP activation invite&rdquo; above.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedInvs.map((inv) => (
                        <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e6ece8] bg-white px-3 py-2 text-[12px]">
                          <div>
                            <strong className="font-mono text-[#19332e]">{inv.token}</strong> · via {inv.channel} · Sent {inv.sentAt}
                            <div className="text-[11.5px] text-[#76857f]">Expires {inv.expiresAt} · Single-use OTP: <span className="font-mono font-semibold text-[#176f5f]">{inv.otpCode}</span></div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={cn('status-pill', statusPillClass(inv.status))}><i />{inv.status}</span>
                            {inv.status !== 'Active' && (
                              <Button
                                size="sm"
                                className="h-7 bg-[#176f5f] text-[11.5px] text-white"
                                onClick={() => handleOpenOtpSimulator(inv)}
                              >
                                <KeyRound className="mr-1 h-3 w-3" /> Test OTP Activate
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Linked Students & Granular Permissions */}
                <div className="space-y-3">
                  <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">
                    Linked Students &amp; Per-Child Permissions ({selectedLinks.length})
                  </div>
                  {selectedLinks.map((link) => {
                    const stu = students.find((s) => s.id === link.studentId)
                    if (!stu) return null
                    return (
                      <div key={link.id} className="rounded-xl border border-[#e6ece8] bg-white p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#eff3f0] pb-2">
                          <div>
                            <strong className="text-[14.5px] text-[#19332e]">{stu.fullName}</strong>
                            <span className="ml-2 text-[11.5px] text-[#76857f]">
                              {stu.admissionNumber} · {stu.className} · Relationship: <strong>{link.relationship}</strong>
                            </span>
                          </div>
                          <Select
                            value={link.accessLevel}
                            disabled={!canEditStudents}
                            onValueChange={(v) => {
                              if (!v || !canEditStudents) return
                              updateGuardianLinkPermissions(link.id, v as GuardianAccessLevel, link.permissions)
                              toast.success(`Updated ${selectedGuardian.fullName} access tier for ${stu.fullName}.`)
                            }}
                          >
                            <SelectTrigger className="h-7 w-[165px] text-[11.5px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Full parent access">Full parent access</SelectItem>
                              <SelectItem value="Limited guardian">Limited guardian</SelectItem>
                              <SelectItem value="Pickup-only">Pickup-only</SelectItem>
                              <SelectItem value="Emergency-only">Emergency-only</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {PERM_FIELDS.map((p) => (
                            <label key={p.key} className="flex cursor-pointer items-center justify-between rounded-lg bg-[#f8faf8] px-2.5 py-1.5 text-[11.5px] text-[#31584e]">
                              <span>{p.label}</span>
                              <Switch
                                checked={link.permissions[p.key]}
                                disabled={!canEditStudents}
                                onCheckedChange={(val) =>
                                  canEditStudents &&
                                  updateGuardianLinkPermissions(link.id, link.accessLevel, {
                                    ...link.permissions,
                                    [p.key]: val,
                                  })
                                }
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Pickup Authorization, Handover Log (Separate from Bus Drop-off) & Parent Change Approval Queue */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="records-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-[14px]">Pickup handover verification (separate from bus arrival)</CardTitle>
            <p className="text-[12px] text-[#76857f]">
              Record verified handover to an authorized family member via Pickup PIN or National ID check.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="dialog-fields">
              <div className="record-form-field">
                <label>Student</label>
                <Select value={validHandoverStudentId} onValueChange={(v) => v && setHandoverStudentId(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {students.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.fullName} ({s.admissionNumber})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="record-form-field">
                <label>Collected by</label>
                <Input value={handoverCollector} onChange={(e) => setHandoverCollector(e.target.value)} />
              </div>
              <div className="record-form-field">
                <label>Relationship</label>
                <Input value={handoverRelationship} onChange={(e) => setHandoverRelationship(e.target.value)} />
              </div>
              <div className="record-form-field">
                <label>Verification method</label>
                <Select value={handoverMethod} onValueChange={(v) => v && setHandoverMethod(v as typeof handoverMethod)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pickup PIN / Code">Pickup PIN / Code</SelectItem>
                    <SelectItem value="ID Check & Guardian Approval">ID Check &amp; Guardian Approval</SelectItem>
                    <SelectItem value="School Office Sign-off">School Office Sign-off</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="record-form-field record-form-field-wide">
                <label>Notes / PIN confirmed</label>
                <Input value={handoverNote} onChange={(e) => setHandoverNote(e.target.value)} placeholder="e.g. Verified PK-7724 at afternoon stop" />
              </div>
            </div>
            <Button
              size="sm"
              className="primary-action"
              disabled={!canEditStudents || !validHandoverStudentId}
              onClick={() => {
                if (!validHandoverStudentId) return
                recordPickupHandover({
                  studentId: validHandoverStudentId,
                  collectedByName: handoverCollector.trim() || 'Authorized Guardian',
                  relationship: handoverRelationship,
                  verificationMethod: handoverMethod,
                  verifiedByStaff: 'Rehema Peter',
                  notes: handoverNote.trim() || undefined,
                })
                setHandoverNote('')
                toast.success('Verified pickup handover recorded separately from bus attendance.')
              }}
            >
              <UserCheck className="mr-1 h-3.5 w-3.5" /> Record verified handover
            </Button>

            <div className="space-y-1.5 pt-2">
              {pickupHandovers.slice(0, 4).map((h) => {
                const stu = students.find((s) => s.id === h.studentId)
                return (
                  <div key={h.id} className="rounded-lg border border-[#e6ece8] bg-[#f8faf8] px-3 py-2 text-[12px]">
                    <strong className="text-[#19332e]">{stu?.fullName ?? h.studentId}</strong> handed to <strong>{h.collectedByName}</strong> ({h.relationship})
                    <div className="text-[11.5px] text-[#76857f]">
                      {h.date} {h.timestamp} EAT · {h.verificationMethod} · Staff: {h.verifiedByStaff}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="records-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-[14px]">Authorized pickups &amp; parent change approvals</CardTitle>
            <p className="text-[12px] text-[#76857f]">
              Approve parent-submitted route/pickup changes before they modify student transport assignments.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Issue new pickup authorization */}
            <div className="rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3">
              <div className="mb-2 text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">
                Add Approved Pickup Contact for Selected Student
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Full name" value={newPickupPerson} onChange={(e) => setNewPickupPerson(e.target.value)} className="h-8 bg-white text-[12px]" />
                <Input placeholder="Relationship (e.g. Aunt)" value={newPickupRel} onChange={(e) => setNewPickupRel(e.target.value)} className="h-8 bg-white text-[12px]" />
                <Input placeholder="Mobile phone" value={newPickupPhone} onChange={(e) => setNewPickupPhone(e.target.value)} className="h-8 bg-white text-[12px]" />
                <Input placeholder="NIDA / ID No." value={newPickupId} onChange={(e) => setNewPickupId(e.target.value)} className="h-8 bg-white text-[12px]" />
              </div>
              <Button
                size="sm"
                variant="outline"
                className="mt-2 h-7 bg-white text-[11.5px]"
                disabled={!canEditStudents || !validHandoverStudentId}
                onClick={() => {
                  if (!newPickupPerson.trim() || !validHandoverStudentId) {
                    toast.error('Enter the authorized pickup person name.')
                    return
                  }
                  const created = issuePickupAuthorization({
                    studentId: validHandoverStudentId,
                    personName: newPickupPerson.trim(),
                    relationship: newPickupRel,
                    phone: newPickupPhone || '+255 7XX XXX XXX',
                    nationalIdOrBadge: newPickupId || 'ID-VERIFIED',
                    approvalStatus: 'Approved',
                  })
                  setNewPickupPerson('')
                  setNewPickupPhone('')
                  setNewPickupId('')
                  toast.success(`Issued Pickup PIN ${created.verificationCode} for ${created.personName}.`)
                }}
              >
                <Plus className="mr-1 h-3 w-3" /> Issue pickup PIN
              </Button>
            </div>

            {/* Parent change requests */}
            <div className="space-y-2">
              <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">
                Parent Change Requests ({parentChangeRequests.length})
              </div>
              {parentChangeRequests.map((req) => {
                const stu = students.find((s) => s.id === req.studentId)
                const g = guardians.find((x) => x.id === req.guardianId)
                return (
                  <div key={req.id} className="rounded-xl border border-[#e6ece8] bg-white p-3 text-[12px]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <strong className="text-[#19332e]">{req.type} · {stu?.fullName}</strong>
                        <div className="text-[11.5px] text-[#52645e]">From {g?.fullName}: {req.summary}</div>
                        <div className="text-[11px] text-[#8a9690]">{req.requestedDetails}</div>
                      </div>
                      <Badge variant="outline" className="shrink-0 text-[11px]">{req.status}</Badge>
                    </div>
                    {canEditStudents && req.status === 'Pending School Approval' && (
                      <div className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          className="h-7 bg-[#176f5f] px-2 text-[11.5px] text-white"
                          onClick={() => {
                            resolveParentChangeRequest(req.id, true)
                            toast.success('Parent request approved.')
                          }}
                        >
                          <Check className="mr-1 h-3 w-3" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11.5px] text-[#bd5c4d]"
                          onClick={() => {
                            resolveParentChangeRequest(req.id, false)
                            toast.info('Parent request rejected.')
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Parent Invitation & OTP Activation Simulator Modal */}
      <Dialog open={Boolean(otpModalInv)} onOpenChange={(v) => !v && setOtpModalInv(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Parent portal OTP verification &amp; activation</DialogTitle>
            <DialogDescription>
              Demonstrates the secure single-use parent activation flow: SMS/WhatsApp/Email link → OTP verification → Parent sets private passcode → Active account.
            </DialogDescription>
          </DialogHeader>
          {otpModalInv && (
            <div className="space-y-3 text-[13px]">
              <div className="rounded-xl border border-[#d6e7dd] bg-[#f3f9f5] p-3 text-[#31584e]">
                <div>Invitation Token: <strong className="font-mono">{otpModalInv.token}</strong></div>
                <div>Sent to: <strong>{otpModalInv.recipientPhone}</strong> ({otpModalInv.channel})</div>
                <div>Current Lifecycle Status: <strong>{otpModalInv.status}</strong></div>
                <div className="mt-1 text-[11.5px] text-[#176f5f]">
                  Security guarantee: Admission numbers and passwords are never sent in plaintext messages.
                </div>
              </div>

              <div className="dialog-fields">
                <div className="record-form-field">
                  <label>1. Enter 6-digit Mobile OTP (Demo code: {otpModalInv.otpCode})</label>
                  <Input value={otpInput} onChange={(e) => setOtpInput(e.target.value)} placeholder="6-digit OTP" />
                </div>
                <div className="record-form-field">
                  <label>2. Set Private Parent Passcode / PIN</label>
                  <Input type="password" value={passcodeInput} onChange={(e) => setPasscodeInput(e.target.value)} />
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOtpModalInv(null)}>Close</Button>
            {otpModalInv?.status !== 'OTP Verified' && (
              <Button variant="outline" onClick={handleVerifyOtp}>
                <ShieldCheck className="mr-1 h-3.5 w-3.5" /> Verify OTP
              </Button>
            )}
            <Button className="primary-action" onClick={handleActivateParent}>
              <UserCheck className="mr-1 h-3.5 w-3.5" /> Complete Activation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
