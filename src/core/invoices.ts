import type { Invoice } from './api.js'
import { t } from './l10n.js'

/**
 * How `prosonata invoices` reads and prints what ProSonata holds. Read only:
 * the tool writes no invoice (KONZEPT.md §9, *`invoices`*).
 */

const CURRENCIES = ['EUR', 'CHF', 'USD', 'GBP', 'CAD']

/**
 * Where an invoice stands, in words an agent can rely on — the JSON carries
 * them untranslated.
 *
 * - `draft` – not issued
 * - `cancellation` – the counter-invoice of a cancelled one, with a negative amount
 * - `cancelled` – cancelled by a cancellation in the same list
 * - `paid`, `open`, `overdue` – the rest, by payment and due date
 */
export type InvoiceState = 'draft' | 'cancellation' | 'cancelled' | 'paid' | 'open' | 'overdue'

export interface ReadInvoice extends Invoice {
  state: InvoiceState
}

/**
 * The state of each invoice. A cancelled one is recognised by the
 * cancellation that names it, not by its `invoiceType`: that is a word in the
 * account's language. The cancellation is always younger than what it
 * cancels, so a list from a day on until today holds both. Measured: the
 * cancelled one carries a `paymentDate` — the day of the cancellation — so
 * without this it would count as paid.
 */
export function readInvoices(invoices: Invoice[], today: string): ReadInvoice[] {
  const cancelled = new Set(invoices.map((invoice) => invoice.cancelInvoiceID).filter((id) => id !== null))
  return invoices.map((invoice) => ({ ...invoice, state: stateOf(invoice, cancelled.has(invoice.invoiceID), today) }))
}

function stateOf(invoice: Invoice, cancelled: boolean, today: string): InvoiceState {
  if (invoice.isDraft) return 'draft'
  if (invoice.cancelInvoiceID !== null) return 'cancellation'
  if (cancelled) return 'cancelled'
  if (invoice.paymentDate !== null) return 'paid'
  if (invoice.paymentTargetDate !== null && invoice.paymentTargetDate < today) return 'overdue'
  return 'open'
}

/** Still to be paid: issued, not cancelled, no payment. */
export function isOutstanding(invoice: ReadInvoice): boolean {
  return invoice.state === 'open' || invoice.state === 'overdue'
}

/**
 * One line per invoice, newest first, then the totals per currency. Net is
 * what was invoiced — cancellations count against what they cancel, drafts
 * not at all; outstanding is gross, what the customer owes.
 */
export function renderInvoiceList(invoices: ReadInvoice[]): string {
  const rows = invoices.map((invoice) => [
    invoice.invoiceNo || `#${invoice.invoiceID}`,
    day(invoice.invoiceDate),
    describeState(invoice, invoices),
    money(invoice.netValue, invoice.currency),
    [invoice.customerName, [invoice.projectNo, invoice.projectName].filter((part) => part !== '').join(' ')]
      .filter((part) => part !== '')
      .join(' · '),
  ])
  // Padded to the widest cell, which differs between the languages; amounts flush right.
  const widths = [0, 1, 2, 3].map((column) => Math.max(0, ...rows.map((row) => (row[column] ?? '').length)))
  const lines = rows.map((row) =>
    row
      .map((cell, column) => (column === 3 ? cell.padStart(widths[3] ?? 0) : column < 3 ? cell.padEnd(widths[column] ?? 0) : cell))
      .join('  ')
      .trimEnd(),
  )
  return [...lines.map((line) => `  ${line}`), '', ...totals(invoices).map((line) => `  ${line}`)].join('\n') + '\n'
}

/** `net 12000.00 CHF · outstanding 1081.00 CHF gross (1)`, one line per currency. */
function totals(invoices: ReadInvoice[]): string[] {
  const currencies = [...new Set(invoices.map((invoice) => invoice.currency))].sort((a, b) => a - b)
  return currencies.map((currency) => {
    const of = invoices.filter((invoice) => invoice.currency === currency && invoice.state !== 'draft')
    const net = of.reduce((sum, invoice) => sum + invoice.netValue, 0)
    const outstanding = of.filter(isOutstanding)
    const owed = outstanding.reduce((sum, invoice) => sum + invoice.grossValue, 0)
    return t('net {0} · outstanding {1} gross ({2})', money(net, currency), money(owed, currency), outstanding.length)
  })
}

function describeState(invoice: ReadInvoice, all: ReadInvoice[]): string {
  const reminded = invoice.invoiceDunningStatus > 0 ? `, ${t('reminder {0}', invoice.invoiceDunningStatus)}` : ''
  switch (invoice.state) {
    case 'draft':
      return t('draft')
    case 'cancellation': {
      const cancelled = all.find((other) => other.invoiceID === invoice.cancelInvoiceID)
      return t('cancels {0}', cancelled?.invoiceNo || `#${invoice.cancelInvoiceID}`)
    }
    case 'cancelled':
      return t('cancelled')
    case 'paid':
      return t('paid {0}', day(invoice.paymentDate ?? ''))
    case 'overdue':
      return `${t('overdue since {0}', day(invoice.paymentTargetDate ?? ''))}${reminded}`
    case 'open':
      return invoice.paymentTargetDate === null ? t('open') : t('due {0}', day(invoice.paymentTargetDate))
  }
}

function money(value: number, currency: number): string {
  return `${value.toFixed(2)} ${CURRENCIES[currency] ?? ''}`.trimEnd()
}

/** `2026-11-12` becomes `12.11.2026`; anything else stays as sent. */
function day(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  return match ? `${match[3]}.${match[2]}.${match[1]}` : date
}
