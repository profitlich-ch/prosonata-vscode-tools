import {
  ApiError,
  type Api,
  type Category,
  type EntryDraft,
  type Invoice,
  type Project,
  type ProjectTime,
  type Quotation,
  type RateLimit,
  type RemoteEntry,
} from './api.js'
import { parseWorkingTime } from './working-time.js'

/**
 * An in-memory ProSonata for the tests (KONZEPT.md §9).
 *
 * It reproduces the behaviour that was measured against a live account, not the
 * behaviour the documentation promises — those differ in one important place:
 * `detail` is truncated silently instead of being rejected.
 */
export class FakeApi implements Api {
  readonly entries = new Map<number, RemoteEntry>()
  projects: Project[] = []
  categories: Category[] = []
  /** With their positions; the list hands them out without. */
  quotations: Quotation[] = []
  invoices: Invoice[] = []
  /** Everybody's entries, for `listProjectTimes`; apart from `entries`, which are the user's own. */
  projectTimes: (ProjectTime & { projectID: number })[] = []
  /** What `meta.usergroupName` would say. */
  group: string | null = 'Administrator'

  /** Set to make the next call fail, e.g. `new ApiError(429, 'slow down')`. */
  failNext: Error | null = null
  /** Characters `detail` keeps. Beyond it the rest is dropped without a word. */
  detailLimit = 800
  /**
   * Projects deleted in ProSonata. Writing onto one is refused with the message
   * seen on 26 October 2026, for a POST and a PUT alike. The status was not
   * recorded then — only that it was not a transient one — so 409 stands in.
   */
  readonly deletedProjects = new Set<number>()

  calls: string[] = []
  /** Entries of other users; `userID=myself` keeps them out of every search. */
  private readonly foreign = new Set<number>()
  private nextId = 2000
  /** The account's quota, counted down per call. Settable so a test can run it dry. */
  limit: RateLimit = { remaining: 50, resetSeconds: 900 }

  rateLimit(): RateLimit {
    return this.limit
  }

  async listProjects(): Promise<Project[]> {
    this.record('listProjects')
    return this.projects.filter((p) => p.projectStatus === 0 && p.activeStatus === 1 && p.isProjectTemplate !== 1)
  }

  async getProject(projectId: number): Promise<Project | null> {
    this.record(`getProject ${projectId}`)
    if (this.deletedProjects.has(projectId)) return null
    return this.projects.find((p) => p.projectID === projectId) ?? null
  }

  async listCategories(): Promise<Category[]> {
    this.record('listCategories')
    return this.categories.filter((c) => c.active === 1)
  }

  async getEntry(timeId: number): Promise<RemoteEntry | null> {
    this.record(`getEntry ${timeId}`)
    return this.entries.get(timeId) ?? null
  }

  async findByComments(projectId: number, term: string): Promise<RemoteEntry[]> {
    this.record(`findByComments ${projectId} ${term}`)
    return this.matching(projectId, (entry) => (entry.apiComments ?? '').includes(term))
  }

  async listEntries(projectId: number): Promise<RemoteEntry[]> {
    this.record(`listEntries ${projectId}`)
    return [...this.entries.values()]
      .filter((entry) => entry.projectID === projectId && !this.foreign.has(entry.timeID))
      .sort((a, b) => b.timeID - a.timeID)
  }

  async findByDetail(projectId: number, term: string): Promise<RemoteEntry[]> {
    this.record(`findByDetail ${projectId} ${term}`)
    return this.matching(projectId, (entry) => entry.detail.includes(term))
  }

  // A substring match, as measured against the account — and `userID=myself`,
  // which is why entries of other people never show up here.
  private matching(projectId: number, contains: (entry: RemoteEntry) => boolean): RemoteEntry[] {
    return [...this.entries.values()].filter(
      (entry) => entry.projectID === projectId && !entry.isInvoiced && contains(entry) && !this.foreign.has(entry.timeID),
    )
  }

  /**
   * Marks an entry as belonging to somebody else — a colleague on the same
   * branch. Whose entry it is lives in ProSonata, not in `RemoteEntry`, so the
   * double keeps it: it is server behaviour, not a field we read.
   */
  belongsToSomebodyElse(timeId: number): void {
    this.foreign.add(timeId)
  }

