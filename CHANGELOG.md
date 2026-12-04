# Changelog

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Entries up to 0.25.0
are in German.

## [Unreleased]

## [2.5.0] — 2026-12-04

### Added

- **`prosonata invoices [year] [--open] [--json]` reads the invoices of the
  account** — of a year, the current one without one, or with `--open` what is
  still to be paid. Each comes with its state: draft, cancellation, cancelled,
  paid, open or overdue, and the list ends with net and outstanding totals per
  currency. Read only, like quotations, and from the user group «Teamleiter» up.

## [2.4.1] — 2026-11-24

### Fixed

- **A button in the time-entry table no longer does nothing without a word.**
  A call to ProSonata that never answered kept the table busy for good; after
  the tab had been hidden and shown again, its buttons looked ready but every
  click was dropped — merging two entries simply did not happen. Calls now give
  up after 30 seconds with a message, a click while the table is still waiting
  says so, and a table shown again knows it is waiting. Creating an entry keeps
  waiting as long as it takes: aborted, it may still have been made in
  ProSonata, and the next try would create it a second time.

## [2.4.0] — 2026-11-24

### Changed

- **A follow-up commit on the main branch joins the entry before.** A second
  commit under the same text — the file forgotten in the first — used to close
  an invoice line of its own beside it, with the same text and a minute on it.
  Its time now goes into the earlier entry, as long as the timer ran through
  between the two and that entry has not gone out yet; the hook says so. After
  a pause, under another text, or once the entry is sent, it stays a line of its
  own.

## [2.3.0] — 2026-11-24

### Added

- **Read the quotations of a project.** `prosonata quotations` lists those of
  this repository's project — or of one it was linked to before, by its number —
  with date, state and net amount; `prosonata quotation <id>` shows one with its
  positions. Both only read, and `--json` prints them for a coding agent.
- **The view “Quotations”** below the time tracking lists the quotations of the
  project; a click opens one with its positions in the markdown preview. It is
  offered from the user group “Teamleiter” up.
- **`prosonata entries`** lists the time entries of everybody on the project,
  with the hours per category — for holding a quotation against what was booked.

### Changed

- **The panel is called “Time Tracking”**, without “ProSonata” in front: the
  side bar names ProSonata already, and “Quotations” stands beside it now.

## [2.2.0] — 2026-11-17

### Added

- **Group time entries by day.** The table offers “Day” between “Week” and
  “nothing”, with a sum per day.

### Changed

- **The help names the entry reference `id`** instead of `no`, which read as
  the word “no”: `prosonata close [id|branch]`, `prosonata resting <id> …` and
  the like.

### Fixed

- **`prosonata close` refuses a reference it cannot find.** An unknown id, or
  a ProSonata number such as `2950`, used to become the text of this branch's
  entry, which was then closed and sent. It now says where to look instead:
  `prosonata status` for open entries, `prosonata sent` for those already in
  ProSonata.

## [2.1.0] — 2026-11-16

### Added

- **Possible duplicates are marked** in “Browse Time Entries”: two entries of
  the same branch, day and text.
- **Choose which entry stays when merging.** The form lists the merged entries
  with the oldest preselected; the one that stays keeps its number, category
  and branch.

### Changed

- **More Marketplace keywords**, in English and German, so the extension turns
  up in searches for time tracking, timesheets and billing, not only for
  ProSonata.
- **“Browse Time Entries” is a table in an editor tab** instead of a list in
  the Command Palette. It groups the entries by branch or week with a sum per
  group, searches and sorts them, and shows what the segment log measured into
  each entry. Text and hours are changed right in the row. Ticked entries show
  their sum and what merging them would come to — rounded per entry against
  rounded once — before anything is written.
- **Invoiced entries can't be ticked any more.** They used to show up with a
  checkbox although none of the actions may touch them; now they are hidden
  until “Show invoiced” is ticked, and then stand greyed out without one.

### Fixed

- **Merging no longer books the hours of an open entry twice.** A merge kept
  the oldest entry, so an open one among them was usually deleted — and the
  next write of its branch created it again with all its hours, while the
  merged entry held them already. An open entry now always stays, two open
  entries are not merged, and its text survives the next write. Deleting leaves
  open entries standing for the same reason.

## [2.0.0] — 2026-11-10

### Breaking Changes

- **`prosonata adjust` needs a terminal.** It is the one command whose number
  comes from whoever types it rather than from the clock, and without a running
  timer nothing limits it. Started without a terminal — by a coding agent, or a
  script nobody sits at — it now stops with exit code 2 and says that a person
  decides. The panel's time adjustment is not affected. Migration: run it from a
  terminal, or adjust in the panel.

### Added

- **Hints in the hook's output** for what is still to be done: a commit without
  a `Prosonata:` trailer — on `main` with the subject that would become the
  invoice text, on a branch whose entry has no text yet —, a finished branch
  whose entry is still open, named at the squash merge and at every later
  commit on `main`, and open `main` time on a branch without time of its own.
- **"Note for AI: ask the user to decide."** on a line of its own wherever a
  person has to decide: open `main` time on a new branch, time held at a squash
  merge, an entry closed elsewhere, `adjust` and discarding without a terminal.
  A coding agent reads the output of the command it runs; a rule in its
  instructions it may have forgotten.
- **Open `main` time is asked about** when `prosonata start` runs on a branch
  that holds nothing of its own yet, and at every commit there until it does.
  In the editor, the questions after a branch switch offer **Take … from main
  along**.
- **A `post-checkout` hook** cuts the running segment at the moment of a
  branch switch, books it to the branch it was measured on and pauses the
  timer — without a VS Code window as well. It never starts the timer on the
  new branch, and asks about open `main` time with the note for AI. Until now
  a switch in the terminal surfaced only at the next commit, and all the time
  since the start went to the old branch, including the work already done on
  the new one. File checkouts and the detached HEAD of a rebase or bisect are
  left alone. `prosonata init` installs the hook, the extension adds it to
  repositories set up earlier when it starts, and an existing
  `post-checkout`, such as that of Git LFS, keeps its lines. With a window
  open the editor still asks whether to count on, without cutting twice.
- **A README section on coding agents**, with a block for `AGENTS.md`.
- **The CLI checks the Node version** before it does anything. On a Node
  older than 18, which lacks the global `fetch`, it says so and names the
  binary, instead of failing at the first request — in the Git hook, where
  such a failure went unnoticed, possibly after state was already written.
- **A badge on the ProSonata icon** in the activity bar counts the questions
  waiting in the panel: an entry closed elsewhere, rejected by ProSonata, held
  at a merge or dormant for days, and time the machine slept through. Nothing
  is written for these until someone answers, and until now they showed only
  while the panel was open. Running timers are not counted; they stay in the
  status bar.
- **The README in German**, as `README.de.md`, linked from the top of the
  English one. A test keeps the two in step.

### Changed

- **Node.js 22 is the minimum** for the `prosonata` CLI and the Git hook,
  up from 20, which no longer receives security updates. Nothing in the code
  needs 22 yet; Node 20 is simply no longer tested.

## [1.0.1] — 2026-11-04

### Changed

- **The official ProSonata logo** replaces the previous icon in the
  Marketplace, the extension list, the activity bar and the view, used with
  ProSonata's permission.

## [1.0.0] — 2026-11-03

### Changed

- **Available in the VS Code Marketplace and on Open VSX.** Updates now arrive
  by themselves. A copy installed by hand is taken over by the Marketplace,
  because the id `profitlich.prosonata-vscode-tools` stays the same.
- **The activity bar shows “ProSonata”** instead of “:Profitlich”.
- **README:** New sections “Data and privacy” and “Platforms”. In the
  Marketplace the diagrams appear as images, because it does not render
  Mermaid.

## [0.28.0] — 2026-11-03

### Added

- **`--help` and `-h` after any command show that command's help**, and so does
  `prosonata help <command>`. Nothing else happens.
- **`prosonata close <branch>`** closes the entry of a merged or deleted branch
  by its name; `status` suggests it that way. Until now it took the
  eight-character number, which nobody knows right after a merge.
- **Open time on `main` is held at a squash merge instead of closed under the
  branch's text.** The merge commit carries the branch's trailer; until now it
  closed whatever was open on `main` with it, and two invoice lines read the
  same. The time now waits for an answer: attach it to the merged branch's
  entry, close it with a text of its own, or discard it. The hook says so; the
  panel shows *Before the merge of …*, and in the terminal `prosonata status`
  lists it and `prosonata held` takes the answer. Discarding needs a person —
  on a terminal or in the editor.
- **`prosonata sent [count]`** lists the entries sent from this working
  directory as ProSonata holds them now — number, date, hours, text, invoiced.
  `prosonata sent <no> text "…"` changes the text, `prosonata sent <no> drop`
  deletes an entry without time. One with time is deleted only in the editor,
  under “Browse Time Entries”; hours are changed only there.

### Changed

- **`close` and `resting … close` without a text keep the text the entry has**
  instead of asking for it. They ask only when there is none, and without a
  terminal — an agent — they stop with a message instead of waiting for an
  answer.

### Fixed

- **`prosonata close --help` no longer closes and sends the open entry.** It
  took `--help` for the invoice text. A text that begins with a dash is now
  refused by `close`, `text` and `resting … close`: an invoice line never starts
  with one, a mistyped option almost always does.
- **An amend or a reset on `main` no longer leaves two invoice lines.** The
  entry of a commit that was rolled back before it went out gives its time to
  the entry that replaced it, so ProSonata gets one line with the amended text.
  Checked right before every send, the hook's included.
- **A new entry on `main` no longer takes over the open line of another.**
  Every entry there shares one key, and the sync when a window opens adopted
  any open line under it — within ten minutes of a commit on `main` that was
  the line of the entry just closed, its closing write not yet out. A line a
  local entry already holds is never adopted.
- **`prosonata close` no longer sends an entry without time.** An invoice line of
  0:00 h is never wanted; on `main` an empty open entry is simply what the last
  commit left behind.

