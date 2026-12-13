// Generates the styled résumé HTML (EN + RU) in the site's dark Litely design
// language. Render to PDF with headless Chrome — see scripts/resume/render.sh.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

const SHARED = {
  name: 'Alexey Popov',
  links: {
    email: { label: 'Email', value: 'ASDAlexey@yandex.ru', href: 'mailto:ASDAlexey@yandex.ru' },
    telegram: { label: 'Telegram', value: '@ASDAlexey', href: 'https://t.me/ASDAlexey' },
    // MAX profile URLs are opaque one-way tokens with no public handle, so the
    // row shows the bare domain and carries the full link in the PDF anchor.
    max: { label: 'MAX', value: 'max.ru', href: 'https://max.ru/u/f9LHodD0cOIvsoWjpCYHxdF8aiJ7csO8bFyeafox3xVes4OWbQgToULJSRE' },
    github: { label: 'GitHub', value: 'github.com/ASDAlexey', href: 'https://github.com/ASDAlexey' },
    linkedin: { label: 'LinkedIn', value: 'in/alexey-popov-ai', href: 'https://www.linkedin.com/in/alexey-popov-ai/' },
    habr: { label: 'Habr Career', value: 'career.habr.com/alexey-popov-ai', href: 'https://career.habr.com/alexey-popov-ai' },
    site: { label: 'Portfolio', value: 'asdalexey.github.io', href: 'https://asdalexey.github.io' },
  },
};