  async createEntry(draft: EntryDraft): Promise<RemoteEntry> {
    this.record(`createEntry ${draft.workingTime}`)
    this.refuseDeleted('POST /projecttimes', draft.projectID)
    const entry: RemoteEntry = {
      timeID: this.nextId++,
      projectID: draft.projectID,
      category: draft.category,
      date: draft.date,
      detail: this.truncate(draft.detail),
      hours: parseWorkingTime(draft.workingTime),
      isInvoiced: false,
      workingTimeStart: normaliseStart(draft.workingTimeStart),
      workingTimeEnd: normaliseStart(draft.workingTimeEnd),
      notInvoiceable: false,
      apiComments: draft.apiComments ?? null,
    }
    this.entries.set(entry.timeID, entry)
    return { ...entry }
  }

  async updateEntry(timeId: number, patch: Partial<EntryDraft>): Promise<RemoteEntry> {
    this.record(`updateEntry ${timeId} ${patch.workingTime ?? '-'}`)
    const entry = this.entries.get(timeId)
    if (!entry) throw new ApiError(404, 'Data not found.')
    this.refuseDeleted(`PUT /projecttimes/${timeId}`, patch.projectID ?? entry.projectID)

    // A partial body leaves everything else alone — measured.
    if (patch.detail !== undefined) entry.detail = this.truncate(patch.detail)
    if (patch.workingTime !== undefined) entry.hours = parseWorkingTime(patch.workingTime)
    if (patch.date !== undefined) entry.date = patch.date
    if (patch.projectID !== undefined) entry.projectID = patch.projectID
    if (patch.category !== undefined) entry.category = patch.category
    if (patch.apiComments !== undefined) entry.apiComments = patch.apiComments
    // Measured: null clears, an empty string writes 01:00:00 instead.
    if (patch.workingTimeStart !== undefined) entry.workingTimeStart = normaliseStart(patch.workingTimeStart)
    if (patch.workingTimeEnd !== undefined) entry.workingTimeEnd = normaliseStart(patch.workingTimeEnd)
    return { ...entry }
  }

  async deleteEntry(timeId: number): Promise<void> {
    this.record(`deleteEntry ${timeId}`)
    this.entries.delete(timeId)
  }

  async listQuotations(projectId: number): Promise<Quotation[]> {
    this.record(`listQuotations ${projectId}`)
    // The list carries no positions — measured.
    return this.quotations
      .filter((quotation) => quotation.projectID === projectId)
      .sort((a, b) => b.quotationDate.localeCompare(a.quotationDate))
      .map((quotation) => ({ ...quotation, positions: null }))
  }

  async listProjectTimes(projectId: number): Promise<ProjectTime[]> {
    this.record(`listProjectTimes ${projectId}`)
    return this.projectTimes
      .filter((time) => time.projectID === projectId)
      .map(({ projectID: _, ...time }) => time)
      .sort((a, b) => b.date.localeCompare(a.date) || b.timeID - a.timeID)
  }

  async listInvoices(from: string | null): Promise<Invoice[]> {
    this.record(`listInvoices ${from ?? 'all'}`)
    // Measured: `>` includes the day itself.
    return this.invoices
      .filter((invoice) => from === null || invoice.invoiceDate >= from)
      .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.invoiceID - a.invoiceID)
  }

  userGroup(): string | null {
    return this.group
  }

  async getQuotation(quotationId: number): Promise<Quotation | null> {
    this.record(`getQuotation ${quotationId}`)
    const found = this.quotations.find((quotation) => quotation.quotationID === quotationId)
    return found ? { ...found, positions: found.positions ?? [] } : null
  }

  private record(call: string): void {
    if (this.failNext) {
      const error = this.failNext
      this.failNext = null
      throw error
    }
    this.calls.push(call)
    this.limit = { ...this.limit, remaining: Math.max(0, this.limit.remaining - 1) }
  }

  private refuseDeleted(call: string, projectId: number | undefined): void {
    if (projectId !== undefined && this.deletedProjects.has(projectId)) {
      throw new ApiError(409, 'Database insert data conflict.', undefined, call)
    }
  }

  private truncate(detail: string): string {
    return detail.length > this.detailLimit ? detail.slice(0, this.detailLimit) : detail
  }
}

/** `09:12` becomes `09:12:00`, null clears, `''` writes an hour — as measured. */
function normaliseStart(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  if (value === '') return '01:00:00'
  return value.length === 5 ? `${value}:00` : value
}