## [0.27.0] — 2026-10-29

### Added

- **`prosonata take [branch]`** and “ProSonata: Take Open Entry from Another
  Branch” move the open entry of another branch onto the current one, time and
  all. Meant for work begun on `main` that moved to a branch of its own: until
  now its time stayed in the open `main` entry, and the next commit on `main` —
  even the squash merge of another branch — closed it under its own text. The
  segments stay where they were measured; a line *Taken from …* in the log
  explains the move.

### Fixed

- **A branch switch noticed after the fact now leaves its segment in the log.**
  The time was booked into the entry, but `segments.jsonl` had no line for it,
  so entries could hold hours no segment accounted for.
- **`LANG=C.UTF-8` no longer means English.** Like `C` and `POSIX` it names no
  language, so the CLI and the hook fall back to the one VS Code last used.

## [0.26.0] — 2026-10-29

### Added

- **English interface with German translation.** Commands, panel, dialogs,
  CLI and hook messages and the segment log are English by default and German
  wherever VS Code is set to German. The CLI and the hook follow `LC_ALL`,
  `LC_MESSAGES` or `LANG`, otherwise the language VS Code last used, which the
  extension records in `~/.prosonata/config.json`.
- **English CLI argument values**: `grid exact`, `mode day`, `resume new`,
  `log all`, `adjust "from 9:40"` / `"until 9:40"`. The German values still work.

### Changed

- **README and changelog are in English** from this version on.
- **Journal notes are stored as an English template with their values**
  (`message`, `args`), so a view can translate them. Earlier notes stay as
  they are.
- What goes into ProSonata is unchanged: open entries are still marked
  `[LAUFEND]`, entries without text are still called `(in Arbeit)`.

## [0.25.0] — 2026-10-27

### Hinzugefügt

- **Leere Reste werden in allen Repositories aufgeräumt**, nicht nur im
  offenen: stündlich durch die Extension, auf Abruf mit `prosonata tidy`.
  Angefasst wird nur ein Pfad, der noch ein Repository ist — ein fehlender kann
  ein nicht eingehängtes Laufwerk sein.

## [0.24.0] — 2026-10-27

### Geändert

- **Wiederholte Fehler landen einmal im Journal.** Ein Key, der nicht mehr
  gilt, oder ein Fehler ohne HTTP-Status wurde bisher bei jedem Versuch notiert,
  also alle 30 Sekunden. Jetzt steht er einmal je Eintrag da, mit Aufruf und
  Status, und erst nach einem erfolgreichen Versand wieder.

## [0.23.0] — 2026-10-27

### Hinzugefügt

- **Ruhende Einträge werden erkannt.** Ein offener Eintrag, in den seit 14
  Tagen keine Zeit mehr ging, erscheint im Panel als «Ruht seit N Tagen» und in
  `prosonata status` — aus jedem Repository, nicht nur dem offenen. Zur Wahl
  stehen Abschliessen, Behalten (erst nach weiteren 14 Tagen ohne Zeit wieder
  fragen) und Verwerfen (nur lokal); im Terminal mit
  `prosonata resting <Nr> close|keep|drop`. Die Frist lässt sich mit
  `restingDays` in `~/.prosonata/config.json` ändern. Damit ist das vierte
  Abschlusssignal aus dem Konzept gebaut.

  Einträge aus der Zeit vor dieser Version zählen ab dem ersten Blick.

## [0.22.0] — 2026-10-27

### Hinzugefügt

- **Gelöschte und gemergte Branches werden für jeden offenen Eintrag des
  Repositories erkannt**, nicht nur für den Branch, auf dem man steht. Nach
  einem Squash-Merge und dem Löschen des Branches steht man auf dem
  Hauptbranch, und der Eintrag des gelöschten Branches blieb bisher unbemerkt
  offen. Das Panel schlägt den Abschluss jetzt mit einer Zeile «Branch gelöscht
  · …» vor, `prosonata status` ebenso; abgeschlossen wird per Klick oder mit
  `prosonata close <Nr> [Text]`.

### Geändert

- **Ein Projektwechsel fragt, ob unfertige Einträge mitgehen.** Bisher wanderten
  sie ungefragt ins neue Projekt, auch wenn der Wechsel neue Arbeit begann und
  kein Irrtum war. «Mitnehmen» tut, was bisher geschah; «Dort lassen» lässt die
  Einträge auf ihrem Projekt. Wegklicken bricht den Wechsel ab.
- **Ein eben angelegter Branch gilt nicht mehr als gemergt.** Sein Tip ist ein
  Vorfahr des Hauptbranches, bevor auf ihm etwas geschehen ist; das Signal
  verlangt jetzt, dass er sich seit seiner Anlage bewegt hat.
- **Der Abschluss eines Eintrags auf einem gelöschten Branch nimmt dessen
  pausierten Timer mit**, statt ihn an einen Folgeeintrag zu übergeben, der nie
  wieder gestartet werden kann. Solche leeren Reste aus früheren Abschlüssen
  räumt die Extension weg.

## [0.21.0] — 2026-10-27

### Hinzugefügt

- **Abgelehnte Einträge werden angehalten statt endlos wiederholt.** Lehnt
  ProSonata einen Eintrag ab (ein 4xx ausser 401, 403 und 429), sendet das
  Werkzeug ihn nicht mehr alle 30 Sekunden erneut, sondern hält ihn an und
  zeigt ihn — im Panel und in `prosonata status`, aus jedem Repository. Es misst
  weiter; nur der Versand ruht. Drei Handlungen stehen zur Wahl, im Panel per
  Klick auf die Zeile, im Terminal mit `prosonata rejected <Nr> retry|move|drop`:
  erneut versuchen, auf ein anderes Projekt verschieben, verwerfen. Verwerfen
  wirkt nur lokal; in ProSonata wird nichts gelöscht.
- **Ein gelöschtes oder geschlossenes Projekt wird erkannt.** Nach einer
  Ablehnung sieht das Werkzeug einmal nach, was aus dem Projekt geworden ist,
  und sagt es: «Projekt COR-26021 gibt es in ProSonata nicht mehr». Beim
  Verschieben geht dann alles Unfertige auf diesem Projekt mit, das Repository
  bucht künftig auf das neue, und ein gelöschtes Projekt verschwindet aus seiner
  Git-Config.

  Anlass: Am 26. Oktober 2026 wurden drei Einträge einen Tag lang abgelehnt,
  weil ihr Projekt doppelt angelegt und das jüngere gelöscht worden war.
  Sichtbar war nur ein Zähler, der nicht sank.

### Geändert

- **Die Journal-Notiz zu einer Ablehnung nennt Aufruf und Status**, nach dem
  Muster `POST /projecttimes → <Status>: Database insert data conflict. (Projekt
  gelöscht)`, und entsteht einmal statt bei jedem Versuch.

## [0.20.0] — 2026-09-30

### Geändert

- **Die Rechnungszeile trägt keine Kennung mehr.** Branch-Kennung, Zustand und
  Startzeit eines laufenden Timers stehen jetzt in ProSonatas Feld
  `apiComments`, das auf keiner Rechnung erscheint. Im Text bleibt nur
  `[LAUFEND] Text`, solange ein Eintrag offen ist, und danach der blanke Text.
  Aus `[LAUFEND:a3f9c1][260930-08:12] Buchungsmodul` wird
  `[LAUFEND] Buchungsmodul`, aus `[a3f9c1] Buchungsmodul` wird `Buchungsmodul`.

  Wer das `[LAUFEND]` in ProSonata von Hand entfernt, schliesst den Eintrag
  damit nicht mehr ab; den Zustand trägt das Feld. Einträge mit der alten
  Markierung werden weiter erkannt und beim nächsten Schreiben umgestellt.

  **Auf allen Rechnern gleichzeitig installieren.** Eine ältere Fassung hält
  einen Eintrag ohne Kennung im Text für anderswo abgeschlossen und parkt die
  laufende Zeit.

## [0.19.0] — 2026-09-11

### Behoben

- **Die Frage nach der Schlafzeit blieb in den anderen Fenstern stehen.** Jedes
  VS-Code-Fenster hat einen eigenen Takt und bemerkt dieselbe Schlafphase
  selbst; beantwortet wurde sie aber nur dort, wo man antwortete. Nach einem
  «Behalten» blieb die Zeile sogar dauerhaft, weil das sonst nichts ändert,
  woran ein anderes Fenster es erkennen könnte. Die Antwort steht jetzt im
  Zustand, und alle Fenster übernehmen sie.

  Doppelt abgezogen wurde nie — eine bereits verrechnete Lücke wurde
  übersprungen. Die Meldung behauptete es allerdings trotzdem; sie nennt jetzt,
  was tatsächlich abgezogen wurde, und sagt es, wenn nichts mehr übrig war.

### Geändert

- **Dokumentiert, warum ein Merge an der Zeiterfassung vorbeigeht.** Git ruft
  für einen Merge-Commit `post-merge` auf, nicht `post-commit`, und das Werkzeug
  installiert nur den zweiten. Der Entwurf für die Abhilfe steht in
  `docs/post-merge.md`, samt der Messung, welcher Hook bei welcher Merge-Art
  feuert, und den drei Fällen, in denen er nichts tun darf.

## [0.18.1] — 2026-09-10

### Behoben

- **Ein Klick auf die Zeile eines offenen Eintrags traf den falschen Eintrag.**
  Die Zeile gibt die Kennung ihres Eintrags mit, aber der Wrapper, der Sitzung
  und Kontext einsetzt, nahm keine Argumente an und liess sie fallen. Der Befehl
  fiel damit auf «der Eintrag des aktuellen Branches» zurück: Wer die Zeile
  eines Eintrags auf einem anderen Branch anklickte, schloss den eigenen — und
  vergab dessen Text an den falschen.

  Der gemeinte Eintrag war dadurch überhaupt nicht erreichbar. Ist jener Branch
  nach dem Merge gelöscht, war diese Zeile der einzige Zugang, und es gab keinen
  zweiten Weg, ihn abzuschliessen.

