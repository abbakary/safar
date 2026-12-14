'use client'

import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  Building2,
  Bus,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  ExternalLink,
  Globe,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Radio,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useSaasAuth } from '@/lib/school-ops/saas-auth'
import {
  PLAN_QUOTA_SPECS,
  computeTenantOperationalMetrics,
} from '@/lib/school-ops/tenant-metrics'
import type {
  PlatformAuditAction,
  SaasPlan,
  SaasUser,
  SchoolTenant,
  TenantOperationalMetrics,
  TenantStatus,
  UserRole,
} from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

type SuperAdminTab = 'Overview' | 'Tenants' | 'Users' | 'Plans & Audit'

const ALL_ROLES: UserRole[] = [
  'School director',
  'Transport manager',
  'HR manager',
  'Accountant',
  'Maintenance officer',
  'Driver',
  'Bus attendant',
  'Teacher',
  'Parent',
]

const PLANS: SaasPlan[] = ['Starter', 'Growth', 'Multi-Campus Network']
const TENANT_STATUSES: TenantStatus[] = ['Active', 'Trial', 'Suspended']

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'SA'
  return parts.map((p) => p[0]?.toUpperCase() ?? '').slice(0, 2).join('')
}

function statusTone(status: TenantStatus) {
  if (status === 'Active') return 'border-[#b9decb] bg-[#e9f5ee] text-[#14654f]'
  if (status === 'Trial') return 'border-[#ebd5a4] bg-[#fbf4e3] text-[#8c5d12]'
  return 'border-[#e8c1ba] bg-[#fbf0ee] text-[#9b3d2d]'
}

function actionBadgeTone(action: PlatformAuditAction) {
  if (action.includes('DELETED') || action.includes('REMOVED')) {
    return 'border-[#e8c1ba] bg-[#fbf0ee] text-[#9b3d2d]'
  }
  if (action.includes('STATUS') || action.includes('RESET')) {
    return 'border-[#ebd5a4] bg-[#fbf4e3] text-[#8c5d12]'
  }
  return 'border-[#cde2d6] bg-[#eef6f1] text-[#176f5f]'
}

