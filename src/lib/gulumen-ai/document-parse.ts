import { createHash } from 'crypto'
import mammoth from 'mammoth'
import ExcelJS from 'exceljs'

const MAX_EXTRACT_CHARS = 120_000

export type ParsedDocument = {
  sha256: string
  text: string
  structured?: Record<string, unknown>
}

export function sha256Buffer(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex')
}

export async function parseKnowledgeUpload(
  filename: string,
  mimeType: string,
  buf: Buffer
): Promise<ParsedDocument> {
  const sha256 = sha256Buffer(buf)
  const lower = filename.toLowerCase()

  let text = ''
  let structured: Record<string, unknown> | undefined

  if (mimeType === 'application/json' || lower.endsWith('.json')) {
    const raw = buf.toString('utf8')
    try {
      const json = JSON.parse(raw) as unknown
      structured = { json }
      text = typeof json === 'string' ? json : JSON.stringify(json, null, 2)
    } catch {
      text = raw
    }
  } else if (mimeType === 'text/csv' || lower.endsWith('.csv')) {
    text = buf.toString('utf8')
    structured = { rows: text.split('\n').slice(0, 500) }
  } else if (mimeType === 'text/plain' || lower.endsWith('.txt')) {
    text = buf.toString('utf8')
  } else if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    const res = await mammoth.extractRawText({ buffer: buf })
    text = res.value
  } else if (
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    lower.endsWith('.xlsx') ||
    lower.endsWith('.xls')
  ) {
    const workbook = new ExcelJS.Workbook()
    // exceljs Buffer type predates Node 20 resizable buffers
    await workbook.xlsx.load(buf as unknown as ExcelJS.Buffer)
    const sheets: Record<string, string[][]> = {}
    let sheetCount = 0
    for (const worksheet of workbook.worksheets) {
      if (sheetCount >= 10) break
      sheetCount += 1
      const rows: string[][] = []
      worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
        if (rowNumber > 500) return
        const values = row.values
        if (!Array.isArray(values)) {
          rows.push([])
          return
        }
        rows.push(values.slice(1).map((cell) => String(cell ?? '')))
      })
      sheets[worksheet.name] = rows
    }
    structured = { sheets }
    text = Object.entries(sheets)
      .map(([n, rows]) => `# ${n}\n` + rows.map((r) => (Array.isArray(r) ? r.join('\t') : '')).join('\n'))
      .join('\n\n')
  } else if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    const { createRequire } = await import('module')
    const require = createRequire(import.meta.url)
    const pdfParse = require('pdf-parse') as (b: Buffer) => Promise<{ text: string }>
    const pdf = await pdfParse(buf)
    text = pdf.text
  } else if (mimeType.startsWith('image/')) {
    text = `[Termékfotó feltöltve: ${filename} – vision elemzés szükséges.]`
    structured = { image: true, filename }
  } else {
    throw new Error('unsupported_format')
  }

  text = text.trim().slice(0, MAX_EXTRACT_CHARS)
  if (!text) throw new Error('empty_extract')

  return { sha256, text, structured }
}