## [0.18.0] — 2026-09-09

### Hinzugefügt

- **Taucht ein Branch zum ersten Mal auf, fragt die Erweiterung, ob der Timer
  laufen soll.** Nur dann: kein laufender Timer, kein Zeiteintrag und keine
  Segmentzeile für diesen Branch, nicht auf dem Hauptbranch. Damit kommt die
  Frage höchstens einmal je Branch, denn ein gemessener Branch ist nicht mehr
  neu. Abschaltbar über `askOnNewBranch` in `~/.prosonata/config.json`.

  Gestartet wird weiterhin nichts von selbst. Das Werkzeug bemerkt den
  Zeitpunkt und legt ihn vor, angefangen wird er durch eine Antwort.

## [0.17.2] — 2026-09-09

### Behoben

- **In Repositories mit `core.hooksPath` lief der Hook nie.** Wer eigene Hooks
  mitliefert, verschiebt damit das ganze Verzeichnis; unser `post-commit` lag in
  `.git/hooks` und wurde von Git nie aufgerufen. Sechs Commits an einem Tag
  buchten dadurch nichts, und weil die Reparaturprüfung am selben falschen Ort
  nachsah, galt der Hook durchgehend als gesund. Gefragt wird jetzt Git selbst.

  Weil ein solches Verzeichnis im Arbeitsverzeichnis liegt, also im Repository
  des Kunden, gelten dort zwei Regeln: Einen Hook, den das Projekt mitliefert,
  fasst das Werkzeug nicht an, sondern bricht ab und sagt es. Und die eigene
  Datei wird über `.git/info/exclude` von Commits ausgenommen — lokal, ohne die
  verfolgte `.gitignore` anzufassen.

## [0.17.1] — 2026-09-06

### Behoben

- **Das Zusammenlegen rechnete aus einem Bruchteil hoch.** Zwei Einträge mit
  zusammen 13:34 wurden mit 0:01 vorgeschlagen, weil das Segmentprotokoll nur
  22 Sekunden davon kannte. Die Regel von gestern verlangte nur, dass das
  Protokoll den Eintrag überhaupt kennt — jetzt muss die gemessene Summe die
  gebuchte auch erklären können. Trennen darf die beiden nur die Rundung, und
  die macht höchstens einen Rasterschritt je Eintrag aus. Reicht es nicht, wird
  die Summe aus ProSonata vorgeschlagen, wie bei Zeit von einem anderen Rechner.

  Betroffen war jeder Eintrag vom 4. und 5. September: An diesen Tagen hat ein
  Fehler das Protokoll in Dreissig-Sekunden-Schnipsel zerlegt (behoben in
  0.14.0). Die Zeiten in ProSonata stimmen, das Protokoll ist für jene Tage
  nicht wiederherstellbar.
- **Misst das Protokoll mehr, als ProSonata hält, wird ebenfalls nicht
  zurückgerechnet.** Dann hat jemand den Eintrag dort von Hand verkleinert, und
  eine Rückrechnung machte diese Korrektur still rückgängig und erhöhte die
  Rechnung.

## [0.17.0] — 2026-09-06

### Geändert

- **Beim Zusammenlegen steht die Summe schon im ersten Dialog**, in dessen
  Titelzeile. Bisher kam sie erst im zweiten, bei den Stunden — entschieden wird
  aber im ersten, und auf die Rechnung geht die Zahl, nicht der Text. Wo die
  Summe aus ProSonata addiert wird, weil das Protokoll nicht alle Einträge
  kennt, nennt der Hinweis sie jetzt ebenfalls.

## [0.16.0] — 2026-09-06

### Behoben

- **Das Zusammenlegen schlug 0:00 Stunden vor, obwohl die Einträge Zeit
  trugen.** Wer bestätigt hätte, hätte 0,00 h geschrieben und die übrigen
  Einträge gelöscht — die Zeit wäre weg gewesen, auf einer Rechnungsposition,
  ohne Meldung. Ursache war die Zeile, mit der das Protokoll einen Eintrag
  abschliesst: Sie trägt absichtlich null Sekunden, weil ihre Zeit schon in den
  Zeilen darüber steht. Beim Nachrechnen galt sie trotzdem als Messung, und
  damit sah «nicht gemessen» aus wie «null gemessen». Genau diese Verwechslung
  schliesst der Kommentar der Funktion aus, den Code tat sie trotzdem. Beide
  Fälle sind jetzt getrennt, und ohne gemessene Zeit wird die Summe aus
  ProSonata vorgeschlagen, mit dem Hinweis, warum.

- **Einen Eintrag zu öffnen und unverändert zu bestätigen, konnte ihm eine
  Minute nehmen.** Das Stundenfeld wird mit der abgerechneten Zeit gefüllt, und
  die muss nicht den gemessenen Sekunden entsprechen: Fünf Minuten sind auf dem
  exakten Raster 0,08 h, was als 0:04 zurückkommt. Verglichen wird jetzt der
  Text des Feldes, denn was niemand getippt hat, wollte niemand ändern.
- **Die abgerechnete Zeit wurde auf die Minute abgerundet statt gerundet.** Aus
  0,33 h wurden 0:19 statt 0:20. Beim gemessenen Wert bleibt es beim Abrunden,
  denn ein Timer darf keine Minute behaupten, die er nicht erreicht hat.

### Hinzugefügt

- **Zwei Symbole mehr in der Titelleiste des Panels**: Zeiteinträge durchsehen
  und Einstellungen öffnen. Beide gab es nur in der Befehlspalette, wo sie
  niemand vermutet — das Durchsehen hatte sogar längst ein Symbol zugewiesen,
  nur keinen Platz.
- **Stunden lassen sich auch dezimal eingeben.** In der Durchsicht wurde bisher
  nur `1:30` angenommen, während ProSonata überall Dezimalstunden zeigt. Jetzt
  gilt beides, und der Doppelpunkt entscheidet: `1:30` sind neunzig Minuten,
  `1,30` sind achtundsiebzig.

### Geändert

- **Der Entwurf `docs/tagesmodus.md` ist aufgelöst.** Der Modus ist seit 0.14.0
  gebaut, und ein Entwurf, der von sich sagt «nichts davon gebaut», führt in die
  Irre. Was noch nicht im Konzept stand, ist dorthin gewandert: die
  Tageswechsel-Grenze bei zwei Rechnern, die Spanne, die kürzer aussehen kann
  als die Dauer, die offene Frage zur Panel-Anzeige nach Mitternacht und die
  zwei entworfenen, nicht gebauten Stücke (Repo-Vorgabe für den Modus, Text über
  zurückliegende Tage nachziehen).

## [0.15.0] — 2026-09-06

### Behoben

- **Jeder `post-commit`-Hook rief still die Fassung, mit der er geschrieben
  wurde.** Der Hook hält absolute Pfade fest, und einer zeigte in den Ordner der
  Erweiterung — der trägt die Versionsnummer. Bei jedem Update entstand ein
  neuer daneben, der alte blieb liegen und lief weiter. Auf dem eigenen Rechner
  rief nach fünf Veröffentlichungen kein einziger von sechs Hooks die
  installierte Fassung; zwei standen auf einer von vor der Behebung der doppelt
  angelegten Zeiteinträge und legten also weiter Rechnungspositionen doppelt an.
  Nichts hat das gemeldet: Der Hook endet auf `|| true`, der Commit gelingt, und
  gebucht wird nichts.

  Die Erweiterung legt ihre CLI jetzt bei jedem Start nach
  `~/.prosonata/cli.cjs`, und der Hook zeigt dorthin. Ein Update erreicht damit
  alle Repositories auf einmal, auch die, die nie im Editor geöffnet werden.
  Bestehende Hooks werden beim nächsten Öffnen ihres Repositories umgeschrieben.
- **Ein Branch-Wechsel wurde im Editor nie bemerkt.** `git rev-parse --git-path
  HEAD` antwortet relativ, und der Pfad wurde ungeprüft übernommen. In der CLI
  ging das gut, weil dort das Arbeitsverzeichnis das Repository ist; im
  Extension-Host zeigte er ins Leere, das Lesen schlug fehl, und die Prüfung
  hielt stillschweigend jeden Branch für unverändert.

### Hinzugefügt

- **`prosonata status` nennt, welche Fassung die Hooks rufen**, und meldet, wenn
  die Datei fehlt. Das Panel zeigt dann eine Zeile «Hook bucht nichts». Bisher
  war ein ausgefallener Hook von einem Arbeitstag ohne Commits nicht zu
  unterscheiden.
- **`prosonata mode tag`.** Die CLI kann den Modus „pro Branch und Tag" setzen;
  bisher konnte das nur die Extension.

### Geändert

- **Die Erweiterung heisst in VS Code jetzt „ProSonata Tools", Herausgeber
  „Profitlich".** Bisher stand dort „:Profitlich" als Name — die Liste der
  Erweiterungen zeigt gross den Namen und darunter den Herausgeber, und so
  stand der Herausgeber an beiden Stellen, während nirgends stand, wofür das
  Werkzeug da ist.
- **README zeichnet die Mechanik.** Drei Mermaid-Diagramme: was ein Commit je
  Modus auslöst, wie zwei Rechner denselben Eintrag ergänzen, und was mit einem
  Timer geschieht, der über Nacht lief. Dabei nachgezogen, was der README noch
  fehlte: der Modus „pro Branch und Tag", die Schlaferkennung, das Durchsehen
  der Zeiteinträge und der Befehl „Einstellungen öffnen".
