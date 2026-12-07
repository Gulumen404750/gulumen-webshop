import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('voice echo guard wiring', () => {
  const hook = readFileSync(join(process.cwd(), 'src/hooks/useChatVoiceConversation.ts'), 'utf-8')
  const assistant = readFileSync(join(process.cwd(), 'src/components/AIAssistant.tsx'), 'utf-8')

  it('filters transcripts before onUserTranscript / API', () => {
    expect(hook).toContain('shouldRejectUserSpeech')
    expect(hook).toContain('commitUserTranscript')
    expect(hook).toContain('speechTranscriptLikelyEchoAfterTts')
    expect(hook).toContain('POST_TTS_ECHO_GUARD_MS')
    expect(hook).toMatch(/commitUserTranscript\(text\)/)
    expect(hook).not.toMatch(/onTranscriptRef\.current\(text\)/)
  })

  it('manual interrupt clears TTS echo guard', () => {
    expect(hook).toContain('interruptAndListen')
    expect(hook).toMatch(/spokenGuardRef\.current = \{ plain: '', endedAt: null \}/)
  })

  it('end voice session stops synth and listening', () => {
    expect(assistant).toContain('voiceConversation.endSession')
    expect(hook).toContain('stopAllSpeechSynthesis')
    expect(hook).toMatch(/endSession[\s\S]*stopListening/)
  })
})