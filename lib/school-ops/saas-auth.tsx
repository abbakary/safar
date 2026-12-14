'use client'

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { PLAN_QUOTA_SPECS, getTenantStorageKey } from './tenant-metrics'
import type {
  PlatformAuditAction,
  PlatformAuditEvent,
  SaasPlan,
  SaasSession,
  SaasUser,
  SchoolTenant,
  TenantStatus,
  UserRole,
} from './types'

const TENANTS_STORAGE_KEY = 'godrop_saas_tenants_v1'
const USERS_STORAGE_KEY = 'godrop_saas_users_v1'
const SESSION_STORAGE_KEY = 'godrop_saas_session_v1'
const PLATFORM_AUDIT_STORAGE_KEY = 'godrop_saas_platform_audit_v1'

export const DEFAULT_SCHOOL_TENANTS: SchoolTenant[] = [
  {
    id: 'sch-mwangaza',
    code: 'MWG-01',
    name: 'Mwangaza Academy',
    city: 'Dar es Salaam',
    country: 'Tanzania',
    plan: 'Multi-Campus Network',
    status: 'Active',
    campuses: ['Main Campus', 'Masaki Annex'],
    seedMode: 'sample',
    createdAt: '2026-01-10',
    ownerUserId: 'usr-anna',
    contactEmail: 'admin@mwangaza.ac.tz',
    contactPhone: '+255 754 100 101',
    maxBuses: PLAN_QUOTA_SPECS['Multi-Campus Network'].defaultMaxBuses,
    maxStudents: PLAN_QUOTA_SPECS['Multi-Campus Network'].defaultMaxStudents,
  },
  {
    id: 'sch-kilimanjaro',
    code: 'KLM-02',
    name: 'Kilimanjaro International School',
    city: 'Arusha',
    country: 'Tanzania',
    plan: 'Growth',
    status: 'Active',
    campuses: ['Arusha Main', 'Moshi Annex'],
    seedMode: 'sample',
    createdAt: '2026-03-18',
    ownerUserId: 'usr-anna',
    contactEmail: 'director@kilimanjaro.ac.tz',
    contactPhone: '+255 754 880 220',
    maxBuses: PLAN_QUOTA_SPECS.Growth.defaultMaxBuses,
    maxStudents: PLAN_QUOTA_SPECS.Growth.defaultMaxStudents,
  },
]

export const DEFAULT_SAAS_USERS: SaasUser[] = [
  {
    id: 'usr-superadmin',
    fullName: 'Platform Operations',
    email: 'superadmin@godrop.io',
    password: 'godrop123',
    role: 'School director',
    isSuperAdmin: true,
    schoolIds: ['sch-mwangaza', 'sch-kilimanjaro'],
    createdAt: '2026-01-01',
  },
  {
    id: 'usr-anna',
    fullName: 'Anna Mwakalinga',
    email: 'admin@mwangaza.ac.tz',
    password: 'godrop123',
    role: 'School director',
    schoolIds: ['sch-mwangaza', 'sch-kilimanjaro'],
    createdAt: '2026-01-10',
  },
  {
    id: 'usr-neema',
    fullName: 'Neema Mwanga',
    email: 'transport@mwangaza.ac.tz',
    password: 'godrop123',
    role: 'Transport manager',
    schoolIds: ['sch-mwangaza'],
    createdAt: '2026-01-12',
  },
  {
    id: 'usr-kelvin',
    fullName: 'Kelvin Shao',
    email: 'director@kilimanjaro.ac.tz',
    password: 'godrop123',
    role: 'School director',
    schoolIds: ['sch-kilimanjaro'],
    createdAt: '2026-03-18',
  },
]

const DEFAULT_PLATFORM_AUDIT_LOGS: PlatformAuditEvent[] = [
  {
    id: 'paud-001',
    timestamp: '2026-03-18 09:15 EAT',
    actorName: 'Platform Operations',
    actorEmail: 'superadmin@godrop.io',
    action: 'TENANT_PROVISIONED',
    targetId: 'sch-kilimanjaro',
    targetLabel: 'Kilimanjaro International School (KLM-02)',
    details: 'Provisioned Growth plan workspace across Arusha Main and Moshi Annex.',
  },
  {
    id: 'paud-002',
    timestamp: '2026-01-10 08:30 EAT',
    actorName: 'Platform Operations',
    actorEmail: 'superadmin@godrop.io',
    action: 'TENANT_PROVISIONED',
    targetId: 'sch-mwangaza',
    targetLabel: 'Mwangaza Academy (MWG-01)',
    details: 'Provisioned Multi-Campus Network workspace for Dar es Salaam flagship campuses.',
  },
]

