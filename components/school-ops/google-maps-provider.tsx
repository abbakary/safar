'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { APIProvider } from '@vis.gl/react-google-maps'

interface GoogleMapsConfigValue {
  hasApiKey: boolean
  quotaExceeded: boolean
}

const GoogleMapsConfigContext = createContext<GoogleMapsConfigValue>({
  hasApiKey: false,
  quotaExceeded: false,
})

export function useGoogleMapsConfig() {
  return useContext(GoogleMapsConfigContext)
}

export function GoogleMapsProvider({
  apiKey,
  children,
}: {
  apiKey?: string
  children: React.ReactNode
}) {
  const resolvedKey =
    apiKey ||
    (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY : '') ||
    ''

  const [quotaExceeded, setQuotaExceeded] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const w = window as unknown as {
      gm_authFailure?: () => void
      __gmpConsolePatched?: boolean
    }

    w.gm_authFailure = () => {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'))
    }

    if (!w.__gmpConsolePatched) {
      w.__gmpConsolePatched = true
      const origError = console.error
      console.error = (...args: unknown[]) => {
        origError.apply(console, args)
        const msg = args.map((a) => String(a)).join(' ')
        if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'))
        }
      }
    }

    const onQuota = () => setQuotaExceeded(true)
    window.addEventListener('gmp-quota-exceeded', onQuota)
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota)
  }, [])

  return (
    <GoogleMapsConfigContext.Provider value={{ hasApiKey: Boolean(resolvedKey), quotaExceeded }}>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {resolvedKey ? (
        <APIProvider apiKey={resolvedKey} libraries={['marker', 'routes']} language="en" region="TZ">
          {children}
        </APIProvider>
      ) : (
        children
      )}
    </GoogleMapsConfigContext.Provider>
  )
}
