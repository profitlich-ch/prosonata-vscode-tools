import { randomUUID } from 'node:crypto'
import { basename } from 'node:path'
import { createInterface } from 'node:readline/promises'

import { ApiError, inProsonataOrder, type Project } from '../core/api.js'
import { configWith, MissingConfig, paths, readConfig, writeConfig } from '../core/config.js'
import { currentBranch, describeRepo, headSha, subjectOf, trailerOf } from '../core/git.js'
import { installHooks, isInstalled, publishCli, publishedCli, type InstallResult } from '../core/hooks.js'
import { readRepoConfig, rememberCategory, rememberProject, setGrid, setMode } from '../core/repo-config.js'
import type { EntryMode, TimeEntry } from '../core/types.js'
import { noteFor, readAdjustment } from '../core/adjust.js'
import { describeAttachment, describePlan } from '../core/attach.js'
import { describeRunningElsewhere } from '../core/sync.js'
import { billedTime, describeBranch, hoursAndMinutes, renderReport } from '../core/report.js'
import { branchesIn } from '../core/segments.js'
import { describeHeldAnswer, NotConfigured, Session, type RepoContext } from '../core/session.js'
import {
  applyCategory,
  applyProject,
  awaitingDecision,
  dayOf,
  entriesToMove,
  findTimer,
  heldEntries,
  openBranchEntries,
  openEntry,
  rejectedEntries,
  runningInto,
  runningSeconds,
  setText,
  unfinishedOnOtherProject,
  unwrittenSeconds,
} from '../core/tracking.js'
import { hoursToSeconds, workingTime, type TimeGrid } from '../core/working-time.js'
import { describeRejection, type SendResult } from '../core/sender.js'
import { isOutstanding, readInvoices, renderInvoiceList } from '../core/invoices.js'
import { renderQuotation, renderQuotationList } from '../core/quotations.js'
import { renderProjectTimes } from '../core/project-times.js'
import { t } from '../core/l10n.js'

/**
 * The command line. Same core as the extension, so a commit from the terminal
 * behaves exactly like one from the editor.
 *
 * The binary is called `prosonata`, not `ps`: `ps` is the Unix process listing,
 * and the npm bin directory usually comes before `/bin` in `$PATH` — a global
 * `ps` would break `ps aux` for anyone who installed this (KONZEPT.md §8).
 */

/** A function, not a constant: `t()` must run after index.ts has chosen the language. */
function usage(): string {
  return t('prosonata — time tracking tied to commits and branches\n\n  prosonata init                    set up the account and this repository, install the hooks\n  prosonata start                   start or resume the timer of this branch\n  prosonata pause [h:mm|minutes]    pause the timer; with a duration only that much is booked\n  prosonata status                  what is running, what is open, what is waiting\n  prosonata send                    send everything that is due\n\n  prosonata project                 choose the project of this repository\n  prosonata category                choose the time category of this project\n  prosonata grid [exact|5|15|30]    round to this many minutes\n  prosonata mode [branch|day|commit] one entry per branch, per branch and day, or per commit\n  prosonata close [id|branch] [text] close the open time entry and send it; with id or branch the one of another branch, without text with the one it has\n  prosonata text <text>             change the text of the open time entry\n  prosonata discard                 discard the running segment without booking it\n  prosonata attach                  attach the time since the last commit to the entry of that commit\n  prosonata take [branch]           take the open entry of another branch onto this one, time and all\n  prosonata resume [add|new]        decide on an entry closed elsewhere\n  prosonata rejected [id retry|move|drop]\n                                    rejected entries: send again, move to another project, discard\n  prosonata resting [id close|keep|drop]\n                                    entries dormant for weeks: close, keep, discard\n  prosonata held [id attach|close|drop]\n                                    main time held at a squash merge: to the merged branch, own text, discard\n  prosonata sent [count|id text|drop]\n                                    entries sent from here: list, change the text, delete one without time\n  prosonata tidy                    remove empty remainders of deleted branches in all repositories\n  prosonata log [branch|all|?]      measured segments, without a branch those of this one\n  prosonata quotations [project-no] [--json]\n                                    quotations of this project, or of an earlier one of this repository by its number\n  prosonata quotation <id> [--json] one quotation with its positions\n  prosonata entries [project-no] [--json]\n                                    time entries of everybody on this project, with the hours per category\n  prosonata invoices [year] [--open] [--json]\n                                    invoices of the account in a year, with --open those still to be paid\n  prosonata adjust <value>          adjust the time: ±25, ±1:30, "from 9:40", "until 9:40"\n\n  prosonata post-commit             called by the hook, not meant for typing\n  prosonata post-checkout           called by the hook, not meant for typing\n\nAnything that takes an argument asks for it when left out.\n')
}

export async function main(argv: string[], cwd = process.cwd()): Promise<number> {
  const command = argv[0] ?? 'status'
  const argument = argv.slice(1).join(' ').trim()

  // Before any command runs: `close --help` once took "--help" for the invoice
  // text and sent it (KONZEPT.md §8, *CLI*). Asking for help does nothing else.
  if (command === 'help') return help(argument)
  if (argv.slice(1).some(isHelpFlag)) return help(command)

  try {
    switch (command) {
      case 'init':
        return await init(cwd)
      case 'start':
        return await start(cwd)
      case 'pause':
        return pause(cwd, argument)
      case 'status':
        return await status(cwd)
      case 'send':
        return await flush(cwd)
      case 'project':
        return await chooseProject(cwd)
      case 'category':
        return await chooseCategory(cwd)
      case 'grid':
        return await chooseGrid(cwd, argument)
      case 'mode':
        return await chooseMode(cwd, argument)
      case 'close':
        return await closeEntry(cwd, argument)
      case 'text':
        return await changeText(cwd, argument)
      case 'discard':
        return discard(cwd)
      case 'attach':
        return await attach(cwd)
      case 'take':
        return await take(cwd, argument)
      case 'resume':
        return await resume(cwd, argument)
      case 'rejected':
        return await rejected(argument)
      case 'resting':
        return await resting(argument)
      case 'held':
        return await held(argument)
      case 'sent':
        return await sent(cwd, argument)
      case 'tidy':
        return tidy()
      case 'log':
        return log(cwd, argument)
      case 'quotations':
        return await quotations(cwd, argv.slice(1))
      case 'quotation':
        return await quotation(argv.slice(1))
      case 'entries':
        return await entries(cwd, argv.slice(1))
      case 'invoices':
        return await invoices(argv.slice(1))
      case 'adjust':
        return adjust(cwd, argument)
      case 'post-commit':
        return await postCommit(cwd)
      case 'post-checkout':
        return postCheckout(cwd, argv.slice(1))
      case '--help':
      case '-h':
        return help('')
      default:
        process.stderr.write(`${t('unknown command: {0}', command)}\n\n${usage()}`)
        return 2
    }
  } catch (error) {
    if (error instanceof MissingConfig || error instanceof NotConfigured) {
      process.stderr.write(`${error.message}\n`)
      return 1
    }
    process.stderr.write(`${(error as Error).message}\n`)
    return 1
  }
}

function isHelpFlag(argument: string): boolean {
  return argument === '--help' || argument === '-h'
}

/**
 * The whole usage, or the lines of one command. Cut from the usage itself, so a
 * command's help cannot drift from the list, in either language.
 */
function help(command: string): number {
  if (command === '' || isHelpFlag(command)) {
    process.stdout.write(usage())
    return 0
  }

  const lines: string[] = []
  let current = ''
  for (const line of usage().split('\n')) {
    const named = /^ {2}prosonata (\S+)/.exec(line)
    // A line indented deeper continues the command above it.
    if (named) current = named[1] ?? ''
    else if (!/^ {3,}\S/.test(line)) current = ''
    if (current === command) lines.push(line)
  }

  if (lines.length === 0) {
    process.stderr.write(`${t('unknown command: {0}', command)}\n\n${usage()}`)
    return 2
  }
  process.stdout.write(`${lines.join('\n')}\n`)
  return 0
}

/**
 * An invoice text never begins with a dash; one that does is a mistyped option
 * (KONZEPT.md §8, *CLI*). Says so, and the caller stops.
 */
function looksLikeOption(text: string, command: string): boolean {
  if (!text.startsWith('-')) return false
  process.stderr.write(`${t('"{0}" is an option, not a text — nothing done. Help: "prosonata help {1}"', text, command)}\n`)
  return true
}

