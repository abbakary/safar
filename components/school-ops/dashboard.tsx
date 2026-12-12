'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen, Bus, CalendarDays,
  Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck,
  Clock3, Download, FileText, Fuel, Gauge, GraduationCap, LayoutDashboard,
  Menu, MoreHorizontal, Package, Plus, QrCode, Search, Settings2, ShieldAlert,
  SlidersHorizontal, Sparkles, TrendingUp, Users, Wrench, X,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTooltip,
  XAxis, YAxis, Bar, BarChart,
} from 'recharts'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type OperationsRow } from '@/components/school-ops/data-table'
import { AccessControl } from '@/components/school-ops/access-control'
import { BusAttendance, ClassRegister } from '@/components/school-ops/attendance-workflows'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { createRecordRow, getRecordFormSpec, RecordForm } from '@/components/school-ops/record-form'

const navGroups = [
  { label: 'Workspace', items: [{ name: 'Overview', icon: LayoutDashboard }, { name: 'Attendance', icon: ClipboardCheck, count: '12' }, { name: 'Class registers', icon: BookOpen }, { name: 'Students', icon: GraduationCap }, { name: 'Staff', icon: Users }] },
  { label: 'Transport', items: [{ name: 'Fleet', icon: Bus }, { name: 'Trips & routes', icon: Activity }, { name: 'Bus attendance', icon: QrCode }, { name: 'Inspections', icon: ShieldAlert, count: '2' }] },
  { label: 'Workshop', items: [{ name: 'Repairs', icon: Wrench, count: '4' }, { name: 'Inventory', icon: Package }, { name: 'Fuel & costs', icon: Fuel }] },
  { label: 'Insights', items: [{ name: 'Reports', icon: FileText }] },
]

