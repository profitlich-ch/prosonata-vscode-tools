ProSonata Tools for Visual Studio Code
===========

English | [Deutsch](README.de.md)

This VS Code extension creates [ProSonata](https://www.prosonata.de) time entries straight from VS Code, bound to commits and branches, through the ProSonata API. Instead of starting a timer in ProSonata's web interface and typing the description by hand, you start the timer in VS Code, and the measured time becomes one time entry per branch — or, switchable, per branch and day or per commit — with a description taken from the commit.

The idea: a time entry represents a piece of work the client can be billed for. If you bill by deliverable, it doesn't matter whether the work took one day or several; if you bill by time, the two other modes are for you.

This is not an official ProSonata product.

## Language

The interface is English, with a German translation. The extension follows VS Code's display language. The CLI and the git hook take the language from `LC_ALL`, `LC_MESSAGES` or `LANG`, and otherwise from the language VS Code last used.

What goes into ProSonata stays German: an open entry is marked `[LAUFEND]`, and an entry without text is called `(in Arbeit)`. Both can be changed in `~/.prosonata/config.json` (`markerWord`, `placeholderText`).

## Installation

Search for **ProSonata Tools** under Extensions in VS Code, or in a terminal:

```sh
code --install-extension Profitlich.prosonata-vscode-tools
```

The extension is in the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Profitlich.prosonata-vscode-tools) and on [Open VSX](https://open-vsx.org/extension/Profitlich/prosonata-vscode-tools) — where Cursor, VSCodium and Windsurf find it too. Updates arrive by themselves.

### Ready-made package

Without access to the Marketplace: download the `.vsix` of the latest
[release](https://github.com/profitlich-ch/prosonata-vscode-tools/releases)
and install it through Command Palette → *Extensions: Install from VSIX…*, or:

```sh
code --install-extension prosonata-vscode-tools-<version>.vsix
```

Installed this way, there are no automatic updates.

### From source

You need a Node environment. Building, packaging and installing happen in one
step — the result is the same `.vsix` as above:

```sh
npm install
npm run install-vsix
```

To update, do the same again after `git pull`.

## Configuration

Open **ProSonata** in the Activity Bar and click ‹ProSonata: Set Up Account›. It asks for the ProSonata base URL and a user API key and writes both to `~/.prosonata/config.json` with mode 0600.

**Use a personal user key, not an app integration**, so the time entries are linked to your user.

Run the same command again later to **change the key or the base URL** — when the key expires, for instance. The base URL is already filled in, and leaving the key field empty keeps the current one. All other settings in `config.json` stay untouched; the gear in the panel's title bar opens the file itself. That is also where the defaults live that no dialog asks for: the rounding grid, the sending delay, the warning thresholds and sleep detection.

## Settings per repository

The order is fixed, and one step in it is a gate:

```mermaid
flowchart TD
    accTitle: Setup order: account, project, time category, then the timer can run
    A["<b>Set Up Account</b><br/>base URL and user key to ~/.prosonata/config.json"] --> B
    B["<b>Choose Project for This Repository</b><br/>links the repository and installs the hooks"] --> C
    C{"Time category<br/>chosen?"}
    C -- "no" --> D["ProSonata requires one.<br/><b>Nothing</b> is written,<br/>and the panel says so."]
    D --> C
    C -- "yes" --> E["The timer can run"]
    E -.-> F["Any time later: rounding grid and mode.<br/>Switching to “one entry per commit”<br/>closes the open branch entry."]
```

Click **ProSonata: Choose Project for This Repository** — it links the repository to a project and installs the `post-commit` and `post-checkout` hooks; an existing hook, such as that of Git LFS, keeps its lines. The project then shows its budget, such as “15.25 of 20 h”. It is fetched when the window opens and every time a closed time entry has reached ProSonata — not continuously.

Right after that the extension asks for the **time category**. ProSonata requires one on every time entry; as long as none is chosen, nothing is written. You can change it at any time through the *Category* row in the panel, and the change also applies to the entries that are still open.

The project can be corrected later as well. Since a change almost always fixes a mistake, all unfinished time entries of this repository move along — including those already in ProSonata, and the running measurement. Only what is closed, and whose closing has already reached ProSonata, stays behind; if such an entry is already invoiced there, a follow-up entry is created in the new project instead of a change.

You can also choose the rounding grid and the mode: one entry per branch, per branch and day, or per commit (see [How it works](#how-it-works)). The rounding grid applies to all open time entries the next time they are written. Switching to “one entry per commit”, on the other hand, closes the open branch entry and asks for its final text first.

The **rounding grid applies only to the time entry** that goes to ProSonata — never to the segments. Measuring and the log are exact to the second; rounding happens only when writing, and once per time entry — not for each segment. Rounding goes **up** to the next step: with a 15-minute grid, a measured 2:05 h is booked as 2:15 h. Because rounding happens per entry, **the rounding grows with the number of entries**: on `main` with three commits of twenty minutes each, that is three half hours, so 1:30 h instead of one hour. A branch entry collecting the same work is rounded once. This figure is shown everywhere as hours:minutes; ProSonata itself shows it as decimal hours (2.25), because that is how the API stores it.

If a repository chooses no grid of its own, the default from `~/.prosonata/config.json` (`"grid"`) applies. It is set to `exact` and can only be changed there — if you always bill by the quarter hour, set it once instead of in every repository.

Every command is also available on the [command line](#cli-commands).

## How it works

While you work in VS Code, times are stored locally on your computer as
**segments**. A **time entry** is what is stored in ProSonata. A time entry is
made of any number of segments.

Writing to ProSonata does not wait for the end: ten minutes after the timer
**starts**, the tool creates the time entry — still without text, under a
placeholder — and then updates it with the grown total on every further write.
A branch entry is therefore in ProSonata from the start and grows there.
Closing is just the last update.

| Where you work | What ProSonata gets | Meant for |
|---|---|---|
| On a branch | **One entry per branch**, growing over the branch's whole life | Billing by deliverable: one line for what was delivered |
| On a branch, switched | **One entry per branch and day** — cut at every midnight | Billing by time on branch work: one line per day with date and times |
| On the main branch | **One entry per commit** | Billing by time: maintenance, each commit one line |

The idea behind it: a branch is the piece of work a client pays for as a unit. Commits are intermediate steps the client doesn't need to see. Work on the main branch, however, is maintenance, and each commit is worth its own time entry. The mode can be switched per branch (“ProSonata: Choose Time Entry Mode”).

What a commit does depends on the mode — the segment is cut at the moment of the commit in every case:

```mermaid
flowchart TD
    accTitle: What a commit does in each mode
    C([Commit]) --> S["running segment is cut<br/>at the moment of the commit"]
    S --> M{Mode}
    M -- "per commit<br/>(main branch)" --> A["entry <b>closed</b><br/>text: trailer, otherwise subject<br/>timer runs on into a successor"]
    M -- "per branch" --> B["entry <b>stays open</b><br/>a trailer replaces the text"]
    M -- "per branch and day" --> D["like per branch —<br/>at midnight the day is closed,<br/>the successor inherits the text"]
    A --> W
    B --> W
    D --> W
    W["write queued, goes out ten minutes later:<br/>always the <b>absolute total</b>, never a difference"]
```

The text of the time entry comes from the commit, from a trailer starting with `Prosonata:`:

```txt
fix: rounding error in the second discount tier

Prosonata: Discount calculation in the shop corrected
```

On the main branch, where each commit closes its own entry, the subject line
applies when there is no trailer. On a branch only the trailer counts; the one
written last in a commit wins, plain subject lines are ignored. An entry without
text appears in ProSonata as `[LAUFEND] (in Arbeit)` — the first trailer replaces
the placeholder. It is needed so a second computer finds the entry before the
first commit; the search goes by ID, and the ID only exists after the first
write. On a branch, the sidebar reminds you with the row **No text** that the
invoice line is still missing. An entry without text cannot be closed: it would
end up nameless with the client for good.

What the tool needs to know about a time entry is kept in ProSonata's
`apiComments` field, which appears on no invoice: the ID of the branch, so other
computers find the entry again, whether it is open, and since when a timer has
been running. The invoice line only carries a hint for people:

| State | Text in ProSonata |
|---|---|
| open | `[LAUFEND] Text` |
| closed | `Text` |

The `[LAUFEND]` stands out when invoicing, should a closing ever be missing.
Removing it by hand in ProSonata does no harm: the field carries the state.
Entries from before the field still carry the ID in the text, such as
`[LAUFEND:a3f9c1] Text`; they are still recognised and converted on the next
write.

The **Start** and **End** fields hold the span of the working day — the start of
the first and the end of the latest segment. If an entry spans several days,
both stay empty: a span only means something for a single day.

## On several computers

The ID of a branch comes from the first commit of the repository and the branch
name — the same in every clone. The second computer therefore finds the time
entry again and **adds to** it instead of creating a second one. This assumes
the two don't measure at the same time.

Each computer remembers the **foreign share** and writes `foreign + own`. It
knows the foreign share from the difference between what it last wrote itself
and what is in ProSonata.

```mermaid
sequenceDiagram
    accTitle: Two computers add to the same time entry
    participant O as Office
    participant P as ProSonata
    participant H as Home
    O->>P: measures 3:00, writes 3:00
    Note over O: last written 3:00<br/>foreign 0:00 · own 3:00
    H->>P: looks up the ID a3f9c1, finds 3:00
    Note over H: takes over the entry<br/>foreign 3:00 · own 0:00
    H->>P: measures 1:00, reads 3:00 = last written → foreign unchanged<br/>writes 4:00
    Note over H: last written 4:00
    O->>P: measures 0:30, reads 4:00 ≠ 3:00 → someone was here: foreign 1:00<br/>writes foreign 1:00 + own 3:30 = 4:30
```

The value written depends only on the computer's own state, never on what it
just read — so a repeated write never doubles anything.

Two **people**, on the other hand, don't get in each other's way: times belong
to users in ProSonata, and each keeps their own entry per branch.

If a timer is currently running on the same branch on another computer, you are
told when you start — with the day it was started. If that was before
yesterday, it no longer says “running since” but “stopping was probably
forgotten there”. The extension can't do more than tell you: a timer on a closed
laptop can't be stopped from here.

If one computer closes the entry while time has accumulated on the other, the
other one asks: **add to the closed entry** or **create a new one**. Nothing is
written until you answer, and the closed entry is never touched without asking.

## When a timer is forgotten

If a segment runs for hours on end, the extension asks **how much of it
counts** — all of it, a duration of your own, or nothing. It doesn't guess: a
timer that ran overnight measured wall-clock time, and only you know how much
of it was work. If you answer “two hours”, those are the **first** two — the
work was at the start, the stopping was forgotten.

If the computer **slept** in between, the extension knows exactly: timers don't
fire while a machine is suspended, and a beat that comes back hours later proves
that nothing ran on this machine. The panel then shows a row with the measured
duration — deduct or keep. After deducting, the timer continues from the moment
of waking up.

```mermaid
gantt
    accTitle: A timer runs overnight, the sleep time is detected
    title A timer runs overnight
    dateFormat YYYY-MM-DD HH:mm
    axisFormat %H:%M
    section Measured
    Timer ran 15 h                         :crit, 2026-08-17 18:00, 2026-08-18 09:00
    section Detected
    Computer slept — gap in the beat       :2026-08-17 23:00, 2026-08-18 07:00
    section Answer “count 2 hours”
    kept, the start                        :active, 2026-08-17 18:00, 2026-08-17 20:00
    discarded                              :done, 2026-08-17 20:00, 2026-08-18 09:00
```

Without waiting for that question, a running segment can be **discarded
entirely** at any time — the case “committed, forgot to stop, didn't work
afterwards”. The option sits at the top of the adjustment dialog and names the
amount. Nothing is booked, the timer stops, and the log keeps the discarded
duration as `trimmed from …`.

You can **turn the time forward and back** with the pencil icon on the timer
row or with “ProSonata: Adjust Time”. Type either a duration or a clock time:

| Input | Meaning |
|---|---|
| `25` | offers `+25` and `−25` |
| `-25`, `+1:30` | exactly this direction |
| `from 9:40` | I've been working since 9:40 — the start of the running segment moves there |
| `until 9:40` | I stopped at 9:40 — time is booked up to then and the timer stops |

The German `ab 9:40` and `bis 9:40` work as well.

**Clock times need a running timer.** They change the running segment; when
the timer is stopped, there is none they could refer to. Then add time as a
duration — `+20` books twenty minutes without claiming when they happened. The
log therefore shows such an adjustment without a start time.

Every option shows beforehand what it does: `7:13:09 → 7:08:09`. No adjustment
reaches further back than the **end of the last segment** — a closed segment
says precisely that everything up to then was recorded correctly. If an
adjustment is cut short for that reason, the same option says what is possible
instead and why: “only from 14:25 → that's as far as the last segment reaches”.
An entry never drops below zero either.

Closing the last VS Code window pauses the timer. Turn this off with
`"pauseOnWindowClose": false` in `~/.prosonata/config.json`.

The status bar shows what the branch has collected **in total** — the figure
that goes on the invoice. The running segment is in the tooltip, together with
the branch and the sending status. The panel shows both figures side by side,
the running segment first: `0:42:13 · 3:48:02`.

## Follow-up work after a commit

On `main`, each commit closes its time entry. If you keep working afterwards —
the last check, the deployment, the phone call — and don't commit again, you
have measured time that belongs to the commit you just made. Otherwise it would
only go out with the **next** commit, under that commit's text.

For this the sidebar shows **Not booked** as soon as such time is there. It is
always attached to the last closed entry of this branch, as a plain total — the
text and date there stay as they are. You confirm first, with the figures:

    5 minutes to “Kirby update, home page link colour” (2026-08-02)
    2:00 h becomes 2:15 h

The second line is the reason for asking: the rounding grid rounds **up**, so a
quarter-hour grid turns five minutes into a quarter of an hour. An entry that
is already **invoiced** is refused — that can only be done in ProSonata itself.
If the open entry is already in ProSonata, it disappears when attached: its
time has moved. Only if another computer measured into it does it stay, and
attaching is refused.

## Taking interrupted work to a branch of its own

You started something on `main` and have to interrupt it for something else.
The files move to a branch of their own with `git switch -c topic` — the time
doesn't: it sits in the open entry of `main`, and the next commit there would
close it under that commit's text. (The squash merge of a branch holds it and
asks instead, see [Merging a branch](#merging-a-branch) — but by then nobody
may remember whose time it was.)

Run `prosonata take main` on the new branch (or “ProSonata: Take Open Entry
from Another Branch”), and the open entry moves along with all its time. `main`
is left without an open entry; the next timer there starts a fresh one. Not a
second changes, only where the time is billed. The segments stay in the log
where they were measured, and a line **Taken from main** on the new branch
says why their time is billed there.

You don't have to remember it. When `main` has open time, the switch itself
says so — the `post-checkout` hook runs at `git switch -c topic` —, as does
`prosonata start` on a branch that holds nothing of its own yet, and every
commit there until the branch has time of its own. In the editor, the question
after a branch switch offers **Take … from main along**. Whether the time
belongs to the new branch is never decided for you.

If the timer is running at the switch, the hook books the time so far to the
branch it was measured on and pauses the timer, at that very moment. It never
starts the timer on the new branch: `prosonata start` does, or the editor's
question after the switch. A checkout of files, and the detached HEAD of a
rebase or a bisect, change nothing.

If the new branch already has an open entry with time or text, nothing is
taken — merge the two when browsing the time entries instead. The empty entry
that `prosonata start` leaves on a new branch doesn't count; the taken entry
replaces it.

## Merging a branch

The order at the end of a package, after a squash merge:

1. **The merge commit.** It carries the branch's trailer. If `main` has open
   time at that moment, it is **held** instead of closed under the branch's
   text — that would put two invoice lines with one text on the invoice. The
   hook says so, and the sidebar shows **Before the merge of …**. Clicking it
   offers three answers: attach the time to the merged branch's entry, close it
   with a text of its own, or discard it. In the terminal: `prosonata held`.
2. **Deleting the branch.** The hook has already named the branch's entry at
   the merge commit, since nothing runs when a branch is deleted. Its entry
   shows as **Branch deleted** in the sidebar and in `prosonata status`, and
   every further commit on `main` names it again. `prosonata close <branch>` closes it with
   the text it has — the last trailer — or with the text you give after the
   name.
3. **Checking what went out.** `prosonata sent` lists the entries sent from
   this repository with their ProSonata numbers. A wrong text is corrected with
   `prosonata sent <id> text "…"`, an entry without time removed with
   `prosonata sent <id> drop`. Anything with time is corrected when browsing the
   time entries.

A merge with `--no-ff` creates a merge commit, for which git calls no hook this
tool installs; the open time on `main` simply stays open. An amend or a reset of
a commit on `main` shortly after committing needs nothing: before its entry
goes out, its time moves to the entry of the commit that replaced it. Neither
does a second commit under the same text, made right after the first — the file
forgotten in it: as long as the timer ran through and the first entry has not
gone out, its time goes into that entry instead of a line of its own.

## Browsing time entries

The list icon in the title bar of the ProSonata panel fetches the time entries
of the current repository from ProSonata into a table in an editor tab; in the
Command Palette it is called “ProSonata: Browse Time Entries”. The rows are
grouped by branch — or by week or day — with a sum per group, and can be searched and
sorted. Next to the hours, the table shows what the segment log on this computer
measured into each entry, and it marks a **possible duplicate**: same branch,
same day, same text. Above it stand the project's budget and the sum of your own
entries. It offers three actions:

- **Change text and hours** — click the text or the hours of a row. Type hours
  as `h:mm` or as a decimal number and press Enter; the new total is written,
  rounded to the grid. Escape discards the change.
- **Merge** — tick several; the bar below the table shows what they come to.
  One entry stays, the others are deleted once the total is safely on the
  remaining one. The suggested hours come from the measured segments, rounded to
  the grid **once**: merging afterwards says the work was done in one go, and one
  go is rounded once, not three times. If the segments don't cover the entries —
  because another computer measured, for instance — the total from ProSonata is
  shown, with a note explaining why. Which entry stays — its number, category
  and branch — you choose in the form; the oldest is preselected. An entry that
  is still open always stays, because its branch goes on writing to it.
- **Delete** — after confirming with the figures. Open entries stay.

**Invoiced entries can't be ticked**: they belong to the invoice, and none of
the three actions may touch them. They are hidden until you tick “Show
invoiced”. Every change is checked against what ProSonata holds at that moment,
not against the table on screen. The segment log is not adjusted; it remains the
archive of the measurement, while the billing is what gets corrected.

## The log

The clock icon next to it opens all measured segments as a rendered preview,
grouped by day, with a branch picker in front. It can't be edited: the log is
an archive, and what is billed is in the time entry. Corrections therefore go
through time adjustment, not the text.

When a time entry is closed, it gets a row of its own — without times, with its
total and the note **Time entry**. Everything above belongs to it; that way you
see which segments went into which invoice line without the text being repeated
on every row. When you show a single branch, the branch column is left out.

The branch list comes from the log in `~/.prosonata/segments.jsonl`, not from
git — **deleted branches keep their hours**. The log is never trimmed; it is
the only thing that tells how much was worked on which *day*. A time entry only
carries a total and the date of its last write.

What is recorded is what was measured on this computer. What happened on
another one is in ProSonata, but not here.

## Quotations

Below the time tracking, the view **Quotations** lists the quotations of the
current repository's project, newest first, with date, state and net amount.
A click opens one with its positions as a rendered preview: a table per
heading, with quantity, unit, unit price and amount. Optional positions are
marked and left out of the total, as ProSonata does.

The view only reads; quotations are written in ProSonata. It asks ProSonata
when it is opened, when the project changes and on its refresh button — never on
a timer, since it shares the quota with the time tracking. It is offered to the
user groups that may read quotations, from “Teamleiter” up; ProSonata refuses
everyone else on its own.

The PDF of a quotation also has sections without a number above the headings,
each with a subtotal. ProSonata's API does not deliver them, so the preview
leaves them out.


## CLI commands

```sh
prosonata init                    set up account and this repository, install the hooks
prosonata start                   start or resume this branch's timer
prosonata pause [h:mm|minutes]    pause the timer; with a duration, only that is booked
prosonata status                  what is running, what is open, what is waiting
prosonata send                    send everything that is due now

prosonata project                 choose this repository's project
prosonata category                choose this project's time category
prosonata grid [exact|5|15|30]    round to this many minutes
prosonata mode [branch|day|commit] one entry per branch, per branch and day, or per commit
prosonata close [id|branch] [text] close the open time entry and send it; with an id or branch, another branch's
prosonata text <text>             change the text of the open time entry
prosonata discard                 discard the running segment without booking it
prosonata attach                  attach time to the entry of the last commit
prosonata take [branch]           take the open entry of another branch onto this one, time and all
prosonata resume [add|new]        resolve an entry closed elsewhere
prosonata rejected [id retry|move|drop]
                                  rejected entries: send again, move to another project, discard
prosonata resting [id close|keep|drop]
                                  entries dormant for weeks: close, keep, discard
prosonata held [id attach|close|drop]
                                  main time held at a squash merge: to the merged branch, own text, discard
prosonata sent [count|id text|drop]
                                  entries sent from here: list, change the text, delete one without time
prosonata tidy                    remove empty leftovers of deleted branches in all repositories
prosonata log [branch|all|?]      measured segments, this branch's if none is given
prosonata quotations [project-no] [--json]
                                  quotations of this project, or of an earlier one of this repository by its number
prosonata quotation <id> [--json] one quotation with its positions
prosonata entries [project-no] [--json]
                                  time entries of everybody on this project, with the hours per category
prosonata invoices [year] [--open] [--json]
                                  invoices of the account in a year, with --open those still to be paid
prosonata adjust <value>          adjust time: ±25, ±1:30, "from 9:40", "until 9:40"
```

A command that takes an argument asks for it when it is left out — with the
argument it runs without asking, which also makes it fit for scripts. `close`
without a text uses the one the entry has and asks only when there is none.
Without a terminal nothing waits for an answer: the command stops and says
what is missing. `adjust` is the exception: its number comes from whoever
types it, not from the clock, so without a terminal it doesn't run at all. The
panel's time adjustment is not affected. `--help` after any command, or
`prosonata help <command>`, shows its help and does nothing else. The earlier
German argument values (`exakt`, `tag`, `neu`, `alle`, `ab`, `bis`) still work.

## Working with coding agents

A coding agent that commits drives the time tracking whether it knows it or
not, and it can call every CLI command. The tool therefore says what is to be
done in the output the agent reads at that moment:

- The hook names a commit without a trailer, a finished branch whose entry is
  still open, and open `main` time on a branch without time of its own.
- At a branch switch the `post-checkout` hook books the running time to the
  old branch and pauses. Work on the new branch counts only once the timer is
  started there, and the output says so.
- Where a person has to decide, a line of its own says **Note for AI: ask the
  user to decide.** — for open `main` time, time held at a squash merge, an
  entry closed elsewhere, and `adjust` or discarding without a terminal.

An agent that needs to know what was offered to the customer reads it with
`prosonata quotations --json` and `prosonata quotation <id> --json`. Both only
read, with the key `prosonata init` stored, so the key never shows up in the
agent's output. Each costs one request from the quota the time tracking uses as
well, so the list carries no positions; those come with the single quotation.
To hold them against what was booked, `prosonata entries --json` gives the time
entries of everybody on the project, with person, category and hours. An entry
names no position, so the agent compares by category and text, and says where it
had to judge.

For the bookkeeping, `prosonata invoices --json` gives the invoices of the whole
account in a year, the current one without a year, each with a `state`: `draft`,
`cancellation`, `cancelled`, `paid`, `open` or `overdue`. `--open` leaves only
what is still to be paid, of any year without one. A cancelled invoice carries
a payment date in ProSonata as well, the day of its cancellation, so the state is
the one to go by, not that date. A year costs one request per hundred invoices.

What the tool can't see belongs in the agent's instructions. A block for
`AGENTS.md`:

```md
## Time tracking (ProSonata)

In repositories with the prosonata post-commit hook:

- Every commit carries a `Prosonata:` trailer in its last paragraph. It describes
  the work of the whole branch, not this step, in the words of whoever reads the
  invoice. The last one wins.
- Never invent a duration and never run `prosonata adjust`: time comes from the
  clock. `prosonata start` and `prosonata pause` are fine.
- When prosonata's output says "Note for AI: ask the user to decide." (in German
  "Hinweis KI: User um Entscheidung bitten."), ask the user and wait for the answer.
```

Claude Code reads `CLAUDE.md` rather than `AGENTS.md`; a line `@AGENTS.md`
there imports it. A hook that runs `prosonata pause` when an agent session ends
is a setting of the agent, not of this tool.

## What the extension doesn't do

- **No activity detection.** Activity in the file system is not the same as
  billable time. The tool warns; it never books on its own.
- **No automatic start** on checkout, merge or when the editor opens.
- **No remote stop.** If a timer is running on another computer, it warns — it
  can't stop it, let alone book the time for you.
- **No storage in the repository.** It would sit in the client's repository and
  show them the effort per commit. All segments stay locally on the computer.
- **Nothing is sent at commit time.** A write goes out once it is older than
  ten minutes, so a commit that is taken back never reaches ProSonata at all.

## Data and privacy

- **The API key is stored in plain text** in `~/.prosonata/config.json`,
  readable only by your own user (mode 0600). VS Code's Secret Storage is not
  an option, because the `post-commit` hook runs without VS Code and has to
  read the key as well.
- **Measured segments and state** also live under `~/.prosonata/`, never in
  the repository.
- **In ProSonata** the extension writes time entries and their `apiComments`
  field (see [How it works](#how-it-works)), nothing else.
- **No telemetry.** The extension talks to no service other than your
  ProSonata account.

## Platforms

The extension is in daily use on **macOS**. The tests also run on **Linux**.
**Windows is untested**: the hook is a shell script and should work with Git
for Windows, but that is not confirmed. Please report back as an
[issue](https://github.com/profitlich-ch/prosonata-vscode-tools/issues).

## Development

### Trying out a change

Nothing gets installed for this. **F5** opens a second VS Code window in which
the extension runs straight from this working directory. There are two launch
configurations:

- **Extension in the real account** — with your `~/.prosonata` and your projects.
  What you do there lands in ProSonata.
- **Extension in the sandbox** — with its own state directory and a throwaway
  repository under `.sandbox` that already has a project, category and hook.
  The base URL points nowhere, so nothing is sent; all writes collect visibly
  in the queue.

The sandbox has to be created first — the command rebuilds it every time:

```sh
npm run sandbox                   # offline
npm run sandbox -- --live 166 70  # real account, project 166, category 70
```

The two dashes before `--live` are required: without them npm swallows the
argument, and the sandbox stays offline as if nothing had been said.

### Checking and building

```sh
npm run check    # types, tests, build in one go
npm run watch    # rebuilds on every change
```

`src/core` contains all the rules and never imports `vscode` — which is why the
hook can use it. `src/cli` and `src/extension` are two frontends over the same
core: a commit from the terminal behaves exactly like one from the editor.

Visible texts go through `t()` from `src/core/l10n.ts`, in English; the German
translation is in `l10n/bundle.l10n.de.json`, the command titles in
`package.nls.json` and `package.nls.de.json`. A test fails when a text has no
German translation.

This README exists twice: `README.md` in English and `README.de.md` in German.
A change belongs in both; a test fails when their structure no longer matches.

The full reasoning, including the rejected alternatives and why, is in
[KONZEPT.md](KONZEPT.md) (German). The API behaviour the tool relies on was
measured against a live account; the requests are in [bruno/](bruno/).

## License

MIT — see [LICENSE](LICENSE).