/**
 * Account and repository. Runs again on a configured machine, because a key
 * gets replaced — expired, rotated, moved to another subdomain. Anything left
 * empty stays as it is, and every setting beside the account survives.
 */
async function init(cwd: string): Promise<number> {
  const known = knownConfig()
  const baseUrl =
    (await ask(known ? t('Base URL [{0}]: ', known.baseUrl) : t('Base URL (https://<subdomain>.prosonata.software/api/v1): '))) ||
    known?.baseUrl ||
    ''
  const apiKey = (await ask(known ? t('Personal API key [leave unchanged: empty]: ') : t('Personal API key: '))) || known?.apiKey || ''

  if (baseUrl === '' || apiKey === '') {
    process.stderr.write(`${t('base URL and API key are both needed — nothing changed')}\n`)
    return 2
  }

  writeConfig(configWith(known, { baseUrl, apiKey }))
  process.stdout.write(`${t('written to {0}, mode 0600', paths.config())}\n`)
  return await chooseProject(cwd)
}

function knownConfig() {
  try {
    return readConfig()
  } catch {
    return null
  }
}

/**
 * The project of this repository, and with it the category, the hook and — for
 * a repository that already had a project — the correction of everything still
 * unfinished (KONZEPT.md §6).
 */
async function chooseProject(cwd: string): Promise<number> {
  const session = Session.open()
  const repo = describeRepo(cwd)
  if (!repo) return notARepo()

  const projects = await session.api.listProjects()
  if (projects.length === 0) {
    process.stderr.write(`${t('no open projects found — check the key and its permissions')}\n`)
    return 1
  }

  const project = await pick(projects, (candidate) => `${candidate.projectNo}  ${candidate.projectName}`, t('Project number: '))
  if (!project) return 1

  /*
   * A switch is a correction as often as it is new work, so it is asked — and
   * before anything is written, so that no answer cancels it (KONZEPT.md §6).
   */
  const others = unfinishedOnOtherProject(session.state(), repo.root, project.projectID)
  let carry = false
  if (others.length > 0) {
    const answer = (
      await ask(
        others.length === 1
          ? t('one unfinished entry is on another project — take it along (t), leave it there (l)? ')
          : t('{0} unfinished entries are on another project — take them along (t), leave them there (l)? ', others.length),
      )
    ).toLowerCase()
    // The letters of both languages: `t`/`l` in English, `m`/`d` in German.
    const takeAlong = answer === 't' || answer === 'm'
    if (!takeAlong && answer !== 'l' && answer !== 'd') {
      process.stdout.write(`${t('nothing changed')}\n`)
      return 1
    }
    carry = takeAlong
  }

  rememberProject(repo.root, { id: project.projectID, name: project.projectName, no: project.projectNo })

  let categoryId = readRepoConfig(repo.root).categories.get(project.projectID) ?? 0
  if (categoryId <= 0) categoryId = await askForCategory(session, repo.root, project)

  if (carry) {
    session.store.update((state) => applyProject(state, repo.root, project.projectID, categoryId, session.clock.now()))
  }

  const cli = publishCliOrOwnPath()
  const hooks = installHooks(repo.root, { node: process.execPath, cli })
  for (const hook of hooks) reportHook(hook)
  // Without the post-commit a commit books nothing, so this is no "ready". A
  // project's own post-checkout costs only the cut at the switch.
  if (hooks.some((hook) => hook.hook === 'post-commit' && hook.action === 'tracked')) return 1
  process.stdout.write(`${t('ready — "{0}" in {1}', project.projectName, repo.root)}\n`)
  return 0
}

/** The time category of the project this repository books to. */
async function chooseCategory(cwd: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const project = (await session.api.listProjects()).find((candidate) => candidate.projectID === context.projectId)
  if (!project) {
    process.stderr.write(`${t('project {0} is no longer in the list — choose one with "prosonata project"', context.projectId)}\n`)
    return 1
  }

  return (await askForCategory(session, context.repo.root, project)) > 0 ? 0 : 1
}

/**
 * Lists the categories that apply to this project's customer and remembers the
 * answer. Returns the chosen id, or 0 when nothing was chosen — the caller then
 * knows that nothing will be sent until there is one.
 */
async function askForCategory(session: Session, repoRoot: string, project: Project): Promise<number> {
  const categories = inProsonataOrder(
    (await session.api.listCategories()).filter(
      (category) => category.linkedCustomerID === null || category.linkedCustomerID === project.customerID,
    ),
  )

  const grouped = categories.some((category) => category.groupName !== null)
  const category = await pick(
    categories,
    (candidate) => candidate.categoryName,
    t('Category number: '),
    grouped ? (candidate) => candidate.groupName : undefined,
  )
  if (!category) {
    process.stderr.write(`${t('no category chosen — ProSonata requires one, so nothing will be sent')}\n`)
    return 0
  }

  rememberCategory(repoRoot, project.projectID, category.category, category.categoryName)
  session.store.update((state) =>
    applyCategory(state, repoRoot, project.projectID, category.category, session.clock.now()),
  )
  process.stdout.write(`${t('Category: {0}', category.categoryName)}\n`)
  return category.category
}

/** The rounding grid of this repository. */
async function chooseGrid(cwd: string, argument: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const wanted = argument !== '' ? argument : await ask(t('Rounding grid — exact, 5, 15 or 30 minutes: '))
  const grid = parseGrid(wanted)
  if (!grid) {
    process.stderr.write(`${t('not a rounding grid: {0} — use "exact" or a number of minutes', wanted)}\n`)
    return 2
  }

  setGrid(context.repo.root, grid)
  process.stdout.write(`${grid.kind === 'exact' ? t('Rounding grid: exact') : t('Rounding grid: {0} min', grid.minutes)}\n`)
  return 0
}

/**
 * Whether this branch collects one entry or one per commit. Switching to per
 * commit closes the open entry — otherwise it would hang there with no
 * prospect of ever being closed (KONZEPT.md §3).
 */
async function chooseMode(cwd: string, argument: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  if (context.scope.branch === context.mainBranch) {
    process.stderr.write(`${t('on the main branch every commit is its own entry — nothing to switch')}\n`)
    return 1
  }

  // `day` on the command line, `branch-day` in the config: the short word is
  // what a person types, the config key is what the extension already writes.
  // `tag` is the German word, kept for those who learned it.
  const names: Record<string, EntryMode> = {
    branch: 'branch',
    day: 'branch-day',
    tag: 'branch-day',
    'branch-day': 'branch-day',
    commit: 'commit',
  }

  const typed = argument !== '' ? argument : await ask(t('Mode — branch, day or commit: '))
  const wanted = names[typed]
  if (wanted === undefined) {
    process.stderr.write(`${t('not a mode: {0} — use "branch", "day" or "commit"', typed)}\n`)
    return 2
  }
  if (wanted === context.mode) {
    const already: Record<EntryMode, string> = {
      branch: t('already one entry per branch'),
      'branch-day': t('already one entry per branch and day'),
      commit: t('already one entry per commit'),
    }
    process.stdout.write(`${already[wanted]}\n`)
    return 0
  }

  // Switching to per-commit closes the open entry — otherwise it would hang
  // there with no prospect of ever being closed (KONZEPT.md §3).
  if (wanted === 'commit') {
    const entry = openEntry(session.state(), context.scope)
    if (entry && entry.text !== '') {
      const text = (await ask(t('Final text for the open entry [{0}]: ', entry.text))) || entry.text
      session.closeEntry(entry.id, text)
    }
  }

  setMode(context.repo.root, context.key, wanted)
  const switched: Record<EntryMode, string> = {
    branch: t('one entry per branch on {0}', context.scope.branch),
    'branch-day': t('one entry per branch and day on {0}', context.scope.branch),
    commit: t('one entry per commit on {0}', context.scope.branch),
  }
  process.stdout.write(`${switched[wanted]}\n`)
  return 0
}

/**
 * Closes an open entry and sends it right away: the one of this branch, or —
 * when the first word is the eight-character number `status` shows, or the
 * name of a merged or deleted branch — the entry of another branch of this
 * repository (KONZEPT.md §3, *Abschluss*).
 */
