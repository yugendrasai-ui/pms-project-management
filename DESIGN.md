# DESIGN.md: Docket (Project & Task Management Workspace)

## Identity & Character
- **Product Name**: Docket
- **Audience**: Engineering teams, technical leads, and hiring reviewers evaluating full-stack craft and policy-driven access control.
- **Personality**: Architectural, crisp, and tactile. Inspired by an engineer's precision draftsheet and studio ledger rather than glossy consumer SaaS templates.
- **Identity Motif**: Structural `1px` hairline frames, sharp architectural radii (`4px` controls, `6px` cards/panels, never all-pill), tabular numerals, and explicit monospaced PBAC policy tags (`task:update`, `task:delete`) that make authorization state transparent in the interface.

## Design Read & Dials
Reading this as: Project & task management web application for engineering teams, in a light-first architectural studio style (deep Prussian Navy navigation rail + warm paper canvas + semantic priority color coding, with a full charcoal-slate dark mode toggle), dial **ENERGY 3 / RHYTHM 2 / MOTION 1**.

- **ENERGY 3 (Bold & Expressive Studio)**: Deep Prussian Navy navigation & auth anchor (`#162A45`), crisp paper surfaces, vibrant semantic color coding for priorities (Red High, Amber Medium, Blue Low) and statuses (Slate Todo, Amber In Progress, Emerald Completed).
- **RHYTHM 2 (Consistent with purposeful breaks)**: Persistent left workspace rail + varied main content blocks (compact KPI strip, asymmetric project index / board columns, structured detail inspector).
- **MOTION 1 (Restrained)**: Instant hover/focus feedback, clean drag-and-drop transitions, subtle state changes; all non-essential motion disabled under `prefers-reduced-motion: reduce`.

## Color System (R-29: 2 Core Colors + 1 Accent + Neutrals)
### Light Mode (Default: Warm Draftsheet)
- **Canvas Background**: `#F5F2EB` (Warm Limestone)
- **Elevated Surface / Card**: `#FFFDF9` (Paper White)
- **Subtle Surface / Rail**: `#EDE8DC` (Draft Stone)
- **Hairline Border**: `#D7CFC0`
- **Primary Ink**: `#17191C` (contrast > 14:1 on `#FFFDF9`)
- **Secondary Ink**: `#4D535B` (contrast > 7:1 on `#FFFDF9`)
- **Core Color 1 (Structural)**: `#1E3A5F` (Prussian Navy: active navigation, primary structural headers)
- **Core Color 2 (Completion / Pass)**: `#265C42` (Deep Sage: `Completed` status, passing PBAC checks)
- **Deliberate Accent (Action / High Priority)**: `#C84B31` (Signal Vermilion: primary CTAs, `High` priority marker, active focus accents; white `#FFFDF9` text on `#C84B31` meets WCAG AA 4.7:1+)
- **High Priority**: `#B91C1C` text on `#FEE2E2` surface (WCAG AA compliant Red)
- **Medium Priority**: `#9A3412` text on `#FFEDD5` surface (WCAG AA compliant Amber/Orange)
- **Low Priority**: `#1D4ED8` text on `#DBEAFE` surface (WCAG AA compliant Blue)
- **In-Progress Semantic Tone**: `#92400E` text on `#FEF3C7` surface (WCAG AA compliant)

### Dark Mode (Supported via Working Toggle: Charcoal Slate)
- **Canvas Background**: `#13161A`
- **Elevated Surface / Card**: `#1B1F25`
- **Subtle Surface / Rail**: `#171A1F`
- **Hairline Border**: `#2E343E`
- **Primary Ink**: `#F0EEE9`
- **Secondary Ink**: `#A9B0BA`
- **Core Color 1**: `#6B9AD0`
- **Core Color 2**: `#57A77E`
- **Deliberate Accent**: `#E0654A` (dark-ink `#13161A` or adjusted high-contrast button fill `#C84B31` with `#FFFDF9` text)

## Typography (R-06)
- **Headings**: `Plus Jakarta Sans` (weights 600, 700; tight `-0.02em` tracking on H1/H2 for architectural authority)
- **Body & Controls**: `IBM Plex Sans` (weights 400, 500, 600; `font-variant-numeric: tabular-nums` on counts, dates, and pagination)
- **Identifiers & Policy Badges Only**: `IBM Plex Mono` (task keys like `DOC-14`, PBAC rule names like `task.delete`; never used for large page headings)

## Layout, Assets & Functional Scope (R-23, R-24, R-27)
- **Navigation (Real Routes Only)**:
  - `/login` and `/register` (clean split layout: concise product specification on the left, focused auth form on the right; no fake testimonials or marketing fluff)
  - `/dashboard` (live DB statistics: Total Projects, Active Projects, Total Tasks, Completed Tasks, Pending Tasks; recent activity timeline; quick project jump)
  - `/projects` (searchable project list + create project modal)
  - `/projects/:id` (project header, member management panel, task search/status/priority filters, paginated task list + Kanban drag-and-drop view toggle, create task modal)
  - `/tasks/:id` (full task detail view, inline edit/completion rules, PBAC action explanation, activity audit trail)
  - `/policies` (read-only viewer of the live YAML PBAC policy configuration so reviewers can inspect rules directly)
- **Assets (R-23)**:
  - **Logo**: Custom minimal geometric SVG square-bracket mark paired with the `Docket` wordmark.
  - **Avatars**: Deterministic initial-based monograms using restrained palette tones (no generated/stock portraits).
  - **Data**: 100% computed from PostgreSQL/SQLite; empty, loading, and error states designed for every view.