export type AppViewMode = 'landing' | 'auth' | 'app'
export type AuthTabMode = 'login' | 'register'

export interface RegisterSchoolInput {
  fullName: string
  email: string
  password: string
  role: UserRole
  schoolName: string
  city: string
  country: string
  primaryCampus: string
  secondaryCampus?: string
  plan: SaasPlan
  seedMode: 'sample' | 'clean'
  contactPhone?: string
}

export interface CreateAdditionalSchoolInput {
  schoolName: string
  city: string
  country: string
  primaryCampus: string
  secondaryCampus?: string
  plan: SaasPlan
  seedMode: 'sample' | 'clean'
}

export interface AdminProvisionTenantInput {
  schoolName: string
  code?: string
  city: string
  country: string
  plan: SaasPlan
  status: TenantStatus
  campuses: string[]
  seedMode: 'sample' | 'clean'
  contactEmail: string
  contactPhone?: string
  maxBuses?: number
  maxStudents?: number
  trialEndsAt?: string
  notes?: string
}

export interface AdminCreateUserInput {
  fullName: string
  email: string
  password: string
  role: UserRole
  isSuperAdmin?: boolean
  schoolIds: string[]
}

interface SaasAuthContextValue {
  hydrated: boolean
  viewMode: AppViewMode
  authTab: AuthTabMode
  preselectedPlan: SaasPlan
  tenants: SchoolTenant[]
  users: SaasUser[]
  session: SaasSession | null
  currentUser: SaasUser | null
  activeSchool: SchoolTenant | null
  userSchools: SchoolTenant[]
  isSuperAdminSession: boolean
  activeMode: 'app' | 'super-admin'
  platformAuditLogs: PlatformAuditEvent[]

  goToLanding: () => void
  goToAuth: (tab?: AuthTabMode, plan?: SaasPlan) => void
  enterWorkspace: () => void
  enterSuperAdminConsole: () => void
  enterTenantWorkspace: (schoolId: string) => void
  login: (email: string, password: string) => { ok: boolean; error?: string }
  quickDemoLogin: (email: string, schoolId?: string) => { ok: boolean; error?: string }
  registerSchool: (input: RegisterSchoolInput) => { ok: boolean; error?: string; school?: SchoolTenant }
  createAdditionalSchool: (input: CreateAdditionalSchoolInput) => { ok: boolean; error?: string; school?: SchoolTenant }
  switchSchool: (schoolId: string) => void
  addCampusToActiveSchool: (campusName: string) => { ok: boolean; error?: string }
  logout: () => void

  // Super Admin Platform Management
  provisionTenantByAdmin: (input: AdminProvisionTenantInput) => { ok: boolean; error?: string; school?: SchoolTenant }
  updateTenantByAdmin: (
    schoolId: string,
    updates: Partial<
      Pick<
        SchoolTenant,
        | 'name'
        | 'code'
        | 'city'
        | 'country'
        | 'plan'
        | 'status'
        | 'campuses'
        | 'contactEmail'
        | 'contactPhone'
        | 'maxBuses'
        | 'maxStudents'
        | 'trialEndsAt'
        | 'notes'
      >
    >,
  ) => { ok: boolean; error?: string }
  resetTenantWorkspaceByAdmin: (schoolId: string) => void
  deleteTenantByAdmin: (schoolId: string) => { ok: boolean; error?: string }
  createPlatformUserByAdmin: (input: AdminCreateUserInput) => { ok: boolean; error?: string; user?: SaasUser }
  updatePlatformUserByAdmin: (
    userId: string,
    updates: Partial<Pick<SaasUser, 'fullName' | 'email' | 'password' | 'role' | 'isSuperAdmin' | 'schoolIds'>>,
  ) => { ok: boolean; error?: string }
  removePlatformUserByAdmin: (userId: string) => { ok: boolean; error?: string }
}

const SaasAuthContext = createContext<SaasAuthContextValue | null>(null)