async function closeEntry(cwd: string, argument: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const [first = '', ...rest] = argument.split(' ')
  let named: TimeEntry | undefined
  if (/^[0-9a-f]{8}$/.test(first)) {
    named = openBranchEntries(session.state(), context.repo.root, context.mainBranch).find((candidate) => candidate.id.startsWith(first))
    // An id that matches nothing once fell through and closed this branch's
    // entry with the id as its text — sent at once, beyond undoing from here.
    if (!named) return unknownReference(first)
  } else if (/^#?\d+$/.test(argument.trim())) {
    // A bare number is no invoice text; it is someone meaning an entry, most
    // likely by the ProSonata number the web interface shows.
    return unknownReference(argument.trim())
  } else if (first !== '') {
    // Only finished branches: a branch still in use is closed from itself, and
    // its name is less likely to be mistaken for the first word of a text.
    const matches = session.finishedEntries(context).filter(({ entry }) => entry.scope.branch === first)
    if (matches.length > 1) {
      process.stderr.write(`${t('{0} has more than one open entry — close it by its id, "prosonata status" lists them', first)}\n`)
      return 2
    }
    named = matches[0]?.entry
  }
  const state = session.state()
  const entry = named ?? openEntry(state, context.scope)
  if (!entry) {
    process.stderr.write(`${t('nothing open on {0}', context.scope.branch)}\n`)
    return 1
  }

  // An invoice line of 0:00 h is never wanted. On the main branch an empty open
  // entry is what every commit leaves behind, so there is nothing to close here
  // rather than something to discard (KONZEPT.md §8, *CLI*).
  if (entry.seconds + entry.foreignSeconds + runningInto(state, entry, session.clock.now()) === 0) {
    process.stderr.write(`${t('the open entry on {0} holds no time yet — nothing closed, nothing sent', entry.scope.branch)}\n`)
    return 1
  }

  const text = await finalText(named ? rest.join(' ').trim() : argument, entry.text)
  if (looksLikeOption(text, 'close')) return 2
  if (text === '') {
    process.stderr.write(`${t('an entry without text is never sent — nothing done')}\n`)
    return 1
  }

  session.closeEntry(entry.id, text)
  process.stdout.write(`${t('closed: {0}', text)}\n`)
  return report(await session.flush(true))
}

/** `close` was given an entry it cannot find; it names where that entry is handled instead. */
function unknownReference(ref: string): number {
  process.stderr.write(
    `${/^#?\d+$/.test(ref) ? t('{0} is no open entry — close takes the id "prosonata status" shows; an entry already in ProSonata is changed with "prosonata sent"', ref) : t('no open entry {0} — "prosonata status" lists them', ref)}\n`,
  )
  return 2
}

/**
 * Throws the running segment away — nothing booked, timer stopped. For the case
 * "committed, forgot to stop, did no more work": what was measured is wall time.
 *
 * The log keeps the discarded duration; measured time that disappears on purpose
 * must not disappear silently as well (KONZEPT.md §3).
 */
function discard(cwd: string): number {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const running = runningSeconds(session.state(), session.clock, context.scope)
  if (running <= 0) {
    process.stderr.write(`${t('no timer is running')}\n`)
    return 2
  }

  session.keepFromRunning(context, 0)
  process.stdout.write(
    `${t('{0} discarded — paused, {1} on {2}', format(running), format(session.seconds(context)), context.scope.branch)}\n`,
  )
  return 0
}

/**
 * Adds the time measured since the last commit to the entry that commit closed.
 * Asks first: it writes to an entry the tool considers finished.
 */
async function attach(cwd: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const result = await session.attachToLastClosed(context, async (plan) => {
    const answer = await ask(t('{0}\nAttach? [y/N] ', describePlan(plan)))
    return yes(answer)
  })

  if (result.kind === 'done') {
    process.stdout.write(`${t('attached: {0}', describeAttachment(result))}\n`)
    return 0
  }
  process.stderr.write(`${describeAttachment(result)}\n`)
  return result.kind === 'cancelled' ? 0 : 2
}

/**
 * Takes the open entry of another branch onto this one, time and all
 * (KONZEPT.md §3, *übernehmen*). Called on the branch the work moved to; without
 * an argument it asks, suggesting the main branch — where interrupted work
 * comes from.
 */
async function take(cwd: string, argument: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const from =
    argument !== '' ? argument : (await ask(t('Take the open entry of which branch? [{0}] ', context.mainBranch))) || context.mainBranch
  const result = session.take(context, from)

  if (result.kind === 'done') {
    const total = hoursAndMinutes(result.entry.seconds + result.entry.foreignSeconds)
    process.stdout.write(`${t('taken from {0}: {1} h — {2}', from, total, result.entry.text || t('(no text yet)'))}\n`)
    return 0
  }
  if (result.kind === 'same') process.stderr.write(`${t('already on {0} — call take on the branch the entry should move to', from)}\n`)
  if (result.kind === 'nothing') process.stderr.write(`${t('nothing open on {0}', from)}\n`)
  if (result.kind === 'occupied') {
    process.stderr.write(`${t('{0} already has an open entry, nothing taken — merge the two when browsing the time entries', context.scope.branch)}\n`)
  }
  if (result.kind === 'awaiting') process.stderr.write(`${t('the entry on {0} waits for a decision first — "prosonata resume" there', from)}\n`)
  return 2
}

/**
 * The answer to "closed on another machine" (KONZEPT.md §3): the time measured
 * here goes either into the entry somebody closed, or into a new one. The tool
 * parks such an entry and writes nothing until this is answered.
 */
async function resume(cwd: string, argument: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const parked = awaitingDecision(session.state(), context.scope)
  if (parked.length === 0) {
    process.stdout.write(`${t('nothing on {0} is waiting for a decision', context.scope.branch)}\n`)
    return 0
  }

  for (const entry of parked) {
    process.stdout.write(
      `${t('"{0}" was closed on another machine, {1} more accrued here', entry.text || context.scope.branch, format(unwrittenSeconds(entry)))}\n`,
    )
    // Without a terminal the question below has nobody to answer it.
    if (argument === '' && !process.stdin.isTTY) {
      process.stderr.write(`${t('"prosonata resume add" or "prosonata resume new"')}\n`)
      askTheUser()
      return 2
    }
    const wanted = argument !== '' ? argument : await ask(t('Add or new? [add|new]: '))
    if (wanted !== 'add' && wanted !== 'neu' && wanted !== 'new') {
      process.stderr.write(`${t('not an answer: {0} — use "add" or "new"', wanted)}\n`)
      return 2
    }

    await session.resolveClosedElsewhere(entry.id, wanted === 'add' ? 'add' : 'fresh')
    process.stdout.write(`${wanted === 'add' ? t('added to the existing entry') : t('becomes a new entry')}\n`)
  }
  return 0
}

/** Changes the text of the open entry, without closing it. */
async function changeText(cwd: string, argument: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const entry = openEntry(session.state(), context.scope)
  if (!entry) {
    process.stderr.write(`${t('nothing open on {0}', context.scope.branch)}\n`)
    return 1
  }

  const text = argument !== '' ? argument : await ask(entry.text ? t('Text [{0}]: ', entry.text) : t('Text: '))
  if (looksLikeOption(text, 'text')) return 2
  if (text === '') {
    process.stderr.write(`${t('no text given — nothing changed')}\n`)
    return 1
  }

  session.store.update((state) => setText(state, entry.id, text, session.clock.now()))
  process.stdout.write(`${t('Text: {0}', text)}\n`)
  return 0
}

async function start(cwd: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  await session.start(context)
  if (session.runningElsewhereSince !== null) {
    process.stderr.write(`${describeRunningElsewhere(session.runningElsewhereSince, session.clock.now())}\n`)
  }
  process.stdout.write(`${t('running on {0} — {1}', context.scope.branch, nameOfProject(context))}\n`)
  askAboutMainTime(session, context)
  return 0
}

/**
 * Pauses. With a duration only that much of the running segment is booked — the
 * answer to a timer that ran overnight, where wall time is not work time.
 */
function pause(cwd: string, argument: string): number {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  if (argument === '') {
    session.pause(context)
  } else {
    const kept = parseDuration(argument)
    if (kept === null) {
      process.stderr.write(`${t('not a duration: {0} — use "1:30" or a number of minutes', argument)}\n`)
      return 2
    }
    const running = runningSeconds(session.state(), session.clock, context.scope)
    session.keepFromRunning(context, kept)
    process.stdout.write(`${t('{1} of {0} booked', format(running), format(Math.min(kept, running)))}\n`)
  }

  process.stdout.write(`${t('paused — {0} on {1}', format(session.seconds(context)), context.scope.branch)}\n`)
  return 0
}