- **KONZEPT ohne Widersprüche.** Ältere Absätze, die vom Tagesmodus, vom
  Durchsehen der Zeiteinträge und vom Anspruch vor dem Anlegen nichts wussten,
  sagen nicht mehr das Gegenteil: `date` um Mitternacht, die verworfene
  Rückfrage beim ersten Commit, der nie gebaute Kategorien-Cache, die doppelte
  Sechs-Stunden-Warnung, die Markerlänge und das Rechenbeispiel mit „4.30". Die
  Zeitkorrektur steht als eigener Unterabschnitt, nicht mehr unter „Warnungen".

## [0.14.0] — 2026-09-05

### Hinzugefügt

- **Modus „ein Eintrag pro Branch und Tag".** Ein Branch-Eintrag, der über
  mehrere Tage wächst, wird an jeder Mitternacht geschnitten: je Tag eine Zeile,
  mit richtigem Datum und mit Uhrzeiten. Gedacht für Abrechnung nach Zeit auf
  Branch-Arbeit — dort gab `pro Branch` eine Summe ohne Tag, und `pro Commit`
  liess den ersten Commit einer Serie die ganze Zeit tragen. Der Umschalter
  fragt jetzt in Worten, wofür der Modus gedacht ist, statt zwischen zwei
  Werten hin und her zu springen.

### Behoben

- **Das Segmentprotokoll wurde seit 0.11.3 zu 30-Sekunden-Splittern zerhackt.**
  Der Versand buchte das laufende Segment vor jedem Schreibvorgang und setzte
  dabei den Anfang der Strecke auf «jetzt» — alle 30 Sekunden. Die
  Eintragssummen blieben richtig, aber alles, was «seit wann läuft das» liest,
  war blind: Die Sechs-Stunden-Warnung feuerte nie, «verwerfen» verwarf 30
  Sekunden, die Marke für den zweiten Rechner sagte immer «gerade eben», und
  das Protokoll hielt für einen ganzen Arbeitstag zweieinhalb Minuten. Der
  Versand rechnet die laufenden Sekunden jetzt hinzu, ohne sie zu buchen. Die
  Protokollzeilen vom 4. und 5. September sind als Segmente nicht
  wiederherstellbar; ProSonata stimmt.
- **«Zwei Stunden zählen» buchte die letzten zwei Stunden, nicht die ersten.**
  Die Frage gilt einem Timer, der über Nacht lief: gearbeitet wurde am Anfang,
  das Anhalten wurde vergessen. Die Menge stimmte, die Uhrzeiten nicht — und
  daraus entstehen Spanne und Protokollzeile.
- **Im Tagesmodus hingen alle Teile einer Nacht an einem Eintrag** im
  Protokoll, obwohl die Buchung sie richtig verteilte. Jede Zeile gehört jetzt
  zum Eintrag ihres Tages.
- **Ein Segment über Mitternacht landete vollständig auf dem zweiten Tag.** Das
  Segmentprotokoll gruppiert nach dem Ende eines Segments; wer von 22:00 bis
  02:00 arbeitete, verlor im Bericht die zwei Stunden des ersten Tages. Segmente
  werden jetzt an jeder Tagesgrenze zerlegt — in allen Modi, nicht nur im neuen.

## [0.13.0] — 2026-09-05

### Hinzugefügt

- **Zeiteinträge durchsehen und richtigstellen.** Ein neuer Befehl zeigt die
  Zeiteinträge dieses Projekts mit Stunden, Datum, Nummer und
  Fakturierungsstand. Mehrere ankreuzen und **löschen** oder **zusammenlegen**;
  beim Zusammenlegen stehen die Texte verbunden in einem Feld, das sich ändern
  lässt, und die Stunden ebenso. Je Zeile ausserdem ein Stift für Text und
  Stunden eines einzelnen Eintrags. Fakturierte bleiben unangetastet.

  **Zusammenlegen rundet einmal.** Wer zusammenlegt, erklärt damit, dass es eine
  Arbeit war — drei Commits zu zwanzig Minuten kosten bei Viertelstunden-Raster
  je eine halbe Stunde, zusammen 1:30; als ein Eintrag ist dieselbe Arbeit 1:00.
  Vorgeschlagen wird die aus dem Segmentprotokoll gerechnete Zahl, daneben steht,
  was bisher in ProSonata stand. Kennt das Protokoll nicht alle beteiligten
  Einträge — etwa weil ein Teil auf einem anderen Rechner gemessen wurde —, wird
  addiert statt gerechnet und gesagt, warum.

## [0.12.0] — 2026-09-05

### Hinzugefügt

- **Schlafzeit des Rechners wird erkannt und angeboten.** Lief ein Timer,
  während der Rechner ausgesetzt war, erscheint im Panel eine Zeile mit der
  gemessenen Dauer: abziehen oder behalten. Der Wert ist gemessen, nicht
  geschätzt — Zeitgeber feuern nicht, solange ein Rechner schläft, also belegt
  die Lücke im Takt, dass an dieser Maschine nichts geschah. Nach dem Abzug
  läuft der Timer ab dem Aufwachen weiter. Schwelle einstellbar über
  `sleepGapSeconds`, Vorgabe fünf Minuten.
- **Befehl „Einstellungen öffnen"**, der `~/.prosonata/config.json` im Editor
  zeigt. Bisher musste man den Pfad auswendig kennen. Bewusst keine
  VS-Code-Einstellungen: Hook und CLI lesen die Datei ohne VS Code, und Settings
  Sync trüge den API-Key in die Cloud.

### Geändert

- **Das Panel nennt den Grund, wenn der Versand stockt**, statt nur die Anzahl
  wartender Schreibvorgänge. Ein abgewiesener API-Key, ein zu langer Text und
  ein aufgebrauchtes Kontingent sahen bisher gleich aus: eine Zahl, die nicht
  kleiner wurde.

### Behoben

- **Der Versand lief in die Aufruf-Begrenzung von ProSonata.** Das Kontingent
  steht in jeder Antwort, wurde aber nirgends gelesen. Bei einer Serie von
  Commits konnte ein Durchgang das ganze Viertelstunden-Fenster aufbrauchen —
  danach ging gar nichts mehr, auch nicht der Abgleich beim Öffnen. Jetzt hält
  der Durchgang vorher an; was übrig ist, geht mit dem nächsten raus.
- **Ein Branch-Wechsel warf das laufende Segment weg.** Die Meldung sagte, die
  Zeit sei dem alten Branch gutgeschrieben worden — tatsächlich wurde der Timer
  nur angehalten, ohne zu buchen. Wie viel dabei verlorenging, hing davon ab,
  wann zuletzt gebucht wurde.
- **Ein frisch gestarteter Timer wurde nach dem Branch-Wechsel wieder
  angehalten.** Gesucht wurde nur nach dem Arbeitsverzeichnis, nicht nach dem
  Branch; ein Timer, den man nach dem Wechsel auf dem neuen Branch startete,
  galt darum als der alte und wurde binnen 30 Sekunden gestoppt. Das trifft
  jeden, der nach einem Wechsel sofort weiterarbeitet.

## [0.11.3] — 2026-09-04

### Behoben

- **Zeiteinträge wurden doppelt in ProSonata angelegt**, einzelne sogar
  dreifach. Zwischen „Zustand lesen" und „Zustand schreiben" liegt ein
  HTTP-Aufruf, und in diesem Fenster legten Extension, `post-commit`-Hook und
  CLI denselben Eintrag mehrfach an — jeder für sich sah `keine timeID`. Weil
  aus jedem Zeiteintrag eine Rechnungsposition wird, standen die Doppel auf
  Kundenrechnungen. Das Anlegen wird jetzt vorher beansprucht; wer einen
  fremden Anspruch vorfindet, wartet eine Runde.
- **Vorgemerkte Schreibvorgänge gingen verloren.** Nach dem Senden wurde der
  ganze Zustand durch einen Schnappschuss von *vor* dem Netzaufruf ersetzt —
  damit verschwand, was ein anderer Prozess inzwischen gebucht oder vorgemerkt
  hatte. Jetzt wird zusammengeführt statt ersetzt: Zähler als Differenz,
  Identität als Wert.
- **Ein gesendeter Eintrag konnte Uhrzeiten ohne Zeit tragen.** Die Spanne
  `workingTimeStart`/`-End` rechnete das laufende Segment mit, die Summe nicht,
  weil es vor dem Senden nie gebucht wurde. In ProSonata stand dann eine
  Position mit Anfang und Ende, aber 0,00 h.
- **Die Rückfrage zu einem lang gelaufenen Timer erschien mehrfach.** Der
  Arbeitstakt lief alle 30 Sekunden weiter, während der Dialog auf eine Antwort
  wartete. Wurde die zweite Meldung zuerst beantwortet, verschwand die Antwort
  auf die erste wortlos.

## [0.11.2] — 2026-08-28

### Behoben

- **Zeitkorrekturen ab einer Stunde liessen sich nicht eintippen.** `+65` wurde
  richtig als 65 Minuten gelesen, die Zeile danach aber von der Auswahlliste
  ausgeblendet: Sie vergleicht das Getippte mit der Beschriftung, und die lautet
  `+1:05 Stunden` — darin kommt keine `65` vor. Sichtbar blieb nur, was
  zufällig zur Beschriftung passte, also `+59` und `+1:05`. Betroffen war jede
  Eingabe ab sechzig Minuten, in beide Richtungen; im Terminal ging `+65`
  immer.
- **Jeder Commit auf dem Hauptbranch legte einen Zeiteintrag mit 0,00 h an,
  wenn kein Timer lief.** Der Eintrag trug das Commit-Subject als Text und ging
  an ProSonata — auf die Rechnung des Kunden. Es blieb auch nicht bei einem:
  Weil ein Abschluss den Nachfolger anlegt, den der nächste Commit vorfindet,
  entstand pro Commit eine weitere leere Zeile. Zeit ging dabei nie verloren,
  aber wer während einer Pause mehrfach committete, fand hinterher eine Reihe
  von Nullzeilen vor, die von Hand zu löschen sind.

## [0.11.1] — 2026-08-11

### Behoben