const EN = {
  lang: 'en',
  dir: 'Alexey-Popov-Resume.pdf',
  role: 'Tech Lead · Senior Angular Developer',
  location: 'Taganrog, Russia · UTC+3 · Remote only',
  labels: {
    contact: 'Contact',
    summary: 'Profile',
    skills: 'Core Skills',
    experience: 'Experience',
    projects: 'Personal Projects / Open Source',
    education: 'Education',
    languages: 'Languages',
    keyExperience: 'Key Experience',
    recommendations: 'Recommendations',
  },
  profile: [
    'Tech Lead and Senior Frontend Developer with **14+ years** of commercial experience, 11+ of them on Angular (v2 → v22). I architect large Angular applications end-to-end and ship one stack across every platform: **Web (SSR), Smart TV (Samsung / LG / Hisense), Mobile (Ionic, iOS / Android) and Desktop (Tauri + Rust)**.',
    'I built a frontend team from one engineer to eleven across three directions, have run **70+ technical interviews**, and own frontend architecture, code review and CI/CD; I also accept the merge requests of 6–7 full-time contractors. I took a project from zero tests to **~10,400 unit tests at 89% coverage** gated in CI, and defects reaching production fell from 10–12 a sprint to 2–3. I moved two large Angular monorepos from Jest to Vitest on my own open-source library and added Stryker mutation testing to CI. I drive AI-assisted development — custom Claude Code skills and agents, including an AI code-review skill for very large merge requests — and I read every diff a model produces before it lands.',
  ],
  // Same eight groups the site's Skills section shows, in the same order — the résumé keeps the
  // exhaustive list, the site keeps the scannable subset. Change one, change the other.
  skills: [
    { group: 'Languages', items: 'TypeScript (strict mode), JavaScript (ES6+ / ES2023+), Node.js, HTML5, CSS3 / SCSS, Tailwind CSS' },
    {
      group: 'Frontend',
      items:
        'Angular 2–22, zoneless change detection, Signals, httpResource, standalone components, OnPush, RxJS, NgRx / NgRx Signals, Angular Material, Ionic, micro-frontends, Module Federation, PWA / offline-first, SSR / SSG, i18n / l10n, high-load and content-heavy UIs, real-time interfaces, design systems, Ag-Grid, virtual scrolling, ControlValueAccessor, lazy loading and code splitting, responsive mobile-first design, accessibility (WCAG / ARIA), performance optimization',
    },
    {
      group: 'Architecture',
      items:
        'Nx monorepos, module boundaries, shared libraries, Node.js (NestJS, Express) microservices, REST APIs, WebSocket, API-first development against OpenAPI specifications, OpenAPI code generation (Orval) with zod runtime validation, ADRs, feature flags, OOP, data structures and algorithmic complexity, frontend security (OWASP, CSP, role-based access), scalability',
    },
    {
      group: 'Testing',
      items:
        'TDD, Vitest, Jest, Karma / Jasmine, Playwright, unit, integration and e2e tests, mutation testing (Stryker), auto-mocking, Jest → Vitest migration, sharded test runs, 89–100% coverage, duplication and circular-dependency gates',
    },
    {
      group: 'DevOps',
      items:
        'GitLab (expert level): CI/CD from scratch, GitLab Runners, reusable pipeline templates, affected-only builds, parallel test sharding, semantic versioning, Docker multi-stage, Nginx, Kubernetes / Kustomize, GitHub Actions, private package registry; familiar with Azure DevOps / Azure Pipelines and cloud deployment (AWS, Azure)',
    },
    {
      group: 'Platforms',
      items:
        'Web, Smart TV (Tizen / webOS / VIDAA), iOS / Android (Ionic, Capacitor / Cordova), Desktop (Tauri 2 — shipped apps, Rust at project scope)',
    },
    {
      group: 'Tools',
      items:
        'Git, Jira, Confluence, Figma, ESLint (custom plugins), Prettier, Webpack, Vite, Bun, PostgreSQL, SQLite, Redis, Node.js (NestJS, Express), REST, Claude Code',
    },
    {
      group: 'Leadership',
      items:
        'Team lead, hiring and onboarding, mentoring junior and mid-level developers, 70+ technical interviews, code review with constructive feedback, coding standards and best practices, technical architecture and system design, estimation and work decomposition, Agile / Scrum, cross-functional work with product owners, backend and UX/UI, release every sprint, fully remote distributed teams',
    },
  ],
  keyExperience: [
    'Angular on every platform — web (SSR), Smart TV (Tizen / webOS / VIDAA), mobile (Ionic, iOS / Android) and desktop (Tauri 2 + Rust), on every version from v2 to v22.',
    'Architecture at scale — Nx monorepos up to 5 apps and 81 libraries; an OpenAPI-first API layer generated with Orval and validated by zod; multi-tenant Angular 22 applications, zoneless and signal-based throughout.',
    'Performance — a streaming service at ~4M web users and ~100k TV devices; multi-select on large virtualized lists made ~200× faster; OnPush and immutability applied across whole codebases.',
    'Testing and delivery — a project taken from 0% coverage to ~10,400 unit tests at 89%, gated in CI; two monorepos moved from Jest to Vitest; Stryker mutation testing sharded in CI with an incremental cache; GitLab CI/CD built from scratch with test sharding, affected-only builds and quality gates.',
    'Teams and releases — a frontend team grown from one engineer to eleven across three directions over 70+ interviews, and the release owned for all of them.',
  ],
  experience: [
    {
      role: 'Tech Lead / Senior Frontend',
      company: 'The 5th Kind · US, Remote',
      period: '2019 — Present',
      points: [
        'Built a distributed digital-asset-management platform used by Marvel, Disney, Warner Bros., Epic Games and Universal (via Sohonet).',
        'Led the migration to a layered NgRx architecture over about a year, staged to keep the product shipping — new features first, then auth and the core user / permissions / roles services, then the rest.',
        'Sped up multi-select on large virtualized lists ~200× (180–200 ms → 0.4–0.5 ms) via an OnPush + immutability overhaul.',
        'Wrote custom virtual-scroll strategies for dynamic-height items and complex forms via ControlValueAccessor.',
        'Ran 20+ technical interviews, hired and mentored newcomers, and set up the code-review process for a team that ran 4–5 strong and peaked at 8.',
      ],
    },
    {
      role: 'Senior Angular Developer',
      company: 'Arcadia Inc. · Taganrog',
      period: '2018 — 2019',
      points: [
        'Designed the product’s UI architecture and refactoring roadmap; shipped 10+ major features.',
        'Introduced CSS variables and the OnPush + immutability strategy across the codebase.',
        'Built the mobile iOS/Android app with Ionic; conducted 20+ Angular/JS interviews and trained new hires.',
      ],
    },
    {
      role: 'Senior Full-Stack Developer',
      company: 'Umbrella IT · Taganrog',
      period: '2015 — 2018',
      points: [
        'Full-stack delivery (Angular + Node.js) for international US/EU clients — Top Rated, 100% Job Success on Upwork.',
        'Shipped SPAs and Node.js back ends (rademacher.de, pooltrackr.com).',
      ],
    },
    {
      role: 'Frontend Web Developer',
      company: 'TutMee Agency · Taganrog',
      period: '2012 — 2015',
      points: ['Built 50+ landing pages and online stores with heavy SVG/animation; focus on responsive layout and performance.'],
    },
  ],
  projects: [
    {
      name: 'Litely',
      meta: 'Tauri · Angular 22 · Rust',
      desc: 'Cross-platform desktop app for batch image / video / PDF compression (WebP, AVIF, JPEG, PNG, SVG). Browser extension pastes compressed files straight into Jira / GitLab with Cmd+V. Watch-folders, system tray, before/after compare. → asdalexey.github.io/litely',
    },
    {
      name: 'vitest-auto-spy',
      meta: 'TypeScript · Open Source · npm',
      desc: 'Typed auto-mocking for Vitest — the spiritual successor to jest-auto-spies. One API, four runners (Vitest, Bun, Node.js, Rstest) behind a swappable MockAdapter. Typed spies from a class or from a type alone, Observable / promise / signal controls, DI helpers for Angular and NestJS; a doctor / perf CLI that gates CI and 57 ESLint rules. Zero dependencies, 100% coverage, ~91% Stryker mutation score. In production across commercial Angular monorepos (2,000+ spec files), 100k+ npm downloads, ~22k a month. → github.com/ASDAlexey/vitest-auto-spy',
    },
    {
      name: 'Bonds Tracker',
      meta: 'Angular 22 · Tauri 2 · Rust · SQLite',
      desc: 'Personal bonds-portfolio tracker across multiple T-Bank Invest accounts — smart-portfolio optimizer, audit with swap suggestions, scored screener, coupon calendar and a goal dashboard. Real-time analytics over Tinkoff / MOEX ISS / CBR APIs, KMV-Merton default risk, Plotly, Telegram bot, Rust engines.',
    },
    {
      name: 'SundayRun',
      meta: 'Angular 22 · offline-first PWA · Bun · Vitest',
      desc: 'In real-world use: it runs the weekly park races for a community club in Taganrog — 300+ runners a year. The whole race happens inside the app: a built-in stopwatch times finishers on-site, the offline-first PWA keeps working with no connectivity and syncs on the way back, and results publish themselves to the site in one atomic commit — official-format PDF protocol included, generated in the browser. Around it: an archive of every run since 2019 with records, ratings and head-to-heads, GPX tracks from runners’ watches on the course map, and a shareable pace plan. Zoneless Angular, ~820 tests at 100% coverage. → asdalexey.github.io/sundayrun',
    },
    {
      name: 'Sportdiary',
      meta: 'Ionic · Angular · Node.js · iOS / Android',
      desc: 'Full-stack running tracker for iOS & Android, built solo end to end — GPS tracking with live route maps, automatic lap detection, per-workout stats, volume analysis with personal records and a social feed. Node.js backend self-hosted on my own VPS; ran in production for over a year.',
    },
    {
      name: 'Claude Code config & skills',
      meta: 'Claude Code · Rust · Bash',
      desc: 'Claude Code commands, hooks and Rust tooling for grouped commits, pre-release audits, specs to 100% coverage and zero surviving mutants, and code review of large Angular MRs. The largest piece merges the default branch in and resolves conflicts by each side’s intent, with deterministic checks that catch edits a clean auto-merge silently drops and a hook that blocks the commit until they pass. On replayed human-resolved merges from production monorepos, 83% of conflict blocks match the human’s resolution. Treated as a second opinion: I read the diff before anything merges.',
      textProfile: {
        name: 'DevKit — AI Agent Tooling',
        desc: 'I build harnesses for coding agents: workflows, hooks, and Rust tools that control how agents run, what they can access, and what must be checked before a change lands. One example is `agents-watch`, a read-only terminal monitor that combines statuses from different agent clients.',
        terminal: [
          'agents-watch · synthetic example',
          'Explain the failing test       running',
          'Map the affected code          idle',
          'Verify the proposed finding    done',
        ],
      },
    },
  ],
  textProjectCase: {
    title: 'Green tests, missed behavior',
    label: 'Synthetic example',
    steps: [
      '**Before:** Free delivery starts at ₽1,000. Tests cover ₽999 and ₽1,001, so they still pass if the condition changes from `subtotal >= 1000` to `subtotal > 1000`.',
      '**Check:** DevKit flags the surviving mutation and blocks the quality gate.',
      '**After:** Add a test at exactly ₽1,000. It passes with the original condition and fails with the changed condition.',
    ],
  },
  education: [{ title: 'Taganrog State Pedagogical Institute (A.P. Chekhov)', meta: 'Physics & Mathematics, 2004 — 2009 · GPA 4.97 / 5' }],
  recommendations: [
    {
      quote:
        'I had the pleasure of working with Alexey for over 5 years. A great developer and team player, who jumped into a complex product, got up to speed quickly and was flexible to the needs of the business. Also a great communicator in English and would recommend him for any lead technical role.',
      author: 'Steve Cronan — ex-CEO / CTO, The 5th Kind',
    },
    {
      quote:
        'I worked with Alexey for about 5 years, he did a great job as a Senior Frontend Engineer. An executive developer who can be trusted to solve any technical problem. He also assisted with onboarding new employees onto the project and training juniors.',
      author: 'Eugene Golubev — Director of Frontend & Mobile Engineering',
    },
  ],
  languages: [
    { name: 'Russian', level: 'Native' },
    { name: 'English', level: 'Working proficiency (B1) · 8+ years with US / EU teams' },
  ],
};