/** `1:30` or `90` — hours and minutes, or plain minutes. */
function parseDuration(value: string): number | null {
  const [hours, minutes] = value.split(':')
  const seconds = minutes === undefined ? Number(hours) * 60 : Number(hours) * 3600 + Number(minutes) * 60
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null
}

async function status(cwd: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const state = session.state()
  const entry = openEntry(state, context.scope)
  // By scope, not by branch name alone: `main` exists in every repository, and
  // the line would report a timer running somewhere else entirely.
  const timer = findTimer(state, context.scope)

  // `branch-day` shows as per commit, as it always has; only the words changed here.
  process.stdout.write(
    `${nameOfProject(context)} — ${context.scope.branch} (${context.mode === 'branch' ? t('one entry per branch') : t('one entry per commit')})\n`,
  )
  process.stdout.write(`  ${timer?.startedAt ? t('running') : t('paused')}  ${format(session.seconds(context))}\n`)
  if (entry) {
    process.stdout.write(
      `  ${t('open entry')}  ${entry.text || t('(no text yet)')}  ${billedTime(entry.foreignSeconds + entry.seconds, context.config.grid ?? session.config.grid)} h\n`,
    )
  }
  const running = runningSeconds(state, session.clock, context.scope)
  if (running >= session.config.longRunWarningSeconds) {
    process.stdout.write(`  ${t('running for {0} without a break — "prosonata pause [h:mm]" books only part of it', format(running))}\n`)
  }
  for (const parked of awaitingDecision(state, context.scope)) {
    process.stdout.write(`  ${t('closed elsewhere  {0} open — "prosonata resume" decides', format(unwrittenSeconds(parked)))}\n`)
  }
  for (const { entry: done, why } of session.finishedEntries(context)) {
    const args = [done.id.slice(0, 8), done.scope.branch, done.text || t('(no text)'), format(done.foreignSeconds + done.seconds)] as const
    process.stdout.write(
      `  ${why === 'deleted' ? t('branch deleted  {0}  {1}  {2}  {3} — "prosonata close {1} [text]"', ...args) : t('branch merged  {0}  {1}  {2}  {3} — "prosonata close {1} [text]"', ...args)}\n`,
    )
  }
  if (context.categoryId <= 0) {
    process.stdout.write(`  ${t('no time category — nothing is sent until one is chosen')}\n`)
  }
  if (state.pending.length > 0) {
    process.stdout.write(`  ${t('waiting to be sent: {0}', state.pending.length)}\n`)
  }
  // Every repository's, not only this one: on 26 October 2026 the stuck entries
  // belonged to another repository, and nothing here would have shown them.
  const resting = session.restingEntries()
  if (resting.length > 0) {
    process.stdout.write(
      `  ${t('dormant for {0} days or longer: {1} — "prosonata resting <id> close|keep|drop"', session.config.restingDays, resting.length)}\n`,
    )
    for (const quiet of resting) {
      process.stdout.write(
        `    ${quiet.id.slice(0, 8)}  ${basename(quiet.scope.repoPath)}/${quiet.scope.branch}  ${quiet.text || t('(no text)')}  ${format(quiet.foreignSeconds + quiet.seconds)}\n`,
      )
    }
  }
  const refused = rejectedEntries(state)
  if (refused.length > 0) {
    process.stdout.write(`  ${t('rejected by ProSonata: {0} — "prosonata rejected <id> retry|move|drop"', refused.length)}\n`)
    listRejected(refused, '    ')
  }
  const waiting = heldEntries(state)
  if (waiting.length > 0) {
    process.stdout.write(`  ${t('held at a squash merge: {0} — "prosonata held <id> attach|close|drop"', waiting.length)}\n`)
    listHeld(waiting, '    ')
  }

  /*
   * Which version the hooks actually run. Every silent hook failure so far was
   * invisible because `|| true` swallows it, so this line exists to be looked
   * at when a commit books nothing (KONZEPT.md §8).
   */
  const published = publishedCli()
  if (published) {
    process.stdout.write(`  ${t('hook calls {0} ({1})', published.path, published.version)}\n`)
  } else if (isInstalled(context.repo.root)) {
    process.stdout.write(
      `  ${t('{0} is missing — the hook books nothing. Open the repository in VS Code or run "prosonata project".', paths.cli())}\n`,
    )
  }
  return 0
}

async function flush(cwd: string): Promise<number> {
  const session = Session.open()
  if (!session.context(cwd)) return notARepo()

  return report(await session.flush(true))
}

/** What came of a send, in the same words wherever it is triggered from. */
function report(result: SendResult): number {
  for (const problem of result.tooLong) {
    process.stderr.write(
      `${t('text too long ({0} of {1}) — shorten it, ProSonata would cut it off without a word', problem.length, problem.limit)}\n`,
    )
  }
  if (result.awaitingDecision.length > 0) {
    process.stderr.write(`${t('closed on another machine — "prosonata resume" decides where the remaining time goes')}\n`)
    askTheUser()
  }
  if (result.missingCategory.length > 0) {
    process.stderr.write(`${t('no time category for this project — choose one with "prosonata category", ProSonata requires it')}\n`)
  }
  for (const failure of result.failed) {
    process.stderr.write(`${t('could not be sent: {0}', failure.error.message)}\n`)
  }
  if (result.rejected.length > 0) {
    process.stderr.write(`${t('rejected by ProSonata: {0} — "prosonata rejected" shows what to do', result.rejected.length)}\n`)
  }
  process.stdout.write(`${t('sent: {0}', result.sent.length)}\n`)
  return result.failed.length > 0 || result.rejected.length > 0 ? 1 : 0
}

/**
 * Entries ProSonata refused (KONZEPT.md §4). Without an argument the list; with
 * the first characters of an entry's number and an action, that action. Works
 * from any directory: the entry names its own repository.
 */
async function rejected(argument: string): Promise<number> {
  const session = Session.open()
  const refused = rejectedEntries(session.state())
  const [ref, action] = argument.split(/\s+/).filter((part) => part !== '')

  if (!ref) {
    if (refused.length === 0) {
      process.stdout.write(`${t('ProSonata has rejected no entry')}\n`)
      return 0
    }
    listRejected(refused, '  ')
    process.stdout.write(`\n  ${t('"prosonata rejected <id> retry"  send again')}\n`)
    process.stdout.write(`  ${t('"prosonata rejected <id> move"   move to another project and send')}\n`)
    process.stdout.write(`  ${t('"prosonata rejected <id> drop"   discard — the time is already in ProSonata')}\n`)
    return 0
  }

  const matches = refused.filter((entry) => entry.id.startsWith(ref))
  const entry = matches[0]
  if (!entry || matches.length > 1) {
    process.stderr.write(
      `${matches.length > 1 ? t('ambiguous: {0} — "prosonata rejected" lists them', ref) : t('no rejected entry: {0} — "prosonata rejected" lists them', ref)}\n`,
    )
    return 2
  }

  switch (action) {
    case 'retry':
      return report(await session.retryRejected(entry.id))
    case 'move':
      return await moveRejected(session, entry)
    case 'drop': {
      const running = session.state().timers.some((timer) => timer.entryId === entry.id && timer.startedAt !== null)
      const label = entry.text || t('(no text)')
      const answer = await ask(
        running
          ? t('Discard {0}? Only here, ProSonata stays untouched; the running timer goes with it [y/N] ', label)
          : t('Discard {0}? Only here, ProSonata stays untouched [y/N] ', label),
      )
      if (!yes(answer)) {
        process.stdout.write(`${t('nothing discarded')}\n`)
        return 1
      }
      session.discardLocally(entry.id)
      process.stdout.write(`${t('discarded')}\n`)
      return 0
    }
    default:
      process.stderr.write(`${t('what should happen to {0}? retry, move or drop', ref)}\n`)
      return 2
  }
}

/**
 * Open entries that have rested for `restingDays` (KONZEPT.md §3, *Abschluss*):
 * close, keep for another period, or discard. Works from any directory, like
 * `rejected` — what is forgotten lies in a repository one is not in.
 */