- **Offene Zeiteinträge fremder Projekte standen in jedem Panel.** Die Liste
  filterte nur auf «offen», nicht auf das Arbeitsverzeichnis — ein offener
  Branch-Eintrag aus einem anderen Repository erschien überall, beschriftet als
  `Offen · <branch>`, was sich wie ein Branch des gerade geöffneten Projekts
  liest. Ein Klick darauf öffnete den Abschluss-Dialog für den fremden Eintrag.
- **`prosonata status` meldete fremde Timer.** Gesucht wurde nach Branchnamen
  allein; da `main` in jedem Repository existiert, stand dort «läuft», sobald
  irgendwo sonst ein `main`-Timer lief. Die Dauer daneben war korrekt — nur die
  Aussage darüber nicht.

## [0.11.0] — 2026-08-11

### Geändert

- **Die Zeile *Offener Eintrag* nennt den fremden Anteil**, sobald ein zweiter
  Computer beigesteuert hat: `Buchungsmodul · 4:00 h (1:00 h anderswo)`. Bisher
  standen dort zwei verschiedene Summen untereinander — die Timer-Zeile zählt,
  was **hier** gemessen wurde, diese Zeile den ganzen Eintrag —, ohne dass etwas
  den Unterschied erklärte. Beide Zahlen waren richtig und sahen zusammen nach
  einem Fehler aus.

## [0.10.0] — 2026-08-03

Die Kennung überlebt den Abschluss. Das ändert sichtbar, was in ProSonata steht —
und macht möglich, was bisher am fehlenden Bezug scheiterte.

### Geändert

- **Ein abgeschlossener Zeiteintrag behält seine Kennung**: aus
  `[LAUFEND:a3f9c1] Text` wird `[a3f9c1] Text` statt nur `Text`. Das Wort trägt
  den Zustand — auf einem fertigen Eintrag wäre «LAUFEND» eine Lüge —, der
  Schlüssel die Identität. Ohne ihn ist ein geschlossener Eintrag anonym, und
  genau daran hingen drei Einschränkungen: Zuschlagen ging nur über
  `state.json`, die Wiederherstellung fand nur offene Einträge, und ein
  zurückgerollter Commit war seinem Eintrag nicht mehr zuzuordnen. Sieben
  technische Zeichen auf der Rechnungszeile sind der bewusst gezahlte Preis, bis
  ProSonata ein eigenes Feld dafür hat.
- **«Anderswo abgeschlossen» erkennt das Wort, nicht die Klammer.** Bisher galt
  ein fehlender Marker als Signal; jetzt bleibt die Kennung stehen, also
  entscheidet das Wort.
- **`detailLimit` steht auf 800** statt 200 — vom Hersteller als feste Feldlänge
  zugesagt. Die eigene Längenprüfung bleibt: ProSonata kürzt stillschweigend und
  spiegelt in der Antwort sogar den ungekürzten Text zurück.

### Hinzugefügt

- **Das Zuschlagen findet sein Ziel auch in ProSonata**, wenn der lokale Zustand
  keines kennt — über die Kennung im Marker. Damit trägt es über einen Verlust
  von `state.json` hinweg.
- **Die leere Hülle wird aufgeräumt.** Seit dem Platzhalter steht der offene
  Eintrag meist schon in ProSonata; beim Zuschlagen wurde deshalb abgelehnt.
  Jetzt wird er gelöscht, nachdem die Zeit sicher auf dem anderen Eintrag steht.
  Hat ein anderer Computer in ihn gemessen, bleibt die Absage bestehen.

### Behoben

- **Konto einrichten setzte alle übrigen Einstellungen zurück.** Wer den
  API-Key wechselte, verlor `grid`, `pauseOnWindowClose`, `placeholderText` und
  jeden anderen von Hand gesetzten Wert — geschrieben wurde `{ ...DEFAULTS,
  baseUrl, apiKey }`. Jetzt überlebt alles, was nicht zum Konto gehört.
- **`prosonata init` verweigerte die Arbeit auf einem eingerichteten Rechner**
  und meldete nur «Konto bereits eingerichtet». Ein Key wird aber ersetzt: Er
  läuft ab, wird gedreht, die Subdomain zieht um. Der Befehl fragt jetzt beides
  mit dem bisherigen Wert als Vorgabe; leer gelassen bleibt es, wie es war.

## [0.9.0] — 2026-08-03

### Hinzugefügt

- **Das Panel zeigt das Budget des Projekts**, etwa «15,25 von 20 h», aus
  `timeNeeded` und `timePlanned`. Die Zahl steht im Fenster, nicht auf der
  Platte, und wird geholt, wo sie sich geändert haben kann: beim Öffnen des
  Fensters, beim ersten Auftauchen eines Projekts und sobald ein abgeschlossener
  Eintrag wirklich in ProSonata angekommen ist. Kein Zeitgeber, kein Polling.
- **Ein Eintrag ohne Text wird jetzt geschrieben — unter dem Platzhalter
  `(in Arbeit)`**, sobald ein Timer für ihn läuft. Bisher wartete er auf den
  ersten Commit, und das kostete zweierlei: Ein zweiter Computer fand ihn nicht
  (gesucht wird über den Marker, den es erst nach dem ersten Schreibvorgang gibt)
  und legte einen zweiten Eintrag für denselben Branch an; und ein Verlust von
  `state.json` nahm den ganzen Eintrag mit. Der Platzhalter steht nur in
  ProSonata, lokal bleibt der Eintrag textlos — der erste Trailer ersetzt ihn.
  Der Text ist über `placeholderText` in `~/.prosonata/config.json` einstellbar.
- **Die Seitenleiste erinnert an den fehlenden Text**: Zeile «Ohne Text» mit
  einem Klick zum Textfeld, auf Branches. Auf dem Hauptbranch erscheint sie
  nicht, dort bringt der nächste Commit den Text mit.

### Behoben

- **Ein Eintrag liess sich im Editor ohne Text abschliessen** — abgefangen war
  nur das Abbrechen. Er wäre sofort als namenlose Zeile ins Kundenprojekt
  gegangen, denn die Regel «ohne Text kein Versand» galt nur für offene
  Einträge. Jetzt verweigert `core` den Abschluss, der Editor sagt es, und der
  Versand hält auch geschlossene textlose Einträge zurück.
- **Toter Code entfernt**: `Session.lastCommitAt()` (Rest des in 0.5.1
  entfernten Ankers «ab dem letzten Commit») und `paths.cache()`, das auf eine
  Datei zeigte, die nie jemand geschrieben hat.

## [0.8.0] — 2026-08-02

### Geändert

- **Was ProSonata speichert, wird als Stunden:Minuten angezeigt** — `1:16 h`
  statt `1.27 h`. Dezimalstunden sind das Format der API; gelesen wird eine
  Viertelstunde als `:15`. Betrifft den Log, das Panel, `prosonata status` und
  die Rückfrage beim Zuschlagen. Gesendet wird unverändert dezimal.
- **Der Bericht rundet je Zeiteintrag**, wie ProSonata es tut, statt die
  Gesamtsumme in einem Zug — sonst zeigte er weniger an, als in Rechnung gestellt
  wird. Bei aufrundendem Raster wächst die Differenz mit der Zahl der Einträge:
  drei Commits von je zwanzig Minuten sind 1:30 h, nicht eine Stunde. Gezeigt
  wird die Zahl nur noch, wenn das Raster sie verändert.
- **Die Branch-Spalte entfällt**, wenn der Bericht einen einzelnen Branch zeigt.
- **Der Hinweis im Log, dass nur dieser Rechner aufzeichnet, steht jetzt zuoberst**,
  direkt unter der Überschrift statt am Ende — wer nicht weiss, was fehlt, liest
  jede Summe darunter falsch. Bei leerem Log ist er zugleich die wahrscheinlichste
  Erklärung.

### Hinzugefügt

- **Der Log zeigt, wo ein Zeiteintrag endet.** Beim Abschliessen entsteht eine
  eigene Zeile ohne Zeiten, mit der Summe und dem Vermerk *Zeiteintrag* — alles
  darüber gehört zu ihr. Auf `main` heisst das: nach jedem Commit eine
  Trennlinie. Der Text des Eintrags steht bewusst nicht in jeder Segmentzeile.
- **Ein laufendes Segment lässt sich ganz verwerfen** — der Fall «committet,
  Anhalten vergessen, danach nicht mehr gearbeitet». Die Zeile steht zuoberst im
  Korrektur-Dialog und nennt den Betrag, ist damit zugleich die Rückfrage; dazu
  ein Befehl in der Palette und `prosonata discard` im Terminal. Möglich war das
  bisher nur über `prosonata pause 0`, das nirgends dokumentiert war, oder über
  den Knopf **Verwerfen**, der erst nach sechs Stunden Laufzeit erscheint.
  Gebucht wird nichts, der Timer hält an, und im Log bleibt die verworfene Dauer
  stehen.

### Behoben

- **Segmente eines Commits hingen am falschen Zeiteintrag.** Der Commit schliesst
  seinen Eintrag und öffnet den Nachfolger; protokolliert wurde danach, und
  gefragt wurde nach dem *offenen* Eintrag — also nach dem Nachfolger. Betroffen
  war allein der Querverweis im Protokoll, nicht die gebuchte Zeit und nichts in
  ProSonata. Aufgefallen ist es erst, als die Zuordnung zum ersten Mal gelesen
  wurde.
- **Tests konnten in das echte Segmentprotokoll schreiben.** Eine Session ohne
  eigenes Protokoll fällt auf `~/.prosonata/segments.jsonl` zurück; ein Test, der
  einen Timer pausiert, hätte dort angehängt. Der Test-Aufbau reicht jetzt immer
  ein eigenes mit. (Gemessen: passiert war es noch nicht.)

## [0.7.0] — 2026-08-02

Der Statusanzeiger zieht aus einem geliehenen API-Feld in die eigene Marke — und
die Felder sagen endlich, was sie in ProSonata bedeuten.

### Geändert