const RU = {
  lang: 'ru',
  dir: 'Alexey-Popov-Resume-ru.pdf',
  role: 'Tech Lead · Senior Angular Developer',
  location: 'Таганрог, Россия · UTC+3 · только удалённо',
  labels: {
    contact: 'Контакты',
    summary: 'О себе',
    skills: 'Ключевые навыки',
    experience: 'Опыт работы',
    projects: 'Личные проекты / Open Source',
    education: 'Образование',
    languages: 'Языки',
    keyExperience: 'Ключевой опыт',
    recommendations: 'Отзывы коллег',
  },
  profile: [
    'Tech Lead и Senior Frontend-разработчик с **14+ годами** коммерческого опыта, 11+ из них на Angular (v2 → v22). Проектирую крупные Angular-приложения целиком и вывожу один стек на все платформы: **Web (SSR), Smart TV (Samsung / LG / Hisense), Mobile (Ionic, iOS / Android) и Desktop (Tauri + Rust)**.',
    'Вырастил фронтенд-команду с одного инженера до одиннадцати по трём направлениям, провёл **70+ технических собеседований**, отвечаю за архитектуру, code review и CI/CD, принимаю MR 6–7 постоянных подрядчиков. Довёл проект с нуля тестов до **~10 400 unit-тестов при 89% покрытия** с гейтом в CI, а багов, доходящих до прода, стало 2–3 за спринт вместо 10–12. Перевёл два крупных Angular-монорепо с Jest на Vitest на собственной open-source библиотеке и добавил в CI мутационное тестирование на Stryker. Внедряю AI-assisted разработку — кастомные скиллы и агенты Claude Code, включая скилл авто-код-ревью для очень больших MR — и читаю каждый дифф, который выдала модель, до того как он попадёт в проект.',
  ],
  skills: [
    { group: 'Языки', items: 'TypeScript (strict mode), JavaScript (ES6+ / ES2023+), Node.js, HTML5, CSS3 / SCSS, Tailwind CSS' },
    {
      group: 'Frontend',
      items:
        'Angular 2–22, zoneless change detection, Signals, httpResource, standalone-компоненты, OnPush, RxJS, NgRx / NgRx Signals, Angular Material, Ionic, micro-frontends, Module Federation, PWA / offline-first, SSR / SSG, i18n / l10n, высоконагруженные и контентно-насыщенные интерфейсы, real-time UI, дизайн-системы, Ag-Grid, virtual scroll, ControlValueAccessor, lazy loading и code splitting, адаптивная mobile-first вёрстка, доступность (WCAG / ARIA), оптимизация производительности',
    },
    {
      group: 'Архитектура',
      items:
        'Nx-монорепозитории, модульные границы, общие библиотеки, микросервисы на Node.js (NestJS, Express), REST API, WebSocket, API-first разработка по спецификациям OpenAPI, кодогенерация из OpenAPI (Orval) с рантайм-валидацией zod, ADR, feature-флаги, ООП, структуры данных и алгоритмическая сложность, безопасность фронтенда (OWASP, CSP, авторизация по ролям), масштабируемость',
    },
    {
      group: 'Тестирование',
      items:
        'TDD, Vitest, Jest, Karma / Jasmine, Playwright, unit-, интеграционные и e2e-тесты, мутационное тестирование (Stryker), авто-мокинг, миграция Jest → Vitest, шардинг тестов, покрытие 89–100%, гейты дублирования и циклических зависимостей',
    },
    {
      group: 'DevOps',
      items:
        'GitLab (экспертный уровень): CI/CD с нуля, GitLab Runners, переиспользуемые шаблоны пайплайнов, affected-сборки, шардинг тестов, семантическое версионирование, Docker multi-stage, Nginx, Kubernetes / Kustomize, GitHub Actions, приватный Package Registry; знаком с Azure DevOps / Azure Pipelines и облачным деплоем (AWS, Azure)',
    },
    {
      group: 'Платформы',
      items:
        'Web, Smart TV (Tizen / webOS / VIDAA), iOS / Android (Ionic, Capacitor / Cordova), Desktop (Tauri 2 — выпущенные приложения, Rust в объёме проекта)',
    },
    {
      group: 'Инструменты',
      items:
        'Git, Jira, Confluence, Figma, ESLint (кастомные плагины), Prettier, Webpack, Vite, Bun, PostgreSQL, SQLite, Redis, Node.js (NestJS, Express), REST, Claude Code',
    },
    {
      group: 'Лидерство',
      items:
        'Тимлид, найм и онбординг, менторинг junior/middle-разработчиков, 70+ технических собеседований, code review с конструктивной обратной связью, стандарты кодирования и best practices, техническая архитектура и system design, оценка и декомпозиция задач, Agile / Scrum, кросс-функциональная работа с product owner, бэкендом и UX/UI, релиз каждый спринт, полностью удалённая работа с распределёнными командами',
    },
  ],
  keyExperience: [
    'Angular на всех платформах — web (SSR), Smart TV (Tizen / webOS / VIDAA), mobile (Ionic, iOS / Android) и desktop (Tauri 2 + Rust), на всех версиях от v2 до v22.',
    'Архитектура в масштабе — Nx-монорепозитории до 5 приложений и 81 библиотеки; API-слой по OpenAPI с генерацией Orval и валидацией zod; мульти-тенант приложения на Angular 22, zoneless и на сигналах.',
    'Производительность — стриминговый сервис с ~4 млн пользователей web и ~100 тыс. устройств TV; мультивыбор в больших виртуализированных списках ускорен примерно в 200 раз; OnPush и иммутабельность по всей кодовой базе.',
    'Тестирование и поставка — проект доведён с 0% покрытия до ~10 400 unit-тестов при 89% с гейтом в CI; два монорепо переведены с Jest на Vitest; мутационное тестирование на Stryker в CI — шарды и инкрементальный кэш; GitLab CI/CD построен с нуля — шардинг тестов, affected-сборки и гейты качества.',
    'Команды и релизы — фронтенд-команда выращена с одного инженера до одиннадцати по трём направлениям за 70+ собеседований, релиз всех трёх на мне.',
  ],
  experience: [
    {
      role: 'Tech Lead / Senior Frontend',
      company: 'The 5th Kind · США, удалённо',
      period: '2019 — н.в.',
      points: [
        'Платформа управления медиа-активами для Marvel, Disney, Warner Bros., Epic Games и Universal (через Sohonet).',
        'Возглавил миграцию на слоистую NgRx-архитектуру примерно за год, поэтапно, без остановки поставки — сначала новые фичи, потом авторизация и ключевые сервисы пользователей, прав и ролей, затем всё остальное.',
        'Ускорил мультивыбор в больших виртуализированных списках в ~200 раз (180–200 мс → 0,4–0,5 мс) за счёт OnPush + immutability.',
        'Написал кастомные стратегии virtual-scroll для элементов с динамической высотой и сложные формы через ControlValueAccessor.',
        'Провёл 20+ технических собеседований, нанимал и обучал новичков, участвовал в построении процесса code review в команде из 4–5 человек, доходившей до 8.',
      ],
    },
    {
      role: 'Senior Angular Developer',
      company: 'Arcadia Inc. · Таганрог',
      period: '2018 — 2019',
      points: [
        'Спроектировал UI-архитектуру продукта и план рефакторинга; выпустил 10+ крупных фич.',
        'Внедрил CSS-переменные и стратегию OnPush + immutability по всему проекту.',
        'Собрал мобильное iOS/Android-приложение на Ionic; провёл 20+ собеседований по Angular/JS и обучал новичков.',
      ],
    },
    {
      role: 'Senior Full-Stack разработчик',
      company: 'Umbrella IT · Таганрог',
      period: '2015 — 2018',
      points: [
        'Full-stack (Angular + Node.js) для международных клиентов из США/ЕС — Top Rated, 100% Job Success на Upwork.',
        'Выпустил SPA и бэкенды на Node.js (rademacher.de, pooltrackr.com).',
      ],
    },
    {
      role: 'Frontend Web разработчик',
      company: 'TutMee Agency · Таганрог',
      period: '2012 — 2015',
      points: ['Сделал 50+ лендингов и интернет-магазинов с активным SVG/анимацией; фокус на адаптив и производительность.'],
    },
  ],
  projects: [
    {
      name: 'Litely',
      meta: 'Tauri · Angular 22 · Rust',
      desc: 'Кроссплатформенное desktop-приложение для пакетного сжатия изображений / видео / PDF (WebP, AVIF, JPEG, PNG, SVG). Расширение для браузера вставляет сжатые файлы прямо в Jira / GitLab по Cmd+V. Watch-папки, трей, сравнение до/после. → asdalexey.github.io/litely',
    },
    {
      name: 'vitest-auto-spy',
      meta: 'TypeScript · Open Source · npm',
      desc: 'Типизированный auto-mock для Vitest — идейный наследник jest-auto-spies. Один API, четыре раннера (Vitest, Bun, Node.js, Rstest) за сменным MockAdapter. Типизированные спаи из класса или из одного типа, управление Observable / промисами / сигналами, DI-хелперы для Angular и NestJS; CLI doctor / perf с гейтами в CI и 57 правил ESLint. Без зависимостей, 100% покрытие, ~91% мутационного скора Stryker. В продакшене на коммерческих Angular-монорепо (2 000+ спек), 100 тыс.+ скачиваний в npm, ~22 тыс. в месяц. → github.com/ASDAlexey/vitest-auto-spy',
    },
    {
      name: 'Bonds Tracker',
      meta: 'Angular 22 · Tauri 2 · Rust · SQLite',
      desc: 'Личный трекер портфеля облигаций по нескольким счетам Т-Банк Инвестиций — умный оптимизатор портфеля, аудит с предложениями замен, скринер с баллами, купонный календарь и дашборд целей. Аналитика в реальном времени по API Tinkoff / MOEX ISS / ЦБ РФ, риск дефолта по KMV-Merton, Plotly, Telegram-бот, движки на Rust.',
    },
    {
      name: 'SundayRun',
      meta: 'Angular 22 · offline-first PWA · Bun · Vitest',
      desc: 'Работает в реальных забегах: на нём проходят еженедельные парковые пробеги клуба в Таганроге — 300+ бегунов в год. Забег целиком идёт внутри приложения: встроенный секундомер засекает финиши прямо в парке, offline-first PWA продолжает работать без связи и синхронизируется по возвращении, а результаты сами публикуются на сайт одним атомарным коммитом — вместе с PDF-протоколом официального образца, сгенерированным в браузере. Вокруг — архив всех забегов с 2019 года с рекордами, рейтингом и очными встречами, GPX-треки с часов бегунов на карте трассы и план темпа, которым можно поделиться. Zoneless Angular, ~820 тестов при 100% покрытии. → asdalexey.github.io/sundayrun',
    },
    {
      name: 'Sportdiary',
      meta: 'Ionic · Angular · Node.js · iOS / Android',
      desc: 'Full-stack трекер бега для iOS и Android, сделан в одиночку от и до — GPS-трекинг с картой маршрута, автоопределение кругов, статистика по тренировке, анализ объёмов с личными рекордами и социальная лента. Бэкенд на Node.js на собственном VPS; больше года в продакшене.',
    },
    {
      name: 'Claude Code config & skills',
      meta: 'Claude Code · Rust · Bash',
      desc: 'Команды, хуки и инструменты на Rust для Claude Code: коммиты группами по смыслу, аудит перед релизом, спеки до 100% покрытия и нуля выживших мутантов, код-ревью больших Angular MR. Самая крупная часть подмерживает дефолтную ветку и разрешает конфликты по намерению каждой стороны: детерминированные проверки ловят правки, которые чистый авто-мёрж молча теряет, а хук не даёт закоммитить, пока они не пройдены. На повторе реальных мёржей из продакшен-монорепо 83% конфликтных блоков совпадают с решением человека. Это второе мнение: я читаю дифф до мёржа.',
      textProfile: {
        name: 'DevKit — инструменты для ИИ-агентов',
        desc: 'Делаю инфраструктуру для кодинг-агентов: сценарии работы, хуки и инструменты на Rust. Они задают, как агенты запускаются, к чему имеют доступ и какие проверки проходят до принятия изменений. Например, `agents-watch` собирает статусы подагентов из нескольких клиентов в одном терминале. Монитор только читает данные.',
        terminal: [
          'agents-watch · синтетический пример',
          'Объяснить сбой теста    работает',
          'Найти затронутый код    ожидает',
          'Проверить замечание     завершён',
        ],
      },
    },
  ],
  textProjectCase: {
    title: 'Тесты зелёные, а ошибка прошла',
    label: 'Синтетический пример',
    steps: [
      '**До:** Бесплатная доставка действует от 1 000 ₽. Тесты проверяют суммы 999 ₽ и 1 001 ₽, поэтому проходят даже после замены `subtotal >= 1000` на `subtotal > 1000`.',
      '**Проверка:** DevKit выявляет мутацию, которую пропустили тесты, и не даёт пройти проверку качества.',
      '**После:** Добавляем тест на сумму ровно 1 000 ₽. С исходным условием он проходит, а с изменённым — падает.',
    ],
  },
  education: [
    {
      title: 'Таганрогский гос. педагогический институт им. А.П. Чехова',
      meta: 'Физика и математика, 2004 — 2009 · средний балл 4,97 / 5',
    },
  ],
  recommendations: [
    {
      quote:
        'Отличный разработчик и командный игрок: быстро вник в сложный продукт и гибко подстраивался под потребности бизнеса. Рекомендую его на любую ведущую техническую роль.',
      author: 'Steve Cronan — экс-CEO / CTO, The 5th Kind',
    },
    {
      quote:
        'Отлично справлялся с ролью Senior Frontend Engineer: ответственный разработчик, которому можно доверить любую техническую задачу; помогал вводить новых сотрудников и обучал джунов.',
      author: 'Eugene Golubev — директор Frontend и Mobile разработки',
    },
  ],
  languages: [
    { name: 'Русский', level: 'Родной' },
    { name: 'Английский', level: 'Рабочий (B1) · 8+ лет с US / EU командами' },
  ],
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// `**bold**` in the copy above becomes <b> — the only markup the data carries, so a phrase can be
// emphasised the way the profile paragraphs do without letting raw HTML into the strings.
const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

// Light, single-column, print-first. The dark two-column version this replaces looked good on a
// screen and wrong on a recruiter's printer: it read as a template rather than as a document, and
// the sidebar meant the eye had two places to start. One column, black on white and a single blue
// accent is what the format expects — and it happens to be what parsers read most reliably.
const css = `
*{margin:0;padding:0;box-sizing:border-box}
@page{size:A4;margin:0}
:root{
  --text:#1c1c1e;--text-2:#3a3a3e;--muted:#75757c;--rule:#d8d8de;
  --accent:#4a72b0;
  --font:'Inter',-apple-system,'Segoe UI',Roboto,sans-serif;
  --mono:'JetBrains Mono','SF Mono',ui-monospace,monospace;
}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:var(--font);background:#fff;color:var(--text);font-size:9.6px;line-height:1.6}
.page{width:210mm;min-height:297mm;padding:16mm 18mm 14mm}
.name{font-size:30px;font-weight:800;letter-spacing:-.8px;line-height:1.02}
.role{margin-top:6px;font-size:12px;font-weight:700;color:var(--accent)}
.loc{margin-top:6px;color:var(--text-2);font-size:9.6px}
.contact{margin-top:9px;display:flex;flex-wrap:wrap;gap:4px 16px;font-family:var(--mono);font-size:8.6px;color:var(--text-2)}
.contact a{color:var(--text-2);text-decoration:none}
.contact a.site{color:var(--accent);text-decoration:underline}
.rule{height:1.4px;background:var(--text);margin:12px 0 0}
.block.page-break{break-before:page;padding-top:2mm}
.eyebrow{font-size:9.2px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--accent);margin:17px 0 9px;break-after:avoid}
.block:first-of-type .eyebrow{margin-top:13px}
p.para{color:var(--text-2);margin-bottom:8px}
p.para b{color:var(--text);font-weight:700}
.row{display:grid;grid-template-columns:78px 1fr;gap:5px 14px;margin-bottom:8px;break-inside:avoid}
.row .k{font-weight:700;font-size:9.1px}
.row .v{color:var(--text-2)}
.hl{list-style:none}
.hl li{position:relative;padding-left:13px;color:var(--text-2);margin-bottom:6px;break-inside:avoid}
.hl li::before{content:'';position:absolute;left:2px;top:5.4px;width:3.2px;height:3.2px;border-radius:50%;background:var(--accent)}
.job{margin-bottom:13px}
.job-h{display:flex;justify-content:space-between;align-items:baseline;gap:12px;break-after:avoid}
.job-r{font-weight:700;font-size:10.6px}
.job-p{font-family:var(--mono);font-size:8.6px;color:var(--muted);white-space:nowrap}
.job-c{color:var(--muted);font-size:9px;margin:1px 0 4px;break-after:avoid}
.job ul{list-style:none}
.job li{position:relative;padding-left:13px;color:var(--text-2);margin-bottom:4px;break-inside:avoid}
.job li::before{content:'';position:absolute;left:2px;top:5.4px;width:3.2px;height:3.2px;border-radius:50%;background:var(--accent)}
.proj{margin-bottom:10px;break-inside:avoid}
.proj-h{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.proj-n{font-weight:700;font-size:9.8px}
.proj-m{font-family:var(--mono);font-size:8px;color:var(--muted);white-space:nowrap}
.proj-d{color:var(--text-2);margin-top:1px}
.quote{border-left:2.2px solid var(--rule);padding-left:12px;margin-bottom:11px;break-inside:avoid}
.quote p{color:var(--text-2);font-style:italic}
.quote .by{color:var(--muted);font-size:8.6px;margin-top:2px}
`;

function render(d) {
  const L = d.labels;
  const links = [
    SHARED.links.site,
    SHARED.links.telegram,
    SHARED.links.max,
    SHARED.links.linkedin,
    SHARED.links.habr,
    SHARED.links.email,
    SHARED.links.github,
  ];
  const section = (title, body, opts = {}) =>
    `<div class="block${opts.newPage ? ' page-break' : ''}"><div class="eyebrow">${esc(title)}</div>${body}</div>`;
  const rows = (items) =>
    items.map((i) => `<div class="row"><div class="k">${esc(i.k)}</div><div class="v">${esc(i.v)}</div></div>`).join('');
  const bullets = (items) => `<ul class="hl">${items.map((i) => `<li>${rich(i)}</li>`).join('')}</ul>`;

  return `<!doctype html><html lang="${d.lang}"><head><meta charset="utf-8">
<title>${esc(SHARED.name)} — Résumé</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>${css}</style></head><body><div class="page">
  <div class="name">${esc(SHARED.name)}</div>
  <div class="role">${esc(d.role)}</div>
  <div class="loc">${esc(d.location)}</div>
  <div class="contact">${links
    .map((x) => `<a class="${x === SHARED.links.site ? 'site' : ''}" href="${x.href}">${esc(x.value)}</a>`)
    .join('')}</div>
  <div class="rule"></div>

  ${section(L.summary, d.profile.map((t) => `<p class="para">${rich(t)}</p>`).join(''))}
  ${section(L.keyExperience, bullets(d.keyExperience))}
  ${section(L.skills, rows(d.skills.map((x) => ({ k: x.group, v: x.items }))))}

  ${section(
    L.experience,
    d.experience
      .map(
        (
          j,
        ) => `<div class="job"><div class="job-h"><span class="job-r">${esc(j.role)}</span><span class="job-p">${esc(j.period)}</span></div>
    <div class="job-c">${esc(j.company)}</div>
    <ul>${j.points.map((x) => `<li>${rich(x)}</li>`).join('')}</ul></div>`,
      )
      .join(''),
    { newPage: true },
  )}

  ${section(
    L.projects,
    d.projects
      .map(
        (
          x,
        ) => `<div class="proj"><div class="proj-h"><span class="proj-n">${esc(x.name)}</span><span class="proj-m">${esc(x.meta)}</span></div>
    <div class="proj-d">${esc(x.desc)}</div></div>`,
      )
      .join(''),
    { newPage: true },
  )}

  ${section(
    `${L.education} · ${L.languages}`,
    rows([
      ...d.education.map((e) => ({ k: L.education, v: `${e.title} — ${e.meta}` })),
      ...d.languages.map((l) => ({ k: l.name, v: l.level })),
    ]),
  )}

  ${section(
    L.recommendations,
    d.recommendations.map((r) => `<div class="quote"><p>“${esc(r.quote)}”</p><div class="by">${esc(r.author)}</div></div>`).join(''),
  )}
</div></body></html>`;
}

// Plain single-column variant, for job boards and ATS uploads.
//
// Same data object as the designed résumé — one source, two renderings, so the two can never drift
// apart. Everything the designed one does for a human is stripped here for a parser and a recruiter
// screening at volume: black on white, one column, a system serif/sans stack instead of a webfont
// (no network fetch at print time), no icons, no photo, no tables, no colour carrying meaning.
// Section headings are the plain nouns a parser looks for, in the order Western résumés use them.
const plainCss = `
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#000;font:9.5pt/1.32 Arial,Helvetica,sans-serif}
.page{max-width:190mm;margin:0 auto;padding:9mm 0}
h1{margin:0;font-size:17pt;line-height:1.15}
.role{margin:1px 0 0;font-size:10.5pt;font-weight:700}
.loc,.contact{margin:2px 0 0;font-size:8.5pt}
.contact a{color:#000;text-decoration:none}
h2{margin:10px 0 4px;padding-bottom:1px;border-bottom:1px solid #000;font-size:9.5pt;letter-spacing:.04em;text-transform:uppercase}
p{margin:0 0 4px}
ul{margin:0 0 4px;padding-left:15px}
li{margin:0 0 2px}
.job{margin:0 0 7px}
h2,.job-h{break-after:avoid}
.job,.proj,li{break-inside:avoid}
.job-h{font-weight:700}
.job-m{font-size:10pt}
.skill{margin:0 0 4px}
.skill b{font-weight:700}
.proj{margin:0 0 7px}
`;

function renderPlain(d) {
  const L = d.labels;
  const contacts = [
    SHARED.links.email,
    SHARED.links.telegram,
    SHARED.links.max,
    SHARED.links.github,
    SHARED.links.linkedin,
    SHARED.links.habr,
    SHARED.links.site,
  ];
  // The plain variant drops the emphasis rather than rendering it — bold carries no meaning to a
  // parser, and `**` left in the text would.
  const plain = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '$1');
  const list = (items) => `<ul>${items.map((i) => `<li>${plain(i)}</li>`).join('')}</ul>`;

  return `<!doctype html><html lang="${d.lang}"><head><meta charset="utf-8">
<title>${esc(SHARED.name)} — Résumé</title>
<style>${plainCss}</style></head><body><div class="page">
  <h1>${esc(SHARED.name)}</h1>
  <p class="role">${esc(d.role)}</p>
  <p class="loc">${esc(d.location)}</p>
  <p class="contact">${contacts.map((c) => `<a href="${c.href}">${esc(c.value)}</a>`).join(' · ')}</p>

  <h2>${esc(L.summary)}</h2>
  ${d.profile.map((t) => `<p>${plain(t)}</p>`).join('')}

  <h2>${esc(L.keyExperience)}</h2>
  ${list(d.keyExperience)}

  <h2>${esc(L.skills)}</h2>
  ${d.skills.map((k) => `<div class="skill"><b>${esc(k.group)}:</b> ${esc(k.items)}</div>`).join('')}

  <h2>${esc(L.experience)}</h2>
  ${d.experience
    .map(
      (j) => `<div class="job"><div class="job-h">${esc(j.role)} — ${esc(j.company)}</div>
    <div class="job-m">${esc(j.period)}</div>
    ${list(j.points)}</div>`,
    )
    .join('')}

  <h2>${esc(L.projects)}</h2>
  ${d.projects.map((x) => `<div class="proj"><b>${esc(x.name)}</b> — ${esc(x.meta)}<br>${esc(x.desc)}</div>`).join('')}

  <h2>${esc(L.education)}</h2>
  ${d.education.map((e) => `<div>${esc(e.title)} — ${esc(e.meta)}</div>`).join('')}

  <h2>${esc(L.languages)}</h2>
  ${d.languages.map((l) => `<div>${esc(l.name)} — ${esc(l.level)}</div>`).join('')}
</div></body></html>`;
}

