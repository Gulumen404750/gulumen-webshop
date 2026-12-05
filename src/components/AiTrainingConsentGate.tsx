'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { AiTrainingConsentModal } from '@/components/AiTrainingConsentModal'
import { hasRegistrationConsent } from '@/lib/registration-consent'

/**
 * Kötelező döntési ablak: aki még nem nyilatkozott az AI-tanításról (shop + auction közös).
 * Az ÁSZF/regisztrációs modal után jelenik meg új fióknál.
 */
export function AiTrainingConsentGate() {
  const { userId, isNewUser, authChecked } = useAuth()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!authChecked || !userId) {
      setOpen(false)
      return
    }
    if (isNewUser && !hasRegistrationConsent(userId)) {
      setOpen(false)
      return
    }
    const res = await fetch('/api/me/ai-training-consent', { credentials: 'include' })
    if (!res.ok) {
      setOpen(false)
      return
    }
    const data = await res.json()
    setOpen(Boolean(data.needsPrompt))
  }, [authChecked, userId, isNewUser])

  useEffect(() => {
    void load()
  }, [load])

  async function submit(decision: 'grant' | 'decline') {
    setBusy(true)
    try {
      const res = await fetch('/api/me/ai-training-consent', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      })
      if (res.ok) setOpen(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AiTrainingConsentModal
      open={open}
      busy={busy}
      onGrant={() => void submit('grant')}
      onDecline={() => void submit('decline')}
    />
  )
}