- **Die Marke trägt jetzt, seit wann gemessen wird**:
  `[LAUFEND:a3f9c1][260802-08:12] Text`. Die zweite Klammer steht nur, solange
  ein Timer läuft, und reist mit einem ohnehin fälligen Schreibvorgang — kein
  zusätzlicher Aufruf. Bewusst eine **eigene** Klammer: Ein älterer Stand liest
  `^\[LAUFEND:([0-9a-f]+)\]` und fände eine Marke mit der Zeit *innerhalb* der
  Klammer nicht mehr — er hielte den Eintrag für anderswo abgeschlossen und
  parkte laufende Stunden.
- **Die Warnung über einen fremden Timer kennt den Tag.** Bisher stand dort eine
  Uhrzeit ohne Datum, also klang ein auf einem schlafenden Rechner vergessener
  Timer eine Woche später wie einer von heute früh. Jetzt: „läuft seit 08:12",
  „läuft seit gestern 23:50" oder „trägt seit 30.07. 08:12 eine laufende Messung
  — dort wurde vermutlich das Anhalten vergessen".

### Hinzugefügt

- **Start und Ende in ProSonata**: `workingTimeStart` und `workingTimeEnd`
  tragen die Spanne des Arbeitstages, aus dem Segmentprotokoll — Beginn des
  ersten, Ende des jüngsten Segments, das laufende eingerechnet. Fallen die
  beiden Enden auf verschiedene Tage, werden die Felder **geleert**: Eine Spanne
  sagt nur über einen einzelnen Tag etwas aus. `workingTimeEnd` war bisher gar
  nicht abgebildet.

## [0.6.0] — 2026-08-02

### Hinzugefügt

- **Nacharbeit lässt sich dem letzten Eintrag zuschlagen.** Auf `main` schliesst
  jeder Commit seinen Eintrag; wer danach weiterarbeitet und nicht mehr
  committet, hat Zeit gemessen, die zum eben gemachten Commit gehört. Die
  Seitenleiste zeigt dafür **Nicht gebucht**, im Terminal `prosonata attach`.
  Geschrieben wird nur die neue Gesamtsumme — Text und Datum des Eintrags
  bleiben unberührt.
- **Die Bestätigung nennt die Zahlen, die wirklich hinausgehen**: `2:00 h wird
  2:15 h`. Das Zeitraster rundet auf, fünf Minuten kosten bei
  Viertelstunden-Raster also eine Viertelstunde — das gehört vor den Klick, nicht
  in eine Meldung danach.
- **Fakturierte Einträge werden abgelehnt**, und die Ausgangszahl kommt aus
  ProSonata statt aus dem lokalen Zustand: Dort kann von Hand korrigiert worden
  sein, und geschrieben wird eine Summe.

### Behoben

- **Das Zeitraster eines Repositories erreichte den Versand nie.** Panel und Log
  zeigten es, gerundet wurde beim Schreiben aber immer mit der Vorgabe aus
  `~/.prosonata/config.json` — ein Repository konnte also eine Rundung anzeigen,
  die nie stattfand. Der Versand fragt das Raster jetzt für jeden Eintrag beim
  Repository ab und fällt nur zurück, wenn dort keines gesetzt ist. Damit wirkt
  ein geändertes Raster wie beschrieben auf alle noch offenen Einträge.

### Geändert

- **Die Statusleiste zeigt die Summe des Branches** statt des laufenden
  Segments; das Segment steht im Tooltip. Im Panel stehen weiterhin beide Zahlen.
- **Das Log öffnet als gesetzte Markdown-Vorschau** statt als Text und ist
  wirklich schreibgeschützt. Bisher war es ein unbenanntes Dokument: Man konnte
  hineintippen — wirkungslos —, und beim Schliessen fragte VS Code nach dem
  Speichern einer Datei, die es nie gab.

## [0.5.1] — 2026-08-02

Nachlese zur 0.5.0: vier Fehler, die erst im Alltag auffielen, und ein
einheitliches Vokabular für die Rückmeldungen.

### Behoben

- **Eine Korrektur setzte die Grenze fürs Zurückdrehen.** Ihr Zeitstempel ist
  der Moment der Eingabe, nicht das Ende einer Messung — trotzdem galt er als
  „bis hierhin ist alles erfasst". Wer um 18:05 eine Korrektur eintrug, konnte
  den Beginn eines später gestarteten Segments nur bis 18:05 zurückschieben
  statt bis zum Ende der letzten Messung um 18:04.
- **Negative Zeiten trugen zwei Minuszeichen**: Im Log stand `-1:-15` statt
  `−0:15`.
- **Der Dialog hatte seine Rückmeldung vertauscht.** Ohne Eingabe stand dort
  „nicht möglich", und beim Tippen einer Uhrzeit verschwand der Hinweis — denn
  ein QuickPick filtert seine Zeilen nach dem getippten Text. Die Absage steht
  jetzt im Titel, wo sie sichtbar bleibt; ohne Eingabe werden nur noch Beträge
  angeboten.
- **Die Grenze einer nachgetragenen Dauer nannte den falschen Behälter.** Sie
  sprach vom Eintrag, meinte aber die auf diesem Computer gemessenen Segmente:
  Hat ein anderer Rechner beigesteuert, zeigt der Eintrag mehr, als sich von
  hier abziehen lässt.

### Geändert

- **Die Rückmeldungen sagen zuerst, was möglich ist**, und begründen es mit dem
  Segment, das im Weg steht: `nur +1 Minute → letztes Segment reicht bis 18:04`
  statt „14 Minuten davon sind bereits erfasst". Rückwärts steht das letzte
  Segment im Weg, vorwärts das laufende — beides sagt nun dieselbe Zeile nicht
  mehr gleich.

## [0.5.0] — 2026-08-02

Die Zeit lässt sich vor- und zurückdrehen. Entstanden ist die Fassung aus vier
Rückfragen, und jede hat sie **einfacher** gemacht statt reicher: Erst zeigte
sich, dass ein Anker keine Differenz ist, dann dass ein verschobener Beginn die
Uhrzeiten erfindet, dann dass ein abgeschlossenes Segment alles davor für
erledigt erklärt — womit eine Lückenrechnung überflüssig wurde —, und zuletzt,
dass Uhrzeiten ohne laufendes Segment gar nichts bedeuten.

### Hinzugefügt

- **Die Zeit lässt sich vor- und zurückdrehen** — das Gegenstück zum vergessenen
  Anhalten *und* zum vergessenen Starten, das KONZEPT.md §5 seit jeher
  versprochen hat. Ein QuickPick, das beim Tippen zum Eingabefeld wird: ohne
  Eingabe Schritte von ±5 und ±15 Minuten, mit Eingabe eine Dauer (`+25`,
  `-1:30`) oder eine Uhrzeit. Jede Zeile zeigt vorher ihre Wirkung.
- **Uhrzeiten wirken absolut, nicht als Differenz.** `bis 9:40` heisst „ich habe
  um 9:40 aufgehört": Das laufende Segment wird bis dahin gebucht und der Timer
  **angehalten**. `ab 9:40` heisst „ich arbeite seit 9:40": Der Beginn des
  laufenden Segments wandert dorthin, sodass eine durchgehende Messung entsteht
  statt einer Messung plus Nachtrag.
- **Uhrzeiten setzen einen laufenden Timer voraus.** Sie ändern das laufende
  Segment; steht der Timer, gibt es keines, auf das sie sich beziehen könnten —
  und ein fertiges Segment wird nicht umgeschrieben, weil „alles nach 17:15
  zählt nicht" nicht sagt, welche der gebuchten Spannen schrumpfen soll. Der
  Dialog sagt das und verweist auf die Dauer.
- **Eine nachgetragene Dauer trägt keine Uhrzeiten.** `+20` ohne laufenden Timer
  ist eine Korrektur, keine Messung; im Protokoll steht sie deshalb ohne
  Anfangszeit statt mit einer erfundenen Spanne.
- **Zwei Grenzen, die nie überschritten werden**: Keine Korrektur reicht hinter
  das **Ende des letzten Segments** zurück — ein abgeschlossenes Segment sagt
  gerade, dass bis dahin alles richtig erfasst ist —, und kein Eintrag fällt
  unter null. Wird ein Wunsch deshalb gekürzt, sagt es die Zeile, bevor man sie
  anklickt: „erst ab 14:25 möglich — davor ist alles erfasst". Korrekturen bei
  stehendem Timer stehen als eigene Zeile im Segmentprotokoll und sind die
  einzigen, deren Dauer negativ sein darf.
- **Erreichbar über das Stift-Symbol an der Timer-Zeile**, die Befehlspalette
  und `prosonata adjust`.

### Geändert

- **Die Timer-Zeile im Panel nennt beide Zahlen**, das laufende Segment zuerst,
  dahinter die Summe des Branches: `0:42:13 · 3:48:02`. Sie beantworten
  Verschiedenes — „wie lange sitze ich an diesem Stück" und „was wird
  abgerechnet" —, und nur die erste macht einen vergessenen Timer sichtbar.

## [0.4.1] — 2026-08-01

### Geändert

- **Der Umschalter zwischen „pro Branch" und „pro Commit" hat eine eigene
  Panel-Zeile.** Er hing hinter dem Branchnamen, und Namen wie
  `167-startseite-mobile-tablet-expertise-layout` schieben ihn in einer
  schmalen Seitenleiste aus dem Bild — ausgerechnet die Einstellung, die
  bestimmt, was auf der Rechnung landet. Die Zeile heisst „Zeiteintrag" und
  zeigt „pro Branch" oder „pro Commit".
- **Das README nennt, was seit 0.3.1 dazugekommen ist und überraschen würde**:
  das Pausieren beim Schliessen des Fensters, die Frage nach einem langen
  Segment, den Log samt gelöschten Branches und das Verhalten auf mehreren
  Computern. Keine Feature-Liste — die veraltet und steht hier. Die CLI-Liste
  stimmt wieder mit `prosonata help` überein.