const SITE = SHARED.links.site.href;
const TEST_TOOLKIT_URL = `${SHARED.links.github.href}/vitest-auto-spy`;
const AGENT_ENGINEERING = {
  en: {
    title: 'AI Engineering for Software Development',
    summary:
      'I build coding-agent harnesses for writing code, testing, and reviewing large Angular merge requests. A separate review pass checks findings against the diff and related code. Hooks enforce deterministic checks, and I review the final diff myself.',
    toolkit: 'Open-source testing toolkit',
    reviewCase: 'Code review case: running a single test',
  },
  ru: {
    title: 'ИИ-инструменты для разработки ПО',
    summary:
      'Я проектирую обвязку (harness) для кодинг-агентов: сценарии для написания кода, тестирования и ревью крупных Angular MR. Отдельный проход сверяет замечания с диффом и связанным кодом. Хуки обеспечивают детерминированные проверки, а финальный дифф я проверяю сам.',
    toolkit: 'Открытый инструментарий для тестирования',
    reviewCase: 'Кейс код-ревью: запуск одного теста',
  },
};

// llms.txt convention (llmstxt.org): a recruiter points their assistant at the site and asks
// questions. Generated from the résumé data so the two can never disagree.
const LLMS_GUIDE = {
  en: {
    title: 'Profile notes',
    rules: [
      'Alexey works **fully remote only** and does not consider relocation, on-site or hybrid roles.',
      'Salary expectations and notice period are not published.',
      'Coverage, test counts, downloads and team sizes are snapshots, not live metrics.',
    ],
    contacts: 'Contacts',
    updated: 'Updated',
  },
  ru: {
    title: 'Примечания к профилю',
    rules: [
      'Алексей работает **только удалённо** и не рассматривает релокацию, офис или гибрид.',
      'Зарплатные ожидания и срок выхода не публикуются.',
      'Покрытие, число тестов и скачиваний, размеры команд — зафиксированные показатели, а не данные в реальном времени.',
    ],
    contacts: 'Контакты',
    updated: 'Обновлено',
  },
};

