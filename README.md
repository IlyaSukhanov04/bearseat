<p align="center">
  <img src="docs/banner.svg" alt="bearseat: timetables that fit, seats when they open" width="100%">
</p>

<h1 align="center">bearseat</h1>

<p align="center">
  Conflict-free timetables and open-seat alerts for University of Alberta students.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-ffdb05" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript, strict">
  <a href="aws/template.yaml"><img src="https://img.shields.io/badge/AWS-Lambda%20%2B%20DynamoDB-ff9900" alt="AWS Lambda and DynamoDB"></a>
  <img src="https://img.shields.io/badge/UofA-North%20Campus-007c41" alt="University of Alberta, North Campus">
</p>

![bearseat demo](docs/demo.gif)

Pick your courses and bearseat tries every combination of lectures, labs and seminars, then ranks the
ones that fit by your rules. When the section you want is full, a small AWS stack watches it and
messages you when a seat opens.

> [!NOTE]
> The built-in sections are **sample data**. Course titles, units and lecture/lab structure follow the
> U of A catalogue, but times, rooms and enrolment are made up. Import a [snapshot](docs/snapshot-format.md)
> to plan with real ones. bearseat is a student project and isn't affiliated with the University of Alberta.

## Features

- **An exact solver.** Schedules are ranked by branch and bound, and the tests check the ranking against
  brute force. A typical five-course term takes a few milliseconds.
- **Rules you can prefer or insist on.** No classes before 11 a.m., no Friday labs, and a limit on
  back-to-back walks can each be *Off*, *Prefer* or *Must*. Compact days is a switch.
- **Real walking times.** Distances between 12 North Campus buildings are routed over OpenStreetMap
  footpaths, and back-to-back classes show the walk between them.
- **Edmonton winter mode.** Routes go through pedways where they connect, and schedules lose points for
  minutes spent outside.
- **Reasons, not just results.** Every score has a breakdown. If nothing fits, bearseat names the course
  or the pair of courses in the way.
- **Calendar export.** One `.ics` file for Google or Apple Calendar that skips holidays and reading week.
  Alberta stopped changing its clocks in 2026, so times are written in UTC to stay right after November 1
  even in apps that haven't caught up.
- **Seat alerts.** A Lambda checks every 5 minutes and sends one Discord or email message per opening.

## Quick Start

### Local

You need Node 22.12 or newer.

```sh
npm install
npm run dev
```

Try the seat watcher without an AWS account:

```sh
npm run watch:mock                      # watches CMPUT 302 LEC A1 in a pretend registration week
npm run watch:mock -- watchlist.json    # watches what you exported from the app
```

Set `DISCORD_WEBHOOK_URL` first to send the mock alerts to your own channel.

### AWS Deploy

The watcher needs two things from you:

1. **A snapshot URL.** Bear Tracks has no public API, so you supply the data: host a JSON file in the
   [snapshot format](docs/snapshot-format.md) at an `https://` address and keep it up to date. Alerts are
   only as fresh as that file.
2. **Somewhere to send alerts.** A Discord webhook (Channel settings, Integrations, Webhooks), an email
   address, or both.

Then deploy with either tool.

<details open>
<summary><b>AWS SAM</b></summary>

```sh
npm run lambda:build
sam deploy --guided --template-file aws/template.yaml
```

</details>

<details>
<summary><b>Terraform</b></summary>

```sh
npm run lambda:build
cd infra
cp terraform.tfvars.example terraform.tfvars   # fill this in
terraform init
terraform apply
```

</details>

Finally, tick *Watch* on the full sections in the app, choose **Export watchlist**, and load it into the
table named in the deploy output:

```sh
npm run watch:import -- watchlist.json --table <table name>
```

Add `--replace` to also drop watches that are no longer in the file.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React app] --> Solver[Solver]
    Solver --> Campus[Campus graph]
    UI --> ICS[.ics export]
  end
  subgraph AWS
    Cron[EventBridge<br>every 5 min] --> Lambda[Watcher Lambda]
    Lambda <--> Table[(DynamoDB<br>watches)]
    Lambda --> SNS[SNS email]
  end
  UI -- watchlist.json --> Table
  Snapshot[Snapshot JSON] --> UI
  Snapshot --> Lambda
  Lambda --> Discord[Discord webhook]