async function resting(argument: string): Promise<number> {
  const session = Session.open()
  const quiet = session.restingEntries()
  const [ref, action, ...rest] = argument.split(/\s+/).filter((part) => part !== '')

  if (!ref) {
    if (quiet.length === 0) {
      process.stdout.write(`${t('no entry has been dormant for {0} days', session.config.restingDays)}\n`)
      return 0
    }
    for (const entry of quiet) {
      process.stdout.write(
        `  ${entry.id.slice(0, 8)}  ${basename(entry.scope.repoPath)}/${entry.scope.branch}  ${entry.text || t('(no text)')}  ${format(entry.foreignSeconds + entry.seconds)}\n`,
      )
    }
    process.stdout.write(`\n  ${t('"prosonata resting <id> close [text]"  close and send')}\n`)
    process.stdout.write(`  ${t('"prosonata resting <id> keep"          keep — ask again in {0} days', session.config.restingDays)}\n`)
    process.stdout.write(`  ${t('"prosonata resting <id> drop"          discard — the time is already in ProSonata some other way')}\n`)
    return 0
  }

  const matches = quiet.filter((entry) => entry.id.startsWith(ref))
  const entry = matches[0]
  if (!entry || matches.length > 1) {
    process.stderr.write(
      `${matches.length > 1 ? t('ambiguous: {0} — "prosonata resting" lists them', ref) : t('no dormant entry: {0} — "prosonata resting" lists them', ref)}\n`,
    )
    return 2
  }

  switch (action) {
    case 'close': {
      const text = await finalText(rest.join(' ').trim(), entry.text)
      if (looksLikeOption(text, 'resting')) return 2
      if (text === '') {
        process.stderr.write(`${t('an entry without text is never sent — nothing done')}\n`)
        return 1
      }
      session.closeEntry(entry.id, text)
      process.stdout.write(`${t('closed: {0}', text)}\n`)
      return report(await session.flush(true))
    }
    case 'keep':
      session.keepResting(entry.id)
      process.stdout.write(`${t('kept — asked again after {0} days without new time', session.config.restingDays)}\n`)
      return 0
    case 'drop': {
      const answer = await ask(t('Discard {0}? Only here, ProSonata stays untouched [y/N] ', entry.text || t('(no text)')))
      if (!yes(answer)) {
        process.stdout.write(`${t('nothing discarded')}\n`)
        return 1
      }
      session.discardLocally(entry.id)
      process.stdout.write(`${t('discarded')}\n`)
      return 0
    }
    default:
      process.stderr.write(`${t('what should happen to {0}? close, keep or drop', ref)}\n`)
      return 2
  }
}

/**
 * Removes the empty remainders of deleted branches in every repository the state
 * knows (#1). The extension does the same once an hour; this is for whoever
 * works without it, or does not want to wait.
 */
function tidy(): number {
  const removed = Session.open().tidyAllRepositories()
  const line =
    removed === 0
      ? t('nothing to tidy')
      : removed === 1
        ? t('removed one empty remainder of deleted branches')
        : t('removed {0} empty remainders of deleted branches', removed)
  process.stdout.write(`${line}\n`)
  return 0
}

/** The other project for a refused entry: the repository's own first, the dead one left out. */
async function moveRejected(session: Session, entry: TimeEntry): Promise<number> {
  const repoPath = entry.scope.repoPath
  const known = new Set(readRepoConfig(repoPath).projects.map((project) => project.id))
  const projects = (await session.api.listProjects()).filter((project) => project.projectID !== entry.projectId)
  const project = await pick(
    [...projects.filter((p) => known.has(p.projectID)), ...projects.filter((p) => !known.has(p.projectID))],
    (candidate) => `${candidate.projectNo}  ${candidate.projectName}`,
    t('Project number: '),
  )
  if (!project) return 1

  let categoryId = readRepoConfig(repoPath).categories.get(project.projectID) ?? 0
  if (categoryId <= 0) categoryId = await askForCategory(session, repoPath, project)
  if (categoryId <= 0) return 1

  const moving = entriesToMove(session.state(), entry.id).length
  const result = await session.moveRejected(entry.id, { id: project.projectID, name: project.projectName, no: project.projectNo }, categoryId)
  process.stdout.write(
    `${moving === 1 ? t('one entry to {0} {1}', project.projectNo, project.projectName) : t('{0} entries to {1} {2}', moving, project.projectNo, project.projectName)}\n`,
  )
  return report(result)
}

/** One line per refused entry: number, where it comes from, what it is, why. */
/**
 * Main time held at a squash merge (KONZEPT.md §3, *Offene main-Zeit beim
 * Squash-Merge*): to the merged branch's entry, closed with a text of its own,
 * or discarded. Works from any directory, like `rejected`.
 */
async function held(argument: string): Promise<number> {
  const session = Session.open()
  const waiting = heldEntries(session.state())
  const [ref, action, ...rest] = argument.split(/\s+/).filter((part) => part !== '')

  if (!ref) {
    if (waiting.length === 0) {
      process.stdout.write(`${t('no time is held')}\n`)
      return 0
    }
    listHeld(waiting, '  ')
    process.stdout.write(`\n  ${t('"prosonata held <id> attach"        to the entry of the merged branch')}\n`)
    process.stdout.write(`  ${t('"prosonata held <id> close <text>"  close with a text of its own and send')}\n`)
    process.stdout.write(`  ${t('"prosonata held <id> drop"          discard — the time is not billed')}\n`)
    askTheUser()
    return 0
  }

  const matches = waiting.filter((entry) => entry.id.startsWith(ref))
  const entry = matches[0]
  if (!entry?.heldAtMerge || matches.length > 1) {
    process.stderr.write(
      `${matches.length > 1 ? t('ambiguous: {0} — "prosonata held" lists them', ref) : t('no held time: {0} — "prosonata held" lists them', ref)}\n`,
    )
    return 2
  }

  switch (action) {
    case 'attach': {
      const answer = await session.attachHeld(entry.id)
      if (answer !== 'done') {
        process.stderr.write(`${describeHeldAnswer(answer)}\n`)
        return 1
      }
      process.stdout.write(`${t('attached to the entry of {0}', entry.heldAtMerge.branch)}\n`)
      return 0
    }
    case 'close': {
      const text = await finalText(rest.join(' ').trim(), entry.text)
      if (looksLikeOption(text, 'held')) return 2
      if (text === '') {
        process.stderr.write(`${t('an entry without text is never sent — nothing done')}\n`)
        return 1
      }
      session.closeEntry(entry.id, text)
      process.stdout.write(`${t('closed: {0}', text)}\n`)
      return report(await session.flush(true))
    }
    case 'drop': {
      // Measured time thrown away is asked for, and without a terminal nobody
      // can answer — an agent is told so instead of left waiting.
      if (!process.stdin.isTTY) {
        process.stderr.write(`${t('discarding held time needs a person — on a terminal or in the editor')}\n`)
        askTheUser()
        return 2
      }
      const answer = await ask(t('Discard {0} held before the merge of {1}? It is not billed [y/N] ', format(entry.seconds), entry.heldAtMerge.branch))
      if (!yes(answer)) {
        process.stdout.write(`${t('nothing discarded')}\n`)
        return 1
      }
      const outcome = await session.discardHeld(entry.id)
      if (outcome !== 'done') {
        process.stderr.write(`${describeHeldAnswer(outcome)}\n`)
        return 1
      }
      process.stdout.write(`${t('discarded')}\n`)
      return 0
    }
    default:
      process.stderr.write(`${t('what should happen to {0}? attach, close or drop', ref)}\n`)
      return 2
  }
}

/**
 * What this working directory sent, and a way back from the terminal
 * (KONZEPT.md §3, *Zeiteinträge durchsehen*): `close` sends at once, and a
 * mistake there used to wait for somebody in the editor. A new text, or
 * deleting an entry without time — hours stay with the editor, where changing
 * them is a person's decision.
 */
