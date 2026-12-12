'use client'

import { useMemo, useState } from 'react'
import { Check, LockKeyhole, Plus, Shield, ShieldCheck, Users } from 'lucide-react'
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

type Role = 'School director' | 'Operations admin' | 'Teacher' | 'Transport manager' | 'Driver'
type Permission = { id: string; label: string; description: string; group: string }
type Member = { name: string; email: string; department: string; role: Role; status: 'Active' | 'Invited' }

const roles: { name: Role; description: string; tone: string }[] = [
  { name: 'School director', description: 'Full access to all school operations and settings.', tone: 'director' },
  { name: 'Operations admin', description: 'Manage records, teams, and day-to-day workflows.', tone: 'admin' },
  { name: 'Teacher', description: 'Class registers, student records, and attendance.', tone: 'teacher' },
  { name: 'Transport manager', description: 'Fleet, routes, inspections, and trip operations.', tone: 'transport' },
  { name: 'Driver', description: 'Assigned routes, vehicle checks, and bus attendance.', tone: 'driver' },
]

const permissions: Permission[] = [
  { id: 'students.view', label: 'View student records', description: 'Browse student profiles and guardian details.', group: 'Students & attendance' },
  { id: 'students.manage', label: 'Manage student records', description: 'Add students and update their assignments.', group: 'Students & attendance' },
  { id: 'attendance.manage', label: 'Record attendance', description: 'Submit class registers and trip attendance.', group: 'Students & attendance' },
  { id: 'staff.manage', label: 'Manage staff', description: 'Invite staff and change role assignments.', group: 'People & access' },
  { id: 'access.manage', label: 'Manage roles & permissions', description: 'Change what each role can view and do.', group: 'People & access' },
  { id: 'fleet.manage', label: 'Manage fleet & routes', description: 'Edit vehicles, route plans, and assignments.', group: 'Transport' },
  { id: 'safety.manage', label: 'Manage inspections & repairs', description: 'Record inspections and approve repair work.', group: 'Transport' },
  { id: 'finance.view', label: 'View costs & reports', description: 'Access operating costs and export reports.', group: 'Finance & reports' },
  { id: 'finance.approve', label: 'Approve expenses', description: 'Review and approve fuel and repair costs.', group: 'Finance & reports' },
]

const initialMembers: Member[] = [
  { name: 'Anna Mwakalinga', email: 'anna.mwakalinga@mwangaza.ac.tz', department: 'Leadership', role: 'School director', status: 'Active' },
  { name: 'David Kweka', email: 'david.kweka@mwangaza.ac.tz', department: 'Administration', role: 'Operations admin', status: 'Active' },
  { name: 'Rehema Mollel', email: 'rehema.mollel@mwangaza.ac.tz', department: 'Teaching', role: 'Teacher', status: 'Active' },
  { name: 'Neema Peter', email: 'neema.peter@mwangaza.ac.tz', department: 'Transport', role: 'Transport manager', status: 'Active' },
  { name: 'Joseph Mushi', email: 'joseph.mushi@mwangaza.ac.tz', department: 'Transport', role: 'Driver', status: 'Active' },
]

const defaultPermissions: Record<Role, string[]> = {
  'School director': permissions.map(({ id }) => id),
  'Operations admin': ['students.view', 'students.manage', 'attendance.manage', 'staff.manage', 'fleet.manage', 'safety.manage', 'finance.view'],
  Teacher: ['students.view', 'attendance.manage'],
  'Transport manager': ['students.view', 'attendance.manage', 'fleet.manage', 'safety.manage', 'finance.view'],
  Driver: ['attendance.manage'],
}

