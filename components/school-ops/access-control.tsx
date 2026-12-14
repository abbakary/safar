'use client'

import { useMemo, useState } from 'react'
import { Check, Edit3, Eye, LockKeyhole, Plus, Shield, ShieldCheck, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { DEFAULT_ROLE_PERMISSIONS, useSchoolOps } from '@/lib/school-ops/store'
import type { StaffMember, UserRole } from '@/lib/school-ops/types'

type Permission = { id: string; label: string; description: string; group: string }

const roles: { name: UserRole; description: string; tone: string }[] = [
  { name: 'School director', description: 'All authorised fleet, legal, cost, driver and student transport reports.', tone: 'director' },
  { name: 'Transport manager', description: 'Bus assignments, GPS, routes, drivers, compliance and transport alerts.', tone: 'transport' },
  { name: 'HR manager', description: 'Driver profiles, driving licences, training and employment documents.', tone: 'admin' },
  { name: 'Accountant', description: 'Expenses, invoices, fuel receipts and vehicle cost reports.', tone: 'admin' },
  { name: 'Maintenance officer', description: 'Defects, servicing, spare parts and maintenance documents.', tone: 'transport' },
  { name: 'Driver', description: 'Assigned bus, own trips, pre-trip inspections and trip status.', tone: 'driver' },
  { name: 'Bus attendant', description: 'Assigned student roster, QR boarding/arrival and trip exceptions.', tone: 'driver' },
  { name: 'Teacher', description: 'Authorised student and class register attendance.', tone: 'teacher' },
  { name: 'Parent', description: 'Only their linked children’s transport history and notifications.', tone: 'teacher' },
]

const permissions: Permission[] = [
  { id: 'fleet.view', label: 'View fleet & legal compliance', description: 'Inspect bus profiles, registration, Bima, LATRA and TRA records.', group: 'Fleet & Compliance' },
  { id: 'fleet.manage', label: 'Manage fleet & assign trips', description: 'Edit vehicles, routes, speed limits and verify legal documents.', group: 'Fleet & Compliance' },
  { id: 'gps.view', label: 'Monitor GPS & speed events', description: 'Access live tracker positions, overspeed alerts and route playback.', group: 'Fleet & Compliance' },
  { id: 'drivers.hr', label: 'Manage driver licences & HR docs', description: 'View and verify driving licences, contracts and disciplinary notes.', group: 'Drivers & Maintenance' },
  { id: 'safety.manage', label: 'Manage inspections & repairs', description: 'Record defects, clear safety restrictions and manage spare parts.', group: 'Drivers & Maintenance' },
  { id: 'finance.view', label: 'View bus costs & budgets', description: 'Access fuel, maintenance, cost/km and budget reports.', group: 'Finance & Documents' },
  { id: 'finance.approve', label: 'Approve expenses & invoices', description: 'Approve or reject fuel, repair and licensing expenses.', group: 'Finance & Documents' },
  { id: 'docs.verify', label: 'Verify official documents', description: 'Mark uploaded attachments as Verified, Rejected or Superseded.', group: 'Finance & Documents' },
  { id: 'attendance.record', label: 'Record QR / manual bus attendance', description: 'Capture boarding/arrival scans and class registers.', group: 'Student Evidence' },
  { id: 'attendance.correct', label: 'Authorise evidence corrections', description: 'Create linked audit corrections without altering original records.', group: 'Student Evidence' },
  { id: 'parent.isolated', label: 'Strictly linked children only', description: 'Restricts view to linked children; hides finances and other students.', group: 'Student Evidence' },
]

export function AccessControl() {
  const {
    activeRole,
    setActiveRole,
    rolePermissions,
    toggleRolePermission,
    canCreateModule,
    canEditModule,
    canDeleteModule,
    staffMembers,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    updateStaffRole,
    schoolName,
    schoolCampuses,
  } = useSchoolOps()

  const canInvite = canCreateModule('Access control')
  const canEditAccess = canEditModule('Access control')
  const canDeleteAccess = canDeleteModule('Access control')

  const [selectedRole, setSelectedRole] = useState<UserRole>(activeRole)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [invitePhone, setInvitePhone] = useState('')
  const [inviteDepartment, setInviteDepartment] = useState('Transport')
  const [inviteBranch, setInviteBranch] = useState(schoolCampuses[0] ?? 'Main Campus')
  const [inviteRole, setInviteRole] = useState<UserRole>('Teacher')

  const [viewMember, setViewMember] = useState<StaffMember | null>(null)
  const [editMember, setEditMember] = useState<StaffMember | null>(null)
  const [deleteMember, setDeleteMember] = useState<StaffMember | null>(null)

  const [emName, setEmName] = useState('')
  const [emStaffNo, setEmStaffNo] = useState('')
  const [emEmail, setEmEmail] = useState('')
  const [emPhone, setEmPhone] = useState('')
  const [emDept, setEmDept] = useState('Transport')
  const [emBranch, setEmBranch] = useState(schoolCampuses[0] ?? 'Main Campus')
  const [emRole, setEmRole] = useState<UserRole>('Teacher')
  const [emStatus, setEmStatus] = useState<StaffMember['status']>('Active')

  const openEditMember = (m: StaffMember) => {
    setEditMember(m)
    setEmName(m.fullName)
    setEmStaffNo(m.staffNumber)
    setEmEmail(m.email)
    setEmPhone(m.phone)
    setEmDept(m.department)
    setEmBranch(m.branch)
    setEmRole(m.role)
    setEmStatus(m.status)
  }

  const handleSaveEditMember = () => {
    if (!editMember || !emName.trim() || !emEmail.trim()) {
      toast.error('Full name and email address are required.')
      return
    }
    updateStaffMember(editMember.id, {
      fullName: emName.trim(),
      staffNumber: emStaffNo.trim().toUpperCase() || editMember.staffNumber,
      email: emEmail.trim().toLowerCase(),
      phone: emPhone.trim() || editMember.phone,
      department: emDept,
      branch: emBranch,
      role: emRole,
      status: emStatus,
    })
    toast.success(`Updated account for ${emName.trim()}.`)
    setEditMember(null)
  }

  const groupedPermissions = useMemo(
    () =>
      permissions.reduce<Record<string, Permission[]>>((groups, permission) => {
        groups[permission.group] = [...(groups[permission.group] ?? []), permission]
        return groups
      }, {}),
    [],
  )

  const roleMemberCount = (role: UserRole) => staffMembers.filter((member) => member.role === role).length
  const activePermsForRole = rolePermissions[selectedRole] ?? DEFAULT_ROLE_PERMISSIONS[selectedRole] ?? []

  const togglePermission = (permissionId: string, enabled: boolean) => {
    if (!canEditAccess) return
    toggleRolePermission(selectedRole, permissionId, enabled)
    toast.success(`Updated ${selectedRole} permissions.`)
  }

  const inviteMember = () => {
    const name = inviteName.trim()
    const email = inviteEmail.trim().toLowerCase()
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Enter a full name and a valid email address.')
      return
    }
    if (staffMembers.some((member) => member.email.toLowerCase() === email)) {
      toast.error('That email is already on the team.')
      return
    }
    addStaffMember({
      staffNumber: `STF-0${staffMembers.length + 1}`,
      fullName: name,
      email,
      phone: invitePhone.trim() || '+255 7XX XXX XXX',
      department: inviteRole === 'Parent' ? 'Parent Portal' : inviteDepartment,
      role: inviteRole,
      branch: inviteBranch,
      status: 'Invited',
    })
    setInviteName('')
    setInviteEmail('')
    setInvitePhone('')
    setInviteOpen(false)
    toast.success(`${name} invited with the ${inviteRole} role.`)
  }

  return (
    <section className="access-control" aria-label="Role and permission management">
      <div className="access-intro">
        <div className="access-intro-icon"><ShieldCheck aria-hidden="true" /></div>
        <div>
          <strong>Role-based access &amp; parent privacy</strong>
          <p>Enforces school/branch access, parent-child isolation, document permissions and audit history across all 9 roles.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { setActiveRole(selectedRole); toast.success(`Switched active session preview to ${selectedRole}.`) }}>
          Preview as {selectedRole}
        </Button>
        {canInvite && (
          <Button className="primary-action access-invite" onClick={() => setInviteOpen(true)}>
            <Plus data-icon="inline-start" />Invite user
          </Button>
        )}
      </div>

      <div className="access-stat-grid">
        <Card className="access-stat"><CardContent><span><Users />Accounts</span><strong>{staffMembers.length}</strong><small>{staffMembers.filter(({ status }) => status === 'Active').length} active · {staffMembers.filter(({ status }) => status === 'Invited').length} invited</small></CardContent></Card>
        <Card className="access-stat"><CardContent><span><Shield />System roles</span><strong>{roles.length}</strong><small>Including Parent &amp; Bus Attendant</small></CardContent></Card>
        <Card className="access-stat"><CardContent><span><LockKeyhole />Permission controls</span><strong>{permissions.length}</strong><small>Across Fleet, HR, Finance &amp; Evidence</small></CardContent></Card>
      </div>

      <div className="access-layout">
        <Card className="access-roles-card">
          <CardHeader><div><CardTitle>Roles</CardTitle><p>Select a role to inspect or preview its permissions.</p></div></CardHeader>
          <CardContent className="access-role-list">
            {roles.map((role) => (
              <button
                key={role.name}
                className={`access-role-option ${selectedRole === role.name ? 'access-role-selected' : ''}`}
                onClick={() => setSelectedRole(role.name)}
                aria-pressed={selectedRole === role.name}
              >
                <span className={`access-role-mark ${role.tone}`}><Shield aria-hidden="true" /></span>
                <span className="access-role-copy"><strong>{role.name}</strong><small>{role.description}</small></span>
                <span className="access-role-count">{roleMemberCount(role.name)}</span>
              </button>
            ))}
          </CardContent>
        </Card>

        <Card className="access-matrix-card">
          <CardHeader className="access-matrix-header">
            <div><CardTitle>{selectedRole} permissions</CardTitle><p>Switch access on or off for this role.</p></div>
            <Badge variant="outline">{activePermsForRole.length} of {permissions.length} enabled</Badge>
          </CardHeader>
          <CardContent className="access-matrix-content">
            {Object.entries(groupedPermissions).map(([group, items]) => (
              <section className="access-permission-group" key={group} aria-label={group}>
                <h3>{group}</h3>
                {items.map((permission, index) => (
                  <div className="access-permission-row" key={permission.id}>
                    <div className="access-permission-copy">
                      <strong>{permission.label}</strong>
                      <small>{permission.description}</small>
                    </div>
                    <Switch
                      disabled={!canEditAccess}
                      aria-label={`${permission.label} for ${selectedRole}`}
                      checked={activePermsForRole.includes(permission.id)}
                      onCheckedChange={(checked) => togglePermission(permission.id, checked)}
                    />
                    {index < items.length - 1 && <Separator className="access-row-separator" />}
                  </div>
                ))}
              </section>
            ))}
            <div className="access-save-note"><Check aria-hidden="true" />Parents are strictly isolated to their linked children&apos;s transport history and alerts.</div>
          </CardContent>
        </Card>
      </div>

      <Card className="access-team-card">
        <CardHeader className="access-team-header">
          <div><CardTitle>Team &amp; portal accounts</CardTitle><p>Assign roles across {schoolName}.</p></div>
          <Badge variant="secondary">{staffMembers.length} accounts</Badge>
        </CardHeader>
        <CardContent className="access-team-content">
          <div className="access-team-labels"><span>ACCOUNT</span><span>DEPARTMENT</span><span>ROLE</span><span>STATUS / ACTIONS</span></div>
          {staffMembers.map((member) => (
            <div className="access-member-row" key={member.id}>
              <div className="access-member-identity">
                <Avatar className="access-member-avatar">
                  <AvatarFallback>{member.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('')}</AvatarFallback>
                </Avatar>
                <span><strong>{member.fullName}</strong><small>{member.email} · {member.staffNumber}</small></span>
              </div>
              <span className="access-member-department">{member.department} · {member.branch}</span>
              <Select
                disabled={!canEditAccess}
                value={member.role}
                onValueChange={(value) => {
                  if (!value) return
                  updateStaffRole(member.id, value as UserRole)
                  toast.success(`${member.fullName}'s role updated to ${value}.`)
                }}
              >
                <SelectTrigger className="access-member-role" aria-label={`Role for ${member.fullName}`}><SelectValue /></SelectTrigger>
                <SelectContent>{roles.map(({ name }) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
              </Select>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={member.status === 'Active' ? 'secondary' : 'outline'} className={member.status === 'Active' ? 'access-status-active' : 'access-status-invited'}>
                  {member.status}
                </Badge>
                <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px]" onClick={() => setViewMember(member)}>
                  <Eye className="mr-1 h-3 w-3" /> View
                </Button>
                {canEditAccess && (
                  <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px]" onClick={() => openEditMember(member)}>
                    <Edit3 className="mr-1 h-3 w-3" /> Edit
                  </Button>
                )}
                {canDeleteAccess && (
                  <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px] text-[#bd5c4d] hover:text-[#bd5c4d]" onClick={() => setDeleteMember(member)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="access-invite-dialog">
          <DialogHeader>
            <DialogTitle>Invite a team or parent account</DialogTitle>
            <DialogDescription>Add a school staff member or parent portal user and assign their access role.</DialogDescription>
          </DialogHeader>
          <div className="access-invite-fields">
            <div className="record-form-field">
              <label htmlFor="invite-name">Full name <span>*</span></label>
              <Input id="invite-name" placeholder="e.g. Amina Hassan" value={inviteName} onChange={(e) => setInviteName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label htmlFor="invite-email">Work / portal email <span>*</span></label>
              <Input id="invite-email" type="email" placeholder="name@mwangaza.ac.tz" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label htmlFor="invite-phone">Phone number</label>
              <Input id="invite-phone" type="tel" placeholder="+255 7XX XXX XXX" value={invitePhone} onChange={(e) => setInvitePhone(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label htmlFor="invite-role">System role</label>
              <Select value={inviteRole} onValueChange={(value) => value && setInviteRole(value as UserRole)}>
                <SelectTrigger id="invite-role"><SelectValue /></SelectTrigger>
                <SelectContent>{roles.map(({ name }) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label htmlFor="invite-dept">Department</label>
              <Select value={inviteDepartment} onValueChange={(value) => value && setInviteDepartment(value)}>
                <SelectTrigger id="invite-dept"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['Transport', 'Teaching', 'Leadership', 'Finance', 'Workshop', 'Human Resources', 'Administration'].map((dept) => (
                    <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label htmlFor="invite-branch">Campus / branch</label>
              <Select value={inviteBranch} onValueChange={(value) => value && setInviteBranch(value)}>
                <SelectTrigger id="invite-branch"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {schoolCampuses.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={inviteMember}><Plus data-icon="inline-start" />Add account</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Account Dialog */}
      <Dialog open={Boolean(viewMember)} onOpenChange={(o) => !o && setViewMember(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>{viewMember?.fullName}</DialogTitle>
            <DialogDescription>
              {viewMember?.staffNumber} · {viewMember?.role} · {viewMember?.status}
            </DialogDescription>
          </DialogHeader>
          {viewMember && (
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-4 text-[13px]">
              <div><span className="block text-[11.5px] text-[#76857f]">Email</span><strong>{viewMember.email}</strong></div>
              <div><span className="block text-[11.5px] text-[#76857f]">Phone</span><strong>{viewMember.phone}</strong></div>
              <div><span className="block text-[11.5px] text-[#76857f]">Department</span><strong>{viewMember.department}</strong></div>
              <div><span className="block text-[11.5px] text-[#76857f]">Campus / branch</span><strong>{viewMember.branch}</strong></div>
              <div><span className="block text-[11.5px] text-[#76857f]">System role</span><strong>{viewMember.role}</strong></div>
              <div><span className="block text-[11.5px] text-[#76857f]">Account status</span><strong>{viewMember.status}</strong></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewMember(null)}>Close</Button>
            {viewMember && canEditAccess && (
              <Button
                className="primary-action"
                onClick={() => {
                  const target = viewMember
                  setViewMember(null)
                  openEditMember(target)
                }}
              >
                <Edit3 className="mr-1.5 h-3.5 w-3.5" /> Edit account
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Account Dialog */}
      <Dialog open={Boolean(editMember)} onOpenChange={(o) => !o && setEditMember(null)}>
        <DialogContent className="access-invite-dialog">
          <DialogHeader>
            <DialogTitle>Edit account · {editMember?.fullName}</DialogTitle>
            <DialogDescription>Update account identity, department, campus, role and activation status.</DialogDescription>
          </DialogHeader>
          <div className="access-invite-fields">
            <div className="record-form-field">
              <label>Full name <span>*</span></label>
              <Input value={emName} onChange={(e) => setEmName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Staff / account ID</label>
              <Input value={emStaffNo} onChange={(e) => setEmStaffNo(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Email <span>*</span></label>
              <Input type="email" value={emEmail} onChange={(e) => setEmEmail(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Phone</label>
              <Input value={emPhone} onChange={(e) => setEmPhone(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>System role</label>
              <Select value={emRole} onValueChange={(v) => v && setEmRole(v as UserRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{roles.map(({ name }) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Department</label>
              <Select value={emDept} onValueChange={(v) => v && setEmDept(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['Transport', 'Teaching', 'Leadership', 'Finance', 'Workshop', 'Human Resources', 'Administration', 'Parent Portal'].map((dept) => (
                    <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={emBranch} onValueChange={(v) => v && setEmBranch(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {schoolCampuses.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Account status</label>
              <Select value={emStatus} onValueChange={(v) => v && setEmStatus(v as typeof emStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Invited">Invited</SelectItem>
                  <SelectItem value="On leave">On leave</SelectItem>
                  <SelectItem value="Suspended">Suspended</SelectItem>
                  <SelectItem value="Former staff">Former staff</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditMember(null)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveEditMember}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Account Confirmation */}
      <Dialog open={Boolean(deleteMember)} onOpenChange={(o) => !o && setDeleteMember(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Remove account {deleteMember?.fullName}?</DialogTitle>
            <DialogDescription>
              This revokes system access for {deleteMember?.fullName} ({deleteMember?.role}). At least one School director must remain active.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteMember(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!deleteMember) return
                const name = deleteMember.fullName
                const res = deleteStaffMember(deleteMember.id)
                if (!res.ok) {
                  toast.error(res.error ?? 'Cannot delete this account.')
                  return
                }
                setDeleteMember(null)
                toast.success(`Removed account for ${name}.`)
              }}
            >
              Delete account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