function QuotaBar({ used, max, label }: { used: number; max: number; label: string }) {
  const safeMax = Math.max(1, max)
  const pct = Math.min(100, Math.round((used / safeMax) * 100))
  const high = pct >= 85
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-[#5a6c65]">{label}</span>
        <span className="font-mono font-semibold tabular-nums text-[#19332e]">
          {used} / {max.toLocaleString()}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e8efeb]">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            high ? 'bg-[#d97706]' : 'bg-[#176f5f]',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export function SuperAdminPortal() {
  const {
    tenants,
    users,
    currentUser,
    activeSchool,
    platformAuditLogs,
    goToLanding,
    logout,
    enterTenantWorkspace,
    provisionTenantByAdmin,
    updateTenantByAdmin,
    resetTenantWorkspaceByAdmin,
    deleteTenantByAdmin,
    createPlatformUserByAdmin,
    updatePlatformUserByAdmin,
    removePlatformUserByAdmin,
  } = useSaasAuth()

  const [activeTab, setActiveTab] = useState<SuperAdminTab>('Overview')
  const [mobileNav, setMobileNav] = useState(false)
  const [tenantSearch, setTenantSearch] = useState('')
  const [tenantStatusFilter, setTenantStatusFilter] = useState<'All' | TenantStatus>('All')
  const [tenantPlanFilter, setTenantPlanFilter] = useState<'All' | SaasPlan>('All')
  const [userSearch, setUserSearch] = useState('')
  const [userKindFilter, setUserKindFilter] = useState<'All' | 'SuperAdmin' | 'SchoolUser'>('All')
  const [auditSearch, setAuditSearch] = useState('')
  const [metricsVersion, setMetricsVersion] = useState(0)

  // Provision / Edit Tenant Modal
  const [provisionOpen, setProvisionOpen] = useState(false)
  const [provName, setProvName] = useState('')
  const [provCode, setProvCode] = useState('')
  const [provCity, setProvCity] = useState('Dar es Salaam')
  const [provCountry, setProvCountry] = useState('Tanzania')
  const [provPlan, setProvPlan] = useState<SaasPlan>('Growth')
  const [provStatus, setProvStatus] = useState<TenantStatus>('Active')
  const [provCampuses, setProvCampuses] = useState('Main Campus, North Annex')
  const [provSeedMode, setProvSeedMode] = useState<'sample' | 'clean'>('clean')
  const [provEmail, setProvEmail] = useState('')
  const [provPhone, setProvPhone] = useState('')
  const [provMaxBuses, setProvMaxBuses] = useState(String(PLAN_QUOTA_SPECS.Growth.defaultMaxBuses))
  const [provMaxStudents, setProvMaxStudents] = useState(String(PLAN_QUOTA_SPECS.Growth.defaultMaxStudents))
  const [provTrialEndsAt, setProvTrialEndsAt] = useState('2027-01-15')
  const [provNotes, setProvNotes] = useState('')

  const [editTenant, setEditTenant] = useState<SchoolTenant | null>(null)
  const [editName, setEditName] = useState('')
  const [editCode, setEditCode] = useState('')
  const [editCity, setEditCity] = useState('')
  const [editCountry, setEditCountry] = useState('')
  const [editPlan, setEditPlan] = useState<SaasPlan>('Growth')
  const [editStatus, setEditStatus] = useState<TenantStatus>('Active')
  const [editCampuses, setEditCampuses] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editMaxBuses, setEditMaxBuses] = useState('')
  const [editMaxStudents, setEditMaxStudents] = useState('')
  const [editTrialEndsAt, setEditTrialEndsAt] = useState('')
  const [editNotes, setEditNotes] = useState('')

  const [confirmResetTenant, setConfirmResetTenant] = useState<SchoolTenant | null>(null)
  const [confirmDeleteTenant, setConfirmDeleteTenant] = useState<SchoolTenant | null>(null)

  // Create / Edit User Modal
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<SaasUser | null>(null)
  const [uFullName, setUFullName] = useState('')
  const [uEmail, setUEmail] = useState('')
  const [uPassword, setUPassword] = useState('godrop123')
  const [uRole, setURole] = useState<UserRole>('School director')
  const [uIsSuperAdmin, setUIsSuperAdmin] = useState(false)
  const [uSchoolIds, setUSchoolIds] = useState<string[]>([])
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<SaasUser | null>(null)

  const tenantRows = useMemo(() => {
    void metricsVersion
    return tenants.map((school) => ({
      school,
      metrics: computeTenantOperationalMetrics(school),
      spec: PLAN_QUOTA_SPECS[school.plan] ?? PLAN_QUOTA_SPECS.Growth,
      status: (school.status ?? 'Active') as TenantStatus,
    }))
  }, [tenants, metricsVersion])

  const platformTotals = useMemo(() => {
    let activeCount = 0
    let trialCount = 0
    let suspendedCount = 0
    let totalVehicles = 0
    let totalStudents = 0
    let totalActiveTrips = 0
    let totalGpsConnected = 0
    let totalRestrictedBuses = 0
    let totalOpenRepairs = 0
    let totalCampuses = 0
    let monthlyMrrUsd = 0

    tenantRows.forEach(({ school, metrics, spec, status }) => {
      if (status === 'Active') {
        activeCount++
        monthlyMrrUsd += spec.monthlyUsd
      } else if (status === 'Trial') {
        trialCount++
      } else {
        suspendedCount++
      }
      totalVehicles += metrics.vehicleCount
      totalStudents += metrics.studentCount
      totalActiveTrips += metrics.activeTripsCount
      totalGpsConnected += metrics.gpsConnectedCount
      totalRestrictedBuses += metrics.restrictedBusesCount
      totalOpenRepairs += metrics.openRepairsCount
      totalCampuses += school.campuses.length
    })

    return {
      totalSchools: tenants.length,
      activeCount,
      trialCount,
      suspendedCount,
      totalVehicles,
      totalStudents,
      totalActiveTrips,
      totalGpsConnected,
      totalRestrictedBuses,
      totalOpenRepairs,
      totalCampuses,
      monthlyMrrUsd,
      totalUsers: users.length,
      superAdminsCount: users.filter((u) => u.isSuperAdmin).length,
    }
  }, [tenantRows, tenants.length, users])

  const filteredTenantRows = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase()
    return tenantRows.filter(({ school, status }) => {
      if (tenantStatusFilter !== 'All' && status !== tenantStatusFilter) return false
      if (tenantPlanFilter !== 'All' && school.plan !== tenantPlanFilter) return false
      if (!q) return true
      return (
        school.name.toLowerCase().includes(q) ||
        school.code.toLowerCase().includes(q) ||
        school.city.toLowerCase().includes(q) ||
        school.contactEmail.toLowerCase().includes(q) ||
        school.campuses.some((c) => c.toLowerCase().includes(q))
      )
    })
  }, [tenantRows, tenantSearch, tenantStatusFilter, tenantPlanFilter])

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return users.filter((u) => {
      if (userKindFilter === 'SuperAdmin' && !u.isSuperAdmin) return false
      if (userKindFilter === 'SchoolUser' && u.isSuperAdmin) return false
      if (!q) return true
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      )
    })
  }, [users, userSearch, userKindFilter])

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase()
    if (!q) return platformAuditLogs
    return platformAuditLogs.filter(
      (evt) =>
        evt.targetLabel.toLowerCase().includes(q) ||
        evt.action.toLowerCase().includes(q) ||
        evt.actorEmail.toLowerCase().includes(q) ||
        evt.details.toLowerCase().includes(q),
    )
  }, [platformAuditLogs, auditSearch])

  const openEditTenantModal = (school: SchoolTenant) => {
    const spec = PLAN_QUOTA_SPECS[school.plan] ?? PLAN_QUOTA_SPECS.Growth
    setEditTenant(school)
    setEditName(school.name)
    setEditCode(school.code)
    setEditCity(school.city)
    setEditCountry(school.country)
    setEditPlan(school.plan)
    setEditStatus(school.status ?? 'Active')
    setEditCampuses(school.campuses.join(', '))
    setEditEmail(school.contactEmail)
    setEditPhone(school.contactPhone ?? '')
    setEditMaxBuses(String(school.maxBuses ?? spec.defaultMaxBuses))
    setEditMaxStudents(String(school.maxStudents ?? spec.defaultMaxStudents))
    setEditTrialEndsAt(school.trialEndsAt ?? '')
    setEditNotes(school.notes ?? '')
  }

  const openCreateUserModal = () => {
    setEditingUser(null)
    setUFullName('')
    setUEmail('')
    setUPassword('godrop123')
    setURole('School director')
    setUIsSuperAdmin(false)
    setUSchoolIds(tenants[0] ? [tenants[0].id] : [])
    setUserModalOpen(true)
  }

  const openEditUserModal = (user: SaasUser) => {
    setEditingUser(user)
    setUFullName(user.fullName)
    setUEmail(user.email)
    setUPassword(user.password)
    setURole(user.role)
    setUIsSuperAdmin(Boolean(user.isSuperAdmin))
    setUSchoolIds(user.schoolIds)
    setUserModalOpen(true)
  }

  const handleSaveProvision = (e: React.FormEvent) => {
    e.preventDefault()
    const res = provisionTenantByAdmin({
      schoolName: provName,
      code: provCode,
      city: provCity,
      country: provCountry,
      plan: provPlan,
      status: provStatus,
      campuses: provCampuses.split(',').map((s) => s.trim()).filter(Boolean),
      seedMode: provSeedMode,
      contactEmail: provEmail,
      contactPhone: provPhone,
      maxBuses: Number(provMaxBuses) || undefined,
      maxStudents: Number(provMaxStudents) || undefined,
      trialEndsAt: provTrialEndsAt,
      notes: provNotes,
    })
    if (!res.ok) {
      toast.error(res.error ?? 'Unable to provision tenant.')
      return
    }
    toast.success(`Provisioned ${res.school?.name} (${res.school?.code}).`)
    setProvisionOpen(false)
    setProvName('')
    setProvCode('')
    setProvEmail('')
    setProvPhone('')
    setProvNotes('')
  }

  const handleSaveEditTenant = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTenant) return
    const res = updateTenantByAdmin(editTenant.id, {
      name: editName.trim() || editTenant.name,
      code: editCode.trim().toUpperCase() || editTenant.code,
      city: editCity.trim() || editTenant.city,
      country: editCountry.trim() || editTenant.country,
      plan: editPlan,
      status: editStatus,
      campuses: editCampuses.split(',').map((s) => s.trim()).filter(Boolean),
      contactEmail: editEmail.trim() || editTenant.contactEmail,
      contactPhone: editPhone.trim() || undefined,
      maxBuses: Number(editMaxBuses) || PLAN_QUOTA_SPECS[editPlan].defaultMaxBuses,
      maxStudents: Number(editMaxStudents) || PLAN_QUOTA_SPECS[editPlan].defaultMaxStudents,
      trialEndsAt: editStatus === 'Trial' ? editTrialEndsAt.trim() || undefined : undefined,
      notes: editNotes.trim() || undefined,
    })
    if (!res.ok) {
      toast.error(res.error ?? 'Failed to update tenant.')
      return
    }
    toast.success(`Saved updates for ${editName || editTenant.name}.`)
    setEditTenant(null)
  }

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingUser) {
      const res = updatePlatformUserByAdmin(editingUser.id, {
        fullName: uFullName,
        email: uEmail,
        password: uPassword,
        role: uRole,
        isSuperAdmin: uIsSuperAdmin,
        schoolIds: uSchoolIds,
      })
      if (!res.ok) {
        toast.error(res.error ?? 'Unable to update user.')
        return
      }
      toast.success(`Updated user ${uFullName}.`)
      setUserModalOpen(false)
    } else {
      const res = createPlatformUserByAdmin({
        fullName: uFullName,
        email: uEmail,
        password: uPassword,
        role: uRole,
        isSuperAdmin: uIsSuperAdmin,
        schoolIds: uSchoolIds,
      })
      if (!res.ok) {
        toast.error(res.error ?? 'Unable to create user.')
        return
      }
      toast.success(`Created account for ${res.user?.fullName}.`)
      setUserModalOpen(false)
    }
  }

  const exportPlatformAuditCsv = () => {
    if (filteredAuditLogs.length === 0) {
      toast.info('No platform audit events match the current filter.')
      return
    }
    const headers = ['Timestamp', 'Actor', 'Email', 'Action', 'Target', 'Details']
    const csv = [
      headers.join(','),
      ...filteredAuditLogs.map((e) =>
        [e.timestamp, e.actorName, e.actorEmail, e.action, e.targetLabel, e.details]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(','),
      ),
    ].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'godrop-platform-audit-log.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Exported platform audit ledger CSV.')
  }

  const navItems: Array<{ id: SuperAdminTab; label: string; icon: typeof LayoutDashboard; count?: string }> = [
    { id: 'Overview', label: 'Platform Overview', icon: LayoutDashboard },
    { id: 'Tenants', label: 'School Tenants', icon: Building2, count: String(tenants.length) },
    { id: 'Users', label: 'Users & Admins', icon: Users, count: String(users.length) },
    { id: 'Plans & Audit', label: 'Plans & Audit Trail', icon: ClipboardList, count: String(platformAuditLogs.length) },
  ]

  return (
    <TooltipProvider>
      <div className="app-shell">
        {/* Sunset-themed Super Admin Sidebar */}
        <aside className={cn('sidebar', mobileNav && 'sidebar-open')}>
          <div className="brand-row">
            <div className="brand-mark">
              <ShieldCheck aria-hidden="true" />
            </div>
            <div className="brand-copy">
              <span>go drop</span>
              <small>SUPER ADMIN CONSOLE</small>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="mobile-close"
              aria-label="Close navigation"
              onClick={() => setMobileNav(false)}
            >
              <X />
            </Button>
          </div>

          <div className="mt-4 rounded-xl border border-white/75 bg-white/80 p-3 backdrop-blur-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#544473]">
                Platform Scope
              </span>
              <Badge className="border-0 bg-[#4b2b82] px-2 py-0.5 text-[11px] font-semibold text-white">
                Root
              </Badge>
            </div>
            <div className="mt-1.5 font-display text-[13.5px] font-bold text-[#24183d]">
              {tenants.length} Registered Schools
            </div>
            <div className="mt-0.5 text-[12px] text-[#5b4d78]">
              {platformTotals.totalCampuses} campuses · {platformTotals.totalVehicles} vehicles
            </div>
          </div>

          <div className="sidebar-divider" />

          <nav className="side-nav" aria-label="Platform navigation">
            <div className="nav-group">
              <div className="nav-label">Platform Operations</div>
              {navItems.map(({ id, label, icon: Icon, count }) => (
                <button
                  key={id}
                  type="button"
                  className={cn('nav-item', activeTab === id && 'nav-active')}
                  onClick={() => {
                    setActiveTab(id)
                    setMobileNav(false)
                  }}
                >
                  <Icon className="nav-icon" aria-hidden="true" />
                  <span>{label}</span>
                  {count && <span className="nav-count">{count}</span>}
                </button>
              ))}
            </div>

            <div className="nav-group">
              <div className="nav-label">Quick Tenant Jump</div>
              {tenants.slice(0, 5).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="nav-item"
                  onClick={() => {
                    enterTenantWorkspace(t.id)
                    toast.success(`Entered ${t.name} ERP workspace.`)
                  }}
                >
                  <Bus className="nav-icon" aria-hidden="true" />
                  <span className="truncate">{t.name}</span>
                  <ArrowUpRight className="ml-auto h-3.5 w-3.5 shrink-0 text-[#5b4a7a]" />
                </button>
              ))}
            </div>
          </nav>

          <div className="sidebar-bottom">
            {activeSchool && (
              <button
                type="button"
                className="nav-item bottom-link"
                onClick={() => {
                  enterTenantWorkspace(activeSchool.id)
                  toast.info(`Switched to ${activeSchool.name} ERP.`)
                }}
              >
                <ExternalLink className="nav-icon" aria-hidden="true" />
                <span className="truncate">Open {activeSchool.code} ERP</span>
              </button>
            )}

            <div className="user-card">
              <Avatar className="user-avatar">
                <AvatarFallback>{getInitials(currentUser?.fullName ?? 'Platform Ops')}</AvatarFallback>
              </Avatar>
              <div className="user-meta">
                <strong className="truncate">{currentUser?.fullName ?? 'Platform Operations'}</strong>
                <small className="truncate">Super Administrator</small>
              </div>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      aria-label="Sign out"
                      className="dots-button"
                      onClick={() => {
                        logout()
                        toast.info('Signed out of Go Drop Platform Console.')
                      }}
                    />
                  }
                >
                  <LogOut className="h-3.5 w-3.5" />
                </TooltipTrigger>
                <TooltipContent>Sign out</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <div className="topbar-left">
              <Button
                variant="ghost"
                size="icon"
                className="mobile-menu shrink-0"
                aria-label="Open navigation"
                onClick={() => setMobileNav(true)}
              >
                <Menu />
              </Button>
              <div className="breadcrumb">
                <button
                  type="button"
                  onClick={goToLanding}
                  className="shrink-0 whitespace-nowrap cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-medium text-[#64756d] hover:text-[#124c42] hover:underline"
                >
                  Go Drop
                </button>
                <span aria-hidden="true" className="text-[#b0bab4]">/</span>
                <span className="hidden shrink-0 whitespace-nowrap lg:inline">Platform Operations</span>
                <span aria-hidden="true" className="hidden shrink-0 text-[#b0bab4] lg:inline">/</span>
                <strong className="shrink-0 whitespace-nowrap">{activeTab}</strong>
              </div>
            </div>

            <div className="topbar-actions">
              <Badge
                variant="outline"
                className="hidden shrink-0 whitespace-nowrap border-[#d8ccef] bg-[#f5effc] text-[11.5px] font-semibold text-[#45257a] md:inline-flex"
              >
                Super Admin Mode
              </Badge>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setMetricsVersion((v) => v + 1)
                  toast.info('Refreshed live tenant telemetry & storage metrics.')
                }}
                className="hidden h-8 shrink-0 whitespace-nowrap border-[#d7e5dd] text-[12px] font-semibold text-[#31584e] sm:inline-flex"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Refresh Metrics
              </Button>
              <Button
                size="sm"
                onClick={() => setProvisionOpen(true)}
                className="primary-action h-8 shrink-0 whitespace-nowrap px-3 text-[12px] font-semibold"
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Provision School
              </Button>
              <Avatar className="top-avatar shrink-0">
                <AvatarFallback>{getInitials(currentUser?.fullName ?? 'SA')}</AvatarFallback>
              </Avatar>
            </div>
          </header>

          <div className="page-content space-y-6">
            {/* OVERVIEW TAB */}
            {activeTab === 'Overview' && (
              <>
                <div className="welcome-row">
                  <div>
                    <div className="eyebrow">
                      <span className="eyebrow-dot" />
                      MULTI-TENANT PLATFORM CONTROL · {platformTotals.totalSchools} SCHOOLS · {platformTotals.totalUsers} ACCOUNTS
                    </div>
                    <h1>Platform Operations Overview</h1>
                    <p className="welcome-subtitle">
                      Monitor school subscriptions, live fleet &amp; student quotas, GPS connectivity, and tenant lifecycle across Go Drop.
                    </p>
                  </div>
                  <div className="welcome-actions">
                    <Button variant="outline" className="whitespace-nowrap shrink-0" onClick={() => setActiveTab('Tenants')}>
                      <Building2 className="mr-1.5 h-4 w-4" />
                      Manage Tenants
                    </Button>
                    <Button className="primary-action whitespace-nowrap shrink-0" onClick={() => setProvisionOpen(true)}>
                      <Plus className="mr-1.5 h-4 w-4" />
                      Provision School
                    </Button>
                  </div>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                  <Card className="border-[#e2eae5]">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#5a6c65]">
                        <span>School Tenants</span>
                        <Building2 className="h-4 w-4 text-[#176f5f]" />
                      </div>
                      <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[#19332e]">
                        {platformTotals.totalSchools}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[#5a6c65]">
                        <span className="font-mono font-semibold text-[#14654f]">{platformTotals.activeCount} Active</span>
                        <span>·</span>
                        <span className="font-mono font-semibold text-[#8c5d12]">{platformTotals.trialCount} Trial</span>
                        <span>·</span>
                        <span className="font-mono font-semibold text-[#9b3d2d]">{platformTotals.suspendedCount} Suspended</span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-[#e2eae5]">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#5a6c65]">
                        <span>Fleet &amp; Live GPS</span>
                        <Bus className="h-4 w-4 text-[#176f5f]" />
                      </div>
                      <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[#19332e]">
                        {platformTotals.totalVehicles}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[#5a6c65]">
                        <span className="font-mono font-semibold text-[#176f5f]">
                          {platformTotals.totalGpsConnected} GPS online
                        </span>
                        <span>·</span>
                        <span className="font-mono">{platformTotals.totalActiveTrips} trips active</span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-[#e2eae5]">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#5a6c65]">
                        <span>Transport Students</span>
                        <GraduationCap className="h-4 w-4 text-[#176f5f]" />
                      </div>
                      <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[#19332e]">
                        {platformTotals.totalStudents.toLocaleString()}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[#5a6c65]">
                        <span className="font-mono">{platformTotals.totalCampuses} campuses</span>
                        <span>·</span>
                        <span className="font-mono text-[#b45309]">{platformTotals.totalRestrictedBuses} restricted buses</span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-[#e2eae5]">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#5a6c65]">
                        <span>Active Plan MRR</span>
                        <CreditCard className="h-4 w-4 text-[#176f5f]" />
                      </div>
                      <div className="mt-2 font-display text-3xl font-bold tabular-nums text-[#19332e]">
                        ${platformTotals.monthlyMrrUsd.toLocaleString()}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-[12px] text-[#5a6c65]">
                        <span className="font-mono">{platformTotals.totalUsers} users</span>
                        <span>·</span>
                        <span className="font-mono">{platformTotals.superAdminsCount} super admins</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Tenant Quota & Health Matrix */}
                <div className="grid gap-5 lg:grid-cols-12">
                  <div className="space-y-3.5 lg:col-span-8">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-[#19332e]">
                        Tenant Fleet &amp; Plan Quota Utilization
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('Tenants')}
                        className="cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-semibold text-[#176f5f] hover:underline"
                      >
                        View all tenants →
                      </button>
                    </div>

                    <div className="grid gap-3.5 md:grid-cols-2">
                      {tenantRows.map(({ school, metrics, spec, status }) => (
                        <Card key={school.id} className="border-[#e2eae5]">
                          <CardContent className="p-5 space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[12px] font-bold text-[#176f5f]">{school.code}</span>
                                  <Badge variant="outline" className={cn('text-[11px] font-semibold', statusTone(status))}>
                                    {status}
                                  </Badge>
                                </div>
                                <h3 className="mt-1 truncate font-display text-base font-bold text-[#19332e]">
                                  {school.name}
                                </h3>
                                <p className="text-[12px] text-[#5a6c65]">
                                  {school.city}, {school.country} · {school.plan} (${spec.monthlyUsd}/mo)
                                </p>
                              </div>
                              <Badge variant="outline" className="shrink-0 border-[#dde7e1] bg-[#f7faf8] text-[11px] text-[#52645e]">
                                {metrics.storageSource === 'persisted' ? 'Live storage' : 'Seed state'}
                              </Badge>
                            </div>

                            <div className="space-y-2.5">
                              <QuotaBar
                                used={metrics.vehicleCount}
                                max={school.maxBuses ?? spec.defaultMaxBuses}
                                label="Vehicles vs plan limit"
                              />
                              <QuotaBar
                                used={metrics.studentCount}
                                max={school.maxStudents ?? spec.defaultMaxStudents}
                                label="Students vs plan limit"
                              />
                            </div>

                            <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#ebf1ed] bg-[#f8fbf9] p-2.5 text-center">
                              <div>
                                <div className="font-mono text-[13px] font-bold tabular-nums text-[#19332e]">
                                  {metrics.activeTripsCount}
                                </div>
                                <div className="text-[11px] text-[#64756d]">Active trips</div>
                              </div>
                              <div>
                                <div className="font-mono text-[13px] font-bold tabular-nums text-[#176f5f]">
                                  {metrics.gpsConnectedCount}
                                </div>
                                <div className="text-[11px] text-[#64756d]">GPS online</div>
                              </div>
                              <div>
                                <div className="font-mono text-[13px] font-bold tabular-nums text-[#9b3d2d]">
                                  {metrics.restrictedBusesCount + metrics.openRepairsCount}
                                </div>
                                <div className="text-[11px] text-[#64756d]">Holds / repairs</div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openEditTenantModal(school)}
                                className="h-8 whitespace-nowrap shrink-0 border-[#d6e2db] text-[12px] font-semibold text-[#31584e]"
                              >
                                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                Configure
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  enterTenantWorkspace(school.id)
                                  toast.success(`Entered ${school.name} workspace.`)
                                }}
                                className="primary-action h-8 whitespace-nowrap shrink-0 text-[12px] font-semibold"
                              >
                                Open ERP
                                <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>

                  {/* Recent Audit Activity */}
                  <div className="space-y-3.5 lg:col-span-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-[#19332e]">
                        Recent Platform Activity
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('Plans & Audit')}
                        className="cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-semibold text-[#176f5f] hover:underline"
                      >
                        Full audit →
                      </button>
                    </div>
                    <Card className="border-[#e2eae5]">
                      <CardContent className="divide-y divide-[#eef3ef] p-0">
                        {platformAuditLogs.slice(0, 6).map((evt) => (
                          <div key={evt.id} className="p-4 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <Badge variant="outline" className={cn('font-mono text-[10.5px] font-semibold', actionBadgeTone(evt.action))}>
                                {evt.action}
                              </Badge>
                              <span className="font-mono text-[11px] tabular-nums text-[#76857f]">
                                {evt.timestamp}
                              </span>
                            </div>
                            <div className="text-[13px] font-semibold text-[#19332e]">{evt.targetLabel}</div>
                            <p className="text-[12px] leading-snug text-[#5a6c65]">{evt.details}</p>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </>
            )}

            {/* TENANTS TAB */}
            {activeTab === 'Tenants' && (
              <div className="space-y-4">
                <div className="welcome-row">
                  <div>
                    <div className="eyebrow"><span className="eyebrow-dot" /> TENANT LIFECYCLE &amp; QUOTAS</div>
                    <h1>School Tenants</h1>
                    <p className="welcome-subtitle">
                      Provision new schools, manage subscription plans, update campus lists, suspend or reactivate tenants, and inspect live ERP workspaces.
                    </p>
                  </div>
                  <div className="welcome-actions">
                    <Button className="primary-action whitespace-nowrap shrink-0" onClick={() => setProvisionOpen(true)}>
                      <Plus className="mr-1.5 h-4 w-4" />
                      Provision School
                    </Button>
                  </div>
                </div>

                {/* Filters */}
                <Card className="border-[#e2eae5]">
                  <CardContent className="flex flex-wrap items-center gap-3 p-4">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76857f]" />
                      <Input
                        value={tenantSearch}
                        onChange={(e) => setTenantSearch(e.target.value)}
                        placeholder="Search school name, code, city, campus, or email..."
                        className="h-9 pl-9 text-[13px]"
                      />
                    </div>
                    <Select value={tenantStatusFilter} onValueChange={(v) => v && setTenantStatusFilter(v as 'All' | TenantStatus)}>
                      <SelectTrigger className="h-9 w-[150px] text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All statuses</SelectItem>
                        {TENANT_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={tenantPlanFilter} onValueChange={(v) => v && setTenantPlanFilter(v as 'All' | SaasPlan)}>
                      <SelectTrigger className="h-9 w-[200px] text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All plans</SelectItem>
                        {PLANS.map((p) => (
                          <SelectItem key={p} value={p}>{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </CardContent>
                </Card>

                {/* Tenant Directory Table */}
                <Card className="border-[#e2eae5] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#e6ece8] bg-[#f8fbf9] text-[11.5px] font-bold uppercase tracking-wider text-[#5a6c65]">
                          <th className="px-4 py-3">School &amp; Code</th>
                          <th className="px-4 py-3">Plan &amp; Status</th>
                          <th className="px-4 py-3">Campuses</th>
                          <th className="px-4 py-3 text-right">Buses</th>
                          <th className="px-4 py-3 text-right">Students</th>
                          <th className="px-4 py-3 text-right">GPS / Trips</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef3ef]">
                        {filteredTenantRows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-10 text-center text-[#64756d]">
                              No schools match your current search or filter criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredTenantRows.map(({ school, metrics, spec, status }) => {
                            const maxBuses = school.maxBuses ?? spec.defaultMaxBuses
                            const maxStudents = school.maxStudents ?? spec.defaultMaxStudents
                            return (
                              <tr key={school.id} className="hover:bg-[#f9fcfa]">
                                <td className="px-4 py-3.5 align-top">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[12px] font-bold text-[#176f5f]">
                                      {school.code}
                                    </span>
                                    <span className="font-semibold text-[#19332e]">{school.name}</span>
                                  </div>
                                  <div className="mt-0.5 text-[12px] text-[#5a6c65]">
                                    {school.city}, {school.country} · {school.contactEmail}
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 align-top">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <Badge variant="outline" className={cn('text-[11px] font-semibold', statusTone(status))}>
                                      {status}
                                    </Badge>
                                    <span className="text-[12px] font-medium text-[#314840]">{school.plan}</span>
                                  </div>
                                  <div className="mt-1 font-mono text-[11.5px] text-[#64756d]">
                                    ${spec.monthlyUsd}/mo · {metrics.storageSource}
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 align-top">
                                  <div className="text-[12.5px] text-[#19332e]">
                                    {school.campuses.join(', ')}
                                  </div>
                                  <div className="mt-0.5 text-[11.5px] text-[#64756d]">
                                    {metrics.routeCount} routes · {metrics.driverCount} drivers
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                                  <div className="font-semibold text-[#19332e]">
                                    {metrics.vehicleCount} / {maxBuses}
                                  </div>
                                  {metrics.restrictedBusesCount > 0 && (
                                    <div className="text-[11px] text-[#9b3d2d]">
                                      {metrics.restrictedBusesCount} restricted
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                                  <div className="font-semibold text-[#19332e]">
                                    {metrics.studentCount.toLocaleString()} / {maxStudents.toLocaleString()}
                                  </div>
                                  <div className="text-[11px] text-[#64756d]">
                                    {metrics.staffCount} staff
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                                  <div className="font-semibold text-[#176f5f]">
                                    {metrics.gpsConnectedCount} GPS
                                  </div>
                                  <div className="text-[11px] text-[#64756d]">
                                    {metrics.activeTripsCount} trips live
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 text-right align-top">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <Button
                                      size="sm"
                                      onClick={() => {
                                        enterTenantWorkspace(school.id)
                                        toast.success(`Entered ${school.name} ERP workspace.`)
                                      }}
                                      className="primary-action h-8 whitespace-nowrap shrink-0 px-2.5 text-[12px]"
                                    >
                                      Enter ERP
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => openEditTenantModal(school)}
                                      className="h-8 whitespace-nowrap shrink-0 px-2.5 text-[12px]"
                                      aria-label={`Edit ${school.name}`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setConfirmResetTenant(school)}
                                      className="h-8 whitespace-nowrap shrink-0 px-2.5 text-[12px]"
                                      aria-label={`Reset workspace for ${school.name}`}
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setConfirmDeleteTenant(school)}
                                      className="h-8 whitespace-nowrap shrink-0 px-2.5 text-[12px] text-[#9b3d2d] hover:bg-[#fbf0ee]"
                                      aria-label={`Delete ${school.name}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            )
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}

            {/* USERS & ADMINS TAB */}
            {activeTab === 'Users' && (
              <div className="space-y-4">
                <div className="welcome-row">
                  <div>
                    <div className="eyebrow"><span className="eyebrow-dot" /> PLATFORM IDENTITIES &amp; SCHOOL ACCESS</div>
                    <h1>Users &amp; Administrators</h1>
                    <p className="welcome-subtitle">
                      Manage school directors, transport managers, and Go Drop Super Admin accounts across tenants.
                    </p>
                  </div>
                  <div className="welcome-actions">
                    <Button className="primary-action whitespace-nowrap shrink-0" onClick={openCreateUserModal}>
                      <UserPlus className="mr-1.5 h-4 w-4" />
                      Create Account
                    </Button>
                  </div>
                </div>

                <Card className="border-[#e2eae5]">
                  <CardContent className="flex flex-wrap items-center gap-3 p-4">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76857f]" />
                      <Input
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search by full name, email, or role..."
                        className="h-9 pl-9 text-[13px]"
                      />
                    </div>
                    <Select value={userKindFilter} onValueChange={(v) => v && setUserKindFilter(v as 'All' | 'SuperAdmin' | 'SchoolUser')}>
                      <SelectTrigger className="h-9 w-[190px] text-[13px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All platform accounts</SelectItem>
                        <SelectItem value="SuperAdmin">Super Admins only</SelectItem>
                        <SelectItem value="SchoolUser">School staff accounts</SelectItem>
                      </SelectContent>
                    </Select>
                  </CardContent>
                </Card>

                <Card className="border-[#e2eae5] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#e6ece8] bg-[#f8fbf9] text-[11.5px] font-bold uppercase tracking-wider text-[#5a6c65]">
                          <th className="px-4 py-3">User</th>
                          <th className="px-4 py-3">Role &amp; Privilege</th>
                          <th className="px-4 py-3">Assigned Schools</th>
                          <th className="px-4 py-3">Created</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef3ef]">
                        {filteredUsers.map((u) => {
                          const assignedNames = u.schoolIds
                            .map((sid) => tenants.find((t) => t.id === sid)?.name ?? sid)
                            .join(', ')
                          return (
                            <tr key={u.id} className="hover:bg-[#f9fcfa]">
                              <td className="px-4 py-3.5">
                                <div className="font-semibold text-[#19332e]">{u.fullName}</div>
                                <div className="font-mono text-[12px] text-[#5a6c65]">{u.email}</div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[#19332e]">{u.role}</span>
                                  {u.isSuperAdmin && (
                                    <Badge className="border-0 bg-[#4b2b82] text-[11px] font-semibold text-white">
                                      Super Admin
                                    </Badge>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-[12.5px] text-[#52645e]">
                                {u.isSuperAdmin
                                  ? `All platform schools (${tenants.length})`
                                  : assignedNames || 'No school assigned'}
                              </td>
                              <td className="px-4 py-3.5 font-mono text-[12px] tabular-nums text-[#64756d]">
                                {u.createdAt}
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => openEditUserModal(u)}
                                    className="h-8 whitespace-nowrap shrink-0 px-2.5 text-[12px]"
                                  >
                                    <Pencil className="mr-1 h-3.5 w-3.5" />
                                    Edit
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={u.id === currentUser?.id}
                                    onClick={() => setConfirmDeleteUser(u)}
                                    className="h-8 whitespace-nowrap shrink-0 px-2.5 text-[12px] text-[#9b3d2d] hover:bg-[#fbf0ee]"
                                    aria-label={`Delete ${u.fullName}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}

            {/* PLANS & AUDIT TAB */}
            {activeTab === 'Plans & Audit' && (
              <div className="space-y-6">
                <div className="welcome-row">
                  <div>
                    <div className="eyebrow"><span className="eyebrow-dot" /> LICENSING TIERS &amp; GOVERNANCE LEDGER</div>
                    <h1>Plans &amp; Platform Audit Trail</h1>
                    <p className="welcome-subtitle">
                      Review plan quota defaults across all tiers and export immutable platform-level administrative events.
                    </p>
                  </div>
                  <div className="welcome-actions">
                    <Button variant="outline" className="whitespace-nowrap shrink-0" onClick={exportPlatformAuditCsv}>
                      <Download className="mr-1.5 h-4 w-4" />
                      Export Audit CSV
                    </Button>
                  </div>
                </div>

                {/* Plan Specs Cards */}
                <div className="grid gap-4 md:grid-cols-3">
                  {PLANS.map((planName) => {
                    const spec = PLAN_QUOTA_SPECS[planName]
                    const subscriberCount = tenants.filter((t) => t.plan === planName).length
                    const activeSubscribers = tenants.filter(
                      (t) => t.plan === planName && (t.status ?? 'Active') === 'Active',
                    ).length
                    return (
                      <Card key={planName} className="border-[#e2eae5]">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between gap-2">
                            <CardTitle className="font-display text-lg font-bold text-[#19332e]">
                              {spec.plan}
                            </CardTitle>
                            <Badge variant="outline" className="border-[#cde2d6] bg-[#eef6f1] font-mono text-[11.5px] font-semibold text-[#176f5f]">
                              {subscriberCount} schools
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3 text-[13px]">
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-display text-2xl font-bold tabular-nums text-[#19332e]">
                              ${spec.monthlyUsd}
                            </span>
                            <span className="text-[12px] text-[#64756d]">/ month</span>
                          </div>
                          <p className="text-[12.5px] leading-relaxed text-[#5a6c65]">{spec.summary}</p>
                          <div className="space-y-1.5 border-t border-[#eef3ef] pt-3 text-[12.5px]">
                            <div className="flex justify-between">
                              <span className="text-[#5a6c65]">Default vehicle limit</span>
                              <span className="font-mono font-semibold tabular-nums text-[#19332e]">{spec.defaultMaxBuses} buses</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#5a6c65]">Default student limit</span>
                              <span className="font-mono font-semibold tabular-nums text-[#19332e]">{spec.defaultMaxStudents.toLocaleString()} students</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#5a6c65]">Campus allowance</span>
                              <span className="font-semibold text-[#19332e]">{spec.maxCampusesLabel}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#5a6c65]">Active billing MRR</span>
                              <span className="font-mono font-semibold tabular-nums text-[#176f5f]">
                                ${(activeSubscribers * spec.monthlyUsd).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>

                {/* Audit Trail */}
                <Card className="border-[#e2eae5]">
                  <CardHeader className="flex flex-col gap-3 border-b border-[#eef3ef] pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle className="font-display text-base font-bold text-[#19332e]">
                        Platform Audit Ledger
                      </CardTitle>
                      <p className="mt-0.5 text-[12.5px] text-[#5a6c65]">
                        {filteredAuditLogs.length} recorded administrative actions
                      </p>
                    </div>
                    <div className="relative w-full sm:w-72">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76857f]" />
                      <Input
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Filter by action, school, or actor..."
                        className="h-9 pl-9 text-[13px]"
                      />
                    </div>
                  </CardHeader>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#e6ece8] bg-[#f8fbf9] text-[11.5px] font-bold uppercase tracking-wider text-[#5a6c65]">
                          <th className="px-4 py-3">Timestamp</th>
                          <th className="px-4 py-3">Action</th>
                          <th className="px-4 py-3">Actor</th>
                          <th className="px-4 py-3">Target</th>
                          <th className="px-4 py-3">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef3ef]">
                        {filteredAuditLogs.map((evt) => (
                          <tr key={evt.id} className="hover:bg-[#f9fcfa]">
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] tabular-nums text-[#5a6c65]">
                              {evt.timestamp}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className={cn('font-mono text-[11px] font-semibold', actionBadgeTone(evt.action))}>
                                {evt.action}
                              </Badge>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-[#19332e]">{evt.actorName}</div>
                              <div className="font-mono text-[11.5px] text-[#64756d]">{evt.actorEmail}</div>
                            </td>
                            <td className="px-4 py-3 font-semibold text-[#19332e]">{evt.targetLabel}</td>
                            <td className="px-4 py-3 text-[12.5px] text-[#52645e]">{evt.details}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </main>

        {/* Provision New School Tenant Dialog */}
        <Dialog open={provisionOpen} onOpenChange={setProvisionOpen}>
          <DialogContent className="action-dialog max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#176f5f]" />
                Provision New School Tenant
              </DialogTitle>
              <DialogDescription>
                Create an isolated Go Drop school workspace with custom plan quotas, campuses, and initial dataset mode.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveProvision} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">School name *</label>
                  <Input
                    required
                    value={provName}
                    onChange={(e) => setProvName(e.target.value)}
                    placeholder="e.g. Zanzibar Coastal Academy"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Tenant code (optional)</label>
                  <Input
                    value={provCode}
                    onChange={(e) => setProvCode(e.target.value)}
                    placeholder="Auto-generated if blank"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">City</label>
                  <Input required value={provCity} onChange={(e) => setProvCity(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Country</label>
                  <Input required value={provCountry} onChange={(e) => setProvCountry(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Primary contact email *</label>
                  <Input
                    required
                    type="email"
                    value={provEmail}
                    onChange={(e) => setProvEmail(e.target.value)}
                    placeholder="director@school.ac.tz"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Contact phone</label>
                  <Input
                    value={provPhone}
                    onChange={(e) => setProvPhone(e.target.value)}
                    placeholder="+255 7XX XXX XXX"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Subscription plan</label>
                  <Select
                    value={provPlan}
                    onValueChange={(v) => {
                      if (!v) return
                      const p = v as SaasPlan
                      setProvPlan(p)
                      setProvMaxBuses(String(PLAN_QUOTA_SPECS[p].defaultMaxBuses))
                      setProvMaxStudents(String(PLAN_QUOTA_SPECS[p].defaultMaxStudents))
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PLANS.map((p) => (
                        <SelectItem key={p} value={p}>{p} (${PLAN_QUOTA_SPECS[p].monthlyUsd}/mo)</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Tenant status</label>
                  <Select value={provStatus} onValueChange={(v) => v && setProvStatus(v as TenantStatus)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TENANT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Max buses quota</label>
                  <Input
                    type="number"
                    min={1}
                    value={provMaxBuses}
                    onChange={(e) => setProvMaxBuses(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Max students quota</label>
                  <Input
                    type="number"
                    min={1}
                    value={provMaxStudents}
                    onChange={(e) => setProvMaxStudents(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Campuses (comma-separated)</label>
                  <Input
                    value={provCampuses}
                    onChange={(e) => setProvCampuses(e.target.value)}
                    placeholder="Main Campus, North Annex"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Workspace seed mode</label>
                  <Select value={provSeedMode} onValueChange={(v) => v && setProvSeedMode(v as 'sample' | 'clean')}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="clean">Clean empty workspace</SelectItem>
                      <SelectItem value="sample">Sample transport template</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {provStatus === 'Trial' && (
                  <div>
                    <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Trial ends at</label>
                    <Input
                      type="date"
                      value={provTrialEndsAt}
                      onChange={(e) => setProvTrialEndsAt(e.target.value)}
                    />
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Platform notes</label>
                  <Input
                    value={provNotes}
                    onChange={(e) => setProvNotes(e.target.value)}
                    placeholder="Onboarding notes, SLA tier, or billing contact"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setProvisionOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="primary-action">
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Provision School
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Tenant Dialog */}
        <Dialog open={Boolean(editTenant)} onOpenChange={(o) => !o && setEditTenant(null)}>
          <DialogContent className="action-dialog max-w-2xl">
            <DialogHeader>
              <DialogTitle>Configure School Tenant · {editTenant?.code}</DialogTitle>
              <DialogDescription>
                Update subscription tier, status, bus/student quotas, campus list, and contact information.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveEditTenant} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">School name</label>
                  <Input required value={editName} onChange={(e) => setEditName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Tenant code</label>
                  <Input required value={editCode} onChange={(e) => setEditCode(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">City</label>
                  <Input required value={editCity} onChange={(e) => setEditCity(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Country</label>
                  <Input required value={editCountry} onChange={(e) => setEditCountry(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Plan tier</label>
                  <Select
                    value={editPlan}
                    onValueChange={(v) => {
                      if (!v) return
                      const p = v as SaasPlan
                      setEditPlan(p)
                      setEditMaxBuses(String(PLAN_QUOTA_SPECS[p].defaultMaxBuses))
                      setEditMaxStudents(String(PLAN_QUOTA_SPECS[p].defaultMaxStudents))
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PLANS.map((p) => (
                        <SelectItem key={p} value={p}>{p} (${PLAN_QUOTA_SPECS[p].monthlyUsd}/mo)</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Status</label>
                  <Select value={editStatus} onValueChange={(v) => v && setEditStatus(v as TenantStatus)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TENANT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Max buses</label>
                  <Input type="number" min={1} value={editMaxBuses} onChange={(e) => setEditMaxBuses(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Max students</label>
                  <Input type="number" min={1} value={editMaxStudents} onChange={(e) => setEditMaxStudents(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Contact email</label>
                  <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Contact phone</label>
                  <Input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Campuses (comma-separated)</label>
                  <Input value={editCampuses} onChange={(e) => setEditCampuses(e.target.value)} />
                </div>
                {editStatus === 'Trial' && (
                  <div>
                    <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Trial ends at</label>
                    <Input type="date" value={editTrialEndsAt} onChange={(e) => setEditTrialEndsAt(e.target.value)} />
                  </div>
                )}
                <div className={editStatus === 'Trial' ? '' : 'sm:col-span-2'}>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Admin notes</label>
                  <Input value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditTenant(null)}>
                  Cancel
                </Button>
                <Button type="submit" className="primary-action">
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Create / Edit Platform User Dialog */}
        <Dialog open={userModalOpen} onOpenChange={setUserModalOpen}>
          <DialogContent className="action-dialog max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingUser ? `Edit Account · ${editingUser.fullName}` : 'Create Platform Account'}</DialogTitle>
              <DialogDescription>
                Configure user credentials, default ERP role, Super Admin privileges, and assigned school workspaces.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveUser} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Full name *</label>
                  <Input required value={uFullName} onChange={(e) => setUFullName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Work email *</label>
                  <Input required type="email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Password *</label>
                  <Input required minLength={6} value={uPassword} onChange={(e) => setUPassword(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Default school role</label>
                  <Select value={uRole} onValueChange={(v) => v && setURole(v as UserRole)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ALL_ROLES.map((r) => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#e2eae5] bg-[#f8fbf9] px-3.5 py-2.5">
                <div>
                  <div className="text-[13px] font-semibold text-[#19332e]">Super Admin Console Access</div>
                  <div className="text-[12px] text-[#5a6c65]">
                    Grants full cross-tenant provisioning, plan controls, and audit access.
                  </div>
                </div>
                <Switch checked={uIsSuperAdmin} onCheckedChange={setUIsSuperAdmin} />
              </div>

              <div>
                <div className="mb-2 text-[12.5px] font-semibold text-[#314840]">Assigned School Workspaces</div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-[#e2eae5] p-2.5">
                  {tenants.map((t) => {
                    const checked = uSchoolIds.includes(t.id)
                    return (
                      <label
                        key={t.id}
                        className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-[12.5px] hover:bg-[#f4f7f5]"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setUSchoolIds((prev) =>
                                e.target.checked ? Array.from(new Set([...prev, t.id])) : prev.filter((id) => id !== t.id),
                              )
                            }}
                          />
                          <span className="font-medium text-[#19332e]">{t.name}</span>
                        </span>
                        <span className="font-mono text-[11.5px] text-[#64756d]">{t.code}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setUserModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="primary-action">
                  {editingUser ? 'Save Account' : 'Create Account'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Confirm Reset Tenant Workspace */}
        <Dialog open={Boolean(confirmResetTenant)} onOpenChange={(o) => !o && setConfirmResetTenant(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Reset tenant operational data?</DialogTitle>
              <DialogDescription>
                This clears saved vehicles, students, attendance logs, and expenses for{' '}
                <strong>{confirmResetTenant?.name}</strong> and restores its {confirmResetTenant?.seedMode} template.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmResetTenant(null)}>Cancel</Button>
              <Button
                className="primary-action"
                onClick={() => {
                  if (!confirmResetTenant) return
                  resetTenantWorkspaceByAdmin(confirmResetTenant.id)
                  setMetricsVersion((v) => v + 1)
                  toast.success(`Reset workspace data for ${confirmResetTenant.name}.`)
                  setConfirmResetTenant(null)
                }}
              >
                Reset Workspace
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirm Delete Tenant */}
        <Dialog open={Boolean(confirmDeleteTenant)} onOpenChange={(o) => !o && setConfirmDeleteTenant(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Delete school tenant?</DialogTitle>
              <DialogDescription>
                Permanently remove <strong>{confirmDeleteTenant?.name}</strong> ({confirmDeleteTenant?.code}) and its local operational ledger.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmDeleteTenant(null)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (!confirmDeleteTenant) return
                  const res = deleteTenantByAdmin(confirmDeleteTenant.id)
                  if (!res.ok) {
                    toast.error(res.error ?? 'Unable to delete tenant.')
                  } else {
                    toast.success(`Deleted ${confirmDeleteTenant.name}.`)
                  }
                  setConfirmDeleteTenant(null)
                }}
              >
                Delete Tenant
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Confirm Delete User */}
        <Dialog open={Boolean(confirmDeleteUser)} onOpenChange={(o) => !o && setConfirmDeleteUser(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Remove platform user?</DialogTitle>
              <DialogDescription>
                Remove <strong>{confirmDeleteUser?.fullName}</strong> ({confirmDeleteUser?.email}) from Go Drop authentication.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmDeleteUser(null)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => {
                  if (!confirmDeleteUser) return
                  const res = removePlatformUserByAdmin(confirmDeleteUser.id)
                  if (!res.ok) {
                    toast.error(res.error ?? 'Unable to remove user.')
                  } else {
                    toast.success(`Removed ${confirmDeleteUser.fullName}.`)
                  }
                  setConfirmDeleteUser(null)
                }}
              >
                Remove User
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  )
}