export function AccessControl() {
  const [selectedRole, setSelectedRole] = useState<Role>('Operations admin')
  const [members, setMembers] = useState(initialMembers)
  const [rolePermissions, setRolePermissions] = useState(defaultPermissions)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<Role>('Teacher')

  const groupedPermissions = useMemo(() => permissions.reduce<Record<string, Permission[]>>((groups, permission) => {
    groups[permission.group] = [...(groups[permission.group] ?? []), permission]
    return groups
  }, {}), [])
  const roleMemberCount = (role: Role) => members.filter((member) => member.role === role).length

  const togglePermission = (permissionId: string, enabled: boolean) => {
    setRolePermissions((current) => ({
      ...current,
      [selectedRole]: enabled
        ? [...current[selectedRole], permissionId]
        : current[selectedRole].filter((item) => item !== permissionId),
    }))
    toast.success('Role permissions updated for this preview session.')
  }

  const inviteMember = () => {
    const name = inviteName.trim()
    const email = inviteEmail.trim().toLowerCase()
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Enter a name and a valid email address.')
      return
    }
    if (members.some((member) => member.email === email)) {
      toast.error('That email is already on the team.')
      return
    }
    setMembers((current) => [...current, { name, email, department: 'Not assigned', role: inviteRole, status: 'Invited' }])
    setInviteName('')
    setInviteEmail('')
    setInviteOpen(false)
    toast.success(`${name} added with the ${inviteRole} role.`)
  }

  return (
    <section className="access-control" aria-label="Role and permission management">
      <div className="access-intro">
        <div className="access-intro-icon"><ShieldCheck aria-hidden="true" /></div>
        <div><strong>Protect the right things</strong><p>Give every teammate the access they need for their role.</p></div>
        <Badge variant="secondary" className="access-demo-badge">Preview only</Badge>
        <Button className="primary-action access-invite" onClick={() => setInviteOpen(true)}><Plus data-icon="inline-start" />Invite staff</Button>
      </div>

      <div className="access-stat-grid">
        <Card className="access-stat"><CardContent><span><Users />Team members</span><strong>{members.length}</strong><small>{members.filter(({ status }) => status === 'Active').length} active · {members.filter(({ status }) => status === 'Invited').length} invited</small></CardContent></Card>
        <Card className="access-stat"><CardContent><span><Shield />Access roles</span><strong>{roles.length}</strong><small>Built for school operations</small></CardContent></Card>
        <Card className="access-stat"><CardContent><span><LockKeyhole />Permissions</span><strong>{permissions.length}</strong><small>Across 4 operational areas</small></CardContent></Card>
      </div>

      <div className="access-layout">
        <Card className="access-roles-card"><CardHeader><div><CardTitle>Roles</CardTitle><p>Choose a role to review its access.</p></div></CardHeader><CardContent className="access-role-list">
          {roles.map((role) => <button key={role.name} className={`access-role-option ${selectedRole === role.name ? 'access-role-selected' : ''}`} onClick={() => setSelectedRole(role.name)} aria-pressed={selectedRole === role.name}>
            <span className={`access-role-mark ${role.tone}`}><Shield aria-hidden="true" /></span><span className="access-role-copy"><strong>{role.name}</strong><small>{role.description}</small></span><span className="access-role-count">{roleMemberCount(role.name)}</span>
          </button>)}
          <div className="access-role-note"><LockKeyhole aria-hidden="true" /><span>Keep access limited to what each team member needs.</span></div>
        </CardContent></Card>

        <Card className="access-matrix-card"><CardHeader className="access-matrix-header"><div><CardTitle>{selectedRole} permissions</CardTitle><p>Switch access on or off for this role.</p></div><Badge variant="outline">{rolePermissions[selectedRole].length} of {permissions.length} enabled</Badge></CardHeader><CardContent className="access-matrix-content">
          {Object.entries(groupedPermissions).map(([group, items]) => <section className="access-permission-group" key={group} aria-label={group}>
            <h3>{group}</h3>
            {items.map((permission, index) => <div className="access-permission-row" key={permission.id}>
              <div className="access-permission-copy"><strong>{permission.label}</strong><small>{permission.description}</small></div>
              <Switch aria-label={`${permission.label} for ${selectedRole}`} checked={rolePermissions[selectedRole].includes(permission.id)} onCheckedChange={(checked) => togglePermission(permission.id, checked)} />
              {index < items.length - 1 && <Separator className="access-row-separator" />}
            </div>)}
          </section>)}
          <div className="access-save-note"><Check aria-hidden="true" />Changes apply immediately in this preview.</div>
        </CardContent></Card>
      </div>

      <Card className="access-team-card"><CardHeader className="access-team-header"><div><CardTitle>Team access</CardTitle><p>Assign a role to each person in your school.</p></div><Badge variant="secondary">{members.length} members</Badge></CardHeader><CardContent className="access-team-content">
        <div className="access-team-labels"><span>TEAM MEMBER</span><span>DEPARTMENT</span><span>ROLE</span><span>STATUS</span></div>
        {members.map((member) => <div className="access-member-row" key={member.email}>
          <div className="access-member-identity"><Avatar className="access-member-avatar"><AvatarFallback>{member.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</AvatarFallback></Avatar><span><strong>{member.name}</strong><small>{member.email}</small></span></div>
          <span className="access-member-department">{member.department}</span>
          <Select value={member.role} onValueChange={(value) => {
            if (!value) return
            setMembers((current) => current.map((item) => item.email === member.email ? { ...item, role: value as Role } : item))
            toast.success(`${member.name}'s role updated.`)
          }}><SelectTrigger className="access-member-role" aria-label={`Role for ${member.name}`}><SelectValue /></SelectTrigger><SelectContent>{roles.map(({ name }) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select>
          <Badge variant={member.status === 'Active' ? 'secondary' : 'outline'} className={member.status === 'Active' ? 'access-status-active' : 'access-status-invited'}>{member.status}</Badge>
        </div>)}
      </CardContent></Card>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}><DialogContent className="access-invite-dialog"><DialogHeader><DialogTitle>Invite a team member</DialogTitle><DialogDescription>Add a colleague and choose the access role they should start with.</DialogDescription></DialogHeader><div className="access-invite-fields"><label htmlFor="invite-name">Full name</label><Input id="invite-name" autoComplete="name" placeholder="e.g. Amina Hassan" value={inviteName} onChange={(event) => setInviteName(event.target.value)} /><label htmlFor="invite-email">Work email</label><Input id="invite-email" type="email" autoComplete="email" placeholder="name@school.ac.tz" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} /><label htmlFor="invite-role">Access role</label><Select value={inviteRole} onValueChange={(value) => value && setInviteRole(value as Role)}><SelectTrigger id="invite-role"><SelectValue /></SelectTrigger><SelectContent>{roles.map(({ name }) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select></div><DialogFooter><Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button><Button className="primary-action" onClick={inviteMember}><Plus data-icon="inline-start" />Add member</Button></DialogFooter></DialogContent></Dialog>
    </section>
  )
}
