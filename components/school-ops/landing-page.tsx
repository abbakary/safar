'use client'

import { useState } from 'react'
import {
  ArrowRight,
  Building2,
  Bus,
  CheckCircle2,
  ClipboardCheck,
  Fuel,
  MapPin,
  QrCode,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSaasAuth } from '@/lib/school-ops/saas-auth'
import type { SaasPlan } from '@/lib/school-ops/types'

function EditorialImage({
  src,
  alt,
  fallbackTitle,
  fallbackSubtitle,
  className,
}: {
  src: string
  alt: string
  fallbackTitle: string
  fallbackSubtitle: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#e8f3ee] via-[#f4f7f5] to-[#f8eee8] p-8 text-center ${className ?? ''}`}
      >
        <div className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-[#176f5f] text-white">
          <Bus className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="font-display text-base font-semibold text-[#19332e]">{fallbackTitle}</p>
        <p className="mt-1 max-w-xs text-sm text-[#52645e]">{fallbackSubtitle}</p>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}

const PLAN_TIERS: Array<{
  plan: SaasPlan
  audience: string
  price: string
  cadence: string
  summary: string
  limits: string[]
  featured?: boolean
}> = [
  {
    plan: 'Starter',
    audience: 'For single-campus day schools',
    price: '$49',
    cadence: 'per school / month',
    summary: 'Core fleet compliance, QR student boarding, and guardian notifications for smaller transport teams.',
    limits: [
      'Up to 5 school buses & minibuses',
      'Up to 300 active transport students',
      '1 campus workspace with role permissions',
      'Offline-ready QR & manual attendance',
    ],
  },
  {
    plan: 'Growth',
    audience: 'For expanding multi-route academies',
    price: '$129',
    cadence: 'per school / month',
    summary: 'Live GPS route telemetry, pre-trip inspection locks, workshop repair clearances, and fuel cost tracking.',
    limits: [
      'Up to 25 buses & 2 campuses',
      'Up to 1,500 active students & guardian portals',
      'Live GPS speed & route deviation logs',
      'Fuel, maintenance & supplier ledger in TZS',
    ],
    featured: true,
  },
  {
    plan: 'Multi-Campus Network',
    audience: 'For school groups & education trusts',
    price: '$290',
    cadence: 'per network / month',
    summary: 'Unified director oversight across multiple independent schools and campuses with isolated tenant data.',
    limits: [
      'Unlimited schools, campuses & vehicles',
      'Unlimited students, drivers & staff accounts',
      'Cross-school workspace switcher for directors',
      'Full document verification & audit trail exports',
    ],
  },
]

export function LandingPage() {
  const { tenants, session, activeSchool, goToAuth, enterWorkspace, quickDemoLogin } = useSaasAuth()

  return (
    <div className="min-h-screen bg-[#f4f7f5] text-[#19332e]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#e2eae5] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-10">
          <a
            href="#top"
            className="font-display whitespace-nowrap shrink-0 text-xl font-bold tracking-tight text-[#124c42]"
          >
            go drop
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
            <a
              href="#modules"
              className="whitespace-nowrap shrink-0 text-sm font-medium text-[#52645e] transition-colors hover:text-[#124c42] hover:underline underline-offset-4"
            >
              Modules
            </a>
            <a
              href="#multi-school"
              className="whitespace-nowrap shrink-0 text-sm font-medium text-[#52645e] transition-colors hover:text-[#124c42] hover:underline underline-offset-4"
            >
              Multi-School
            </a>
            <a
              href="#plans"
              className="whitespace-nowrap shrink-0 text-sm font-medium text-[#52645e] transition-colors hover:text-[#124c42] hover:underline underline-offset-4"
            >
              Plans
            </a>
            <button
              type="button"
              onClick={() => (session ? enterWorkspace() : goToAuth('login'))}
              className="whitespace-nowrap shrink-0 cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-[#52645e] transition-colors hover:text-[#124c42] hover:underline underline-offset-4"
            >
              {session ? 'Workspace' : 'Sign in'}
            </button>
          </nav>

          <div className="shrink-0">
            <Button
              onClick={() => (session ? enterWorkspace() : goToAuth('register'))}
              className="whitespace-nowrap shrink-0 bg-[#176f5f] px-4 py-2 text-sm font-semibold text-white hover:bg-[#124c42]"
            >
              {session ? `Open ${activeSchool?.code ?? 'ERP'}` : 'Register School'}
            </Button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-6 pb-12 pt-10 lg:px-10 lg:pb-16 lg:pt-14">
          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#52645e]">
                <span>Multi-School Transport &amp; Attendance ERP</span>
                <span aria-hidden="true">·</span>
                <span>Built for East African &amp; International Schools</span>
              </div>

              <h1 className="font-display mt-4 max-w-2xl text-[clamp(2.25rem,4vw,3.45rem)] font-bold leading-[1.08] tracking-tight text-[#19332e]">
                One transport and attendance ledger for every campus you run.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#52645e]">
                Keep each school&apos;s fleet, legal compliance documents, live GPS routes, QR boarding passes,
                and parent pickup permissions in an isolated cloud workspace—accessible from one sign-in.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Button
                  size="lg"
                  onClick={() => goToAuth('register')}
                  className="h-11 bg-[#176f5f] px-6 text-sm font-semibold text-white hover:bg-[#124c42]"
                >
                  Register your school
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Button>
                <button
                  type="button"
                  onClick={() => (session ? enterWorkspace() : goToAuth('login'))}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-sm font-semibold text-[#176f5f] transition-colors hover:text-[#124c42] hover:underline underline-offset-4"
                >
                  {session ? `Continue to ${activeSchool?.name}` : 'Sign in to existing school'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] overflow-hidden rounded-2xl border border-[#dce6e0] bg-white">
                <EditorialImage
                  src="/assets/images/hero_school_fleet_1797221039098.jpg"
                  alt="School buses parked along an international school campus driveway during morning dispatch"
                  fallbackTitle="Go Drop Campus Dispatch"
                  fallbackSubtitle="Fleet compliance, live GPS tracking, and QR student boarding."
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Operational Proof Strip below Hero */}
          <div className="mt-12 grid grid-cols-2 divide-y divide-[#e2eae5] overflow-hidden rounded-xl border border-[#e2eae5] bg-white md:grid-cols-4 md:divide-x md:divide-y-0">
            <div className="p-5">
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#124c42]">4</div>
              <div className="mt-1 text-sm font-semibold text-[#19332e]">Daily boarding checkpoints</div>
              <p className="mt-1 text-xs text-[#64756d]">Morning pickup, school arrival, afternoon return, and home drop-off.</p>
            </div>
            <div className="p-5">
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#124c42]">&lt; 3s</div>
              <div className="mt-1 text-sm font-semibold text-[#19332e]">Offline-first QR verification</div>
              <p className="mt-1 text-xs text-[#64756d]">Bus attendants scan student passes without cellular signal.</p>
            </div>
            <div className="p-5">
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#124c42]">6</div>
              <div className="mt-1 text-sm font-semibold text-[#19332e]">Pre-dispatch compliance gates</div>
              <p className="mt-1 text-xs text-[#64756d]">Automatically blocks trips if LATRA, Bima, or driver licences expire.</p>
            </div>
            <div className="p-5">
              <div className="font-mono text-2xl font-semibold tabular-nums text-[#124c42]">100%</div>
              <div className="mt-1 text-sm font-semibold text-[#19332e]">Tenant school isolation</div>
              <p className="mt-1 text-xs text-[#64756d]">Every school maintains separate fleets, rosters, and audit logs.</p>
            </div>
          </div>
        </section>

        {/* Core Capabilities Bento Section */}
        <section id="modules" className="border-t border-[#e2eae5] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold text-[#176f5f]">Platform Modules</div>
              <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#19332e]">
                Built for how school transport teams actually operate.
              </h2>
              <p className="mt-3 text-base text-[#52645e]">
                Replace disconnected spreadsheets, WhatsApp check-ins, and paper logbooks with an integrated ERP tailored to school operations.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Bento Card 01 */}
              <div className="flex flex-col justify-between rounded-xl border border-[#e2eae5] bg-[#f8fbf9] p-7 lg:col-span-7">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-xs font-semibold text-[#176f5f]">01. Multi-School SaaS Architecture</span>
                    <Building2 className="h-5 w-5 text-[#176f5f]" aria-hidden="true" />
                  </div>
                  <h3 className="font-display mt-3 text-xl font-bold text-[#19332e]">
                    Manage independent academies or multi-campus networks from one account
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#52645e]">
                    Onboard a new school in under two minutes with custom campuses, role-based access control across 9 staff and parent roles, and clean or pre-seeded workspaces.
                  </p>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-[#e2eae5] bg-white p-4">
                    <div className="text-xs font-semibold text-[#19332e]">9 Role-Based Views</div>
                    <p className="mt-1 text-xs text-[#64756d]">
                      School director, Transport manager, HR, Accountant, Maintenance, Driver, Attendant, Teacher, and Parent.
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#e2eae5] bg-white p-4">
                    <div className="text-xs font-semibold text-[#19332e]">Campus-Scoped Filters</div>
                    <p className="mt-1 text-xs text-[#64756d]">
                      Filter fleet utilization, student manifests, and class registers across any campus branch instantly.
                    </p>
                  </div>
                </div>
              </div>

              {/* Bento Card 02 */}
              <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#e2eae5] bg-white lg:col-span-5">
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#e2eae5]">
                  <EditorialImage
                    src="/assets/images/feature_gps_dispatch_1797221039216.jpg"
                    alt="Tablet on school operations desk displaying live route map and dispatch schedule"
                    fallbackTitle="Live GPS & Route Dispatch"
                    fallbackSubtitle="Track bus movement, speed limits, and route stops in real time."
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#176f5f]">02. Live GPS &amp; Pre-Trip Gates</span>
                    <MapPin className="h-4 w-4 text-[#176f5f]" aria-hidden="true" />
                  </div>
                  <h3 className="font-display mt-2 text-lg font-bold text-[#19332e]">
                    Dispatch only verified, roadworthy buses
                  </h3>
                  <p className="mt-2 text-sm text-[#52645e]">
                    Dedicated tracker or driver app telemetry paired with automated holds when safety defects or statutory documents expire.
                  </p>
                </div>
              </div>

              {/* Bento Card 03 */}
              <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#e2eae5] bg-white lg:col-span-5">
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#e2eae5]">
                  <EditorialImage
                    src="/assets/images/feature_student_pass_1797221039629.jpg"
                    alt="School bus attendant scanning a student laminated QR transport pass"
                    fallbackTitle="QR Student Passes & Pickup Handover"
                    fallbackSubtitle="Verifiable boarding evidence and guardian OTP activation."
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#176f5f]">03. QR Boarding &amp; Parent Portal</span>
                    <QrCode className="h-4 w-4 text-[#176f5f]" aria-hidden="true" />
                  </div>
                  <h3 className="font-display mt-2 text-lg font-bold text-[#19332e]">
                    Printable QR passes &amp; OTP-verified parent access
                  </h3>
                  <p className="mt-2 text-sm text-[#52645e]">
                    Parents receive live trip alerts and authorize trusted pickup contacts while isolated strictly to their own linked children.
                  </p>
                </div>
              </div>

              {/* Bento Card 04 */}
              <div className="flex flex-col justify-between rounded-xl border border-[#e2eae5] bg-[#f8fbf9] p-7 lg:col-span-7">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-xs font-semibold text-[#176f5f]">04. Maintenance, Fuel &amp; Financial Ledger</span>
                    <Fuel className="h-5 w-5 text-[#176f5f]" aria-hidden="true" />
                  </div>
                  <h3 className="font-display mt-3 text-xl font-bold text-[#19332e]">
                    Track every litre, spare part, and workshop clearance
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#52645e]">
                    Connect daily vehicle inspections directly to repair jobs, parts inventory drawdowns, and approved vendor invoices with full cost-per-kilometer reporting.
                  </p>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-[#e2eae5] bg-white p-4">
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#19332e]">10-Point</div>
                    <div className="mt-1 text-xs text-[#64756d]">Pre-trip safety inspection checklist</div>
                  </div>
                  <div className="rounded-lg border border-[#e2eae5] bg-white p-4">
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#19332e]">TZS / km</div>
                    <div className="mt-1 text-xs text-[#64756d]">Per-bus fuel &amp; maintenance cost ledger</div>
                  </div>
                  <div className="rounded-lg border border-[#e2eae5] bg-white p-4">
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#19332e]">Immutable</div>
                    <div className="mt-1 text-xs text-[#64756d]">Audit logs &amp; linked attendance corrections</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Multi-School Tenant Directory Preview */}
        <section id="multi-school" className="border-t border-[#e2eae5] bg-[#f4f7f5] py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <div className="text-xs font-semibold text-[#176f5f]">Multi-School Workspaces</div>
                <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#19332e]">
                  Schools active on this platform
                </h2>
                <p className="mt-2.5 text-base text-[#52645e]">
                  Explore a live school workspace immediately or register your own school tenant with custom campuses.
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => goToAuth('register')}
                className="h-10 shrink-0 border-[#c9d8cf] bg-white text-sm font-semibold text-[#124c42] hover:bg-[#e8f3ee]"
              >
                Add your school
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {tenants.map((tenant) => (
                <div
                  key={tenant.id}
                  className="flex flex-col justify-between rounded-xl border border-[#dce6e0] bg-white p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs font-semibold text-[#176f5f]">{tenant.code}</span>
                      <span className="text-xs font-medium text-[#64756d]">{tenant.plan}</span>
                    </div>
                    <h3 className="font-display mt-2.5 text-lg font-bold text-[#19332e]">{tenant.name}</h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#64756d]">
                      <span>{tenant.city}, {tenant.country}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tenant.campuses.length} {tenant.campuses.length === 1 ? 'campus' : 'campuses'}</span>
                    </div>
                    <p className="mt-3 text-xs text-[#52645e]">
                      Campuses: {tenant.campuses.join(', ')}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#eef3ef] pt-4">
                    {tenant.id === 'sch-mwangaza' || tenant.id === 'sch-kilimanjaro' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          quickDemoLogin(
                            tenant.id === 'sch-mwangaza' ? 'admin@mwangaza.ac.tz' : 'director@kilimanjaro.ac.tz',
                            tenant.id,
                          )
                        }
                        className="w-full border-[#d6e2db] text-xs font-semibold text-[#176f5f] hover:bg-[#e8f3ee]"
                      >
                        Open {tenant.name} demo
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => goToAuth('login')}
                        className="w-full border-[#d6e2db] text-xs font-semibold text-[#176f5f] hover:bg-[#e8f3ee]"
                      >
                        Sign in to {tenant.code}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Plans & Pricing */}
        <section id="plans" className="border-t border-[#e2eae5] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold text-[#176f5f]">SaaS Plans</div>
              <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#19332e]">
                Transparent school licensing by fleet scale
              </h2>
              <p className="mt-2.5 text-base text-[#52645e]">
                Select a tier during school registration. Switch plans or add new campuses as your transport operation grows.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {PLAN_TIERS.map((tier) => (
                <div
                  key={tier.plan}
                  className={`flex flex-col justify-between rounded-xl border p-7 ${
                    tier.featured
                      ? 'border-[#176f5f] bg-[#f7fbf9]'
                      : 'border-[#e2eae5] bg-white'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-[#176f5f]">{tier.audience}</div>
                    <h3 className="font-display mt-2 text-xl font-bold text-[#19332e]">{tier.plan}</h3>
                    <div className="mt-4 flex items-baseline gap-2">
                      <span className="font-display text-3xl font-bold tabular-nums text-[#19332e]">{tier.price}</span>
                      <span className="text-xs text-[#64756d]">{tier.cadence}</span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#52645e]">{tier.summary}</p>

                    <ul className="mt-6 space-y-2.5 border-t border-[#e6ece8] pt-5">
                      {tier.limits.map((limit) => (
                        <li key={limit} className="flex items-start gap-2.5 text-sm text-[#354c44]">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#176f5f]" aria-hidden="true" />
                          <span>{limit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <Button
                      onClick={() => goToAuth('register', tier.plan)}
                      variant={tier.featured ? 'default' : 'outline'}
                      className={
                        tier.featured
                          ? 'w-full bg-[#176f5f] text-sm font-semibold text-white hover:bg-[#124c42]'
                          : 'w-full border-[#d6e2db] text-sm font-semibold text-[#124c42] hover:bg-[#e8f3ee]'
                      }
                    >
                      Register on {tier.plan}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom Conversion Band */}
        <section className="border-t border-[#e2eae5] bg-[#124c42] py-14 text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center lg:px-10">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                Ready to configure your school&apos;s transport workspace?
              </h2>
              <p className="mt-2 text-sm text-[#d6e7e1]">
                Create an administrator account, add your campus branches, and launch with sample routes or a clean ledger.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button
                onClick={() => goToAuth('register')}
                className="bg-white px-5 text-sm font-semibold text-[#124c42] hover:bg-[#e8f3ee]"
              >
                Register School
              </Button>
              <Button
                variant="outline"
                onClick={() => goToAuth('login')}
                className="border-white/30 bg-transparent px-5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Sign in
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e2eae5] bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 text-xs text-[#64756d] sm:flex-row sm:items-center lg:px-10">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-bold text-[#124c42]">go drop</span>
            <span aria-hidden="true">·</span>
            <span>School Transport, Attendance &amp; Fleet Operations ERP</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#modules" className="hover:text-[#124c42]">Modules</a>
            <a href="#multi-school" className="hover:text-[#124c42]">Multi-School</a>
            <a href="#plans" className="hover:text-[#124c42]">Plans</a>
            <button
              type="button"
              onClick={() => goToAuth('login')}
              className="cursor-pointer border-0 bg-transparent p-0 text-xs text-[#64756d] hover:text-[#124c42]"
            >
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
