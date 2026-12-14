'use client'

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { SaasPlan, SaasSession, SaasUser, SchoolTenant, UserRole } from './types'

const TENANTS_STORAGE_KEY = 'godrop_saas_tenants_v1'
const USERS_STORAGE_KEY = 'godrop_saas_users_v1'
const SESSION_STORAGE_KEY = 'godrop_saas_session_v1'

export const DEFAULT_SCHOOL_TENANTS: SchoolTenant[] = [
  {
    id: 'sch-mwangaza',
    code: 'MWG-01',
    name: 'Mwangaza Academy',
    city: 'Dar es Salaam',
    country: 'Tanzania',
    plan: 'Multi-Campus Network',
    campuses: ['Main Campus', 'Masaki Annex'],
    seedMode: 'sample',
    createdAt: '2026-01-10',
    ownerUserId: 'usr-anna',
    contactEmail: 'admin@mwangaza.ac.tz',
    contactPhone: '+255 754 100 101',
  },
  {
    id: 'sch-kilimanjaro',
    code: 'KLM-02',
    name: 'Kilimanjaro International School',
    city: 'Arusha',
    country: 'Tanzania',
    plan: 'Growth',
    campuses: ['Arusha Main', 'Moshi Annex'],
    seedMode: 'sample',
    createdAt: '2026-03-18',
    ownerUserId: 'usr-anna',
    contactEmail: 'director@kilimanjaro.ac.tz',
    contactPhone: '+255 754 880 220',
  },
]

export const DEFAULT_SAAS_USERS: SaasUser[] = [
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

  goToLanding: () => void
  goToAuth: (tab?: AuthTabMode, plan?: SaasPlan) => void
  enterWorkspace: () => void
  login: (email: string, password: string) => { ok: boolean; error?: string }
  quickDemoLogin: (email: string, schoolId?: string) => { ok: boolean; error?: string }
  registerSchool: (input: RegisterSchoolInput) => { ok: boolean; error?: string; school?: SchoolTenant }
  createAdditionalSchool: (input: CreateAdditionalSchoolInput) => { ok: boolean; error?: string; school?: SchoolTenant }
  switchSchool: (schoolId: string) => void
  addCampusToActiveSchool: (campusName: string) => { ok: boolean; error?: string }
  logout: () => void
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

export function SaasAuthProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false)
  const [tenants, setTenants] = useState<SchoolTenant[]>(DEFAULT_SCHOOL_TENANTS)
  const [users, setUsers] = useState<SaasUser[]>(DEFAULT_SAAS_USERS)
  const [session, setSession] = useState<SaasSession | null>(null)
  const [viewMode, setViewMode] = useState<AppViewMode>('landing')
  const [authTab, setAuthTab] = useState<AuthTabMode>('login')
  const [preselectedPlan, setPreselectedPlan] = useState<SaasPlan>('Growth')

  useEffect(() => {
    try {
      const rawTenants = window.localStorage.getItem(TENANTS_STORAGE_KEY)
      const rawUsers = window.localStorage.getItem(USERS_STORAGE_KEY)
      const rawSession = window.localStorage.getItem(SESSION_STORAGE_KEY)

      const loadedTenants = rawTenants ? (JSON.parse(rawTenants) as SchoolTenant[]) : DEFAULT_SCHOOL_TENANTS
      const loadedUsers = rawUsers ? (JSON.parse(rawUsers) as SaasUser[]) : DEFAULT_SAAS_USERS
      const loadedSession = rawSession ? (JSON.parse(rawSession) as SaasSession) : null

      const validTenants = loadedTenants.length > 0 ? loadedTenants : DEFAULT_SCHOOL_TENANTS
      const validUsers = loadedUsers.length > 0 ? loadedUsers : DEFAULT_SAAS_USERS

      setTenants(validTenants)
      setUsers(validUsers)

      if (loadedSession) {
        const userExists = validUsers.some((u) => u.id === loadedSession.userId)
        const schoolExists = validTenants.some((t) => t.id === loadedSession.activeSchoolId)
        if (userExists && schoolExists) {
          setSession(loadedSession)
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

  const currentUser = useMemo(
    () => (session ? users.find((u) => u.id === session.userId) ?? null : null),
    [session, users],
  )

  const activeSchool = useMemo(
    () => (session ? tenants.find((t) => t.id === session.activeSchoolId) ?? null : null),
    [session, tenants],
  )

  const userSchools = useMemo(() => {
    if (!currentUser) return []
    const allowed = tenants.filter((t) => currentUser.schoolIds.includes(t.id))
    return allowed.length > 0 ? allowed : activeSchool ? [activeSchool] : []
  }, [currentUser, tenants, activeSchool])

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

      login: (email, password) => {
        const cleanEmail = email.trim().toLowerCase()
        const matched = users.find((u) => u.email.trim().toLowerCase() === cleanEmail)
        if (!matched) {
          return { ok: false, error: 'No account found with that email address. Register a new school or use a demo account.' }
        }
        if (matched.password !== password) {
          return { ok: false, error: 'Incorrect password. Demo accounts use "godrop123".' }
        }
        const firstSchoolId = matched.schoolIds[0] ?? tenants[0]?.id ?? 'sch-mwangaza'
        const nextSession: SaasSession = {
          userId: matched.id,
          activeSchoolId: firstSchoolId,
          signedInAt: new Date().toISOString(),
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
          schoolId && matched.schoolIds.includes(schoolId)
            ? schoolId
            : matched.schoolIds[0] ?? tenants[0]?.id ?? 'sch-mwangaza'
        setSession({
          userId: matched.id,
          activeSchoolId: targetSchoolId,
          signedInAt: new Date().toISOString(),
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

        const newSchool: SchoolTenant = {
          id: schoolId,
          code: makeSchoolCode(cleanSchoolName, tenants.length),
          name: cleanSchoolName,
          city: input.city.trim() || 'Dar es Salaam',
          country: input.country.trim() || 'Tanzania',
          plan: input.plan,
          campuses,
          seedMode: input.seedMode,
          createdAt: nowDate,
          ownerUserId: userId,
          contactEmail: cleanEmail,
          contactPhone: input.contactPhone?.trim() || undefined,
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
        })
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
        const newSchool: SchoolTenant = {
          id: schoolId,
          code: makeSchoolCode(cleanSchoolName, tenants.length),
          name: cleanSchoolName,
          city: input.city.trim() || 'Dar es Salaam',
          country: input.country.trim() || 'Tanzania',
          plan: input.plan,
          campuses,
          seedMode: input.seedMode,
          createdAt: new Date().toISOString().slice(0, 10),
          ownerUserId: currentUser.id,
          contactEmail: currentUser.email,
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
        })
        setViewMode('app')
        return { ok: true, school: newSchool }
      },

      switchSchool: (schoolId) => {
        if (!session) return
        const exists = tenants.some((t) => t.id === schoolId)
        if (!exists) return
        setSession({
          ...session,
          activeSchoolId: schoolId,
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
        return { ok: true }
      },

      logout: () => {
        setSession(null)
        setViewMode('landing')
      },
    }),
    [hydrated, viewMode, authTab, preselectedPlan, tenants, users, session, currentUser, activeSchool, userSchools],
  )

  return <SaasAuthContext.Provider value={value}>{children}</SaasAuthContext.Provider>
}

export function useSaasAuth() {
  const ctx = useContext(SaasAuthContext)
  if (!ctx) throw new Error('useSaasAuth must be used within SaasAuthProvider')
  return ctx
}