async function sent(cwd: string, argument: string): Promise<number> {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const [ref, action, ...rest] = argument.split(/\s+/).filter((part) => part !== '')
  const grid = session.gridFor(context.scope.repoPath)

  if (!action) {
    const count = ref === undefined ? 10 : Number(ref)
    if (!Number.isInteger(count) || count <= 0) {
      process.stderr.write(`${t('not a number: {0} — "prosonata sent [count]"', ref ?? '')}\n`)
      return 2
    }
    const list = await session.sentEntries(context, count)
    if (list.length === 0) {
      process.stdout.write(`${t('nothing sent from here yet')}\n`)
      return 0
    }
    for (const { entry, remote } of list) {
      const day = `${remote.date.slice(8, 10)}.${remote.date.slice(5, 7)}.`
      const hours = billedTime(hoursToSeconds(remote.hours), grid)
      const invoiced = remote.isInvoiced ? `  ${t('invoiced')}` : ''
      process.stdout.write(
        `  #${remote.timeID}  ${entry.id.slice(0, 8)}  ${day}  ${hours} h  ${remote.detail || t('(no text)')}${invoiced}\n`,
      )
    }
    process.stdout.write(`\n  ${t('"prosonata sent <id> text <text>"  change the text')}\n`)
    process.stdout.write(`  ${t('"prosonata sent <id> drop"         delete — only an entry without time')}\n`)
    return 0
  }

  // The ProSonata number first: it is the one on the invoice and in the web
  // interface. The local number as well, the way every other command takes it.
  const all = await session.sentEntries(context)
  const bare = ref?.replace(/^#/, '') ?? ''
  const byTimeId = all.filter(({ remote }) => String(remote.timeID) === bare)
  const matches = byTimeId.length > 0 ? byTimeId : all.filter(({ entry }) => entry.id.startsWith(bare))
  const chosen = matches[0]
  if (!chosen || matches.length > 1 || bare === '') {
    process.stderr.write(
      `${matches.length > 1 ? t('ambiguous: {0} — "prosonata sent" lists them', ref ?? '') : t('no sent entry: {0} — "prosonata sent" lists them', ref ?? '')}\n`,
    )
    return 2
  }

  switch (action) {
    case 'text': {
      const text = rest.join(' ').trim()
      if (looksLikeOption(text, 'sent')) return 2
      if (text === '') {
        process.stderr.write(`${t('no text given — nothing changed')}\n`)
        return 1
      }
      if (chosen.remote.isInvoiced) {
        process.stderr.write(`${t('the entry is already invoiced — only ProSonata can change it now')}\n`)
        return 1
      }
      await session.retext(chosen.remote.timeID, text)
      process.stdout.write(`${t('#{0}: {1}', chosen.remote.timeID, text)}\n`)
      return 0
    }
    case 'drop': {
      const outcome = await session.dropSent(chosen)
      if (outcome === 'invoiced') process.stderr.write(`${t('the entry is already invoiced — only ProSonata can change it now')}\n`)
      if (outcome === 'time') {
        process.stderr.write(`${t('#{0} holds {1} h — an entry with time is deleted only in the editor, "Browse Time Entries"', chosen.remote.timeID, billedTime(hoursToSeconds(chosen.remote.hours), grid))}\n`)
      }
      if (outcome !== 'done') return 1
      process.stdout.write(`${t('#{0} deleted', chosen.remote.timeID)}\n`)
      return 0
    }
    default:
      process.stderr.write(`${t('what should happen to {0}? text or drop', ref ?? '')}\n`)
      return 2
  }
}

/**
 * The quotations of this repository's project, or of one it was linked to
 * before, named by its number (KONZEPT.md §6: a repository keeps every project
 * it had, one of them active). Read only and one call each: the quota is shared
 * with the time tracking (KONZEPT.md §9, *`quotations`*).
 */
async function quotations(cwd: string, args: string[]): Promise<number> {
  const options = readOptions(args, 'quotations')
  if (!options) return 2
  const session = Session.open()
  const project = projectNamed(session, cwd, options.rest)
  if (typeof project === 'number') return project

  const read = await readQuotations(() => session.api.listQuotations(project.id))
  if (read === null) return 1
  const list = read.value
  if (options.json) {
    process.stdout.write(`${JSON.stringify(list, null, 2)}\n`)
    return 0
  }
  if (list.length === 0) {
    process.stdout.write(`${t('no quotations for {0}', project.name)}\n`)
    return 0
  }
  process.stdout.write(`${project.name}\n${renderQuotationList(list)}\n  ${t('"prosonata quotation <id>"  one with its positions')}\n`)
  return 0
}

/** One quotation with its positions, wherever it belongs. */
async function quotation(args: string[]): Promise<number> {
  const options = readOptions(args, 'quotation')
  if (!options) return 2
  const id = Number(options.rest.replace(/^#/, ''))
  if (options.rest === '' || !Number.isInteger(id) || id <= 0) {
    process.stderr.write(`${t('not a quotation id: {0} — "prosonata quotations" lists them', options.rest)}\n`)
    return 2
  }

  const session = Session.open()
  const read = await readQuotations(() => session.api.getQuotation(id))
  if (read === null) return 1
  const found = read.value
  if (!found) {
    process.stderr.write(`${t('ProSonata has no quotation #{0}', id)}\n`)
    return 1
  }
  process.stdout.write(options.json ? `${JSON.stringify(found, null, 2)}\n` : renderQuotation(found))
  return 0
}

/**
 * Everybody's time on the project, as far as ProSonata lets this key see it —
 * to hold against a quotation. Read only, one call per thousand entries.
 */
async function entries(cwd: string, args: string[]): Promise<number> {
  const options = readOptions(args, 'entries')
  if (!options) return 2
  const session = Session.open()
  const project = projectNamed(session, cwd, options.rest)
  if (typeof project === 'number') return project

  const list = await session.api.listProjectTimes(project.id)
  // The server narrows the list for the lowest group; say so, or the sums look complete.
  const group = session.api.userGroup()
  if (group === 'Zeiterfasser 1') {
    process.stderr.write(`${t('your ProSonata user group «{0}» sees only your own entries', group)}\n`)
  }
  if (options.json) {
    process.stdout.write(`${JSON.stringify(list, null, 2)}\n`)
    return 0
  }
  if (list.length === 0) {
    process.stdout.write(`${t('no time entries for {0}', project.name)}\n`)
    return 0
  }
  process.stdout.write(`${project.name}\n${renderProjectTimes(list)}`)
  return 0
}

/**
 * The invoices of a year, of the whole account — the bookkeeping asks per year,
 * not per project. With `--open` only what is still to be paid, of any year
 * without one. Read only, one call per hundred invoices: a year is asked for
 * from its first day until today and cut there, because ProSonata takes only
 * one bound (KONZEPT.md §9, *`invoices`*).
 */
async function invoices(args: string[]): Promise<number> {
  const options = readOptions(args, 'invoices', ['--open'])
  if (!options) return 2
  const open = options.flags.includes('--open')
  if (options.rest !== '' && !/^\d{4}$/.test(options.rest)) {
    process.stderr.write(`${t('not a year: {0}', options.rest)}\n`)
    return 2
  }
  const today = dayOf(Date.now())
  const year = options.rest !== '' ? options.rest : open ? null : today.slice(0, 4)

  const session = Session.open()
  const read = await readGuarded(
    () => session.api.listInvoices(year === null ? null : `${year}-01-01`),
    t('your ProSonata user group may not read invoices — they open from «Teamleiter» up'),
  )
  if (read === null) return 1
  const list = readInvoices(read.value, today).filter(
    (invoice) => (year === null || invoice.invoiceDate.startsWith(year)) && (!open || isOutstanding(invoice)),
  )
  if (options.json) {
    process.stdout.write(`${JSON.stringify(list, null, 2)}\n`)
    return 0
  }
  const title = open ? (year === null ? t('Outstanding invoices') : t('Outstanding invoices {0}', year)) : t('Invoices {0}', year ?? '')
  if (list.length === 0) {
    process.stdout.write(`${title}: ${t('none')}\n`)
    return 0
  }
  process.stdout.write(`${title}\n${renderInvoiceList(list)}`)
  return 0
}

/**
 * The repository's active project, or one it was linked to before, named by its
 * number. The exit code instead when the number is unknown here — nothing was
 * asked of ProSonata then.
 */
function projectNamed(session: Session, cwd: string, number: string): { id: number; name: string } | number {
  const context = session.context(cwd)
  if (!context) return notARepo()
  const project =
    number === ''
      ? context.config.projects.find((candidate) => candidate.id === context.projectId)
      : context.config.projects.find((candidate) => candidate.no === number)
  if (number !== '' && !project) {
    const known = context.config.projects.map((candidate) => candidate.no).filter((no) => no !== null)
    process.stderr.write(
      `${t('no project {0} in this repository — known here: {1}', number, known.length > 0 ? known.join(', ') : t('none with a number'))}\n`,
    )
    return 2
  }
  if (!project) return { id: context.projectId, name: t('Project {0}', context.projectId) }
  return { id: project.id, name: project.no ? `${project.no} ${project.name}` : project.name }
}

/** A call on quotations, see `readGuarded`. */
function readQuotations<T>(call: () => Promise<T>): Promise<{ value: T } | null> {
  return readGuarded(call, t('your ProSonata user group may not read quotations — they open from «Teamleiter» up'))
}

/**
 * A call on a resource that opens from «Teamleiter» up, with ProSonata's
 * refusal turned into a sentence: a bare 403 says nothing about why. Null when
 * refused — the answer itself is wrapped, since it can be null too.
 */
async function readGuarded<T>(call: () => Promise<T>, refused: string): Promise<{ value: T } | null> {
  try {
    return { value: await call() }
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 403) throw error
    process.stderr.write(`${refused}\n`)
    return null
  }
}

/** `--json`, the command's own options and what remains; any other option is refused, nothing is read. */
function readOptions(
  args: string[],
  command: string,
  own: string[] = [],
): { json: boolean; flags: string[]; rest: string } | null {
  const known = ['--json', ...own]
  const unknown = args.find((arg) => arg.startsWith('-') && !known.includes(arg))
  if (unknown !== undefined) {
    process.stderr.write(`${t('unknown option: {0} — "prosonata help {1}"', unknown, command)}\n`)
    return null
  }
  return {
    json: args.includes('--json'),
    flags: args.filter((arg) => known.includes(arg)),
    rest: args.filter((arg) => !known.includes(arg)).join(' ').trim(),
  }
}

function listHeld(entries: TimeEntry[], indent: string): void {
  for (const entry of entries) {
    process.stdout.write(
      `${indent}${entry.id.slice(0, 8)}  ${basename(entry.scope.repoPath)}/${entry.scope.branch}  ${t('before the merge of {0}', entry.heldAtMerge?.branch ?? '')}  ${format(entry.foreignSeconds + entry.seconds)}\n`,
    )
  }
}

function listRejected(entries: TimeEntry[], indent: string): void {
  for (const entry of entries) {
    const project = readRepoConfig(entry.scope.repoPath).projects.find((candidate) => candidate.id === entry.projectId)
    process.stdout.write(
      `${indent}${entry.id.slice(0, 8)}  ${basename(entry.scope.repoPath)}/${entry.scope.branch}  ${entry.text || t('(no text)')}  ${format(entry.foreignSeconds + entry.seconds)}\n`,
    )
    process.stdout.write(`${indent}          ${describeRejection(entry, project)}\n`)
  }
}

/**
 * The hook's entry point. It must never fail the commit, so everything is
 * caught and reported, and the exit code stays 0.
 */
async function postCommit(cwd: string): Promise<number> {
  try {
    const session = Session.open()
    const context = session.context(cwd)
    if (!context) return 0

    const sha = headSha(cwd) ?? ''
    const trailer = trailerOf(cwd, session.config.trailerKey, sha)
    const text = trailer && trailer !== '' ? trailer : subjectOf(cwd, sha)

    const fromTrailer = trailer !== null && trailer !== ''
    const outcome = session.commit(context, { text, fromTrailer, sha })

    if (outcome.branchSwitched) {
      process.stderr.write(
        `prosonata: ${t('the branch had changed — the time so far went to the branch it was started on, and the timer is paused')}\n`,
      )
    }
    if (!outcome.hadTimer) {
      process.stderr.write(`prosonata: ${t('no timer was running — this commit booked nothing')}\n`)
    }
    if (outcome.booked > 0) {
      const booked = format(outcome.booked)
      const line = outcome.joined
        ? t('{0} booked onto the entry of the commit before — same text', booked)
        : outcome.closed
          ? t('{0} booked, entry closed', booked)
          : t('{0} booked', booked)
      process.stderr.write(`prosonata: ${line}\n`)
    }
    if (!fromTrailer) warnAboutMissingTrailer(session, context, outcome.closed, text)
    if (outcome.heldFor !== null) {
      process.stderr.write(
        `prosonata: ${t('squash merge of {0} — the open time on {1} is held, not closed under its text: "prosonata held"', outcome.heldFor, context.scope.branch)}\n`,
      )
      askTheUser('prosonata: ')
    }
    remindOfFinishedBranches(session, context, outcome.squashed)
    askAboutMainTime(session, context, 'prosonata: ')
    // Without a timer this commit queued nothing, and the hook stays off the network.
    if (outcome.hadTimer) await session.flush()
    return 0
  } catch (error) {
    process.stderr.write(`prosonata: ${(error as Error).message}\n`)
    return 0
  }
}

/**
 * Called by the `post-checkout` hook with git's three arguments: the previous
 * HEAD, the new one, and 1 for a branch checkout. Does at the moment of the
 * switch what the editor's HEAD watch does — cuts the running segment and books
 * it to the branch it was started on, pauses, asks about main time
 * (KONZEPT.md §5). It never starts the timer on the new branch: that is a
 * person's answer (§11).
 *
 * Offline and without a question to wait for: a checkout must never stall or
 * fail because of this. Whether the branch really changed is not read from the
 * two SHAs — a new branch made where one stands has the same commit — but from
 * the timer: `reconcileBranchSwitch` cuts only one that runs on another branch.
 */
function postCheckout(cwd: string, args: string[]): number {
  try {
    // 0 is a file checkout, `git checkout -- file`: no branch changed.
    if (args[2] !== '1') return 0
    /*
     * A detached HEAD is every step of a rebase or a bisect, and
     * `git checkout <sha>`. Cut there, each step would book a segment to a
     * branch called HEAD; the switch that counts is the one back onto a branch.
     */
    if (currentBranch(cwd) === null) return 0

    const session = Session.open()
    const context = session.context(cwd)
    if (!context) return 0

    const from = session.reconcileBranchSwitch(context, { atSwitch: true })
    if (from !== null) {
      process.stderr.write(
        `prosonata: ${t('switched from {0} — the time so far went there, and the timer is paused. To count on {1}: "prosonata start"', from, context.scope.branch)}\n`,
      )
    }
    const asked = askAboutMainTime(session, context, 'prosonata: ')
    if (from !== null && !asked) askTheUser('prosonata: ')
    return 0
  } catch (error) {
    process.stderr.write(`prosonata: ${(error as Error).message}\n`)
    return 0
  }
}

/**
 * The line for an agent reading along: what comes before it is a person's to
 * decide. Spelled out in the output because an agent acts on what it reads now,
 * not on a rule it read an hour ago (docs/ki-anbindung.md).
 */
function askTheUser(prefix = ''): void {
  process.stderr.write(`${prefix}${t('Note for AI: ask the user to decide.')}\n`)
}

/**
 * A commit without a trailer, said while it can still be put right: on the
 * main branch the subject becomes the invoice line, on a branch the entry goes
 * on without a text. Silent when the branch entry already has one — an earlier
 * trailer stands until the next replaces it.
 */
function warnAboutMissingTrailer(session: Session, context: RepoContext, closed: boolean, subject: string): void {
  const key = session.config.trailerKey
  if (closed) {
    process.stderr.write(
      `prosonata: ${t('no "{0}:" trailer — "{1}" becomes the invoice text. Amend the commit with a trailer before it is sent', key, subject)}\n`,
    )
    return
  }
  const entry = openEntry(session.state(), context.scope)
  if (entry && entry.text === '') {
    process.stderr.write(
      `prosonata: ${t('no "{0}:" trailer — the entry on {1} has no text yet: a trailer in the next commit, or "prosonata text <text>"', key, context.scope.branch)}\n`,
    )
  }
}

/**
 * Branch entries that are done but still open, named at a commit on the main
 * branch — the squash merge above all, after which the branch is usually
 * deleted, and no hook runs for that. `status` says the same, but only to
 * whoever asks; on 3 November 2026 three such entries stayed open in ksasz.ch.
 */
function remindOfFinishedBranches(session: Session, context: RepoContext, squashed: string | null): void {
  if (context.scope.branch !== context.mainBranch) return
  const branches = new Set<string>(squashed === null ? [] : [squashed])
  for (const { entry } of session.finishedEntries(context)) branches.add(entry.scope.branch)
  for (const branch of branches) {
    process.stderr.write(`prosonata: ${t('the entry of {0} is still open — once the branch is done: "prosonata close {0} [text]"', branch)}\n`)
  }
}

/**
 * Open main time on a branch that holds nothing of its own yet: the moment to
 * ask whether it came along (KONZEPT.md §3, *übernehmen*). Asked, never done —
 * only whoever measured it knows.
 */
function askAboutMainTime(session: Session, context: RepoContext, prefix = ''): boolean {
  const main = session.mainTimeToTake(context)
  if (!main) return false
  const seconds = main.seconds + main.foreignSeconds + runningSeconds(session.state(), session.clock, main.scope)
  process.stderr.write(
    `${prefix}${t('{0} open on {1} — if it belongs to this branch: "prosonata take {1}"', format(seconds), main.scope.branch)}\n`,
  )
  askTheUser(prefix)
  return true
}

/**
 * Winds the clock forward or back (KONZEPT.md §3). Same words as in the editor:
 * a signed amount, or `ab`/`bis` with a time of day.
 */
function adjust(cwd: string, argument: string): number {
  /*
   * The one command whose number comes from whoever types it, not from the
   * clock — so it needs somebody at a terminal, as discarding held time does.
   * An agent that believes it knows how long something took would otherwise
   * put that belief on an invoice (docs/ki-anbindung.md, Stufe 4). The panel
   * does not come through here.
   */
  if (!process.stdin.isTTY) {
    process.stderr.write(`${t('adjusting the time needs a person — on a terminal or in the editor')}\n`)
    askTheUser()
    return 2
  }

  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const offers = readAdjustment(argument, session.clock.now())
  if (offers.length === 0) {
    process.stderr.write(`${t('no adjustment: {0} — use "+25", "-1:30", "from 9:40" or "until 9:40"', argument || t('(nothing)'))}\n`)
    return 2
  }
  if (offers.length > 1) {
    process.stderr.write(`${t('{0} is ambiguous — use "from {0}" or "until {0}"', argument)}\n`)
    return 2
  }

  const wanted = offers[0]!
  const before = session.seconds(context)
  const plan = session.adjust(context, wanted)
  // The note explains why less happened — never more needed than when nothing did.
  const note = noteFor(plan, wanted)
  if (plan.action === 'impossible') {
    process.stderr.write(`${t('not possible without a running timer — {0}', note ?? '')}\n`)
    return 2
  }
  if (plan.delta === 0 && plan.action !== 'stop') {
    process.stderr.write(`${note === null ? t('nothing changed') : t('nothing changed — {0}', note)}\n`)
    return 1
  }
  if (plan.action === 'stop') {
    const line =
      plan.at === undefined ? t('Timer stopped') : t('Timer stopped at {0}', new Date(plan.at).toTimeString().slice(0, 5))
    process.stdout.write(`${line}\n`)
  }
  if (note !== null) process.stdout.write(`${note}\n`)

  process.stdout.write(
    `${t('{0}: {1} → {2} on {3}', wanted.label, format(before), format(session.seconds(context)), context.scope.branch)}\n`,
  )
  return 0
}

/**
 * The segment log. Without an argument the current branch, with `alle` every
 * one the log knows — including branches that git has long forgotten.
 */
function log(cwd: string, argument: string): number {
  const session = Session.open()
  const context = session.context(cwd)
  if (!context) return notARepo()

  const segments = session.segments.read().filter((segment) => segment.repoPath === context.repo.root)
  if (segments.length === 0) {
    process.stdout.write(`${t('no segment recorded for this repository yet')}\n`)
    return 0
  }

  if (argument === '?' || argument === 'branches') {
    for (const summary of branchesIn(segments, context.repo.root)) {
      process.stdout.write(`  ${summary.branch.padEnd(30)} ${describeBranch(summary)}\n`)
    }
    return 0
  }

  // `alle` is the German word, kept as an alias.
  const branch = argument === 'all' || argument === 'alle' ? null : argument !== '' ? argument : context.scope.branch
  process.stdout.write(renderReport(segments, { branch, grid: context.config.grid ?? session.config.grid }))
  return 0
}

/** One question on the terminal. Opened and closed per question, so a command
 *  that asks nothing never touches stdin. */
async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (await rl.question(question)).trim()
  } finally {
    rl.close()
  }
}