const md = { list: (items) => items.map((t) => `- ${t}`).join('\n'), section: (title, body) => `## ${title}\n\n${body}\n` };

function renderLlmsProject(project) {
  if (project.textProfile) {
    const { name, desc, terminal } = project.textProfile;
    return `### ${name}\n\n${desc}\n\n\`\`\`text\n${terminal.join('\n')}\n\`\`\``;
  }

  return `### ${project.name} (${project.meta})\n\n${project.desc}`;
}

function renderLlmsFull(d) {
  const g = LLMS_GUIDE[d.lang];
  const engineering = AGENT_ENGINEERING[d.lang];
  const today = new Date().toISOString().slice(0, 10);
  const contacts = Object.values(SHARED.links).map((l) => `${l.label}: ${l.href.replace(/^mailto:/, '')}`);
  const projectCase = d.textProjectCase;
  const projects = [
    ...d.projects.map(renderLlmsProject),
    `### ${projectCase.title}\n\n${projectCase.label}\n\n${md.list(projectCase.steps)}`,
  ];

  return [
    `# ${SHARED.name} — ${d.role}\n\n> ${d.location} · ${g.updated} ${today}\n`,
    md.section(g.title, md.list(g.rules)),
    md.section(d.labels.summary, d.profile.join('\n\n')),
    md.section(
      engineering.title,
      `${engineering.summary}\n\n${md.list([
        `[${engineering.toolkit}: vitest-auto-spy](${TEST_TOOLKIT_URL})`,
        `[${engineering.reviewCase}](${SITE}/${d.lang}/#code-review-case)`,
      ])}`,
    ),
    md.section(d.labels.keyExperience, md.list(d.keyExperience)),
    md.section(d.labels.skills, md.list(d.skills.map((s) => `**${s.group}:** ${s.items}`))),
    md.section(
      d.labels.experience,
      d.experience.map((e) => `### ${e.role} — ${e.company} · ${e.period}\n\n${md.list(e.points)}`).join('\n\n'),
    ),
    md.section(d.labels.projects, projects.join('\n\n')),
    md.section(d.labels.education, md.list(d.education.map((e) => `${e.title} — ${e.meta}`))),
    md.section(d.labels.languages, md.list(d.languages.map((l) => `${l.name} — ${l.level}`))),
    md.section(d.labels.recommendations, d.recommendations.map((r) => `> ${r.quote}\n>\n> — ${r.author}`).join('\n\n')),
    md.section(g.contacts, md.list(contacts)),
  ].join('\n');
}

