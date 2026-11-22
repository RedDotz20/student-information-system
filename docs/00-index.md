# Student Information System — Documentation

> This is a staff-only K-12 student information system for Immaculate Heart of Mary School. It replaces the
> registrar's master-list workbook: learners, enrollments, sections, documents, subsidies,
> personnel, grades, SF9 report cards and the printable reports the registrar used to build by hand.

**Status:** Living doc · **Last updated:** 2026-11-22 (after phase 8)

## Start here

- **New to the project?** Read the [PRD/SRS](./01-prd-srs.md), then [Architecture](./02-architecture.md).
- **Changing the database?** Read the [Data Model](./03-data-model.md) and the [ERD](./04-erd.md).
- **Calling the backend?** Read the [API Documentation](./05-api-documentation.md).
- **Running it locally?** Start with the [README](../README.md), then [Technical Setup](./06-technical-setup.md) for troubleshooting.
- **Want to know what changed and when?** Read [Changes by Phase](./10-phase-changes.md).

## Document map

| Doc | What it covers |
|---|---|
| [01 — PRD/SRS](./01-prd-srs.md) | Users, scope, requirements, assumptions |
| [02 — Architecture](./02-architecture.md) | Structure, module boundaries, SOLID rationale, key decisions |
| [03 — Data Model](./03-data-model.md) | Every table and the rules the database enforces |
| [04 — ERD](./04-erd.md) | Diagram of the schema |
| [05 — API Documentation](./05-api-documentation.md) | Table access through the Data API, RPC functions, storage |
| [06 — Technical Setup](./06-technical-setup.md) | Local development beyond the README; known problems and fixes |
| [07 — Testing Strategy](./07-testing-strategy.md) | Test levels, what each covers, rules for test data |
| [08 — Deployment Strategy](./08-deployment-strategy.md) | CI, hosted setup, migrations, rollback |
| [09 — Security Strategy](./09-security-strategy.md) | Access control, personal data, threat model |
| [10 — Changes by Phase](./10-phase-changes.md) | What each delivery phase (0–8) changed |

## Conventions

- Each fact is written down once. Other docs link to it instead of repeating it. For example, every column is described only in the [Data Model](./03-data-model.md).
- The README owns the setup commands and the script list. These docs link to it.
- Every doc carries a status line and a last-updated date. Update the date when you change a doc.
- Diagrams use Mermaid, which renders on GitHub.