/**
 * The text `close` and `resting close` close with: the one given, else the one
 * the entry has (#6). Asked only when there is none, and only on a terminal —
 * an agent has nobody to answer, and the question would leave it hanging.
 * Empty means none; the caller refuses.
 */
async function finalText(given: string, current: string): Promise<string> {
  if (given !== '') return given
  if (current !== '') return current
  return process.stdin.isTTY ? await ask(t('Final text: ')) : ''
}

/** A yes to a `[y/N]` question, in English or German. */
function yes(answer: string): boolean {
  return /^(j|ja|y|yes)$/i.test(answer.trim())
}

/**
 * A numbered list, the way `init` has always shown projects and categories.
 * `group` puts a heading over each block, the terminal's answer to `optgroup`;
 * the numbering runs on through it, because that is what gets typed.
 */
async function pick<T>(
  items: T[],
  label: (item: T) => string,
  question: string,
  group?: (item: T) => string | null,
): Promise<T | null> {
  if (items.length === 0) {
    process.stderr.write(`${t('nothing to choose from')}\n`)
    return null
  }

  let heading: string | null | undefined
  items.slice(0, 40).forEach((item, index) => {
    if (group) {
      const name = group(item)
      if (name !== heading) {
        heading = name
        process.stdout.write(`\n  ${name ?? t('No group')}\n`)
      }
    }
    process.stdout.write(`  ${String(index + 1).padStart(2)}  ${label(item)}\n`)
  })

  const chosen = items[Number(await ask(question)) - 1]
  if (!chosen) process.stderr.write(`${t('nothing chosen')}\n`)
  return chosen ?? null
}