const initialRecords: Record<string, OperationsRow[]> = {
  Fleet: [
    { vehicle: 'Toyota Coaster', plate: 'T 892 DKT', route: 'Mbezi Beach · R-04', driver: 'Joseph Mushi', capacity: '28 seats', status: 'Ready' },
    { vehicle: 'Isuzu Journey', plate: 'T 441 BQA', route: 'Kimara · R-02', driver: 'Neema Peter', capacity: '32 seats', status: 'In use' },
    { vehicle: 'Toyota Hiace', plate: 'T 761 CDE', route: 'Sinza · R-01', driver: 'Baraka Juma', capacity: '15 seats', status: 'Restricted' },
    { vehicle: 'Mitsubishi Rosa', plate: 'T 305 BKW', route: 'Tegeta · R-03', driver: 'Asha Mwinyi', capacity: '26 seats', status: 'Ready' },
    { vehicle: 'Toyota Coaster', plate: 'T 188 DPN', route: 'Ubungo · R-05', driver: 'Emmanuel John', capacity: '29 seats', status: 'In repair' },
  ],
  Students: [
    { student: 'Amani Hassan', studentId: 'GD-2024-0182', class: 'Standard 4A', route: 'R-04 · Mbezi', guardian: '+255 754 221 640', status: 'Active' },
    { student: 'Zawadi Mwakalinga', studentId: 'GD-2023-0091', class: 'Standard 5B', route: 'R-02 · Kimara', guardian: '+255 713 884 023', status: 'Active' },
    { student: 'Baraka Joseph', studentId: 'GD-2025-0314', class: 'Standard 2A', route: 'R-01 · Sinza', guardian: '+255 767 093 128', status: 'Active' },
    { student: 'Neema Charles', studentId: 'GD-2022-0047', class: 'Standard 7A', route: 'R-03 · Tegeta', guardian: '+255 689 455 201', status: 'Active' },
    { student: 'Imani Juma', studentId: 'GD-2024-0208', class: 'Standard 4B', route: 'R-05 · Ubungo', guardian: '+255 754 098 336', status: 'Pending' },
  ],
  Attendance: [
    { student: 'Amani Hassan', class: 'Standard 4A', time: '07:42', method: 'Bus scan', session: 'Morning', status: 'Present' },
    { student: 'Zawadi Mwakalinga', class: 'Standard 5B', time: '07:48', method: 'Class register', session: 'Morning', status: 'Present' },
    { student: 'Baraka Joseph', class: 'Standard 2A', time: '08:12', method: 'Class register', session: 'Morning', status: 'Late' },
    { student: 'Neema Charles', class: 'Standard 7A', time: '—', method: 'Not submitted', session: 'Morning', status: 'Absent' },
    { student: 'Imani Juma', class: 'Standard 4B', time: '07:55', method: 'Bus scan', session: 'Morning', status: 'Present' },
  ],
  Staff: [
    { staff: 'Rehema Mollel', department: 'Teaching', role: 'Teacher', checkIn: '06:54', hours: '7h 12m', status: 'Present' },
    { staff: 'Joseph Mushi', department: 'Transport', role: 'Driver', checkIn: '05:38', hours: '8h 28m', status: 'Present' },
    { staff: 'David Kweka', department: 'Administration', role: 'Office admin', checkIn: '07:12', hours: '6h 54m', status: 'Late' },
    { staff: 'Asha Mwinyi', department: 'Transport', role: 'Driver', checkIn: '05:46', hours: '8h 20m', status: 'Present' },
  ],
  'Trips & routes': [
    { trip: 'Morning pickup · R-04', vehicle: 'T 892 DKT', crew: 'Joseph Mushi', departure: '06:15', boarded: '24 / 26', arrival: '07:48', status: 'Completed' },
    { trip: 'Morning pickup · R-02', vehicle: 'T 441 BQA', crew: 'Neema Peter', departure: '06:20', boarded: '28 / 28', arrival: '07:55', status: 'Completed' },
    { trip: 'Return · R-01', vehicle: 'T 761 CDE', crew: 'Baraka Juma', departure: '15:30', boarded: '—', arrival: '—', status: 'Scheduled' },
    { trip: 'Return · R-03', vehicle: 'T 305 BKW', crew: 'Asha Mwinyi', departure: '15:35', boarded: '—', arrival: '—', status: 'Scheduled' },
  ],
  Inspections: [
    { vehicle: 'T 892 DKT · Coaster', inspector: 'Joseph Mushi', time: '05:38', mileage: '48,220 km', result: '10 / 10 checked', status: 'Good' },
    { vehicle: 'T 441 BQA · Journey', inspector: 'Neema Peter', time: '05:45', mileage: '62,104 km', result: '10 / 10 checked', status: 'Good' },
    { vehicle: 'T 761 CDE · Hiace', inspector: 'Baraka Juma', time: '05:51', mileage: '39,887 km', result: 'Tyre pressure low', status: 'Defect' },
  ],
  Repairs: [
    { job: 'RJ-2026-042', vehicle: 'T 761 CDE · Hiace', issue: 'Front right tyre wear', workshop: 'Mikocheni Auto Care', cost: 'TZS 320,000', reported: 'Today, 05:54', status: 'Reported' },
    { job: 'RJ-2026-039', vehicle: 'T 188 DPN · Coaster', issue: 'Clutch assembly replacement', workshop: 'Ubungo Workshop', cost: 'TZS 1,450,000', reported: 'Dec 09, 2026', status: 'Approved' },
    { job: 'RJ-2026-037', vehicle: 'T 892 DKT · Coaster', issue: 'Routine oil service', workshop: 'In-house', cost: 'TZS 185,000', reported: 'Dec 08, 2026', status: 'In progress' },
  ],
  Inventory: [
    { part: 'Engine oil 15W-40', code: 'LUB-015', category: 'Lubricants', stock: '18 L', minimum: '20 L', unitCost: 'TZS 28,000', status: 'Low stock' },
    { part: 'Brake pad set · Coaster', code: 'BRK-008', category: 'Brakes', stock: '6 sets', minimum: '4 sets', unitCost: 'TZS 180,000', status: 'In stock' },
    { part: 'Air filter · Hiace', code: 'FLT-021', category: 'Filters', stock: '12 pcs', minimum: '5 pcs', unitCost: 'TZS 42,000', status: 'In stock' },
    { part: 'Inner tube 750R16', code: 'TYR-013', category: 'Tyres', stock: '2 pcs', minimum: '4 pcs', unitCost: 'TZS 68,000', status: 'Low stock' },
  ],
  'Fuel & costs': [
    { date: 'Dec 12, 2026', vehicle: 'T 892 DKT', category: 'Fuel', quantity: '48 L', amount: 'TZS 148,800', reference: 'FUEL-1024', status: 'Approved' },
    { date: 'Dec 12, 2026', vehicle: 'T 441 BQA', category: 'Fuel', quantity: '52 L', amount: 'TZS 161,200', reference: 'FUEL-1023', status: 'Pending' },
    { date: 'Dec 11, 2026', vehicle: 'T 305 BKW', category: 'Tolls', quantity: '—', amount: 'TZS 12,000', reference: 'TOLL-0881', status: 'Approved' },
  ],
  Reports: [
    { report: 'Daily attendance summary', category: 'Attendance', period: 'Today', updated: '08:32', format: 'PDF · Excel', status: 'Ready' },
    { report: 'Fleet health & utilisation', category: 'Transport', period: 'This week', updated: 'Yesterday', format: 'PDF · Excel', status: 'Ready' },
    { report: 'Monthly operating costs', category: 'Finance', period: 'December 2026', updated: 'Dec 11, 2026', format: 'PDF · Excel', status: 'Ready' },
  ],
}

