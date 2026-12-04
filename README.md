# Alexey Popov — Tech Lead · Senior Angular Developer

**14+ years shipping frontend, 11+ on Angular (v2 → v22).** One stack across every platform — Web (SSR),
Smart TV, Mobile (Ionic) and Desktop (Tauri + Rust). Taganrog, Russia · UTC+3 · **remote only**.

[![CI / Deploy](https://github.com/ASDAlexey/ASDAlexey.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/ASDAlexey/ASDAlexey.github.io/actions/workflows/ci.yml)
![Coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)
![Mutation](https://img.shields.io/badge/mutation-Stryker-brightgreen)
![Tests](https://img.shields.io/badge/tests-Vitest%205-6E9F18?logo=vitest&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-22.2-brightgreen?logo=angular&logoColor=white)
![Lighthouse](https://img.shields.io/badge/Lighthouse-A11y%20·%20SEO%20·%20BP%20100-success)

|                             |                                                                                                                                                                                                                                   |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🌐 **Portfolio site**       | [asdalexey.github.io/en](https://asdalexey.github.io/en/) · [русская версия](https://asdalexey.github.io/ru/)                                                                                                                     |
| 📄 **Résumé (PDF)**         | [English](https://asdalexey.github.io/Alexey-Popov-Resume.pdf) · [Русский](https://asdalexey.github.io/Alexey-Popov-Resume-ru.pdf)                                                                                                |
| 🧠 **Ask your AI about me** | point any assistant at [`llms.txt`](https://asdalexey.github.io/llms.txt) — the full profile in one file ([EN](https://asdalexey.github.io/llms-full.txt) · [RU](https://asdalexey.github.io/llms-full.ru.txt))                   |
| 💬 **Contact**              | [Telegram @ASDAlexey](https://t.me/ASDAlexey) · [LinkedIn](https://www.linkedin.com/in/alexey-popov-ai/) · [Habr Career](https://career.habr.com/alexey-popov-ai) · [TenChat](https://tenchat.ru/asdalexey) · ASDAlexey@yandex.ru |

---

## What I'm strongest at

### 🏗️ Architecture and technical leadership

- Architect large Angular applications end to end — Nx monorepos up to **5 apps and 81 libraries**, an
  OpenAPI-first API layer generated with Orval and validated by zod, multi-tenant Angular 22 apps,
  zoneless and signal-based throughout.
- Grew a frontend team **from one engineer to eleven** across three directions, hiring every engineer
  myself over **70+ technical interviews**; own architecture, code review and the release.
- Performance at scale — a streaming service at ~4M web users and ~100k TV devices; multi-select on
  large virtualized lists made **~200× faster** through an OnPush + immutability overhaul.

### 🧪 Testing — a core strength, not a checkbox

- Took a project **from 0% coverage to ~10,400 unit tests at 89%**, gated in CI; defects reaching
  production fell from 10–12 a sprint to 2–3. Greenfield projects and shared libraries sit at **100%**.
- Moved **two large Angular monorepos from Jest to Vitest** — 2,000+ spec files — onto my own library.
- Author of **[vitest-auto-spy](https://github.com/ASDAlexey/vitest-auto-spy)** — typed auto-mocking for
  Vitest, Bun, Node and Rstest, 100k+ npm downloads, ~22k a month, 100% coverage, ~91% Stryker mutation score.
- **Mutation testing (StrykerJS)** in CI with a 100% break threshold — coverage says a line ran,
  mutation says a test would notice it breaking.

### 🚀 CI/CD

- GitLab CI/CD built from scratch on Kubernetes runners — reusable templates, affected-only builds,
  **parallel test sharding** (thousands of tests per shard in seconds), merged coverage, mutation
  shards with an incremental cache, duplication / circular-dependency / performance gates.
- This repository runs the same model on GitHub Actions — see [How this repo is built](#how-this-repo-is-built).

### 🧠 AI-assisted engineering

- Build my own **Claude Code tooling**: commands, hooks and Rust tools for grouped commits, pre-release
  audits, specs written to 100% coverage and zero surviving mutants, and code review of huge Angular MRs.
- A **merge assistant** that resolves conflicts by each side's intent, with deterministic checks that catch
  the edit a clean auto-merge silently drops. On replayed human-resolved merges from production monorepos,
  **83% of conflict blocks match the human resolution**, and specs pass more often on its result.
- AI output is a second opinion, never an authority — I read every diff before it lands.

---

## Open source and projects

| Project                                                                                                                                                                           | What it is                                                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **[vitest-auto-spy](https://github.com/ASDAlexey/vitest-auto-spy)** · [docs](https://asdalexey.github.io/vitest-auto-spy/) · [npm](https://www.npmjs.com/package/vitest-auto-spy) | Typed auto-mocking for Vitest — spies from a class or a type, Observable / promise / signal controls, Angular DI helpers, a `doctor` / `perf` CLI that gates CI, 57 ESLint rules. Used in production across commercial Angular monorepos. |
| **[SundayRun](https://asdalexey.github.io/sundayrun/)** · [code](https://github.com/ASDAlexey/sundayrun)                                                                          | Runs the weekly park races of a community club — 300+ runners a year. Offline-first PWA stopwatch, atomic publishing, in-browser PDF protocols, a full results archive with records, ratings and GPX tracks. ~820 tests at 100% coverage. |
| **[Litely](https://asdalexey.github.io/litely/)**                                                                                                                                 | Cross-platform desktop app (Tauri + Angular 22 + Rust) for batch image / video / PDF compression, with a browser extension that pastes into Jira / GitLab.                                                                                |
| **Bonds Tracker**                                                                                                                                                                 | Personal bonds-portfolio tracker — Angular 22 + Tauri 2 + Rust, real-time analytics over Tinkoff / MOEX / CBR APIs.                                                                                                                       |
| **Sportdiary**                                                                                                                                                                    | Full-stack running tracker for iOS & Android built solo — GPS tracking, lap detection, social feed; ran in production for over a year.                                                                                                    |

## Experience

| Period         | Role                                                                                                                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2019 — present | **Tech Lead / Senior Frontend** — The 5th Kind (US, remote): the digital-asset platform film and TV production runs on, used by Marvel, Disney, Warner Bros., Epic Games and Universal |
| 2018 — 2019    | **Senior Angular Developer** — Arcadia Inc.                                                                                                                                            |
| 2015 — 2018    | **Senior Full Stack Developer** — Umbrella IT · Top Rated, 100% Job Success on Upwork                                                                                                  |
| 2012 — 2015    | **Frontend Web Developer** — TutMee Agency                                                                                                                                             |

Full details, recommendations and screenshots are on the [site](https://asdalexey.github.io/en/) and in the
[résumé](https://asdalexey.github.io/Alexey-Popov-Resume.pdf).

---

## How this repo is built

The site itself is the demo: a production-grade **Angular 22.2** application, bilingual, prerendered for
SEO, and tested at 100% — with every gate in CI.

- **Angular 22.2** — standalone, **zoneless**, signals, `inject()`, strict TypeScript, incremental hydration.
- **Bilingual (EN / RU)** — `@angular/localize`, prerendered `/en/` and `/ru/`, browser-language redirect.
- **SEO** — static prerendering, per-locale meta / Open Graph, `hreflang` + canonical, JSON-LD, sitemap,
  and [`llms.txt`](https://asdalexey.github.io/llms.txt) generated from the same data as the résumé.
- **Tests** — Vitest 5 on `@angular/build:unit-test`, happy-dom, `vitest-auto-spy` everywhere, 100%
  coverage gate, StrykerJS mutation testing, the strictest spec lint bar (`@vitest/eslint-plugin`,
  every `vitest-auto-spy` rule, `strict-type-checked`).
- **Quality gates** — Prettier, ESLint 10 (+ custom rules), Stylelint, TypeScript, madge, jscpd,
  Lighthouse (A11y / BP / SEO at 100 on both locales), a weight budget on the deploy.
- **CI/CD** — GitHub Actions as reusable workflows: sharded unit tests → merged coverage gate,
  mutation shards, doctor / perf gates, build → Lighthouse → deploy. Details in [`docs/ci.md`](docs/ci.md).

<details>
<summary>Local development</summary>

```bash
bun install
bun run start          # http://localhost:4200/ (source locale, EN)
bun run start:ru       # Russian locale
bun run build          # production build, both locales, prerendered
bun run test:coverage  # Vitest with the 100% coverage gate
bun run test:mutation  # StrykerJS
bun run check:code-quality
bun run resume         # re-render both résumé PDFs and llms.txt
```

</details>
