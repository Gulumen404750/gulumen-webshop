import ChatSettingsForm from '../settings/ChatSettingsForm'
import { ChatTopQuestions } from '../settings/ChatTopQuestions'
import ProfileAvatarSettings from '../settings/ProfileAvatarSettings'

export default async function AdminChatPage() {
  const { requireAdminPage } = await import('@/lib/admin-page-guard')
  const gate = await requireAdminPage('settings:write')
  if (!gate.ok) {
    return <p className="text-muted">Nincs jogosultság.</p>
  }
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-heading font-bold text-foreground">Chat / AI beállítások</h1>
      <p className="text-muted text-sm">
        System prompt, nyelvi fallback szövegek, rate limit és OpenAI modell. A chat API a{' '}
        <code className="rounded bg-[var(--border)] px-1">Setting</code> táblából olvassa; mentés
        nélkül az eredeti hardcoded alapértékek érvényesek.
      </p>
      <ChatTopQuestions />
      <ProfileAvatarSettings />
      <ChatSettingsForm />
    </div>
  )
}
