'use client'

import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Bus,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSaasAuth } from '@/lib/school-ops/saas-auth'
import type { SaasPlan, UserRole } from '@/lib/school-ops/types'

const ADMIN_ROLES: UserRole[] = ['School director', 'Transport manager', 'HR manager', 'Accountant']
const PLANS: SaasPlan[] = ['Starter', 'Growth', 'Multi-Campus Network']

export function AuthPortal() {
  const {
    authTab,
    preselectedPlan,
    tenants,
    goToLanding,
    login,
    quickDemoLogin,
    registerSchool,
  } = useSaasAuth()

  const [mode, setMode] = useState<'login' | 'register'>(authTab)
  const [errorMsg, setErrorMsg] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Login fields
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Register fields
  const [fullName, setFullName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [role, setRole] = useState<UserRole>('School director')
  const [schoolName, setSchoolName] = useState('')
  const [city, setCity] = useState('Dar es Salaam')
  const [country, setCountry] = useState('Tanzania')
  const [primaryCampus, setPrimaryCampus] = useState('Main Campus')
  const [secondaryCampus, setSecondaryCampus] = useState('')
  const [plan, setPlan] = useState<SaasPlan>(preselectedPlan)
  const [seedMode, setSeedMode] = useState<'sample' | 'clean'>('sample')

  useEffect(() => {
    setMode(authTab)
    setErrorMsg('')
  }, [authTab])

  useEffect(() => {
    setPlan(preselectedPlan)
  }, [preselectedPlan])

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    const res = login(loginEmail, loginPassword)
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Unable to sign in.')
      return
    }
    toast.success('Signed in to Go Drop workspace.')
  }

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    const res = registerSchool({
      fullName,
      email: regEmail,
      password: regPassword,
      role,
      schoolName,
      city,
      country,
      primaryCampus,
      secondaryCampus,
      plan,
      seedMode,
    })
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Unable to register school.')
      return
    }
    toast.success(`Registered ${res.school?.name}. Workspace is ready.`)
  }

  return (
    <div className="min-h-screen bg-[#f4f7f5] text-[#19332e]">
      <div className="mx-auto grid min-h-screen max-w-7xl lg:grid-cols-12">
        {/* Left Context & Quick Demo Panel */}
        <aside className="flex flex-col justify-between bg-[#124c42] px-7 py-8 text-white lg:col-span-5 lg:px-10 lg:py-12">
          <div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={goToLanding}
                className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-sm font-medium text-[#d6e7e1] transition-colors hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to overview
              </button>
              <span className="font-display text-lg font-bold tracking-tight text-white">go drop</span>
            </div>

            <div className="mt-10">
              <div className="text-xs font-medium text-[#b9d6cb]">Multi-School SaaS Portal</div>
              <h1 className="font-display mt-2 text-3xl font-bold leading-tight tracking-tight text-white">
                Manage every school fleet, campus, and student pass in one workspace.
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-[#d6e7e1]">
                Each school registered on Go Drop gets an isolated operational ledger with campus filters, role-based access control, live GPS tracking, and printable QR passes.
              </p>
            </div>

            {/* Instant Demo School Sign-In */}
            <div className="mt-9 rounded-xl border border-white/15 bg-white/5 p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-[#9be0c6]" aria-hidden="true" />
                Instant Demo Workspaces
              </div>
              <p className="mt-1.5 text-xs text-[#cce0d9]">
                Launch a pre-populated school immediately, or register your own school on the right.
              </p>

              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    quickDemoLogin('admin@mwangaza.ac.tz', 'sch-mwangaza')
                    toast.success('Opened Mwangaza Academy workspace.')
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/15 bg-white/10 px-3.5 py-2.5 text-left transition-colors hover:bg-white/15"
                >
                  <div>
                    <div className="text-xs font-semibold text-white">Mwangaza Academy</div>
                    <div className="mt-0.5 text-[13px] text-[#cde1da]">
                      Dar es Salaam · Multi-school director (admin@mwangaza.ac.tz)
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#9be0c6]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    quickDemoLogin('director@kilimanjaro.ac.tz', 'sch-kilimanjaro')
                    toast.success('Opened Kilimanjaro International School workspace.')
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/15 bg-white/10 px-3.5 py-2.5 text-left transition-colors hover:bg-white/15"
                >
                  <div>
                    <div className="text-xs font-semibold text-white">Kilimanjaro International School</div>
                    <div className="mt-0.5 text-[13px] text-[#cde1da]">
                      Arusha &amp; Moshi · Director (director@kilimanjaro.ac.tz)
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#9be0c6]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const res = quickDemoLogin('superadmin@godrop.io')
                    if (res.ok) toast.success('Opened Go Drop Super Admin Console.')
                    else toast.error(res.error ?? 'Super Admin demo unavailable.')
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[#9be0c6]/40 bg-[#0d3b32] px-3.5 py-2.5 text-left transition-colors hover:bg-[#10473d]"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#9be0c6]">Go Drop Platform Operations</div>
                    <div className="mt-0.5 text-[13px] text-white">
                      Super Admin Console · All tenants &amp; quotas (superadmin@godrop.io)
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#9be0c6]" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-white/15 pt-5 text-xs text-[#b9d6cb]">
            <span>{tenants.length} schools currently saved in this browser workspace</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Demo password: <span className="font-mono text-white">godrop123</span></span>
          </div>
        </aside>

        {/* Right Login / Register Form */}
        <section className="flex items-center justify-center px-6 py-10 lg:col-span-7 lg:px-14">
          <div className="w-full max-w-xl rounded-2xl border border-[#dce6e0] bg-white p-7 sm:p-9">
            {/* Segmented Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#f0f4f1] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setErrorMsg('')
                }}
                className={`h-10 cursor-pointer rounded-md text-sm font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#19332e] shadow-xs'
                    : 'text-[#52645e] hover:text-[#19332e]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setErrorMsg('')
                }}
                className={`h-10 cursor-pointer rounded-md text-sm font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-[#19332e] shadow-xs'
                    : 'text-[#52645e] hover:text-[#19332e]'
                }`}
              >
                Register school
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-[#e7c6be] bg-[#fbf1ee] px-4 py-3 text-sm text-[#9c4433]"
              >
                {errorMsg}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#19332e]">Sign in to your school</h2>
                  <p className="mt-1 text-sm text-[#52645e]">
                    Enter your school administrator or staff credentials to access your ERP workspace.
                  </p>
                </div>

                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                    Work email
                  </label>
                  <Input
                    id="login-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@mwangaza.ac.tz"
                    className="h-10 border-[#d6e2db] text-sm"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="login-password" className="text-xs font-semibold text-[#314840]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginEmail('admin@mwangaza.ac.tz')
                        setLoginPassword('godrop123')
                        setErrorMsg('')
                      }}
                      className="cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-[#176f5f] hover:underline"
                    >
                      Fill demo credentials
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="h-10 border-[#d6e2db] pr-10 text-sm"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-1 text-[#64756d] hover:text-[#19332e]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="h-11 w-full bg-[#176f5f] text-sm font-semibold text-white hover:bg-[#124c42]"
                >
                  <Lock className="mr-2 h-4 w-4" aria-hidden="true" />
                  Sign in to workspace
                </Button>

                <p className="text-center text-xs text-[#64756d]">
                  New school joining Go Drop?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register')
                      setErrorMsg('')
                    }}
                    className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-[#176f5f] hover:underline"
                  >
                    Register a school workspace
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#19332e]">Register a new school</h2>
                  <p className="mt-1 text-sm text-[#52645e]">
                    Create your administrator account and provision a dedicated workspace for your school.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-fullname" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                      Your full name
                    </label>
                    <Input
                      id="reg-fullname"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Asha Salim"
                      className="h-10 border-[#d6e2db] text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#314840]">
                      Your role
                    </label>
                    <Select value={role} onValueChange={(v) => v && setRole(v as UserRole)}>
                      <SelectTrigger className="h-10 border-[#d6e2db] text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ADMIN_ROLES.map((r) => (
                          <SelectItem key={r} value={r}>{r}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                      Work email
                    </label>
                    <Input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="director@havenbrook.ac.tz"
                      className="h-10 border-[#d6e2db] text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                      Password (min 6 chars)
                    </label>
                    <div className="relative">
                      <Input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Create password"
                        className="h-10 border-[#d6e2db] pr-10 text-sm"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-1 text-[#64756d] hover:text-[#19332e]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#e6ece8] pt-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#176f5f]">
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                    School &amp; Campus Setup
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-school-name" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                        School or academy name
                      </label>
                      <Input
                        id="reg-school-name"
                        required
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="e.g. Havenbrook International Academy"
                        className="h-10 border-[#d6e2db] text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-city" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                        City
                      </label>
                      <Input
                        id="reg-city"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Dar es Salaam"
                        className="h-10 border-[#d6e2db] text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-country" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                        Country
                      </label>
                      <Input
                        id="reg-country"
                        required
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="Tanzania"
                        className="h-10 border-[#d6e2db] text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-primary-campus" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                        Primary campus
                      </label>
                      <Input
                        id="reg-primary-campus"
                        required
                        value={primaryCampus}
                        onChange={(e) => setPrimaryCampus(e.target.value)}
                        placeholder="Main Campus"
                        className="h-10 border-[#d6e2db] text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="reg-secondary-campus" className="mb-1.5 block text-xs font-semibold text-[#314840]">
                        Second campus (optional)
                      </label>
                      <Input
                        id="reg-secondary-campus"
                        value={secondaryCampus}
                        onChange={(e) => setSecondaryCampus(e.target.value)}
                        placeholder="e.g. North Annex"
                        className="h-10 border-[#d6e2db] text-sm"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold text-[#314840]">
                        Subscription plan
                      </label>
                      <Select value={plan} onValueChange={(v) => v && setPlan(v as SaasPlan)}>
                        <SelectTrigger className="h-10 border-[#d6e2db] text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PLANS.map((p) => (
                            <SelectItem key={p} value={p}>{p}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Initial Workspace Data Mode */}
                <div className="rounded-xl border border-[#e2eae5] bg-[#f8fbf9] p-4">
                  <div className="text-xs font-semibold text-[#19332e]">Initial workspace data</div>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setSeedMode('sample')}
                      className={`cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                        seedMode === 'sample'
                          ? 'border-[#176f5f] bg-[#e8f3ee]'
                          : 'border-[#dce6e0] bg-white hover:bg-[#f4f7f5]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#19332e]">Sample transport template</div>
                      <div className="mt-0.5 text-[13px] text-[#52645e]">
                        Pre-load buses, routes &amp; students tailored to your school name.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeedMode('clean')}
                      className={`cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                        seedMode === 'clean'
                          ? 'border-[#176f5f] bg-[#e8f3ee]'
                          : 'border-[#dce6e0] bg-white hover:bg-[#f4f7f5]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#19332e]">Clean empty workspace</div>
                      <div className="mt-0.5 text-[13px] text-[#52645e]">
                        Start from zero records and add your own buses &amp; rosters.
                      </div>
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="h-11 w-full bg-[#176f5f] text-sm font-semibold text-white hover:bg-[#124c42]"
                >
                  <Bus className="mr-2 h-4 w-4" aria-hidden="true" />
                  Create school &amp; open ERP
                </Button>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
