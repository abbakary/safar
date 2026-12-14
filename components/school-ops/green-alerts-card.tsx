'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ChevronRight,
  Clock3,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import type { NotificationLog } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

export interface GreenAttentionAlert {
  id: string
  title: string
  detail: string
  badge: string
  color: 'coral' | 'gold' | 'teal'
  onClick: () => void
}

interface GreenAlertsCardProps {
  title?: string
  subtitle?: string
  alerts?: GreenAttentionAlert[]
  notifications?: NotificationLog[]
  onAcknowledgeNotification?: (id: string) => void
  onRetryNotification?: (id: string) => void
  onOpenNotificationsCenter?: () => void
  maxItems?: number
  compact?: boolean
  layoutIdPrefix?: string
  emptyMessage?: string
  className?: string
}

type FeedFilter = 'all' | 'alerts' | 'notifications' | 'action'

interface UnifiedFeedItem {
  key: string
  kind: 'alert' | 'notification'
  title: string
  detail: string
  metaLine: string
  severity: 'critical' | 'warning' | 'nominal'
  severityLabel: string
  needsAction: boolean
  alert?: GreenAttentionAlert
  notification?: NotificationLog
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1]

export function GreenAlertsCard({
  title = 'Alerts & live notifications',
  subtitle = 'Real-time compliance, safety, speed and delivery updates',
  alerts = [],
  notifications = [],
  onAcknowledgeNotification,
  onRetryNotification,
  onOpenNotificationsCenter,
  maxItems = 8,
  compact = false,
  layoutIdPrefix = 'green-alerts',
  emptyMessage = 'All vehicles, drivers, custody checks and delivery channels are currently clear.',
  className,
}: GreenAlertsCardProps) {
  const [filter, setFilter] = useState<FeedFilter>('all')

  const unackLogs = useMemo(
    () => notifications.filter((n) => !n.acknowledged),
    [notifications],
  )
  const failedLogs = useMemo(
    () => notifications.filter((n) => n.deliveryStatus === 'Failed'),
    [notifications],
  )
  const deliveredLogs = useMemo(
    () => notifications.filter((n) => n.deliveryStatus === 'Delivered'),
    [notifications],
  )

  const unifiedItems = useMemo<UnifiedFeedItem[]>(() => {
    const alertItems: UnifiedFeedItem[] = alerts.map((a) => ({
      key: `alert-${a.id}`,
      kind: 'alert',
      title: a.title,
      detail: a.detail,
      metaLine: `System alert · ${a.badge}`,
      severity: a.color === 'coral' ? 'critical' : a.color === 'gold' ? 'warning' : 'nominal',
      severityLabel: a.badge,
      needsAction: true,
      alert: a,
    }))

    const logItems: UnifiedFeedItem[] = notifications.map((n) => {
      const isFailed = n.deliveryStatus === 'Failed'
      const isPending = !n.acknowledged || n.deliveryStatus === 'Queued'
      return {
        key: `notif-${n.id}`,
        kind: 'notification',
        title: n.eventTitle,
        detail: n.message,
        metaLine: `${n.channel} · ${n.recipientName} · ${n.sentAt}`,
        severity: isFailed ? 'critical' : isPending ? 'warning' : 'nominal',
        severityLabel: isFailed ? 'Failed' : n.acknowledged ? 'Acknowledged' : n.deliveryStatus,
        needsAction: isFailed || !n.acknowledged,
        notification: n,
      }
    })

    const combined = [...alertItems, ...logItems]
    if (filter === 'alerts') return combined.filter((i) => i.kind === 'alert')
    if (filter === 'notifications') return combined.filter((i) => i.kind === 'notification')
    if (filter === 'action') return combined.filter((i) => i.needsAction)
    return combined
  }, [alerts, notifications, filter])

  const visibleItems = unifiedItems.slice(0, maxItems)
  const actionCount = alerts.length + unackLogs.length + failedLogs.length

  const tabs: { id: FeedFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: alerts.length + notifications.length },
    ...(alerts.length > 0 ? [{ id: 'alerts' as const, label: 'Alerts', count: alerts.length }] : []),
    ...(notifications.length > 0 ? [{ id: 'notifications' as const, label: 'Updates', count: notifications.length }] : []),
    { id: 'action', label: 'Action needed', count: alerts.length + unackLogs.length },
  ]

  const handleAcknowledgeAll = () => {
    if (!onAcknowledgeNotification || unackLogs.length === 0) return
    unackLogs.forEach((n) => onAcknowledgeNotification(n.id))
    toast.success(`${unackLogs.length} notification${unackLogs.length === 1 ? '' : 's'} acknowledged.`)
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
        className={cn(
          'relative overflow-hidden rounded-2xl border border-[#1d7a64]/50 text-white shadow-[0_18px_40px_-16px_rgba(9,52,42,0.55)]',
          className,
        )}
        style={{
          background:
            'linear-gradient(138deg, #0b3b30 0%, #125647 46%, #176f5f 82%, #1d7f6c 100%)',
        }}
      >
        {/* Subtle atmospheric emerald mesh & architectural arcs (pure compositor/SVG, non-distracting) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full opacity-35"
          style={{
            background: 'radial-gradient(circle, rgba(110, 231, 183, 0.34) 0%, rgba(16, 185, 129, 0) 70%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full opacity-25"
          style={{
            background: 'radial-gradient(circle, rgba(52, 211, 153, 0.32) 0%, rgba(16, 185, 129, 0) 72%)',
          }}
        />
        <motion.div
          aria-hidden="true"
          initial={{ x: '-110%', opacity: 0 }}
          animate={{ x: ['-110%', '135%'], opacity: [0, 0.22, 0] }}
          transition={{ duration: 5.8, repeat: Infinity, repeatDelay: 4.5, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(167,243,208,0.18) 50%, rgba(255,255,255,0) 100%)',
          }}
        />

        <div className={cn('relative z-10', compact ? 'p-4' : 'p-5')}>
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <motion.div
                whileHover={{ rotate: [0, -10, 10, -4, 0], scale: 1.04 }}
                transition={{ duration: 0.45 }}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/12 text-[#a7f3d0] shadow-inner backdrop-blur-xs"
              >
                {alerts.length > 0 ? <ShieldAlert className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
              </motion.div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[17px] font-bold tracking-tight text-white">
                    {title}
                  </h2>
                  <span className="font-mono text-[12px] font-semibold text-[#a7f3d0] tabular-nums">
                    · {actionCount} active
                  </span>
                </div>
                <p className="mt-0.5 text-[13px] leading-snug text-[#c6e8da]">
                  {subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {onAcknowledgeNotification && unackLogs.length > 0 && (
                <button
                  type="button"
                  onClick={handleAcknowledgeAll}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-[12px] font-semibold text-white whitespace-nowrap transition hover:bg-white/18 cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5 text-[#6ee7b7]" />
                  Acknowledge all
                </button>
              )}
              {onOpenNotificationsCenter && (
                <button
                  type="button"
                  onClick={onOpenNotificationsCenter}
                  className="inline-flex h-8.5 items-center gap-1 rounded-lg bg-white px-3 text-[12px] font-bold text-[#0e4437] whitespace-nowrap shadow-xs transition hover:bg-[#ecfdf5] cursor-pointer"
                >
                  Open center
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Tabular Summary Metrics Strip (Unboxed clean hairline divider layout) */}
          <div
            className={cn(
              'mt-3.5 grid grid-cols-2 gap-2 border-y border-white/14 py-2.5 sm:grid-cols-4',
              compact && 'mt-3 py-2',
            )}
          >
            <div className="px-1">
              <div className="text-[12px] text-[#a9dac7]">System alerts</div>
              <div className="mt-0.5 font-mono text-[18px] font-bold text-white tabular-nums">
                {alerts.length}
              </div>
            </div>
            <div className="px-1">
              <div className="text-[12px] text-[#a9dac7]">Unread updates</div>
              <div className="mt-0.5 font-mono text-[18px] font-bold text-[#fde68a] tabular-nums">
                {unackLogs.length}
              </div>
            </div>
            <div className="px-1">
              <div className="text-[12px] text-[#a9dac7]">Delivered</div>
              <div className="mt-0.5 font-mono text-[18px] font-bold text-[#6ee7b7] tabular-nums">
                {deliveredLogs.length}
              </div>
            </div>
            <div className="px-1">
              <div className="text-[12px] text-[#a9dac7]">Delivery retries</div>
              <div className="mt-0.5 font-mono text-[18px] font-bold text-white tabular-nums">
                {failedLogs.length}
              </div>
            </div>
          </div>

          {/* Animated Segmented Filter Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/14 bg-[#082d24]/45 p-1">
              {tabs.map((tab) => {
                const isActive = filter === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      'relative rounded-lg px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer',
                      isActive ? 'text-[#0d4336]' : 'text-[#cbeadf] hover:text-white',
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={`${layoutIdPrefix}-filter-pill`}
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-xs"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <span>{tab.label}</span>
                      <span
                        className={cn(
                          'font-mono text-[11px] tabular-nums',
                          isActive ? 'text-[#176f5f]' : 'text-[#8fd4ba]',
                        )}
                      >
                        {tab.count}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            {unifiedItems.length > maxItems && (
              <span className="font-mono text-[12px] text-[#b4e3d0] tabular-nums">
                Showing {visibleItems.length} of {unifiedItems.length}
              </span>
            )}
          </div>

          {/* Animated Feed Items */}
          <div className="mt-3 space-y-2">
            <AnimatePresence mode="popLayout" initial={false}>
              {visibleItems.length === 0 ? (
                <motion.div
                  key="empty-clear"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                  className="flex items-center gap-3 rounded-xl border border-white/16 bg-white/10 px-4 py-3.5 text-[13px] text-[#e6f9f0]"
                >
                  <motion.span
                    initial={{ scale: 0.7, rotate: -12 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#6ee7b7]/20 text-[#6ee7b7]"
                  >
                    <ShieldCheck className="h-4.5 w-4.5" />
                  </motion.span>
                  <div>
                    <div className="font-semibold text-white">All clear for this filter</div>
                    <div className="text-[12.5px] text-[#c3e8d9]">{emptyMessage}</div>
                  </div>
                </motion.div>
              ) : (
                visibleItems.map((item, index) => {
                  const iconBoxClass =
                    item.severity === 'critical'
                      ? 'bg-[#fecaca]/20 text-[#fecaca] border-[#fca5a5]/30'
                      : item.severity === 'warning'
                        ? 'bg-[#fde68a]/20 text-[#fde68a] border-[#fcd34d]/30'
                        : 'bg-[#a7f3d0]/20 text-[#a7f3d0] border-[#6ee7b7]/30'

                  const statusTextClass =
                    item.severity === 'critical'
                      ? 'text-[#fecaca]'
                      : item.severity === 'warning'
                        ? 'text-[#fde68a]'
                        : 'text-[#6ee7b7]'

                  return (
                    <motion.div
                      key={item.key}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 16, scale: 0.97 }}
                      transition={{
                        duration: 0.28,
                        delay: Math.min(index * 0.035, 0.2),
                        ease: EASE_OUT_EXPO,
                      }}
                      whileHover={{ y: -1 }}
                      className={cn(
                        'group flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/14 bg-white/[0.08] px-3.5 py-2.5 transition-colors hover:border-white/25 hover:bg-white/[0.13]',
                        item.alert && 'cursor-pointer',
                      )}
                      onClick={item.alert ? item.alert.onClick : undefined}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span
                          className={cn(
                            'mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border',
                            iconBoxClass,
                          )}
                        >
                          {item.kind === 'alert' ? (
                            item.severity === 'critical' ? (
                              <ShieldAlert className="h-4 w-4" />
                            ) : (
                              <AlertTriangle className="h-4 w-4" />
                            )
                          ) : item.severity === 'critical' ? (
                            <Radio className="h-4 w-4" />
                          ) : item.needsAction ? (
                            <Bell className="h-4 w-4" />
                          ) : (
                            <CheckCheck className="h-4 w-4" />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="truncate text-[14px] font-semibold text-white">
                              {item.title}
                            </span>
                            <span className={cn('text-[12px] font-semibold whitespace-nowrap', statusTextClass)}>
                              · {item.severityLabel}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-[#d4efe4]">
                            {item.detail}
                          </p>
                          <div className="mt-1 font-mono text-[11.5px] text-[#9bd6bf] tabular-nums">
                            {item.metaLine}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {item.kind === 'alert' && (
                          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/18 bg-white/10 px-2.5 text-[12px] font-semibold text-white whitespace-nowrap transition group-hover:bg-white group-hover:text-[#0f4538]">
                            Inspect
                            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        )}

                        {item.kind === 'notification' && item.notification && (
                          <>
                            {item.notification.deliveryStatus === 'Failed' && onRetryNotification && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onRetryNotification(item.notification!.id)
                                  toast.success('Notification retried and delivered.')
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#fecaca]/40 bg-[#fecaca]/15 px-2.5 text-[12px] font-semibold text-white whitespace-nowrap transition hover:bg-[#fecaca]/28 cursor-pointer"
                              >
                                <RefreshCw className="h-3.5 w-3.5" /> Retry
                              </button>
                            )}
                            {!item.notification.acknowledged && onAcknowledgeNotification ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onAcknowledgeNotification(item.notification!.id)
                                  toast.success('Notification acknowledged.')
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-3 text-[12px] font-bold text-[#0e4437] whitespace-nowrap shadow-xs transition hover:bg-[#ecfdf5] cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" /> Acknowledge
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#9fe6c8]">
                                <CheckCheck className="h-3.5 w-3.5" /> Read
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </motion.div>
                  )
                })
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.section>
    </MotionConfig>
  )
}

interface GreenNotificationPopoverProps {
  open: boolean
  alerts: GreenAttentionAlert[]
  notifications: NotificationLog[]
  onClose: () => void
  onOpenNotificationsCenter: () => void
  onAcknowledgeNotification: (id: string) => void
  onRetryNotification: (id: string) => void
}

export function GreenNotificationPopover({
  open,
  alerts,
  notifications,
  onClose,
  onOpenNotificationsCenter,
  onAcknowledgeNotification,
  onRetryNotification,
}: GreenNotificationPopoverProps) {
  const [tab, setTab] = useState<'alerts' | 'logs'>('alerts')

  const unackCount = notifications.filter((n) => !n.acknowledged).length

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={onClose}
              aria-hidden="true"
              className="fixed inset-0 z-39 bg-black/10 backdrop-blur-[1px]"
            />
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="fixed top-[62px] right-4 z-40 w-[min(400px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-[#34d399]/35 text-white shadow-[0_22px_48px_-14px_rgba(9,50,40,0.68)] sm:right-8"
              style={{
                background:
                  'linear-gradient(145deg, #0b3a2f 0%, #135a4a 55%, #176f5f 100%)',
              }}
            >
              <motion.div
                aria-hidden="true"
                initial={{ x: '-110%', opacity: 0 }}
                animate={{ x: ['-110%', '135%'], opacity: [0, 0.2, 0] }}
                transition={{ duration: 4.8, repeat: Infinity, repeatDelay: 4, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(167,243,208,0.18) 50%, rgba(255,255,255,0) 100%)',
                }}
              />
              {/* Header */}
              <div className="relative z-10 flex items-center justify-between gap-2 border-b border-white/14 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-7.5 w-7.5 place-items-center rounded-lg border border-white/20 bg-white/12 text-[#a7f3d0]">
                    <Bell className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-[14px] font-bold leading-tight text-white">
                      Alerts &amp; notifications
                    </div>
                    <div className="font-mono text-[11.5px] text-[#a7dfc9] tabular-nums">
                      {alerts.length} alerts · {unackCount} unread
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notifications panel"
                  className="grid h-7 w-7 place-items-center rounded-lg text-[#bde9d8] transition hover:bg-white/12 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

            {/* Switcher Tabs */}
            <div className="flex items-center gap-1 border-b border-white/10 bg-[#082c23]/40 px-3 py-1.5">
              <button
                type="button"
                onClick={() => setTab('alerts')}
                className={cn(
                  'relative rounded-lg px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  tab === 'alerts' ? 'text-[#0b3b30]' : 'text-[#c4e8da] hover:text-white',
                )}
              >
                {tab === 'alerts' && (
                  <motion.span
                    layoutId="popover-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white"
                  />
                )}
                <span className="relative z-10">
                  Attention ({alerts.length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('logs')}
                className={cn(
                  'relative rounded-lg px-2.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
                  tab === 'logs' ? 'text-[#0b3b30]' : 'text-[#c4e8da] hover:text-white',
                )}
              >
                {tab === 'logs' && (
                  <motion.span
                    layoutId="popover-tab-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white"
                  />
                )}
                <span className="relative z-10">
                  Delivery feed ({notifications.length})
                </span>
              </button>
            </div>

            {/* Body */}
            <div className="max-h-[300px] space-y-1.5 overflow-y-auto p-3">
              <AnimatePresence mode="popLayout" initial={false}>
                {tab === 'alerts' ? (
                  alerts.length === 0 ? (
                    <motion.div
                      key="pop-clear"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex items-center gap-2.5 rounded-xl border border-white/14 bg-white/10 p-3 text-[13px] text-[#d6f5e7]"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0 text-[#6ee7b7]" />
                      <span>All vehicles, drivers and custody checks are clear.</span>
                    </motion.div>
                  ) : (
                    alerts.slice(0, 5).map((alert, idx) => (
                      <motion.button
                        key={alert.id}
                        type="button"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={{ duration: 0.2, delay: idx * 0.03 }}
                        onClick={() => {
                          alert.onClick()
                          onClose()
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl border border-white/12 bg-white/[0.08] p-2.5 text-left transition hover:bg-white/[0.15] cursor-pointer"
                      >
                        <span
                          className={cn(
                            'grid h-7.5 w-7.5 shrink-0 place-items-center rounded-lg',
                            alert.color === 'coral'
                              ? 'bg-[#fecaca]/20 text-[#fecaca]'
                              : alert.color === 'gold'
                                ? 'bg-[#fde68a]/20 text-[#fde68a]'
                                : 'bg-[#a7f3d0]/20 text-[#a7f3d0]',
                          )}
                        >
                          <ShieldAlert className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold text-white">
                            {alert.title}
                          </span>
                          <span className="block truncate text-[11.5px] text-[#c2e8d9]">
                            {alert.detail}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#97d7be]" />
                      </motion.button>
                    ))
                  )
                ) : notifications.length === 0 ? (
                  <motion.div
                    key="pop-logs-empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex items-center gap-2.5 rounded-xl border border-white/14 bg-white/10 p-3 text-[13px] text-[#d6f5e7]"
                  >
                    <Clock3 className="h-4 w-4 shrink-0 text-[#a7f3d0]" />
                    <span>No notification delivery logs recorded yet.</span>
                  </motion.div>
                ) : (
                  notifications.slice(0, 5).map((log, idx) => (
                    <motion.div
                      key={log.id}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ duration: 0.2, delay: idx * 0.03 }}
                      className="rounded-xl border border-white/12 bg-white/[0.08] p-2.5 text-[12px]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-white">{log.eventTitle}</div>
                          <div className="mt-0.5 line-clamp-2 text-[11.5px] text-[#c7ebdc]">{log.message}</div>
                          <div className="mt-1 font-mono text-[11px] text-[#95d6bc] tabular-nums">
                            {log.channel} · {log.sentAt} · {log.deliveryStatus}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col gap-1">
                          {log.deliveryStatus === 'Failed' && (
                            <button
                              type="button"
                              onClick={() => {
                                onRetryNotification(log.id)
                                toast.success('Notification retried.')
                              }}
                              className="rounded-md bg-[#fecaca]/20 px-2.5 py-1 text-[11px] font-semibold text-[#fecaca] hover:bg-[#fecaca]/30 cursor-pointer"
                            >
                              Retry
                            </button>
                          )}
                          {!log.acknowledged && (
                            <button
                              type="button"
                              onClick={() => {
                                onAcknowledgeNotification(log.id)
                                toast.success('Acknowledged.')
                              }}
                              className="rounded-md bg-white px-2.5 py-1 text-[11px] font-bold text-[#0e4437] hover:bg-[#ecfdf5] cursor-pointer"
                            >
                              Ack
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="border-t border-white/14 bg-[#082c23]/35 px-3 py-2.5">
              <button
                type="button"
                onClick={() => {
                  onOpenNotificationsCenter()
                  onClose()
                }}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-white text-[12.5px] font-bold text-[#0e4437] transition hover:bg-[#ecfdf5] cursor-pointer"
              >
                Open Notifications Center
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}