```

| Path | What's there |
|---|---|
| `src/solver/` | `slots.ts` turns courses into choices, `score.ts` prices them, `solve.ts` searches |
| `src/data/campus.ts` | Building graph and shortest or warmest route between two rooms |
| `src/data/catalog/` | Sample Fall 2026 sections |
| `src/core/` | Shared types, snapshot parsing and the `.ics` writer |
| `aws/src/` | The watcher: diffing, storage, notifications and the Lambda handler |
| `aws/template.yaml`, `infra/main.tf` | The same stack for SAM and Terraform |

**How ranking works.** A schedule starts at 100 and loses points for each section (early starts, Friday
labs), each back-to-back pair (walking, time outside) and the week as a whole (days on campus, gaps).
None of those are ever negative, so a half-built schedule that already costs more than the tenth best
can be dropped along with everything below it.

**How alerts stay quiet.** Each watch remembers the last open-seat count, and only going from full to
open sends a message. The count is saved after a message is accepted, so if Discord is down the alert
goes out on a later check while the seat is still open.

## Campus Walking Matrix

Minutes from one classroom to the next by the shortest route, at 4.8 km/h plus a minute for stairs and
doors. These are estimates from map data, not stopwatch times.

| | CSC | ETLC | CAB | CCIS | TORY | ECHA | BUS | SAB | NREF | DICE | HUM | ESB |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| **CSC** | · | 3 | 3 | 4 | 6 | 9 | 6 | 4 | 3 | 4 | 8 | 5 |
| **ETLC** | 3 | · | 5 | 4 | 7 | 10 | 7 | 6 | 2 | 2 | 9 | 6 |
| **CAB** | 3 | 5 | · | 4 | 4 | 9 | 4 | 3 | 5 | 6 | 6 | 4 |
| **CCIS** | 4 | 4 | 4 | · | 4 | 11 | 5 | 5 | 5 | 5 | 7 | 3 |
| **TORY** | 6 | 7 | 4 | 4 | · | 12 | 2 | 6 | 8 | 8 | 4 | 2 |
| **ECHA** | 9 | 10 | 9 | 11 | 12 | · | 11 | 7 | 10 | 12 | 12 | 12 |
| **BUS** | 6 | 7 | 4 | 5 | 2 | 11 | · | 5 | 8 | 8 | 3 | 3 |
| **SAB** | 4 | 6 | 3 | 5 | 6 | 7 | 5 | · | 6 | 7 | 6 | 6 |
| **NREF** | 3 | 2 | 5 | 5 | 8 | 10 | 8 | 6 | · | 4 | 10 | 7 |
| **DICE** | 4 | 2 | 6 | 5 | 8 | 12 | 8 | 7 | 4 | · | 10 | 6 |
| **HUM** | 8 | 9 | 6 | 7 | 4 | 12 | 3 | 6 | 10 | 10 | · | 5 |
| **ESB** | 5 | 6 | 4 | 3 | 2 | 12 | 3 | 6 | 7 | 6 | 5 | · |

`HUM` is the Humanities Centre (`HC` on campus signs) and `DICE` is the Donadeo Innovation Centre for
Engineering (`ICE`).

Winter mode follows the pedways and shared walls on the map, which form three separate groups:

- **Engineering:** SUB, AgFor, GSB, NREF, ETLC, Mechanical, CME, DICE
- **Science:** Cameron, CAB, Chemistry, CCIS, ESB
- **Arts:** TORY, BUS, HUB, HUM

Within a group you can stay inside the whole way. Between groups, or to reach CSC, ECHA or SAB, there's
always a stretch outdoors, and winter mode picks the route that keeps it short. Run
`npm run campus:matrix -- --winter` for that table, or `npm run campus:build` to rebuild the distances from
current map data.

## Testing

```sh
npm test            # solver, campus, calendar, snapshot and Lambda tests
npm run build       # type-check and production build
```

The solver is compared with brute force over 20 combinations of courses and rules. The watcher tests run
against a real local HTTP server. CI also does the mock run and validates both infrastructure templates.

## License

[MIT](LICENSE) © 2026 Ilya Sukhanov

Walking distances are derived from map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
available under the [Open Database License](https://opendatacommons.org/licenses/odbl/).