const trendData = [
  { day: 'Mon', present: 87, absent: 13 }, { day: 'Tue', present: 91, absent: 9 },
  { day: 'Wed', present: 84, absent: 16 }, { day: 'Thu', present: 94, absent: 6 },
  { day: 'Fri', present: 89, absent: 11 }, { day: 'Mon', present: 96, absent: 4 },
  { day: 'Tue', present: 92, absent: 8 },
]
const fleetData = [
  { name: 'Ready', value: 6 }, { name: 'In use', value: 3 }, { name: 'Service', value: 1 },
]
const dailyTasks = [
  { icon: ShieldAlert, color: 'coral', title: 'Critical vehicle defect', detail: 'T 761 CDE · Front tyre flagged on inspection', time: '5 min ago', badge: 'Needs action' },
  { icon: ClipboardCheck, color: 'gold', title: 'Class register not submitted', detail: 'Standard 7A · Morning session', time: '18 min ago', badge: 'Follow up' },
  { icon: Package, color: 'teal', title: 'Stock running low', detail: 'Engine oil 15W-40 · 18 L remaining', time: '1 hr ago', badge: 'Low stock' },
]

const pageCopy: Record<string, { title: string; subtitle: string; action: string }> = {
  Fleet: { title: 'Fleet', subtitle: 'Keep every vehicle safe, compliant and ready for the road.', action: 'Add vehicle' },
  Students: { title: 'Students', subtitle: 'Student records, guardians, routes and class assignments.', action: 'Add student' },
  Attendance: { title: 'Attendance', subtitle: 'A live view of student presence across classes and trips.', action: 'Take attendance' },
  'Class registers': { title: 'Class registers', subtitle: 'Complete each morning session and follow up with guardians.', action: 'Open class register' },
  'Bus attendance': { title: 'Bus attendance', subtitle: 'Record separate boarding and arrival events — even offline.', action: 'Open current trip' },
  Staff: { title: 'Staff', subtitle: 'Attendance, assignments and staff records for your school.', action: 'Add staff member' },
  'Trips & routes': { title: 'Trips & routes', subtitle: 'Monitor daily pickups, returns, route assignments and exceptions.', action: 'Create trip' },
  Inspections: { title: 'Inspections', subtitle: 'Daily vehicle checks and safety issues that need attention.', action: 'New inspection' },
  Repairs: { title: 'Repairs', subtitle: 'Repair jobs from first report through approval and clearance.', action: 'Report a repair' },
  Inventory: { title: 'Inventory', subtitle: 'Parts catalogue, stock movements and purchase requests.', action: 'Receive stock' },
  'Fuel & costs': { title: 'Fuel & costs', subtitle: 'Track fuel, receipts, operating costs and approvals.', action: 'Add expense' },
  Reports: { title: 'Reports', subtitle: 'Operational reporting for attendance, fleet and school costs.', action: 'Export report' },
  'Access control': { title: 'Access control', subtitle: 'Manage team roles and permissions across your school.', action: 'Invite staff' },
}

const statCards = [
  { title: 'Students present', value: '1,248', note: '92.4% of 1,350 enrolled', trend: '+2.4%', icon: Users, fill: 92, tone: 'green' },
  { title: 'Buses on the road', value: '9 / 10', note: '1 vehicle needs attention', trend: 'Fleet status', icon: Bus, fill: 90, tone: 'blue' },
  { title: 'Registers submitted', value: '18 / 20', note: '2 classes still outstanding', trend: '90% complete', icon: ClipboardCheck, fill: 90, tone: 'orange' },
  { title: 'Open approvals', value: '4', note: '2 items need your review', trend: 'View queue', icon: Check, fill: 42, tone: 'violet' },
]

