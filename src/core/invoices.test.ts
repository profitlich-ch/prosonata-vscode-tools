import { describe, expect, it } from 'vitest'

import type { Invoice } from './api.js'
import { isOutstanding, readInvoices, renderInvoiceList } from './invoices.js'

const TODAY = '2026-12-04'

function invoice(extra: Partial<Invoice>): Invoice {
  return {
    invoiceID: 0,
    invoiceNo: '',
    invoiceName: '',
    invoiceType: 'Rechnung',
    invoiceDate: '2026-11-01',
    netValue: 1000,
    grossValue: 1081,
    currency: 1,
    tax: 8.1,
    paymentTargetDate: '2026-11-30',
    paymentDate: null,
    isDraft: false,
    isSent: true,
    cancelInvoiceID: null,
    invoiceDunningStatus: 0,
    projectID: 1,
    projectNo: 'P-1',
    projectName: 'Shop',
    customerName: 'Muster AG',
    ...extra,
  }
}

function stateOf(list: Invoice[], id: number): string | undefined {
  return readInvoices(list, TODAY).find((read) => read.invoiceID === id)?.state
}

describe('the state of an invoice', () => {
  it('is paid with a payment, open before its due date and overdue after it', () => {
    const list = [
      invoice({ invoiceID: 1, paymentDate: '2026-11-20' }),
      invoice({ invoiceID: 2, paymentTargetDate: '2026-12-20' }),
      invoice({ invoiceID: 3, paymentTargetDate: '2026-12-03' }),
      invoice({ invoiceID: 4, paymentTargetDate: null }),
    ]

    expect([1, 2, 3, 4].map((id) => stateOf(list, id))).toEqual(['paid', 'open', 'overdue', 'open'])
  })

  it('is due on its due date itself, overdue only the day after', () => {
    expect(stateOf([invoice({ invoiceID: 1, paymentTargetDate: TODAY })], 1)).toBe('open')
  })

  it('is cancelled when a cancellation names it — measured: it carries a paymentDate all the same', () => {
    const list = [
      invoice({ invoiceID: 195, invoiceType: 'Rechnung (storniert)', paymentDate: '2026-06-12' }),
      invoice({ invoiceID: 196, invoiceType: 'Storno', netValue: -1000, grossValue: -1081, cancelInvoiceID: 195, paymentDate: '2026-06-12' }),
    ]

    expect(stateOf(list, 195)).toBe('cancelled')
    expect(stateOf(list, 196)).toBe('cancellation')
  })

  it('is a draft before anything else, and neither draft nor cancelled counts as outstanding', () => {
    const list = readInvoices(
      [
        invoice({ invoiceID: 1, isDraft: true, paymentTargetDate: '2026-01-01' }),
        invoice({ invoiceID: 2, cancelInvoiceID: 3, netValue: -1000 }),
        invoice({ invoiceID: 3 }),
      ],
      TODAY,
    )

    expect(list.map((read) => read.state)).toEqual(['draft', 'cancellation', 'cancelled'])
    expect(list.filter(isOutstanding)).toEqual([])
  })
})

describe('the list', () => {
  it('sums net without drafts, so a cancellation offsets what it cancels, and owes gross', () => {
    const list = readInvoices(
      [
        invoice({ invoiceID: 1, invoiceNo: '2026-1', paymentDate: '2026-11-20' }),
        invoice({ invoiceID: 2, invoiceNo: '2026-2', netValue: 500, grossValue: 540.5, paymentTargetDate: '2026-12-20' }),
        invoice({ invoiceID: 3, invoiceNo: '2026-3' }),
        invoice({ invoiceID: 4, invoiceNo: '2026-4', netValue: -1000, grossValue: -1081, cancelInvoiceID: 3 }),
        invoice({ invoiceID: 5, invoiceNo: '2026-5', isDraft: true, netValue: 9999 }),
      ],
      TODAY,
    )

    const text = renderInvoiceList(list)

    expect(text).toContain('net 1500.00 CHF · outstanding 540.50 CHF gross (1)')
    expect(text).toMatch(/2026-4 .*cancels 2026-3/)
    expect(text).toMatch(/2026-2 .*due 20\.12\.2026/)
  })

  it('names the reminder of an overdue invoice', () => {
    const text = renderInvoiceList(readInvoices([invoice({ invoiceNo: '2026-7', invoiceDunningStatus: 1 })], TODAY))

    expect(text).toContain('overdue since 30.11.2026, reminder 1')
  })

  it('keeps currencies apart', () => {
    const text = renderInvoiceList(
      readInvoices([invoice({ invoiceID: 1, paymentDate: '2026-11-20' }), invoice({ invoiceID: 2, currency: 0, netValue: 200, paymentDate: '2026-11-20' })], TODAY),
    )

    expect(text).toContain('net 200.00 EUR')
    expect(text).toContain('net 1000.00 CHF')
  })
})