### Behoben

- **Zwei Panel-Zeilen trugen dasselbe Symbol.** `clock` ist in VS Code ein
  Alias auf `history`; das schlichte Zifferblatt heisst `clockface`.

## [0.4.0] — 2026-08-01

Zwei Fehler, die im Betrieb Zeit gekostet hätten, waren nur zu finden, indem die
API gemessen statt gelesen wurde. Dazu bekommt der vergessene Timer — das
eigentliche Problem, für das es dieses Werkzeug gibt — endlich mehr als eine
Warnung: eine Frage, eine Pause beim Zuklappen, und ein Protokoll, das zeigt,
wo die Stunden hingegangen sind.

### Hinzugefügt

- **Ein Protokoll aller gemessenen Segmente**, `~/.prosonata/segments.jsonl`,
  mit Beginn, Ende, Dauer, Branch und dem, was das Segment beendet hat. Es ist
  ein Archiv, kein Puffer: Es wird nicht gekürzt. Damit lässt sich zum ersten
  Mal beantworten, wie viel an welchem **Tag** gearbeitet wurde — ein
  Zeiteintrag trägt nur eine Summe und das Datum seines letzten Schreibvorgangs.
  Eine gekürzte Messung steht mit beidem drin: was behalten wurde und wie lange
  wirklich gelaufen war.
- **Der Knopf „Log" im Panel** zeigt es als Dokument, mit einer Auswahl der
  Branches davor — und die Liste stammt aus dem Protokoll, nicht aus Git:
  **gelöschte Branches behalten ihre Stunden**. Im Terminal dasselbe mit
  `prosonata log [Branch|alle|?]`.
- **Ein laufender Timer ist für andere Rechner sichtbar.** ProSonata hat kein
  Statusfeld, nimmt aber `workingTimeStart` an und zeigt es nur an — die blosse
  Anwesenheit des Werts genügt als Zustand. Er reist mit einem ohnehin fälligen
  Schreibvorgang mit und verschwindet beim Pausieren wieder. Ein zweiter Rechner
  meldet dann beim Start: „Auf einem anderen Rechner läuft seit 09:12 ein Timer
  auf diesem Branch." Nur eine Warnung — anhalten lässt sich ein Timer auf einem
  schlafenden Rechner nicht, und was diese Stunden waren, weiss nur, wer dabei
  war.
- **Der vergessene Timer wird gefragt, nicht geraten.** Läuft ein Segment länger
  als die Schwelle, fragt die Erweiterung „Wie viel davon zählt?" — alles
  behalten, eine eigene Dauer, verwerfen — statt „noch dran?" zu warnen. Nach
  „alles behalten" schweigt sie eine Stunde. Im Terminal bucht
  `prosonata pause [h:mm|Minuten]` dasselbe.
- **Die Statusleiste zeigt das laufende Segment** statt der Eintragssumme:
  `14:22:07` fällt auf, `37:15:44` auf einem lang laufenden Branch nicht. Branch,
  Gesamtsumme und Rückstand stehen im Tooltip.
- **Beim Schliessen des Fensters wird pausiert**, abschaltbar über
  `pauseOnWindowClose` in `~/.prosonata/config.json`. Anhalten ist die
  vorsichtige Richtung; ein Timer, der das Schliessen überlebt, verbucht eine
  Nacht. Starten bleibt eine Entscheidung von Hand.

### Geändert

- **Der Log sitzt in der Titelleiste der Ansicht**, wo VS Code unterbringt, was
  auf die Ansicht wirkt statt auf eine Zeile. Start und Pause sind von dort
  verschwunden: Sie wirken auf den Timer, und dafür gibt es die Timer-Zeile
  darunter, die Statusleiste und die Befehlspalette.

### Behoben

- **Der Tooltip der Statusleiste war noch englisch** — ein Rest der
  Sprachumstellung von 0.3.0.
- **Die Warnung vor einem langen Timer mass das Falsche.** Verglichen wurde die
  Summe des ganzen Eintrags mit der Schwelle — bei einem Branch-Eintrag mit
  zwanzig Stunden also ab der ersten Sekunde nach jedem Start, alle dreissig
  Sekunden. Gemessen wird jetzt das laufende Segment.
- **Ein anderswo abgeschlossener Eintrag wurde wieder aufgerissen.** Schloss
  Rechner A den Branch-Eintrag ab, schrieb Rechner B beim nächsten fälligen
  Schreibvorgang munter weiter hinein: Der Marker landete wieder im Text, der
  endgültige Rechnungstext war überschrieben, der Abschluss faktisch rückgängig.
  Der Abgleich wiederum bemerkte den Abschluss zwar, liess die hier gemessene
  Zeit aber in einem abgeschlossenen Eintrag liegen, wo sie nie gesendet wurde.
  Jetzt wird der Eintrag **geparkt** — nichts wird geschrieben, der Timer läuft
  weiter hinein — und gefragt, wo jemand antworten kann: im Editor mit zwei
  Knöpfen, im Terminal mit `prosonata resume [add|neu]`. „Hinzufügen" schickt
  ein `PUT`, das nur die Summe trägt, damit der endgültige Text unberührt
  bleibt; „neu" fasst die alte `timeID` gar nicht an.
- **Ein Subtree-Import konnte alle Branch-Kennungen ändern.** Der Root-Commit
  wurde als erste Zeile von `git rev-list --max-parents=0 HEAD` genommen — bei
  mehreren Wurzeln also die jüngste. Holt man eine fremde Historie herein, etwa
  einen Subtree, gewinnt deren Wurzel, und jeder Branch des Repositories bekommt
  am selben Tag eine neue Kennung: Offene Zeiteinträge in ProSonata wären nicht
  mehr auffindbar, jeder Rechner legte einen zweiten an. Gesucht wird jetzt
  entlang der First-Parent-Linie, wo nur die eigene Wurzel liegt. In einem der
  hier geprüften Repositories war der Fall bereits eingetreten.
- **Der Abgleich mit ProSonata lief nie.** `Session.sync()` war gebaut und
  getestet, aber von keinem der beiden Frontends aufgerufen — die Übernahme
  eines Eintrags vom anderen Rechner und das Erkennen eines anderswo
  abgeschlossenen Eintrags fanden schlicht nicht statt. Jetzt fragt das Werkzeug
  beim **Öffnen eines Fensters** und beim **Start des Timers** nach, letzteres
  nur, wenn es lokal keinen offenen Eintrag für diesen Branch gibt. Scheitert
  die Abfrage, startet der Timer trotzdem und der Grund landet im Journal:
  Messen geht ohne Netz, nur Senden nicht.
- **Eine leere Antwort galt als Fehler.** Findet eine Suche nichts, antwortet
  ProSonata mit `204 No Content` und leerem Körper — am Konto gemessen, nicht
  dokumentiert. `JSON.parse('')` machte daraus „ProSonata hat mit etwas anderem
  als JSON geantwortet": Der Alltagsfall „dieser Branch hat noch keinen Eintrag"
  sah aus wie eine kaputte Schnittstelle. Ein leerer Körper ist jetzt ein leeres
  Ergebnis; bleibt der Status ein Fehlerstatus, bleibt es ein Fehler.
- **Zwei Personen am selben Branch buchten in denselben Zeiteintrag.** Die
  Branch-Kennung ist ein Hash aus Root-Commit und Branchname und damit in jedem
  Klon gleich — auch im Klon einer anderen Person. Die Suche nach dem offenen
  Eintrag filterte aber nur nach Projekt und Marker, nicht nach Benutzer: Wer
  als Zweiter dazukam, übernahm den fremden Eintrag und schrieb hinein, sodass
  seine Stunden in der Zeiterfassung des anderen landeten — oder gar nicht, wenn
  die Rechtestufe das Schreiben auf fremde Einträge verweigert. Die Abfrage
  filtert jetzt auf `userID=myself`; jede Person führt ihren eigenen Eintrag pro
  Branch, so wie ProSonata Zeiten ohnehin Benutzern zuordnet.

## [0.3.1] — 2026-07-31

### Behoben

- **Die Installation über einen Symlink lud nichts mehr.** `npm run install-local`
  verlinkte dieses Repository nach `~/.vscode/extensions`, damit ein Build als
  Update genügt. VS Code lädt seine Benutzererweiterungen inzwischen aus
  `extensions.json`, und diesen Eintrag schreibt nur `code --install-extension`
  — ein von Hand hineingelegter Ordner wird stillschweigend übergangen. Der Weg
  ist ersatzlos weg, `install.mjs` räumt zurückgebliebene Symlinks auf, und
  `npm run install-vsix` ist der eine verbliebene Befehl: bauen, packen,
  installieren. Zum Entwickeln braucht es ohnehin keine Installation, dafür gibt
  es F5 und den Extension Development Host.

### Geändert

- **Das Panel zeigt die Projektnummer.** „24-017 Website" statt „Website" — die
  Nummer ist es, worauf sich ein Kundenanruf und eine Rechnung beziehen, und
  zwei gleichnamige Projekte sind an nichts anderem auseinanderzuhalten. Sie
  steht in `git config` unter `prosonata.<id>.no` und kommt in ein bestehendes
  Repository mit der nächsten Projektwahl; bis dahin bleibt es beim Namen
  allein. `prosonata status` nennt sie ebenfalls.
- **Die Kategorienauswahl ist gruppiert.** Die Gruppe steht als Überschrift über
  ihrem Block statt klein hinter jedem Namen — im Editor über
  `QuickPickItemKind.Separator`, im Terminal als Zwischenzeile in der
  durchlaufenden Nummerierung. Die Reihenfolge ist ProSonatas eigene:
  `categoryOrder` läuft über die ganze Liste, die Gruppen fallen als
  zusammenhängende Blöcke daraus. Der Platz in der Beschreibung gehört damit
  wieder allein dem Hinweis „aktuell" an der zuletzt benutzten Kategorie.

