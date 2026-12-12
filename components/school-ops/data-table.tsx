'use client'

import { useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
  const tone = /ready|present|arrived|completed|paid|good|active|approved/i.test(value)
    ? 'positive'
    : /restricted|defect|absent|overdue|critical|late|reported/i.test(value)
      ? 'negative'
      : /in use|pending|due|review|boarded|maintenance|scheduled/i.test(value)
        ? 'warning'
        : 'neutral'
  return <span className={`status-pill status-${tone}`}><i />{value}</span>
}

export function DataTable({ rows, query, onQueryChange }: {
  rows: OperationsRow[]
  query: string
  onQueryChange: (value: string) => void
}) {
  const columns = useMemo<ColumnDef<OperationsRow>[]>(() => {
    const keys = rows[0] ? Object.keys(rows[0]) : []
    return keys.map((key, index) => ({
      accessorKey: key,
      header: labelFor(key),
      cell: ({ getValue }) => {
        const value = String(getValue() ?? '—')
        if (/status|condition|state/i.test(key)) return <StatusPill value={value} />
        if (index === 0) return <span className="font-medium text-foreground">{value}</span>
        return <span className="text-muted-foreground">{value}</span>
      },
    }))
  }, [rows])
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