export function SchoolDashboard() {
  const [activePage, setActivePage] = useState('Overview')
  const [records, setRecords] = useState(initialRecords)
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [quickAction, setQuickAction] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [period, setPeriod] = useState('This week')
  const [showAlerts, setShowAlerts] = useState(false)
  const [formPage, setFormPage] = useState('Fleet')

  const rows = records[activePage] ?? []
  const copy = pageCopy[activePage]
  const formSpec = getRecordFormSpec(formPage)
  const openAction = (action: string) => {
    const targetPage = activePage === 'Overview' && action.toLowerCase().includes('vehicle') ? 'Fleet' : activePage
    setFormPage(targetPage)
    setQuickAction(action)
    setModalOpen(true)
  }
  const saveAction = (data: FormData) => {
    const item = createRecordRow(formPage, data, records[formPage]?.length ?? 0)
    setRecords((current) => ({ ...current, [formPage]: [item, ...(current[formPage] ?? [])] }))
    if (activePage !== formPage) setActivePage(formPage)
    toast.success(`${formSpec?.title ?? quickAction} saved.`)
    setModalOpen(false)
  }

  return (
    <TooltipProvider>
      <div className="app-shell">
        <aside className={cn('sidebar', mobileNav && 'sidebar-open')}>
          <div className="brand-row">
            <div className="brand-mark"><Bus aria-hidden="true" /></div>
            <div className="brand-copy"><span>go drop</span><small>SCHOOL OPERATIONS</small></div>
            <Button variant="ghost" size="icon" className="mobile-close" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X /></Button>
          </div>
          <button className="school-switcher" onClick={() => toast.info('School switcher is ready for multi-branch setup.')}>
            <span className="school-avatar">M</span><span className="school-details"><strong>Mwangaza Academy</strong><small>Dar es Salaam · Main campus</small></span><ChevronDown className="switcher-chevron" />
          </button>
          <div className="sidebar-divider" />
          <nav className="side-nav" aria-label="Main navigation">
            {navGroups.map((group) => <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.items.map(({ name, icon: Icon, count }) => <button key={name} className={cn('nav-item', activePage === name && 'nav-active')} onClick={() => { setActivePage(name); setSearch(''); setMobileNav(false) }}>
                <Icon className="nav-icon" aria-hidden="true" /><span>{name}</span>{count && <span className="nav-count">{count}</span>}
              </button>)}
            </div>)}
          </nav>
          <div className="sidebar-bottom">
            <div className="support-card"><div className="support-icon"><Sparkles /></div><strong>Need a hand?</strong><span>Quick guides for your team.</span><button onClick={() => toast.info('Help centre guides are coming soon.')}>Open help centre <ArrowRight /></button></div>
            <button className={cn('nav-item bottom-link', activePage === 'Access control' && 'nav-active')} onClick={() => { setActivePage('Access control'); setSearch(''); setMobileNav(false) }}><Settings2 className="nav-icon" />Access control</button>
            <div className="user-card"><Avatar className="user-avatar"><AvatarFallback>AM</AvatarFallback></Avatar><div className="user-meta"><strong>Anna Mwakalinga</strong><small>School director</small></div><button aria-label="Open profile menu" className="dots-button" onClick={() => toast.info('Profile and account settings')}><MoreHorizontal /></button></div>
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <div className="topbar-left"><Button variant="ghost" size="icon" className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu /></Button><div className="breadcrumb"><span>Workspace</span><ChevronRight /><strong>{activePage}</strong></div></div>
            <div className="topbar-actions"><div className="live-indicator"><span /> School day live</div><span className="topbar-date"><CalendarDays /> Fri, Dec 12, 2026</span><Tooltip><TooltipTrigger render={<Button variant="outline" size="icon" className="notification-button" aria-label="Notifications" onClick={() => setShowAlerts(!showAlerts)} />}><Bell /></TooltipTrigger><TooltipContent>Notifications</TooltipContent></Tooltip><Avatar className="top-avatar"><AvatarFallback>AM</AvatarFallback></Avatar></div>
          </header>
          {showAlerts && <div className="notification-popover"><div className="notification-head"><strong>Notifications</strong><Badge variant="secondary">3 new</Badge></div>{dailyTasks.map((task) => <button className="notification-item" key={task.title} onClick={() => { setActivePage(task.title.includes('vehicle') ? 'Inspections' : task.title.includes('stock') ? 'Inventory' : 'Attendance'); setShowAlerts(false) }}><span className={`task-icon ${task.color}`}><task.icon /></span><span><strong>{task.title}</strong><small>{task.detail}</small></span></button>)}</div>}

          <div className="page-content">
            <AnimatePresence mode="wait">
              {activePage === 'Overview' ? (
                <motion.div key="overview" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
                  <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-dot" /> FRIDAY, 12 DECEMBER 2026</div><h1>Good morning, Anna <span className="wave">✦</span></h1><p className="welcome-subtitle">Here&apos;s what&apos;s happening at Mwangaza Academy today.</p></div><div className="welcome-actions"><Button variant="outline" onClick={() => { setActivePage('Reports'); toast.info('Choose a report to export.') }}><Download data-icon="inline-start" />Export report</Button><Button className="primary-action" onClick={() => openAction('Add vehicle')}><Plus data-icon="inline-start" />Quick action</Button></div></div>
                  <div className="stats-grid">{statCards.map((item, index) => <motion.div key={item.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }}><Card className="stat-card"><CardContent className="stat-content"><div className="stat-top"><span className={`stat-icon ${item.tone}`}><item.icon /></span><button className="stat-more" aria-label={`More about ${item.title}`} onClick={() => toast.info(`${item.title}: ${item.note}`)}><MoreHorizontal /></button></div><div className="stat-value">{item.value}</div><div className="stat-title">{item.title}</div><div className="stat-bottom"><span>{item.note}</span><span className={`stat-trend ${item.tone}`}>{index === 0 ? <ArrowUpRight /> : index === 1 ? <Activity /> : <ArrowRight />}{item.trend}</span></div><Progress value={item.fill} className={`stat-progress ${item.tone}`} /></CardContent></Card></motion.div>)}</div>
                  <div className="dashboard-grid">
                    <Card className="chart-card attendance-chart"><CardHeader className="chart-header"><div><CardTitle>Attendance overview</CardTitle><p>Student attendance across the last 7 school days</p></div><Select value={period} onValueChange={(value) => setPeriod(value ?? 'This week')}><SelectTrigger className="period-select" aria-label="Choose chart period"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="This week">This week</SelectItem><SelectItem value="Last week">Last week</SelectItem><SelectItem value="This month">This month</SelectItem></SelectContent></Select></CardHeader><CardContent className="chart-content"><div className="chart-legend"><span><i className="legend-green" />Present</span><span><i className="legend-pale" />Absent / late</span><span className="chart-total">92.4% <small>average</small></span></div><div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trendData} margin={{ top: 12, right: 12, left: -20, bottom: 0 }}><defs><linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-green)" stopOpacity={0.18} /><stop offset="95%" stopColor="var(--chart-green)" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} dy={9} /><YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickFormatter={(value) => `${value}%`} domain={[60, 100]} /><ChartTooltip contentStyle={{ border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)', color: 'var(--foreground)', fontSize: 12 }} formatter={(value) => [`${value}%`, 'Present']} /><Area type="monotone" dataKey="present" stroke="var(--chart-green)" strokeWidth={2.5} fill="url(#presentFill)" activeDot={{ r: 5, fill: 'var(--chart-green)', stroke: 'var(--card)', strokeWidth: 3 }} /></AreaChart></ResponsiveContainer></div></CardContent></Card>
                    <Card className="chart-card fleet-card"><CardHeader className="chart-header"><div><CardTitle>Fleet status</CardTitle><p>Today&apos;s vehicle availability</p></div><Button variant="ghost" size="icon-sm" aria-label="Open fleet" onClick={() => setActivePage('Fleet')}><ArrowRight /></Button></CardHeader><CardContent><div className="fleet-visual"><div className="fleet-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={fleetData} layout="vertical" margin={{ top: 4, right: 4, left: -35, bottom: 0 }}><XAxis type="number" hide /><YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} /><ChartTooltip cursor={false} contentStyle={{ borderRadius: 10, borderColor: 'var(--border)', background: 'var(--card)', fontSize: 12 }} /><Bar dataKey="value" radius={[0, 5, 5, 0]} barSize={15} fill="var(--chart-green)" /></BarChart></ResponsiveContainer></div><div className="fleet-total"><Gauge /><span><strong>10</strong><small>total buses</small></span></div></div><Separator /><div className="fleet-summary"><span><i className="legend-green" />Ready <strong>6</strong></span><span><i className="legend-blue" />In use <strong>3</strong></span><span><i className="legend-orange" />Service <strong>1</strong></span></div><Button variant="outline" className="fleet-link" onClick={() => setActivePage('Fleet')}>View fleet overview <ArrowRight data-icon="inline-end" /></Button></CardContent></Card>
                  </div>
                  <div className="lower-grid"><Card className="attention-card"><CardHeader className="section-card-header"><div><div className="title-with-icon"><span className="section-icon coral"><ShieldAlert /></span><CardTitle>Needs your attention</CardTitle><Badge variant="secondary" className="attention-count">3</Badge></div><p>Important items to review today</p></div><Button variant="ghost" size="sm" onClick={() => setActivePage('Inspections')}>View all <ArrowRight data-icon="inline-end" /></Button></CardHeader><CardContent className="task-list">{dailyTasks.map((task) => <button className="task-row" key={task.title} onClick={() => setActivePage(task.title.includes('vehicle') ? 'Inspections' : task.title.includes('stock') ? 'Inventory' : 'Attendance')}><span className={`task-icon ${task.color}`}><task.icon /></span><span className="task-main"><strong>{task.title}</strong><small>{task.detail}</small></span><span className="task-time">{task.time}</span><ChevronRight className="task-arrow" /></button>)}</CardContent></Card><Card className="schedule-card"><CardHeader className="section-card-header"><div><div className="title-with-icon"><span className="section-icon blue"><Clock3 /></span><CardTitle>Today&apos;s schedule</CardTitle></div><p>Friday · 12 December</p></div><Button variant="ghost" size="icon-sm" aria-label="Open trips" onClick={() => setActivePage('Trips & routes')}><ArrowRight /></Button></CardHeader><CardContent className="timeline"><div className="timeline-item done"><span className="timeline-time">05:30</span><span className="timeline-line"><i /></span><span className="timeline-copy"><strong>Pre-trip inspections</strong><small>9 of 10 complete</small></span><Badge variant="secondary">In progress</Badge></div><div className="timeline-item done"><span className="timeline-time">06:15</span><span className="timeline-line"><i /></span><span className="timeline-copy"><strong>Morning pickup routes</strong><small>3 routes · 82 students</small></span><Badge variant="secondary">Completed</Badge></div><div className="timeline-item current"><span className="timeline-time">08:00</span><span className="timeline-line"><i /></span><span className="timeline-copy"><strong>Morning class registers</strong><small>18 of 20 submitted</small></span><Badge className="timeline-live">Live</Badge></div><div className="timeline-item"><span className="timeline-time">15:30</span><span className="timeline-line"><i /></span><span className="timeline-copy"><strong>Afternoon return trips</strong><small>5 routes scheduled</small></span><span className="timeline-upcoming">Upcoming</span></div></CardContent></Card></div>
                  <div className="footer-note"><span><span className="sync-dot" />Last synced just now</span><span>All times in East Africa Time (EAT) · Africa/Dar_es_Salaam</span><button onClick={() => toast.info('All systems are operational.')}>System status <ArrowUpRight /></button></div>
                </motion.div>
              ) : (
                <motion.div key={activePage} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
                  <div className="welcome-row module-welcome"><div><div className="eyebrow"><span className="eyebrow-dot" />MWANGAZA ACADEMY · MAIN CAMPUS</div><h1>{copy?.title ?? activePage}</h1><p className="welcome-subtitle">{copy?.subtitle ?? 'Manage your school operations in one place.'}</p></div>{activePage !== 'Access control' && <div className="welcome-actions"><Button variant="outline" onClick={() => toast.success('Your report is being prepared.')}><Download data-icon="inline-start" />Export</Button>{!['Bus attendance', 'Class registers'].includes(activePage) && <Button className="primary-action" onClick={() => openAction(copy?.action ?? 'Add record')}><Plus data-icon="inline-start" />{copy?.action ?? 'Add record'}</Button>}</div>}</div>
                  {!['Bus attendance', 'Class registers', 'Access control'].includes(activePage) && <div className="module-summary-grid"><Card className="module-summary"><CardContent><span className="summary-label">{activePage === 'Fleet' ? 'Total vehicles' : activePage === 'Attendance' ? 'Present today' : 'Total records'}</span><strong>{activePage === 'Fleet' ? '10' : activePage === 'Attendance' ? '1,248' : rows.length + 128}</strong><span className="summary-foot"><TrendingUp /> {activePage === 'Fleet' ? '6 ready for assignment' : activePage === 'Attendance' ? '92.4% of enrolled students' : 'Updated today'}</span></CardContent></Card><Card className="module-summary"><CardContent><span className="summary-label">Needs attention</span><strong>{activePage === 'Inspections' || activePage === 'Fleet' ? '2' : activePage === 'Inventory' ? '2' : '4'}</strong><span className="summary-foot warning-text"><ShieldAlert /> Requires a follow-up</span></CardContent></Card><Card className="module-summary"><CardContent><span className="summary-label">Last updated</span><strong className="summary-clock">08:42 <small>EAT</small></strong><span className="summary-foot"><Activity /> Live school data</span></CardContent></Card></div>}
                  {activePage === 'Access control' ? <AccessControl /> : activePage === 'Bus attendance' ? <BusAttendance /> : activePage === 'Class registers' ? <ClassRegister /> : <Card className="records-card"><CardHeader className="records-header"><div><CardTitle>{activePage === 'Attendance' ? 'Today’s attendance' : `${activePage} records`}</CardTitle><p>Browse, search and manage your school&apos;s {activePage.toLowerCase()} records.</p></div><div className="records-actions"><Button variant="outline" size="sm" onClick={() => toast.info('Filters: Branch · Status · Date')}><SlidersHorizontal data-icon="inline-start" />Filters</Button><Button variant="outline" size="sm" onClick={() => toast.success('CSV export prepared.')}><Download data-icon="inline-start" />Export</Button></div></CardHeader><CardContent className="records-content"><Tabs defaultValue="all"><TabsList><TabsTrigger value="all">All records <span>{rows.length}</span></TabsTrigger><TabsTrigger value="active">Active</TabsTrigger><TabsTrigger value="attention">Needs attention</TabsTrigger></TabsList><TabsContent value="all"><DataTable rows={rows} query={search} onQueryChange={setSearch} /></TabsContent><TabsContent value="active"><DataTable rows={rows.filter((row) => !/restricted|absent|defect|reported|low stock/i.test(String(row.status ?? '')))} query={search} onQueryChange={setSearch} /></TabsContent><TabsContent value="attention"><DataTable rows={rows.filter((row) => /restricted|absent|defect|reported|low stock|pending|late/i.test(String(row.status ?? '')))} query={search} onQueryChange={setSearch} /></TabsContent></Tabs></CardContent></Card>}
                  {activePage !== 'Access control' && <div className="module-bottom"><div><Sparkles /><span><strong>Stay ahead of the school day</strong><small>Review records, approvals and safety follow-ups from one workspace.</small></span></div><Button variant="outline" onClick={() => setActivePage('Overview')}>Back to overview <ArrowRight data-icon="inline-end" /></Button></div>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>

        <Dialog open={modalOpen} onOpenChange={setModalOpen}><DialogContent className="action-dialog"><DialogHeader><DialogTitle>{formSpec?.title ?? quickAction}</DialogTitle><DialogDescription>{formSpec?.description ?? 'Enter the details for this school operations record.'}</DialogDescription></DialogHeader><RecordForm page={formPage} onSubmit={saveAction} /><DialogFooter><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button className="primary-action" type="submit" form="record-form"><Check data-icon="inline-start" />Save record</Button></DialogFooter></DialogContent></Dialog>
        <div className="mobile-bottom-nav">{[{ name: 'Overview', icon: LayoutDashboard }, { name: 'Attendance', icon: ClipboardCheck }, { name: 'Fleet', icon: Bus }, { name: 'Repairs', icon: Wrench }].map(({ name, icon: Icon }) => <button key={name} className={activePage === name ? 'mobile-nav-active' : ''} onClick={() => setActivePage(name)}><Icon /><span>{name}</span></button>)}</div>
        <div className="demo-ribbon"><span />SAMPLE DATA</div>
      </div>
    </TooltipProvider>
  )
}