## [0.3.0] — 2026-07-31

Zwei Wege, auf denen Zeit still nicht bei ProSonata ankam, sind geschlossen, die
Zeitkategorie ist im Editor angekommen, und die Kommandozeile kann alles, was
das Panel kann — erst das macht sie ohne die Erweiterung brauchbar. Ausserdem
spricht die Oberfläche jetzt durchgehend Deutsch.

### Behoben

- **Ein aus dem Editor installierter Hook lief nie.** Er hält absolute Pfade
  fest, und der Node-Pfad war `process.execPath` — im Extension-Host ist das
  nicht Node, sondern das Electron-Binary von VS Code, das ein Skript nur mit
  gesetztem `ELECTRON_RUN_AS_NODE` ausführt. Es brach mit „Unable to find helper
  app" ab, und `|| true` verschluckte es: In einem so eingerichteten Repository
  buchte kein einziger Commit etwas. Der Block setzt die Variable jetzt; echtes
  Node ignoriert sie, damit schreiben beide Frontends dieselbe Zeile.
- **Hooks aus einer älteren Fassung wurden nie repariert.** Die Prüfung verglich
  nur die zwei festgehaltenen Pfade — ein Block mit richtigen Pfaden, sonst aber
  veraltet, galt für immer als gesund. Verglichen wird nun der ganze Block.
- **Einträge gingen mit Kategorie 0 raus.** `category` ist in ProSonata ein
  Pflichtfeld, und ein im Editor angelegter Eintrag bekam nie eine — in der
  Erweiterung fragte schlicht nichts danach. Der Schreibvorgang wird jetzt
  zurückgehalten und benannt: im Panel, in `prosonata status` und nach einem
  Versand, statt mit einem Wert loszuziehen, der nicht buchbar ist.

### Hinzugefügt

- **Die Zeitkategorie im Editor**: ein eigener Befehl, eine Panel-Zeile über dem
  Timer und die Rückfrage direkt nach der Projektwahl — der Weg über den Editor
  ist damit so vollständig wie `prosonata init`.
- **Korrekturen erreichen, was schon unterwegs ist.** Projekt und Kategorie
  werden beim Anlegen in den Eintrag eingefroren; eine Wahl galt deshalb immer
  erst für das Nächste. Eine gewählte Kategorie erreicht nun jeden noch nicht
  fertigen Eintrag des Repositories, und ein korrigiertes Projekt nimmt sie alle
  mit — auch den, in dem der Timer läuft, und auch die, die ProSonata schon
  kennt, deren PUT die neue `projectID` trägt. Liegen bleibt, was abgeschlossen
  ist und dessen Abschluss draussen ist; ein fakturierter Eintrag kann gar nicht
  folgen und bekommt stattdessen einen Nachfolger.
- **Sechs Befehle in der CLI**: `project`, `category`, `grid`, `mode`, `close`
  und `text`. Ohne Argument fragt jeder, mit Argument läuft er durch — einen
  Eintrag abschliessen, seinen Text ändern oder den Modus umschalten braucht
  also die Erweiterung nicht mehr. Abschliessen und Text ändern waren in
  KONZEPT.md §8 von Anfang an vorgesehen; für Modus und Zeitraster gab es
  ausserhalb des Editors überhaupt keinen Weg.
- **„ProSonata: Text des offenen Zeiteintrags ändern"** in der Erweiterung, das
  Gegenstück zu `prosonata text`. Bisher liess sich ein Tippfehler im Trailer
  nur durch einen weiteren Commit korrigieren — oder indem man einen Eintrag
  abschloss, der gar nicht fertig war.

### Geändert

- **Die Oberfläche ist auf Deutsch**: Befehlsnamen, Panel, Dialoge, alle
  Meldungen der CLI und dieser Changelog. ProSonata ist ein deutsches Produkt,
  und die Fachbegriffe der Oberfläche sind es auch. Der Code bleibt englisch.
- Die Kategorie steht in `git config` als `15:Gestaltung` statt als `15`, damit
  das Panel sie benennen kann, ohne die API zu fragen. Eine blosse Id aus einer
  älteren Installation wird weiterhin gelesen.
- `prosonata init` ist die Kontoeinrichtung plus genau das, was `prosonata
  project` tut — der Dialog für Projekt und Kategorie steht einmal im Code statt
  zweimal.

## [0.2.0] — 2026-07-31

Die Einrichtung geschieht jetzt vollständig im Editor, und die Erweiterung kann
in jedem Fenster leben statt nur im Entwicklungshost.

### Behoben

- **Die Projektwahl setzte ein gewähltes Projekt voraus.** Jeder Befehl hing im
  selben Wrapper, der einen vollständigen Kontext verlangt — Repository *und*
  Projekt. Für „Timer starten" ist das richtig, für „Projekt wählen" Unsinn, denn
  genau dafür gibt es den Befehl. Es gibt nun zwei Wrapper: einen, der ein
  konfiguriertes Projekt braucht, und einen, dem ein Git-Repository genügt.
  `chooseProject` las die bekannten Projekte ausserdem aus diesem Kontext, also
  aus etwas, das ohne Projekt nicht existiert; gelesen werden sie jetzt aus der
  Repository-Konfiguration.

### Hinzugefügt

- **Willkommensinhalt mit echten Knöpfen** (`contributes.viewsWelcome`) statt
  Baumzeilen, die nur wie Daten aussehen. Zwei Kontextschlüssel,
  `prosonata.hasAccount` und `prosonata.hasProject`, entscheiden, welcher
  erscheint.
- **`npm run install-local`** verlinkt dieses Repository nach
  `~/.vscode/extensions`, damit die Erweiterung in jedem Fenster ist.
  Aktualisiert wird dann mit `git pull`, einem Build und einem Reload — das
  Nächste an einem automatischen Update ohne Marketplace, den VS Code als
  einzige Quelle je prüft.
- **`npm run install-vsix`** für den Weg über das Paket, mit Versionsnummer.
  Beide entfernen Links, die unter einem früheren Paketnamen liegen geblieben
  sind — zwei Ordner mit derselben Extension-Id würden sonst doppelt geladen.

## [0.1.0] — 2026-07-31

Erste lauffähige Fassung. Nicht veröffentlicht: selbst bauen und die `.vsix`
installieren.

### Hinzugefügt

- **Die Regeln im Kern** (`src/core/tracking.ts`): Segmente und Zeiteinträge, ein
  Eintrag pro Branch und einer pro Commit auf dem Main-Branch, der Commit als
  Trennlinie eines laufenden Segments, das Abschliessen von Hand mit dem
  endgültigen Text und ein Umschalter pro Branch zwischen beiden Modi.
- **Zustandsverwaltung** (`src/core/state-store.ts`) mit Versionszähler, weil
  atomares Ersetzen allein noch immer Änderungen verliert, wenn Hook und Editor
  im selben Moment schreiben. Eine unlesbare Zustandsdatei wird beiseitegelegt
  statt überschrieben — sie ist die einzige Spur von Zeit, die ProSonata nie
  erreicht hat.
- **API-Client** für `projects`, `projecttimecategories` und `projecttimes`,
  dazu ein Doppelgänger im Speicher für die Tests, der das gegen ein Live-Konto
  gemessene Verhalten nachbildet statt des dokumentierten.
- **Aufgeschobener Versand**: Ein Schreibvorgang geht raus, sobald er älter als
  zehn Minuten ist, damit zurückgenommene Commits ProSonata nie erreichen.
  Geschrieben wird die Summe `fremd + eigen`, damit ein zweiter Rechner einen
  Eintrag ergänzt, statt ihn zu überschreiben.
- **Mehrere Rechner**: Ein offener Eintrag wird über die Branch-Kennung in
  seinem Marker wiedergefunden. Die Erholung von einer verlorenen Zustandsdatei
  nimmt denselben Weg — ein Rechner ohne Zustand ist von einem, der den Branch
  nie gesehen hat, nicht zu unterscheiden.
- **`post-commit`-Hook** mit absoluten Pfaden zu Node und zur CLI, weil ein aus
  einem GUI-Git-Client gestarteter Hook eine Umgebung ohne nvm erbt, und mit
  einem Filter, der unkonfigurierte Repositories gar nicht erst Node starten
  lässt.
- **CLI** `prosonata init | start | pause | status | send`.
- **Erweiterung**: Statusleiste mit Sekunden, Panel in der Seitenleiste, Watcher
  auf der Zustandsdatei, HEAD-Beobachtung für Branch-Wechsel, Warnungen bei
  langem Lauf ohne Commit und bei einem Commit ohne Timer, stündliches
  `fetch --prune`, um geschlossene Pull Requests zu bemerken, und die
  Kontoeinrichtung im Editor — das Terminal wird nie gebraucht.
- **Sandbox** (`npm run sandbox`) mit eigenem Zustandsverzeichnis und eigenem
  Repository, damit sich die Erweiterung ausprobieren lässt, ohne ein echtes
  Konto zu berühren.
- **Icons** für Aktivitätsleiste, View und Extension-Seite, nach jedem Export
  von `npm run icons` normalisiert.

### Anmerkungen

- Ein Text über der `detail`-Grenze wird **nicht** gesendet: ProSonata schneidet
  wortlos ab, statt abzulehnen, und ein abgeschnittener Satz auf einer Rechnung
  ist schlimmer als ein Schreibvorgang, der wartet.
- Das Binary heisst `prosonata`, nicht `ps` — dieser Name gehört der
  Unix-Prozessliste.
- Einstellungen pro Repository nutzen die Id als **Subsection**
  (`prosonata.166.category`), weil git einen Schlüssel ablehnt, dessen letzter
  Teil nicht mit einem Buchstaben beginnt.
- Die Erweiterung heisst `:Profitlich` und ist **kein offizielles
  ProSonata-Produkt**. Sie ist so geschrieben, als wäre sie veröffentlicht,
  damit eine spätere Veröffentlichung nichts entwirren muss.
