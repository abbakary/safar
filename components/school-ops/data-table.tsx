'use client'

import React, { useMemo } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { Eye, Pencil, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export type OperationsRow = Record<string, string | number>

function labelFor(key: string) {
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase())
}

function StatusPill({ value }: { value: string }) {
  const tone = /ready|present|arrived|completed|paid|good|active|approved|verified|in stock|preferred/i.test(value)
    ? 'positive'
    : /restricted|defect|absent|overdue|critical|late|reported|rejected|expired|low stock|suspended/i.test(value)
      ? 'negative'
      : /in use|pending|due|review|boarded|maintenance|scheduled|in progress|manual/i.test(value)
        ? 'warning'
        : 'neutral'
  return <span className={`status-pill status-${tone}`}><i />{value}</span>
}

export function DataTable({
  rows,
  query,
  onQueryChange,
  onView,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
  extraActions,
}: {
  rows: OperationsRow[]
  query: string
  onQueryChange: (value: string) => void
  onView?: (row: OperationsRow) => void
  onEdit?: (row: OperationsRow) => void
  onDelete?: (row: OperationsRow) => void
  canEdit?: (row: OperationsRow) => boolean
  canDelete?: (row: OperationsRow) => boolean
  extraActions?: (row: OperationsRow) => React.ReactNode
}) {
  const hasActions = Boolean(onView || onEdit || onDelete || extraActions)

  const columns = useMemo<ColumnDef<OperationsRow>[]>(() => {
    const keys = rows[0] ? Object.keys(rows[0]).filter((k) => !k.startsWith('_')) : []
    const baseCols: ColumnDef<OperationsRow>[] = keys.map((key, index) => ({
      accessorKey: key,
      header: labelFor(key),
      cell: ({ getValue }) => {
        const value = String(getValue() ?? '—')
        if (/status|condition|state/i.test(key)) return <StatusPill value={value} />
        if (index === 0) return <span className="font-medium text-foreground">{value}</span>
        return <span className="text-muted-foreground">{value}</span>
      },
    }))

    if (hasActions) {
      baseCols.push({
        id: '_actions',
        header: () => <span className="block text-right">Actions</span>,
        cell: ({ row }) => {
          const item = row.original
          const allowEdit = Boolean(onEdit && (canEdit ? canEdit(item) : true))
          const allowDelete = Boolean(onDelete && (canDelete ? canDelete(item) : true))
          return (
            <div className="flex items-center justify-end gap-1">
              {extraActions && extraActions(item)}
              {onView && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-[12px] text-[#176f5f] hover:bg-[#e8f3ee]"
                  aria-label="View details"
                  onClick={() => onView(item)}
                >
                  <Eye className="mr-1 h-3 w-3" />
                  View
                </Button>
              )}
              {allowEdit && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-[12px] text-[#31584e] hover:bg-[#edf3ef]"
                  aria-label="Edit record"
                  onClick={() => onEdit?.(item)}
                >
                  <Pencil className="mr-1 h-3 w-3" />
                  Edit
                </Button>
              )}
              {allowDelete && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-[12px] text-[#bd5c4d] hover:bg-[#fdf3f0]"
                  aria-label="Delete record"
                  onClick={() => onDelete?.(item)}
                >
                  <Trash2 className="mr-1 h-3 w-3" />
                  Delete
                </Button>
              )}
            </div>
          )
        },
      })
    }
    return baseCols
  }, [rows, hasActions, onView, onEdit, onDelete, canEdit, canDelete, extraActions])

  const table = useReactTable({
    data: rows,
    columns,
    state: { globalFilter: query },
    onGlobalFilterChange: (value) => onQueryChange(String(value ?? '')),
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  if (!rows.length) return <div className="table-empty">No records match your filters.</div>

  return (
    <div className="table-wrap">
      <div className="table-toolbar">
        <div className="search-field"><Search aria-hidden="true" /><Input aria-label="Search records" placeholder="Search records…" value={query} onChange={(event) => onQueryChange(event.target.value)} /></div>
        <span className="table-count">{table.getFilteredRowModel().rows.length} records</span>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow>{table.getHeaderGroups().map((group) => group.headers.map((header) => <TableHead key={header.id}>{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</TableHead>))}</TableRow></TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} className="data-row">
                {row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}
              </TableRow>
            )) : <TableRow><TableCell colSpan={columns.length} className="py-10 text-center text-muted-foreground">No results found.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
