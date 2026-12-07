import { describe, expect, it } from 'vitest'
import {
  chatTextToSpeechPlain,
  classifySpeechTranscriptEcho,
  mergeSpeechRecognitionFinalTranscript,
  speechTranscriptLikelyEcho,
  speechTranscriptLikelyEchoAfterTts,
  VOICE_GREETING_HU,
} from '@/lib/chat-speech'

function mockResults(rows: { text: string; isFinal: boolean }[]): SpeechRecognitionResultList {
  const list = rows.map((r) => {
    const alt: SpeechRecognitionAlternative = { transcript: r.text, confidence: 0.9 }
    return {
      length: 1,
      isFinal: r.isFinal,
      item: (index: number) => (index === 0 ? alt : null),
      0: alt,
    } as unknown as SpeechRecognitionResult
  })
  const results = Object.assign([...list], {
    length: list.length,
    item: (index: number) => list[index] ?? null,
  })
  return results as unknown as SpeechRecognitionResultList
}

describe('chatTextToSpeechPlain', () => {
  it('strips markdown bold and collapses whitespace', () => {
    expect(chatTextToSpeechPlain('**Szia** világ\n\nmásodik')).toBe('Szia világ második')
  })

  it('has fixed Hungarian greeting', () => {
    expect(VOICE_GREETING_HU).toContain('Guluman')
  })
})

describe('mergeSpeechRecognitionFinalTranscript', () => {
  it('joins multiple final segments', () => {
    const results = mockResults([
      { text: 'keresek', isFinal: true },
      { text: 'egy', isFinal: true },
      { text: 'vízibiciklit', isFinal: true },
    ])
    expect(mergeSpeechRecognitionFinalTranscript(results, 0)).toBe('keresek egy vízibiciklit')
  })

  it('ignores interim rows and honors fromIndex', () => {
    const results = mockResults([
      { text: 'echo', isFinal: true },
      { text: 'valódi', isFinal: false },
      { text: 'kérdés', isFinal: true },
    ])
    expect(mergeSpeechRecognitionFinalTranscript(results, 1)).toBe('kérdés')
  })
})

describe('speechTranscriptLikelyEcho', () => {
  const line = 'Az ár tízezer forint és készleten van három darab.'

  it('treats TTS echo in the spoken window as echo', () => {
    expect(speechTranscriptLikelyEcho('tízezer forint', line, 10)).toBe(true)
  })

  it('treats novel user phrase as not echo', () => {
    expect(speechTranscriptLikelyEcho('másik termék ára', line, 10)).toBe(false)
  })

  it('treats early TTS prefix as echo when charIndex is still zero', () => {
    const spoken = 'Helló, Guluman vagyok. Miben segíthetek?'
    expect(speechTranscriptLikelyEcho('guluman vagyok', spoken, 0)).toBe(true)
    expect(speechTranscriptLikelyEcho('vízibiciklit keresek', spoken, 0)).toBe(false)
  })

  it('treats STT wording drift in TTS line as echo', () => {
    const spoken = 'Az ár tízezer forint és készleten van.'
    expect(speechTranscriptLikelyEcho('tizezer forint', spoken, 12)).toBe(true)
    expect(classifySpeechTranscriptEcho('10 ezer forint', spoken, 12)).not.toBe('user')
  })

  it('post-TTS tail rejects paraphrased echo of full reply', () => {
    const spoken = 'A táska ára tízezer forint, szállítás egy hét.'
    expect(speechTranscriptLikelyEchoAfterTts('tizezer forint szallitas', spoken)).toBe(true)
    expect(speechTranscriptLikelyEchoAfterTts('van helyi átvétel', spoken)).toBe(false)
  })
})