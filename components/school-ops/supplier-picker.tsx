'use client'

import { useState } from 'react'
import { Building2, Plus } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { SupplierCategory, SupplierPaymentTerms } from '@/lib/school-ops/types'

const SUPPLIER_CATEGORIES: SupplierCategory[] = [
  'Spare parts',
  'Fuel & lubricants',
  'Workshop & repairs',
  'Tyres & batteries',
  'Insurance & licensing',
  'General supplies',
]

const PAYMENT_TERMS: SupplierPaymentTerms[] = [
  'Cash on delivery',
  'Net 15',
  'Net 30',
  'Mobile money',
  'Bank transfer',
]

export function SupplierPicker({
  label = 'Supplier / vendor',
  required = true,
  defaultCategory = 'Spare parts',
  standaloneNew = false,
  initialSupplierId,
}: {
  label?: string
  required?: boolean
  defaultCategory?: SupplierCategory
  standaloneNew?: boolean
  initialSupplierId?: string
}) {
  const { suppliers } = useSchoolOps()
  const [selectedId, setSelectedId] = useState<string>(
    standaloneNew ? '__new__' : (initialSupplierId || suppliers[0]?.id || '__new__'),
  )

  const selectedSupplier = suppliers.find((s) => s.id === selectedId)
  const isCreating = standaloneNew || selectedId === '__new__'
  const nextCode = `SUP-${String(suppliers.length + 1).padStart(3, '0')}`

  return (
    <div className="record-form-field record-form-field-wide space-y-2.5">
      {!standaloneNew && (
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="supplier-select">
              {label}
              {required && <span aria-hidden="true"> *</span>}
            </label>
            <button
              type="button"
              onClick={() => setSelectedId(isCreating ? (suppliers[0]?.id ?? '__new__') : '__new__')}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#176f5f] hover:underline"
            >
              <Plus className="h-3 w-3" />
              {isCreating ? 'Select existing supplier' : 'Create new supplier'}
            </button>
          </div>
          <select
            id="supplier-select"
            name="supplierId"
            required={required}
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {suppliers.map((sup) => (
              <option key={sup.id} value={sup.id}>
                {sup.supplierCode} · {sup.name} ({sup.category} · {sup.status})
              </option>
            ))}
            <option value="__new__">+ Create new supplier…</option>
          </select>
        </div>
      )}

      {standaloneNew && <input type="hidden" name="supplierId" value="__new__" />}

      {!isCreating && selectedSupplier && (
        <div className="rounded-xl border border-[#dce8e1] bg-[#f7faf8] p-3 text-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="flex items-center gap-1.5 text-[14.5px] text-[#19332e]">
              <Building2 className="h-3.5 w-3.5 text-[#176f5f]" />
              {selectedSupplier.name} ({selectedSupplier.supplierCode})
            </strong>
            <span className="rounded-md bg-[#e8f3ee] px-2 py-0.5 text-[11.5px] font-semibold text-[#176f5f]">
              {selectedSupplier.status} · {selectedSupplier.paymentTerms}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-[11.5px] text-[#52645e] sm:grid-cols-2">
            <span>Contact: <strong>{selectedSupplier.contactPerson}</strong> ({selectedSupplier.phone})</span>
            <span>Email: <strong>{selectedSupplier.email || '—'}</strong></span>
            <span>TIN / VRN: <strong>{selectedSupplier.tinNumber}</strong>{selectedSupplier.vrnNumber ? ` / ${selectedSupplier.vrnNumber}` : ''}</span>
            <span>Address: <strong>{selectedSupplier.address}, {selectedSupplier.city}</strong></span>
            {selectedSupplier.bankOrMpesaDetails && (
              <span className="sm:col-span-2">Payment account: <strong>{selectedSupplier.bankOrMpesaDetails}</strong></span>
            )}
          </div>
        </div>
      )}

      {isCreating && (
        <div className="rounded-xl border border-[#cbe0d5] bg-[#f5faf7] p-3.5">
          <div className="mb-2.5 flex items-center gap-2 border-b border-[#dce9e2] pb-2">
            <Building2 className="h-4 w-4 text-[#176f5f]" />
            <div>
              <strong className="block text-[14.5px] text-[#19332e]">New supplier profile</strong>
              <span className="block text-[11.5px] text-[#6d7d75]">
                Complete supplier registration details; saved automatically to the Go Drop supplier directory.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="record-form-field">
              <label htmlFor="newSupplierName">Supplier / company name <span aria-hidden="true">*</span></label>
              <Input id="newSupplierName" name="newSupplierName" required placeholder="e.g. Msasani Fleet Parts Ltd" />
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierCode">Supplier code <span aria-hidden="true">*</span></label>
              <Input id="newSupplierCode" name="newSupplierCode" required defaultValue={nextCode} />
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierCategory">Category <span aria-hidden="true">*</span></label>
              <select id="newSupplierCategory" name="newSupplierCategory" required defaultValue={defaultCategory}>
                {SUPPLIER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierStatus">Supplier status <span aria-hidden="true">*</span></label>
              <select id="newSupplierStatus" name="newSupplierStatus" required defaultValue="Active">
                <option value="Active">Active</option>
                <option value="Preferred">Preferred</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierContact">Contact person <span aria-hidden="true">*</span></label>
              <Input id="newSupplierContact" name="newSupplierContact" required placeholder="e.g. Juma Hassan" />
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierPhone">Phone number <span aria-hidden="true">*</span></label>
              <Input id="newSupplierPhone" name="newSupplierPhone" type="tel" required placeholder="+255 7XX XXX XXX" />
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierEmail">Email address</label>
              <Input id="newSupplierEmail" name="newSupplierEmail" type="email" placeholder="accounts@supplier.co.tz" />
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierTin">TIN number <span aria-hidden="true">*</span></label>
              <Input id="newSupplierTin" name="newSupplierTin" required placeholder="e.g. 105-442-819" />
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierVrn">VRN / Business licence</label>
              <Input id="newSupplierVrn" name="newSupplierVrn" placeholder="e.g. 40-019283-A" />
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierPaymentTerms">Payment terms <span aria-hidden="true">*</span></label>
              <select id="newSupplierPaymentTerms" name="newSupplierPaymentTerms" required defaultValue="Net 30">
                {PAYMENT_TERMS.map((term) => (
                  <option key={term} value={term}>{term}</option>
                ))}
              </select>
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierAddress">Physical address <span aria-hidden="true">*</span></label>
              <Input id="newSupplierAddress" name="newSupplierAddress" required placeholder="Plot / Street name" />
            </div>
            <div className="record-form-field">
              <label htmlFor="newSupplierCity">City / region <span aria-hidden="true">*</span></label>
              <Input id="newSupplierCity" name="newSupplierCity" required defaultValue="Dar es Salaam" />
            </div>
            <div className="record-form-field sm:col-span-2">
              <label htmlFor="newSupplierBank">Bank / M-Pesa settlement details</label>
              <Input id="newSupplierBank" name="newSupplierBank" placeholder="e.g. CRDB Bank A/C 0150... or Lipa Namba" />
            </div>
            <div className="record-form-field sm:col-span-2">
              <label htmlFor="newSupplierNotes">Supplier notes</label>
              <textarea id="newSupplierNotes" name="newSupplierNotes" rows={2} placeholder="Supplied items, warranty terms or lead times" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
