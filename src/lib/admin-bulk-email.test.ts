import { describe, expect, it } from 'vitest'
import { buildAdminBulkRecipientEmailHtml } from './admin-bulk-email'

describe('admin bulk customer email', () => {
  it('includes Gulumen logo header', () => {
    const html = buildAdminBulkRecipientEmailHtml({
      greeting: 'Kedves Vásárlónk!',
      bodyHtml: '<p>Teszt üzenet.</p>',
      unsubFooterHtml: '',
    })
    expect(html).toContain('alt="Gulumen"')
    expect(html).toContain('/icon.png')
    expect(html).toContain('Teszt üzenet.')
  })
})