function makeSchoolCode(name: string, count: number): string {
  const letters = name
    .replace(/[^a-zA-Z\s]/g, '')
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 3)
  const prefix = (letters || 'SCH').padEnd(3, 'X')
  return `${prefix}-${String(count + 1).padStart(2, '0')}`
}

function nowEatStamp(): string {
  const d = new Date()
  const datePart = d.toISOString().slice(0, 10)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${datePart} ${hh}:${mm} EAT`
}

function normalizeTenantDefaults(t: SchoolTenant): SchoolTenant {
  const spec = PLAN_QUOTA_SPECS[t.plan] ?? PLAN_QUOTA_SPECS.Growth
  return {
    ...t,
    status: t.status ?? 'Active',
    maxBuses: t.maxBuses ?? spec.defaultMaxBuses,
    maxStudents: t.maxStudents ?? spec.defaultMaxStudents,
  }
}

export function SaasAuthProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false)
  const [tenants, setTenants] = useState<SchoolTenant[]>(DEFAULT_SCHOOL_TENANTS)
  const [users, setUsers] = useState<SaasUser[]>(DEFAULT_SAAS_USERS)
  const [session, setSession] = useState<SaasSession | null>(null)
  const [platformAuditLogs, setPlatformAuditLogs] = useState<PlatformAuditEvent[]>(DEFAULT_PLATFORM_AUDIT_LOGS)
  const [viewMode, setViewMode] = useState<AppViewMode>('landing')
  const [authTab, setAuthTab] = useState<AuthTabMode>('login')
  const [preselectedPlan, setPreselectedPlan] = useState<SaasPlan>('Growth')

  useEffect(() => {
    try {
      const rawTenants = window.localStorage.getItem(TENANTS_STORAGE_KEY)
      const rawUsers = window.localStorage.getItem(USERS_STORAGE_KEY)
      const rawSession = window.localStorage.getItem(SESSION_STORAGE_KEY)
      const rawAudit = window.localStorage.getItem(PLATFORM_AUDIT_STORAGE_KEY)

      const loadedTenants = rawTenants ? (JSON.parse(rawTenants) as SchoolTenant[]) : DEFAULT_SCHOOL_TENANTS
      const loadedUsers = rawUsers ? (JSON.parse(rawUsers) as SaasUser[]) : DEFAULT_SAAS_USERS
      const loadedSession = rawSession ? (JSON.parse(rawSession) as SaasSession) : null
      const loadedAudit = rawAudit ? (JSON.parse(rawAudit) as PlatformAuditEvent[]) : DEFAULT_PLATFORM_AUDIT_LOGS

      const validTenants = (loadedTenants.length > 0 ? loadedTenants : DEFAULT_SCHOOL_TENANTS).map(
        normalizeTenantDefaults,
      )
      let validUsers = loadedUsers.length > 0 ? loadedUsers : DEFAULT_SAAS_USERS

      // Ensure a seeded Super Admin account is always available even for pre-existing localStorage sessions
      if (!validUsers.some((u) => u.isSuperAdmin)) {
        const defaultSuperAdmin = DEFAULT_SAAS_USERS.find((u) => u.isSuperAdmin)
        if (defaultSuperAdmin) {
          validUsers = [
            { ...defaultSuperAdmin, schoolIds: validTenants.map((t) => t.id) },
            ...validUsers,
          ]
        }
      }

      setTenants(validTenants)
      setUsers(validUsers)
      setPlatformAuditLogs(loadedAudit.length > 0 ? loadedAudit : DEFAULT_PLATFORM_AUDIT_LOGS)

      if (loadedSession) {
        const userExists = validUsers.some((u) => u.id === loadedSession.userId)
        const schoolExists = validTenants.some((t) => t.id === loadedSession.activeSchoolId)
        if (userExists && (schoolExists || loadedSession.activeMode === 'super-admin')) {
          setSession({
            ...loadedSession,
            activeSchoolId: schoolExists ? loadedSession.activeSchoolId : (validTenants[0]?.id ?? 'sch-mwangaza'),
          })
          setViewMode('app')
        } else {
          window.localStorage.removeItem(SESSION_STORAGE_KEY)
        }
      }
    } catch {
      // fall back to defaults
    } finally {
      setHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify(tenants))
    } catch {
      // ignore storage quota
    }
  }, [tenants, hydrated])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users))
    } catch {
      // ignore storage quota
    }
  }, [users, hydrated])

  useEffect(() => {
    if (!hydrated) return
    try {
      if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
      } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY)
      }
    } catch {
      // ignore storage quota
    }
  }, [session, hydrated])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(PLATFORM_AUDIT_STORAGE_KEY, JSON.stringify(platformAuditLogs.slice(0, 200)))
    } catch {
      // ignore storage quota
    }
  }, [platformAuditLogs, hydrated])

  const currentUser = useMemo(
    () => (session ? users.find((u) => u.id === session.userId) ?? null : null),
    [session, users],
  )

  const activeSchool = useMemo(
    () => (session ? tenants.find((t) => t.id === session.activeSchoolId) ?? tenants[0] ?? null : null),
    [session, tenants],
  )

  const isSuperAdminSession = Boolean(currentUser?.isSuperAdmin)
  const activeMode: 'app' | 'super-admin' =
    isSuperAdminSession && session?.activeMode === 'super-admin' ? 'super-admin' : 'app'

  const userSchools = useMemo(() => {
    if (!currentUser) return []
    if (currentUser.isSuperAdmin) return tenants
    const allowed = tenants.filter((t) => currentUser.schoolIds.includes(t.id))
    return allowed.length > 0 ? allowed : activeSchool ? [activeSchool] : []
  }, [currentUser, tenants, activeSchool])

  const appendPlatformAudit = (
    action: PlatformAuditAction,
    targetId: string,
    targetLabel: string,
    details: string,
    actorOverride?: { name: string; email: string },
  ) => {
    const evt: PlatformAuditEvent = {
      id: `paud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowEatStamp(),
      actorName: actorOverride?.name ?? currentUser?.fullName ?? 'Platform Operations',
      actorEmail: actorOverride?.email ?? currentUser?.email ?? 'superadmin@godrop.io',
      action,
      targetId,
      targetLabel,
      details,
    }
    setPlatformAuditLogs((prev) => [evt, ...prev].slice(0, 200))
  }

  const value: SaasAuthContextValue = useMemo(
    () => ({
      hydrated,
      viewMode,
      authTab,
      preselectedPlan,
      tenants,
      users,
      session,
      currentUser,
      activeSchool,
      userSchools,
      isSuperAdminSession,
      activeMode,
      platformAuditLogs,

      goToLanding: () => {
        setViewMode('landing')
      },

      goToAuth: (tab = 'login', plan) => {
        setAuthTab(tab)
        if (plan) setPreselectedPlan(plan)
        setViewMode('auth')
      },

      enterWorkspace: () => {
        if (session) setViewMode('app')
        else {
          setAuthTab('login')
          setViewMode('auth')
        }
      },

      enterSuperAdminConsole: () => {
        if (!session || !currentUser?.isSuperAdmin) return
        setSession({
          ...session,
          activeMode: 'super-admin',
        })
        setViewMode('app')
      },

      enterTenantWorkspace: (schoolId) => {
        if (!session) return
        const target = tenants.find((t) => t.id === schoolId)
        if (!target) return
        setSession({
          ...session,
          activeSchoolId: schoolId,
          activeMode: 'app',
        })
        setViewMode('app')
        if (currentUser?.isSuperAdmin) {
          appendPlatformAudit(
            'TENANT_ENTERED',
            target.id,
            `${target.name} (${target.code})`,
            `Platform administrator entered ${target.name} tenant ERP workspace.`,
          )
        }
      },

      login: (email, password) => {
        const cleanEmail = email.trim().toLowerCase()
        const matched = users.find((u) => u.email.trim().toLowerCase() === cleanEmail)
        if (!matched) {
          return { ok: false, error: 'No account found with that email address. Register a new school or use a demo account.' }
        }
        if (matched.password !== password) {
          return { ok: false, error: 'Incorrect password. Demo accounts use "godrop123".' }
        }
        const assignedTenants = tenants.filter((t) => matched.schoolIds.includes(t.id))
        const activeAssigned = assignedTenants.find((t) => t.status !== 'Suspended')
        if (!matched.isSuperAdmin && assignedTenants.length > 0 && !activeAssigned) {
          return {
            ok: false,
            error: 'Your school workspace is currently suspended. Please contact Go Drop Platform Operations.',
          }
        }
        const firstSchoolId =
          activeAssigned?.id ?? matched.schoolIds[0] ?? tenants[0]?.id ?? 'sch-mwangaza'
        const nextSession: SaasSession = {
          userId: matched.id,
          activeSchoolId: firstSchoolId,
          signedInAt: new Date().toISOString(),
          activeMode: matched.isSuperAdmin ? 'super-admin' : 'app',
        }
        setSession(nextSession)
        setViewMode('app')
        return { ok: true }
      },

      quickDemoLogin: (email, schoolId) => {
        const cleanEmail = email.trim().toLowerCase()
        const matched = users.find((u) => u.email.trim().toLowerCase() === cleanEmail)
        if (!matched) return { ok: false, error: 'Demo account unavailable.' }
        const targetSchoolId =
          schoolId && (matched.isSuperAdmin || matched.schoolIds.includes(schoolId))
            ? schoolId
            : matched.schoolIds[0] ?? tenants[0]?.id ?? 'sch-mwangaza'
        setSession({
          userId: matched.id,
          activeSchoolId: targetSchoolId,
          signedInAt: new Date().toISOString(),
          activeMode: matched.isSuperAdmin && !schoolId ? 'super-admin' : 'app',
        })
        setViewMode('app')
        return { ok: true }
      },

      registerSchool: (input) => {
        const cleanEmail = input.email.trim().toLowerCase()
        const cleanSchoolName = input.schoolName.trim()
        const cleanFullName = input.fullName.trim()
        const cleanPrimary = input.primaryCampus.trim() || 'Main Campus'
        const cleanSecondary = input.secondaryCampus?.trim()

        if (!cleanFullName || !cleanEmail || !input.password || !cleanSchoolName) {
          return { ok: false, error: 'Please complete your name, email, password, and school name.' }
        }
        if (input.password.length < 6) {
          return { ok: false, error: 'Password must be at least 6 characters long.' }
        }
        const existingUser = users.find((u) => u.email.trim().toLowerCase() === cleanEmail)
        if (existingUser) {
          return { ok: false, error: 'An account with this email already exists. Please sign in and add a new school from your workspace.' }
        }

        const nowDate = new Date().toISOString().slice(0, 10)
        const userId = `usr-${Date.now()}`
        const schoolId = `sch-${Date.now()}`
        const campuses = Array.from(
          new Set([cleanPrimary, ...(cleanSecondary ? [cleanSecondary] : [])]),
        )
        const spec = PLAN_QUOTA_SPECS[input.plan]

        const newSchool: SchoolTenant = {
          id: schoolId,
          code: makeSchoolCode(cleanSchoolName, tenants.length),
          name: cleanSchoolName,
          city: input.city.trim() || 'Dar es Salaam',
          country: input.country.trim() || 'Tanzania',
          plan: input.plan,
          status: 'Active',
          campuses,
          seedMode: input.seedMode,
          createdAt: nowDate,
          ownerUserId: userId,
          contactEmail: cleanEmail,
          contactPhone: input.contactPhone?.trim() || undefined,
          maxBuses: spec.defaultMaxBuses,
          maxStudents: spec.defaultMaxStudents,
        }

        const newUser: SaasUser = {
          id: userId,
          fullName: cleanFullName,
          email: cleanEmail,
          password: input.password,
          role: input.role,
          schoolIds: [schoolId],
          createdAt: nowDate,
        }

        setTenants((prev) => [newSchool, ...prev])
        setUsers((prev) => [newUser, ...prev])
        setSession({
          userId,
          activeSchoolId: schoolId,
          signedInAt: new Date().toISOString(),
          activeMode: 'app',
        })
        appendPlatformAudit(
          'TENANT_PROVISIONED',
          newSchool.id,
          `${newSchool.name} (${newSchool.code})`,
          `Self-registered ${newSchool.plan} tenant in ${newSchool.city}, ${newSchool.country}.`,
          { name: cleanFullName, email: cleanEmail },
        )
        setViewMode('app')
        return { ok: true, school: newSchool }
      },

      createAdditionalSchool: (input) => {
        if (!currentUser) {
          return { ok: false, error: 'You must be signed in to add another school.' }
        }
        const cleanSchoolName = input.schoolName.trim()
        if (!cleanSchoolName) {
          return { ok: false, error: 'Please enter a school name.' }
        }
        const cleanPrimary = input.primaryCampus.trim() || 'Main Campus'
        const cleanSecondary = input.secondaryCampus?.trim()
        const campuses = Array.from(
          new Set([cleanPrimary, ...(cleanSecondary ? [cleanSecondary] : [])]),
        )
        const schoolId = `sch-${Date.now()}`
        const spec = PLAN_QUOTA_SPECS[input.plan]
        const newSchool: SchoolTenant = {
          id: schoolId,
          code: makeSchoolCode(cleanSchoolName, tenants.length),
          name: cleanSchoolName,
          city: input.city.trim() || 'Dar es Salaam',
          country: input.country.trim() || 'Tanzania',
          plan: input.plan,
          status: 'Active',
          campuses,
          seedMode: input.seedMode,
          createdAt: new Date().toISOString().slice(0, 10),
          ownerUserId: currentUser.id,
          contactEmail: currentUser.email,
          maxBuses: spec.defaultMaxBuses,
          maxStudents: spec.defaultMaxStudents,
        }

        setTenants((prev) => [newSchool, ...prev])
        setUsers((prev) =>
          prev.map((u) =>
            u.id === currentUser.id
              ? { ...u, schoolIds: Array.from(new Set([schoolId, ...u.schoolIds])) }
              : u,
          ),
        )
        setSession({
          userId: currentUser.id,
          activeSchoolId: schoolId,
          signedInAt: new Date().toISOString(),
          activeMode: 'app',
        })
        appendPlatformAudit(
          'TENANT_PROVISIONED',
          newSchool.id,
          `${newSchool.name} (${newSchool.code})`,
          `Added school workspace (${newSchool.plan}) with ${campuses.length} campus(es).`,
        )
        setViewMode('app')
        return { ok: true, school: newSchool }
      },

      switchSchool: (schoolId) => {
        if (!session) return
        const target = tenants.find((t) => t.id === schoolId)
        if (!target) return
        if (!currentUser?.isSuperAdmin && target.status === 'Suspended') {
          return
        }
        setSession({
          ...session,
          activeSchoolId: schoolId,
          activeMode: 'app',
        })
        setViewMode('app')
      },

      addCampusToActiveSchool: (campusName) => {
        const clean = campusName.trim()
        if (!activeSchool || !clean) {
          return { ok: false, error: 'Enter a valid campus name.' }
        }
        if (activeSchool.campuses.some((c) => c.toLowerCase() === clean.toLowerCase())) {
          return { ok: false, error: `${clean} already exists in ${activeSchool.name}.` }
        }
        setTenants((prev) =>
          prev.map((t) =>
            t.id === activeSchool.id ? { ...t, campuses: [...t.campuses, clean] } : t,
          ),
        )
        appendPlatformAudit(
          'TENANT_CAMPUSES_UPDATED',
          activeSchool.id,
          `${activeSchool.name} (${activeSchool.code})`,
          `Added campus "${clean}".`,
        )
        return { ok: true }
      },

      logout: () => {
        setSession(null)
        setViewMode('landing')
      },

      provisionTenantByAdmin: (input) => {
        const cleanName = input.schoolName.trim()
        const cleanEmail = input.contactEmail.trim().toLowerCase()
        if (!cleanName || !cleanEmail) {
          return { ok: false, error: 'School name and primary contact email are required.' }
        }
        const campuses = Array.from(
          new Set(input.campuses.map((c) => c.trim()).filter(Boolean)),
        )
        const finalCampuses = campuses.length > 0 ? campuses : ['Main Campus']
        const spec = PLAN_QUOTA_SPECS[input.plan]
        const schoolId = `sch-${Date.now()}`
        const code = input.code?.trim().toUpperCase() || makeSchoolCode(cleanName, tenants.length)
        const newSchool: SchoolTenant = {
          id: schoolId,
          code,
          name: cleanName,
          city: input.city.trim() || 'Dar es Salaam',
          country: input.country.trim() || 'Tanzania',
          plan: input.plan,
          status: input.status,
          campuses: finalCampuses,
          seedMode: input.seedMode,
          createdAt: new Date().toISOString().slice(0, 10),
          ownerUserId: currentUser?.id ?? 'usr-superadmin',
          contactEmail: cleanEmail,
          contactPhone: input.contactPhone?.trim() || undefined,
          maxBuses: input.maxBuses && input.maxBuses > 0 ? input.maxBuses : spec.defaultMaxBuses,
          maxStudents:
            input.maxStudents && input.maxStudents > 0 ? input.maxStudents : spec.defaultMaxStudents,
          trialEndsAt: input.status === 'Trial' ? input.trialEndsAt?.trim() || undefined : undefined,
          notes: input.notes?.trim() || undefined,
        }
        setTenants((prev) => [newSchool, ...prev])
        appendPlatformAudit(
          'TENANT_PROVISIONED',
          newSchool.id,
          `${newSchool.name} (${newSchool.code})`,
          `Platform admin provisioned ${newSchool.plan} workspace (${newSchool.status}) across ${finalCampuses.join(', ')}.`,
        )
        return { ok: true, school: newSchool }
      },

      updateTenantByAdmin: (schoolId, updates) => {
        const existing = tenants.find((t) => t.id === schoolId)
        if (!existing) {
          return { ok: false, error: 'Tenant not found.' }
        }
        const nextPlan = updates.plan ?? existing.plan
        const planChanged = updates.plan !== undefined && updates.plan !== existing.plan
        const statusChanged = updates.status !== undefined && updates.status !== existing.status
        const campusesChanged =
          updates.campuses !== undefined &&
          updates.campuses.join('|') !== existing.campuses.join('|')
        const spec = PLAN_QUOTA_SPECS[nextPlan]

        const merged: SchoolTenant = {
          ...existing,
          ...updates,
          campuses:
            updates.campuses && updates.campuses.length > 0
              ? Array.from(new Set(updates.campuses.map((c) => c.trim()).filter(Boolean)))
              : existing.campuses,
          maxBuses:
            updates.maxBuses !== undefined
              ? updates.maxBuses
              : planChanged
                ? spec.defaultMaxBuses
                : existing.maxBuses ?? spec.defaultMaxBuses,
          maxStudents:
            updates.maxStudents !== undefined
              ? updates.maxStudents
              : planChanged
                ? spec.defaultMaxStudents
                : existing.maxStudents ?? spec.defaultMaxStudents,
        }

        setTenants((prev) => prev.map((t) => (t.id === schoolId ? merged : t)))

        if (statusChanged) {
          appendPlatformAudit(
            'TENANT_STATUS_CHANGED',
            schoolId,
            `${merged.name} (${merged.code})`,
            `Changed tenant status from ${existing.status ?? 'Active'} to ${merged.status}.`,
          )
        } else if (planChanged) {
          appendPlatformAudit(
            'TENANT_PLAN_CHANGED',
            schoolId,
            `${merged.name} (${merged.code})`,
            `Switched subscription plan from ${existing.plan} to ${merged.plan} (${merged.maxBuses} buses / ${merged.maxStudents} students).`,
          )
        } else if (campusesChanged) {
          appendPlatformAudit(
            'TENANT_CAMPUSES_UPDATED',
            schoolId,
            `${merged.name} (${merged.code})`,
            `Updated campuses to: ${merged.campuses.join(', ')}.`,
          )
        } else {
          appendPlatformAudit(
            'TENANT_UPDATED',
            schoolId,
            `${merged.name} (${merged.code})`,
            `Updated tenant profile, quotas, or contact metadata.`,
          )
        }
        return { ok: true }
      },

      resetTenantWorkspaceByAdmin: (schoolId) => {
        const target = tenants.find((t) => t.id === schoolId)
        if (!target) return
        try {
          window.localStorage.removeItem(getTenantStorageKey(schoolId))
        } catch {
          // ignore storage errors
        }
        appendPlatformAudit(
          'TENANT_WORKSPACE_RESET',
          schoolId,
          `${target.name} (${target.code})`,
          `Cleared browser operational storage and restored initial ${target.seedMode} template.`,
        )
      },

      deleteTenantByAdmin: (schoolId) => {
        if (tenants.length <= 1) {
          return { ok: false, error: 'Cannot delete the last remaining school tenant.' }
        }
        const target = tenants.find((t) => t.id === schoolId)
        if (!target) {
          return { ok: false, error: 'Tenant not found.' }
        }
        const remaining = tenants.filter((t) => t.id !== schoolId)
        setTenants(remaining)
        setUsers((prev) =>
          prev.map((u) => ({
            ...u,
            schoolIds: u.schoolIds.filter((id) => id !== schoolId),
          })),
        )
        try {
          window.localStorage.removeItem(getTenantStorageKey(schoolId))
        } catch {
          // ignore storage errors
        }
        if (session?.activeSchoolId === schoolId && remaining[0]) {
          setSession({
            ...session,
            activeSchoolId: remaining[0].id,
          })
        }
        appendPlatformAudit(
          'TENANT_DELETED',
          schoolId,
          `${target.name} (${target.code})`,
          `Deleted tenant workspace and cleared local operational ledger.`,
        )
        return { ok: true }
      },

      createPlatformUserByAdmin: (input) => {
        const cleanName = input.fullName.trim()
        const cleanEmail = input.email.trim().toLowerCase()
        if (!cleanName || !cleanEmail || !input.password) {
          return { ok: false, error: 'Full name, email, and password are required.' }
        }
        if (input.password.length < 6) {
          return { ok: false, error: 'Password must be at least 6 characters.' }
        }
        if (users.some((u) => u.email.trim().toLowerCase() === cleanEmail)) {
          return { ok: false, error: 'A platform user with that email already exists.' }
        }
        const newUser: SaasUser = {
          id: `usr-${Date.now()}`,
          fullName: cleanName,
          email: cleanEmail,
          password: input.password,
          role: input.role,
          isSuperAdmin: Boolean(input.isSuperAdmin),
          schoolIds: input.schoolIds,
          createdAt: new Date().toISOString().slice(0, 10),
        }
        setUsers((prev) => [newUser, ...prev])
        appendPlatformAudit(
          'USER_CREATED',
          newUser.id,
          `${newUser.fullName} (${newUser.email})`,
          `Created ${newUser.isSuperAdmin ? 'Super Admin' : newUser.role} account with access to ${newUser.schoolIds.length} school(s).`,
        )
        return { ok: true, user: newUser }
      },

      updatePlatformUserByAdmin: (userId, updates) => {
        const target = users.find((u) => u.id === userId)
        if (!target) return { ok: false, error: 'User not found.' }
        if (updates.email) {
          const clean = updates.email.trim().toLowerCase()
          if (users.some((u) => u.id !== userId && u.email.trim().toLowerCase() === clean)) {
            return { ok: false, error: 'Another user already uses that email.' }
          }
        }
        if (target.isSuperAdmin && updates.isSuperAdmin === false) {
          const superAdminCount = users.filter((u) => u.isSuperAdmin).length
          if (superAdminCount <= 1) {
            return { ok: false, error: 'At least one Super Admin account must remain active.' }
          }
        }
        const nextUser: SaasUser = {
          ...target,
          ...updates,
          email: updates.email ? updates.email.trim().toLowerCase() : target.email,
          fullName: updates.fullName ? updates.fullName.trim() : target.fullName,
        }
        setUsers((prev) => prev.map((u) => (u.id === userId ? nextUser : u)))
        appendPlatformAudit(
          'USER_UPDATED',
          userId,
          `${nextUser.fullName} (${nextUser.email})`,
          `Updated role (${nextUser.role}${nextUser.isSuperAdmin ? ' · Super Admin' : ''}) and ${nextUser.schoolIds.length} assigned school(s).`,
        )
        return { ok: true }
      },

      removePlatformUserByAdmin: (userId) => {
        if (session?.userId === userId) {
          return { ok: false, error: 'You cannot remove the currently signed-in account.' }
        }
        const target = users.find((u) => u.id === userId)
        if (!target) return { ok: false, error: 'User not found.' }
        if (target.isSuperAdmin) {
          const superAdminCount = users.filter((u) => u.isSuperAdmin).length
          if (superAdminCount <= 1) {
            return { ok: false, error: 'Cannot remove the last remaining Super Admin.' }
          }
        }
        setUsers((prev) => prev.filter((u) => u.id !== userId))
        appendPlatformAudit(
          'USER_REMOVED',
          userId,
          `${target.fullName} (${target.email})`,
          `Removed platform user account.`,
        )
        return { ok: true }
      },
    }),
    [
      hydrated,
      viewMode,
      authTab,
      preselectedPlan,
      tenants,
      users,
      session,
      currentUser,
      activeSchool,
      userSchools,
      isSuperAdminSession,
      activeMode,
      platformAuditLogs,
    ],
  )

  return <SaasAuthContext.Provider value={value}>{children}</SaasAuthContext.Provider>
}

export function useSaasAuth() {
  const ctx = useContext(SaasAuthContext)
  if (!ctx) throw new Error('useSaasAuth must be used within SaasAuthProvider')
  return ctx
}
