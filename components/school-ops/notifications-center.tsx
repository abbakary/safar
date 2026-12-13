'use client'

import { useMemo } from 'react'
import {
  Bell, Check, CheckCheck, Info, RefreshCw, ShieldAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { NotificationChannel } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

const ALL_CHANNELS: NotificationChannel[] = ['In-app', 'Push', 'SMS', 'Email', 'WhatsApp']

export function NotificationsCenterModule() {
  const {
    notificationRules,
    notificationLogs,
    activeRole,
    activeParentId,
    students,
    toggleNotificationRule,
    toggleRuleChannel,
    updateRuleLeadTime,
    toggleRuleParentVisibility,
    retryNotification,
    acknowledgeNotification,
  } = useSchoolOps()

  const isParent = activeRole === 'Parent'
  const parentStudentIds = useMemo(
    () => new Set(students.filter((s) => s.parentId === activeParentId).map((s) => s.id)),
    [students, activeParentId],
  )

  const visibleLogs = useMemo(() => {
    if (!isParent) return notificationLogs
    return notificationLogs.filter(
      (log) =>
        log.audience === 'Parents' &&
        log.relatedEntity?.type === 'STUDENT' &&
        parentStudentIds.has(log.relatedEntity.id),
    )
  }, [notificationLogs, isParent, parentStudentIds])

  const managementRules = notificationRules.filter((r) => r.audience === 'School Management')
  const parentRules = notificationRules.filter((r) => r.audience === 'Parents')

  return (
    <div className="space-y-4">
      <div className="welcome-row module-welcome">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" />NOTIFICATIONS &amp; DELIVERY ENGINE</div>
          <h1>{isParent ? 'Parent transport notifications' : 'Notifications & alert rules'}</h1>
          <p className="welcome-subtitle">
            {isParent
              ? 'Verified alerts for your linked children only. Missing evidence is reported honestly without guessing.'
              : 'Configure recipients, lead times and channels (In-app, Push, SMS, Email, WhatsApp) and monitor delivery logs.'}
          </p>
        </div>
      </div>

      {/* Truthfulness Guardrail Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#d6e7dd] bg-[#f2f8f5] px-4 py-3 text-[11px] text-[#176f5f]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <strong>Evidence integrity guardrail:</strong> Go Drop never sends parents a false arrival confirmation if an arrival scan has not been recorded, or live GPS updates when a tracker is offline. A missing scan is reported as missing evidence, not an automatic absence.
        </div>
      </div>

      <Tabs defaultValue="logs">
        <TabsList className="flex h-auto w-fit flex-wrap gap-1 rounded-xl border border-[#e6ece8] bg-white p-1.5">
          <TabsTrigger value="logs" className="rounded-lg px-3 py-1.5 text-[10px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">
            Delivery Logs ({visibleLogs.length})
          </TabsTrigger>
          {!isParent && (
            <>
              <TabsTrigger value="mgmt" className="rounded-lg px-3 py-1.5 text-[10px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">
                Management Rules ({managementRules.length})
              </TabsTrigger>
              <TabsTrigger value="parents" className="rounded-lg px-3 py-1.5 text-[10px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">
                Parent Rules ({parentRules.length})
              </TabsTrigger>
            </>
          )}
        </TabsList>

        {/* Delivery Logs */}
        <TabsContent value="logs" className="mt-3">
          <Card className="records-card">
            <CardHeader>
              <CardTitle className="text-[12px]">Notification delivery &amp; acknowledgement log</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {visibleLogs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#e6ece8] bg-white p-3.5 text-[10px]">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="text-[8px]">{log.audience}</Badge>
                      <Badge variant="outline" className="text-[8px]">{log.channel}</Badge>
                      <strong className="text-[12px] text-[#19332e]">{log.eventTitle}</strong>
                    </div>
                    <p className="mt-1 text-[#52645e]">{log.message}</p>
                    <div className="mt-1 text-[9px] text-[#76857f]">
                      Recipient: <strong>{log.recipientName}</strong> ({log.recipientContact}) · Sent {log.sentAt} · Retries: {log.retryCount}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'status-pill',
                        log.deliveryStatus === 'Delivered'
                          ? 'status-positive'
                          : log.deliveryStatus === 'Failed'
                            ? 'status-negative'
                            : 'status-warning',
                      )}
                    >
                      <i />{log.deliveryStatus}
                    </span>

                    {log.deliveryStatus === 'Failed' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[9px]"
                        onClick={() => {
                          retryNotification(log.id)
                          toast.success('Notification retried and delivered.')
                        }}
                      >
                        <RefreshCw className="mr-1 h-3 w-3" /> Retry
                      </Button>
                    )}

                    {log.acknowledged ? (
                      <Badge variant="secondary" className="text-[8px]">
                        <CheckCheck className="mr-1 h-3 w-3" /> Acknowledged
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[9px]"
                        onClick={() => {
                          acknowledgeNotification(log.id)
                          toast.success('Notification acknowledged.')
                        }}
                      >
                        <Check className="mr-1 h-3 w-3" /> Acknowledge
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Management Rules */}
        {!isParent && (
          <TabsContent value="mgmt" className="mt-3">
            <Card className="records-card">
              <CardHeader>
                <CardTitle className="text-[12px]">School management alert rules</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {managementRules.map((rule) => (
                  <div key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6ece8] p-3.5 text-[10px]">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-[12px] text-[#19332e]">{rule.eventTitle}</strong>
                        <span className="text-[9px] text-[#76857f]">Recipients: {rule.recipients.join(', ')}</span>
                      </div>
                      <p className="mt-0.5 text-[9px] text-[#76857f]">{rule.description}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {ALL_CHANNELS.map((ch) => {
                          const active = rule.channels.includes(ch)
                          return (
                            <button
                              key={ch}
                              onClick={() => toggleRuleChannel(rule.id, ch)}
                              className={cn(
                                'rounded-md border px-2 py-0.5 text-[9px] font-medium transition',
                                active
                                  ? 'border-[#176f5f] bg-[#e8f3ee] text-[#176f5f]'
                                  : 'border-[#e6ece8] bg-white text-[#8a9690]',
                              )}
                            >
                              {ch}
                            </button>
                          )
                        })}
                        {typeof rule.leadTimeDays === 'number' && (
                          <span className="ml-2 flex items-center gap-1 text-[9px] text-[#52645e]">
                            Lead days:
                            <input
                              type="number"
                              min={0}
                              max={90}
                              value={rule.leadTimeDays}
                              onChange={(e) => updateRuleLeadTime(rule.id, Number(e.target.value) || 0)}
                              className="h-6 w-12 rounded border border-[#e6ece8] px-1.5 text-center text-[9px]"
                            />
                          </span>
                        )}
                      </div>
                    </div>
                    <Switch
                      checked={rule.enabled}
                      onCheckedChange={(checked) => {
                        toggleNotificationRule(rule.id, checked)
                        toast.success(`${rule.eventTitle} ${checked ? 'enabled' : 'paused'}.`)
                      }}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Parent Rules */}
        {!isParent && (
          <TabsContent value="parents" className="mt-3">
            <Card className="records-card">
              <CardHeader>
                <CardTitle className="text-[12px]">Parent notification visibility &amp; channel rules</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {parentRules.map((rule) => (
                  <div key={rule.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6ece8] p-3.5 text-[10px]">
                    <div className="min-w-0 flex-1">
                      <strong className="text-[12px] text-[#19332e]">{rule.eventTitle}</strong>
                      <p className="mt-0.5 text-[9px] text-[#76857f]">{rule.description}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {ALL_CHANNELS.map((ch) => {
                          const active = rule.channels.includes(ch)
                          return (
                            <button
                              key={ch}
                              onClick={() => toggleRuleChannel(rule.id, ch)}
                              className={cn(
                                'rounded-md border px-2 py-0.5 text-[9px] font-medium transition',
                                active
                                  ? 'border-[#176f5f] bg-[#e8f3ee] text-[#176f5f]'
                                  : 'border-[#e6ece8] bg-white text-[#8a9690]',
                              )}
                            >
                              {ch}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-1.5 text-[9px] text-[#52645e]">
                        <span>Parent visible</span>
                        <Switch
                          checked={rule.parentVisible}
                          onCheckedChange={(c) => toggleRuleParentVisibility(rule.id, c)}
                        />
                      </label>
                      <Switch
                        checked={rule.enabled}
                        onCheckedChange={(checked) => toggleNotificationRule(rule.id, checked)}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
