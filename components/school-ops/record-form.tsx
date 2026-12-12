'use client'

import { Input } from '@/components/ui/input'

type FieldOption = { label: string; value: string }
type RecordField = {
  name: string
  label: string
  type?: 'text' | 'email' | 'tel' | 'date' | 'time' | 'number' | 'select' | 'textarea'
  placeholder?: string
  options?: FieldOption[]
  required?: boolean
  min?: string
  step?: string
  wide?: boolean
}
type RecordFormSpec = { title: string; description: string; fields: RecordField[] }

const options = (...values: string[]) => values.map((value) => ({ label: value, value }))
const required = (name: string, label: string, type: RecordField['type'] = 'text', extra: Partial<RecordField> = {}): RecordField => ({ name, label, type, required: true, ...extra })
const optional = (name: string, label: string, type: RecordField['type'] = 'text', extra: Partial<RecordField> = {}): RecordField => ({ name, label, type, ...extra })

const forms: Record<string, RecordFormSpec> = {
  Fleet: {
    title: 'Register vehicle', description: 'Capture the vehicle identity, capacity, condition and compliance details.',
    fields: [required('vehicle', 'Vehicle name / make and model', 'text', { placeholder: 'Toyota Coaster' }), required('plate', 'Registration plate', 'text', { placeholder: 'T 892 DKT' }), required('type', 'Vehicle type', 'select', { options: options('School bus', 'Minibus', 'Van', 'Other') }), optional('make', 'Manufacturer'), optional('model', 'Model'), required('capacity', 'Passenger seats', 'number', { min: '1', step: '1' }), optional('year', 'Year of manufacture', 'number', { min: '1980', step: '1' }), required('mileage', 'Current odometer (km)', 'number', { min: '0', step: '1' }), required('status', 'Operational status', 'select', { options: options('Ready', 'In use', 'Restricted', 'In repair', 'Retired') }), optional('route', 'Assigned route'), optional('driver', 'Assigned driver'), optional('insuranceExpiry', 'Insurance expiry', 'date'), optional('roadLicenceExpiry', 'Road licence expiry', 'date'), optional('inspectionExpiry', 'Technical inspection expiry', 'date')],
  },
  Students: {
    title: 'Add student', description: 'Create the student profile and link their class, transport and guardian contact.',
    fields: [required('student', 'Student full name'), required('studentId', 'Admission / student number', 'text', { placeholder: 'GD-2026-0001' }), optional('dateOfBirth', 'Date of birth', 'date'), optional('gender', 'Gender', 'select', { options: options('Female', 'Male', 'Prefer not to say') }), required('class', 'Class / stream'), optional('academicYear', 'Academic year', 'text', { placeholder: '2026' }), required('route', 'Assigned route'), required('boardingPoint', 'Boarding point'), optional('bus', 'Assigned vehicle'), required('guardian', 'Primary guardian name'), required('relationship', 'Relationship to student', 'select', { options: options('Parent', 'Guardian', 'Relative', 'Other') }), required('guardianPhone', 'Guardian phone', 'tel', { placeholder: '+255 7XX XXX XXX' }), optional('guardianEmail', 'Guardian email', 'email'), required('notificationPreference', 'Guardian notifications', 'select', { options: options('SMS', 'WhatsApp', 'SMS and WhatsApp', 'None') }), required('status', 'Enrolment status', 'select', { options: options('Active', 'Pending', 'Inactive', 'Archived') })],
  },
  Attendance: {
    title: 'Record attendance', description: 'Record one student attendance event with its class, session, method and outcome.',
    fields: [required('student', 'Student name / number'), required('class', 'Class / stream'), required('session', 'Attendance session', 'select', { options: options('Morning', 'Afternoon', 'Lesson') }), required('date', 'Attendance date', 'date'), required('time', 'Recorded time', 'time'), required('status', 'Attendance status', 'select', { options: options('Present', 'Absent', 'Late', 'Excused', 'Sick') }), required('method', 'Recording method', 'select', { options: options('Class register', 'Bus scan', 'Office entry', 'QR scan') }), optional('notes', 'Reason / notes', 'textarea', { wide: true })],
  },
  Staff: {
    title: 'Add staff member', description: 'Create a staff record and capture employment and contact details.',
    fields: [required('staff', 'Full name'), required('staffId', 'Staff number'), required('phone', 'Phone number', 'tel'), required('email', 'Work email', 'email'), required('department', 'Department', 'select', { options: options('Teaching', 'Transport', 'Administration', 'Finance', 'Operations', 'Other') }), required('role', 'Job title', 'select', { options: options('Teacher', 'Driver', 'Bus attendant', 'Transport manager', 'Office admin', 'School director', 'Other') }), required('status', 'Employment status', 'select', { options: options('Active', 'On leave', 'Suspended', 'Former staff') }), optional('linkedUser', 'Linked user account'), optional('licenceNumber', 'Driver licence number'), optional('licenceClass', 'Licence class'), optional('licenceExpiry', 'Licence expiry', 'date')],
  },
  'Trips & routes': {
    title: 'Create trip / route assignment', description: 'Define the service, vehicle, crew, schedule and ordered route stops.',
    fields: [required('trip', 'Trip name', 'text', { placeholder: 'Morning pickup · R-04' }), required('routeCode', 'Route code'), required('direction', 'Trip direction', 'select', { options: options('Morning pickup', 'School arrival', 'Afternoon return', 'Special event') }), required('serviceDate', 'Service date', 'date'), required('departure', 'Planned departure', 'time'), required('vehicle', 'Assigned vehicle / plate'), required('driver', 'Driver'), optional('attendant', 'Bus attendant'), required('stops', 'Ordered boarding points', 'textarea', { wide: true, placeholder: 'One stop per line, in route order' }), required('studentCount', 'Expected students', 'number', { min: '0', step: '1' }), optional('status', 'Trip status', 'select', { options: options('Scheduled', 'In progress', 'Completed', 'Cancelled') }), optional('startOdometer', 'Start odometer (km)', 'number', { min: '0', step: '1' }), optional('endOdometer', 'End odometer (km)', 'number', { min: '0', step: '1' })],
  },
  Inspections: {
    title: 'Record vehicle inspection', description: 'Complete the daily safety checklist. A defect needs a note and follow-up.',
    fields: [required('vehicle', 'Vehicle / registration plate'), required('inspector', 'Inspector name'), required('date', 'Inspection date', 'date'), required('time', 'Inspection time', 'time'), required('mileage', 'Odometer (km)', 'number', { min: '0', step: '1' }), ...['Brakes', 'Tyres', 'Steering', 'Headlights', 'Indicators', 'Seat belts', 'Emergency exit', 'First aid kit', 'Fire extinguisher', 'Oil and coolant'].map((item) => required(item.toLowerCase().replaceAll(' ', '_'), item, 'select', { options: options('Good', 'Defect') })), required('result', 'Overall result', 'select', { options: options('Good', 'Defect', 'Restricted') }), optional('defectNotes', 'Defect notes / action required', 'textarea', { wide: true })],
  },
  Repairs: {
    title: 'Report repair job', description: 'Log the vehicle issue. Approval, diagnosis, costs and clearance are tracked on the repair record.',
    fields: [required('job', 'Repair reference', 'text', { placeholder: 'RJ-2026-043' }), required('vehicle', 'Vehicle / registration plate'), required('reportedBy', 'Reported by'), required('date', 'Date reported', 'date'), required('priority', 'Priority', 'select', { options: options('Low', 'Normal', 'High', 'Critical') }), required('issue', 'Problem description', 'textarea', { wide: true }), optional('workshop', 'Workshop / garage'), optional('diagnosis', 'Diagnosis'), optional('estimatedCost', 'Estimated cost (TZS)', 'number', { min: '0', step: '1' }), optional('workDone', 'Work performed', 'textarea', { wide: true }), optional('labourCost', 'Labour cost (TZS)', 'number', { min: '0', step: '1' }), optional('completionDate', 'Completion date', 'date'), required('status', 'Job status', 'select', { options: options('Reported', 'Approved', 'In progress', 'Done', 'Cleared') })],
  },
  Inventory: {
    title: 'Receive stock', description: 'Record a traceable receipt against the parts catalogue and update its stock level.',
    fields: [required('part', 'Part name / description'), required('code', 'Part code / SKU'), required('category', 'Category', 'select', { options: options('Brakes', 'Filters', 'Lubricants', 'Tyres', 'Electrical', 'Body parts', 'Other') }), required('unit', 'Unit of measure', 'select', { options: options('pcs', 'set', 'litres', 'box', 'pair', 'other') }), required('quantity', 'Quantity received', 'number', { min: '0.01', step: '0.01' }), required('minimum', 'Minimum stock level', 'number', { min: '0', step: '0.01' }), required('unitCost', 'Unit cost (TZS)', 'number', { min: '0', step: '1' }), required('supplier', 'Supplier'), required('reference', 'Purchase / delivery reference'), required('receivedDate', 'Received date', 'date'), optional('compatibleVehicles', 'Compatible vehicle models'), optional('invoiceReference', 'Invoice reference')],
  },
  'Fuel & costs': {
    title: 'Record fuel / operating cost', description: 'Capture a cost against a vehicle with the required receipt or reference for audit.',
    fields: [required('date', 'Transaction date', 'date'), required('vehicle', 'Vehicle / registration plate'), required('category', 'Expense category', 'select', { options: options('Fuel', 'Repairs', 'Parts', 'Insurance and licences', 'Tolls', 'Other') }), required('amount', 'Amount (TZS)', 'number', { min: '0.01', step: '1' }), optional('quantity', 'Fuel quantity (litres)', 'number', { min: '0', step: '0.01' }), optional('odometer', 'Odometer (km)', 'number', { min: '0', step: '1' }), required('reference', 'Receipt / reference number'), required('recordedBy', 'Recorded by'), optional('supplier', 'Supplier / payee'), optional('notes', 'Description / notes', 'textarea', { wide: true }), required('status', 'Approval status', 'select', { options: options('Pending', 'Approved', 'Rejected') })],
  },
  Reports: {
    title: 'Prepare report', description: 'Choose the report, date range, operational filters and export format.',
    fields: [required('report', 'Report', 'select', { options: options('Daily attendance summary', 'Class register detail', 'Bus trip attendance', 'Fleet health and utilisation', 'Inspection and defects', 'Repair jobs and costs', 'Stock valuation and movements', 'Fuel and operating costs', 'Staff attendance') }), required('category', 'Module', 'select', { options: options('Attendance', 'Students', 'Staff', 'Fleet', 'Transport', 'Inspections', 'Repairs', 'Inventory', 'Finance') }), required('startDate', 'From date', 'date'), required('endDate', 'To date', 'date'), optional('branch', 'Branch'), optional('class', 'Class / stream'), optional('vehicle', 'Vehicle / route'), required('format', 'Export format', 'select', { options: options('PDF', 'Excel workbook', 'CSV') })],
  },
}