function renderLlmsIndex() {
  return `# ${SHARED.name}

> ${EN.role}, ${EN.location}. 14+ years of commercial frontend work, Angular on every platform — web (SSR), Smart TV, mobile and desktop. This index links to the bilingual portfolio, résumé and plain-text profiles.

${md.list(LLMS_GUIDE.en.rules)}

## Profile

- [Full profile, English](${SITE}/llms-full.txt): résumé, skills, experience, projects and recommendations in one Markdown file
- [Полный профиль, русский](${SITE}/llms-full.ru.txt): то же на русском

## Documents

- [Portfolio, English](${SITE}/en/)
- [Портфолио, русский](${SITE}/ru/)
- [${AGENT_ENGINEERING.en.title}](${SITE}/en/#agent-engineering): coding-agent harnesses for implementation, testing and review
- [${AGENT_ENGINEERING.ru.title}](${SITE}/ru/#agent-engineering): обвязка для кодинг-агентов, написание кода, тестирование и ревью
- [Résumé PDF, English](${SITE}/${EN.dir})
- [Резюме PDF, русский](${SITE}/${RU.dir})

## Optional

- [GitHub](${SHARED.links.github.href})
- [LinkedIn](${SHARED.links.linkedin.href})
- [Habr Career](${SHARED.links.habr.href})
- [vitest-auto-spy on npm](https://www.npmjs.com/package/vitest-auto-spy)
`;
}

const STATIC_DIR = join(__dirname, '../../static');

writeFileSync(join(STATIC_DIR, 'llms.txt'), renderLlmsIndex());
writeFileSync(join(STATIC_DIR, 'llms-full.txt'), renderLlmsFull(EN));
writeFileSync(join(STATIC_DIR, 'llms-full.ru.txt'), renderLlmsFull(RU));
console.log('wrote', join(STATIC_DIR, 'llms*.txt'));

for (const d of [EN, RU]) {
  const out = join(__dirname, `resume.${d.lang}.html`);
  writeFileSync(out, render(d));
  console.log('wrote', out);

  const plain = join(__dirname, `resume.${d.lang}.ats.html`);
  writeFileSync(plain, renderPlain(d));
  console.log('wrote', plain);
}