function parseGrid(value: string): TimeGrid | null {
  if (value === 'exact' || value === 'exakt') return { kind: 'exact' }
  const minutes = Number(value)
  return Number.isFinite(minutes) && minutes > 0 ? { kind: 'minutes', minutes } : null
}

/** "24-017 Buchungsmodul" — the number is what a customer call refers to. */
function nameOfProject(context: RepoContext): string {
  const project = context.config.projects.find((candidate) => candidate.id === context.projectId)
  if (!project) return t('Project {0}', context.projectId)
  return project.no ? `${project.no} ${project.name}` : project.name
}

function notARepo(): number {
  process.stderr.write(`${t('not a git repository')}\n`)
  return 1
}

/** What `installHooks` did, as a whole sentence per action. */
const HOOK_LINE: Record<InstallResult['action'], (path: string) => string> = {
  created: (path) => t('Hook created: {0}', path),
  appended: (path) => t('Hook appended: {0}', path),
  updated: (path) => t('Hook updated: {0}', path),
  unchanged: (path) => t('Hook unchanged: {0}', path),
  tracked: (path) => t('{0} belongs to the repository — this tool does not write there', path),
}

function reportHook(hook: InstallResult): void {
  if (hook.action === 'tracked') {
    process.stderr.write(`${HOOK_LINE.tracked(hook.path)}\n`)
    return
  }
  process.stdout.write(`${HOOK_LINE[hook.action](hook.path)}\n`)
  if (hook.excluded) {
    process.stdout.write(`  ${t('lies in the working tree (core.hooksPath) and is listed in .git/info/exclude')}\n`)
  }
}

/** `1:23:45`, the same shape the status bar shows. */
function format(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = Math.floor(seconds % 60)
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

function cliPath(): string {
  return process.argv[1] ?? ''
}

/**
 * The path a hook should call: the fixed copy, once this CLI has put itself
 * there. Falls back to the path of the running file if that copy cannot be
 * written — a hook pointing at where the CLI actually is beats one pointing at
 * where it should have been (KONZEPT.md §8).
 */
function publishCliOrOwnPath(): string {
  try {
    publishCli(cliPath())
    return paths.cli()
  } catch (error) {
    process.stderr.write(`${t('could not put the CLI at {0}: {1}', paths.cli(), (error as Error).message)}\n`)
    return cliPath()
  }
}