export function getRecordFormSpec(page: string) {
  return forms[page]
}

export function createRecordRow(page: string, data: FormData, currentCount: number): Record<string, string> {
  const value = (key: string, fallback = '—') => String(data.get(key) ?? '').trim() || fallback
  const date = value('date', value('serviceDate', value('receivedDate', 'Today')))
  const time = value('time', '—')
  const joined = (first: string, second: string) => [value(first, ''), value(second, '')].filter(Boolean).join(' · ') || '—'

  switch (page) {
    case 'Fleet': return { vehicle: value('vehicle'), plate: value('plate'), route: value('route', 'Unassigned'), driver: value('driver', 'Unassigned'), capacity: `${value('capacity')} seats`, status: value('status') }
    case 'Students': return { student: value('student'), studentId: value('studentId'), class: value('class'), route: value('route'), guardian: `${value('guardian')} · ${value('guardianPhone')}`, status: value('status') }
    case 'Attendance': return { student: value('student'), class: value('class'), time, method: value('method'), session: value('session'), status: value('status') }
    case 'Staff': return { staff: value('staff'), department: value('department'), role: value('role'), checkIn: '—', hours: '—', status: value('status') }
    case 'Trips & routes': return { trip: value('trip'), vehicle: value('vehicle'), crew: joined('driver', 'attendant'), departure: value('departure'), boarded: `0 / ${value('studentCount', '0')}`, arrival: '—', status: value('status', 'Scheduled') }
    case 'Inspections': return { vehicle: value('vehicle'), inspector: value('inspector'), time, mileage: `${value('mileage')} km`, result: value('defectNotes', value('result')), status: value('result') }
    case 'Repairs': return { job: value('job', `RJ-2026-${String(43 + currentCount).padStart(3, '0')}`), vehicle: value('vehicle'), issue: value('issue'), workshop: value('workshop', 'Not assigned'), cost: value('estimatedCost') === '—' ? '—' : `TZS ${value('estimatedCost')}`, reported: date, status: value('status') }
    case 'Inventory': return { part: value('part'), code: value('code'), category: value('category'), stock: `${value('quantity')} ${value('unit')}`, minimum: `${value('minimum')} ${value('unit')}`, unitCost: `TZS ${value('unitCost')}`, status: Number(value('quantity', '0')) <= Number(value('minimum', '0')) ? 'Low stock' : 'In stock' }
    case 'Fuel & costs': return { date, vehicle: value('vehicle'), category: value('category'), quantity: value('quantity') === '—' ? '—' : `${value('quantity')} L`, amount: `TZS ${value('amount')}`, reference: value('reference'), status: value('status') }
    case 'Reports': return { report: value('report'), category: value('category'), period: `${value('startDate')} – ${value('endDate')}`, updated: 'Just now', format: value('format'), status: 'Ready' }
    default: return { record: value('name'), detail: page, date: 'Today', status: 'Pending' }
  }
}

export function RecordForm({ page, onSubmit }: { page: string; onSubmit: (data: FormData) => void }) {
  const spec = forms[page]
  if (!spec) return null

  return <form id="record-form" onSubmit={(event) => { event.preventDefault(); onSubmit(new FormData(event.currentTarget)) }}>
    <div className="dialog-fields">
      {spec.fields.map((field) => {
        const id = `${page.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${field.name}`
        return <div className={`record-form-field${field.wide ? ' record-form-field-wide' : ''}`} key={field.name}>
          <label htmlFor={id}>{field.label}{field.required && <span aria-hidden="true"> *</span>}</label>
          {field.type === 'select' ? <select id={id} name={field.name} required={field.required} defaultValue=""><option value="" disabled>Select {field.label.toLowerCase()}</option>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
            : field.type === 'textarea' ? <textarea id={id} name={field.name} required={field.required} placeholder={field.placeholder} rows={3} />
              : <Input id={id} name={field.name} type={field.type ?? 'text'} required={field.required} min={field.min} step={field.step} placeholder={field.placeholder} />}
        </div>
      })}
    </div>
  </form>
}
