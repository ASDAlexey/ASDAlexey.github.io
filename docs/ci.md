# CI/CD

Пайплайн собран по образцу GitLab-пайплайнов, которые я строю для коммерческих проектов: одно место
знает про рантайм и кэш, стадии лежат отдельными файлами, а корневой файл — это граф, который
читается целиком за десять секунд.

```
quality ─────────────────────────────────────┐
test: unit-tests ×4 ─┬→ coverage-check (merge) ├→ build → lighthouse → deploy (только main)
                     └→ doctor-perf            │
      mutation-tests ×2 ───────────────────────┘
```

## Файлы

| Файл                                   | Что это                                                                     |
| -------------------------------------- | --------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`             | Граф пайплайна: кто за кем, что запускается на PR, что на `main`            |
| `.github/workflows/quality.yml`        | Три параллельных job'а: линтеры + типы, jscpd, madge                        |
| `.github/workflows/test.yml`           | 4 шарда Vitest → слияние покрытия и гейт 100%, doctor/perf, 2 шарда Stryker |
| `.github/workflows/build.yml`          | Сборка обеих локалей, сборка корня сайта, бюджет веса, артефакты            |
| `.github/workflows/lighthouse.yml`     | Аудит обеих локалей на собранном артефакте                                  |
| `.github/workflows/deploy.yml`         | Публикация на GitHub Pages                                                  |
| `.github/actions/setup/`               | Composite action: Bun, кэш зависимостей, установка с ретраями               |
| `.github/scripts/bun-install-retry.sh` | `bun install` с тремя попытками и таймаутом                                 |
| `lighthouserc.json`                    | Пороги Lighthouse                                                           |

Соответствие с эталоном: `.github/actions/setup` — это `.bun-install` + `.use-bun-cache`,
`quality.yml` — `code-quality` / `jscpd` / `detected-circular-dependencies`, `test.yml` —
`unit-tests` (4 шарда) + `coverage-check` + `vitest-auto-spy-doctor-perf` + `mutation-tests` (2 шарда), `concurrency` в `ci.yml` — `interruptible: true`.

## Что проверяется

| Гейт                        | Команда                   | Падает, когда                                               |
| --------------------------- | ------------------------- | ----------------------------------------------------------- |
| Prettier                    | `bun run prettier:check`  | форматирование разъехалось                                  |
| ESLint (+ локальный плагин) | `bun run eslint`          | нарушены конвенции проекта                                  |
| Stylelint                   | `bun run stylelint:check` | нарушены правила SCSS                                       |
| TypeScript                  | `bun run typecheck`       | не сходятся типы приложения или спеков                      |
| jscpd                       | `bun run jscpd`           | дублирование в `src/` выше 1.5%                             |
| madge                       | `bun run madge`           | появился цикл зависимостей                                  |
| Vitest (4 шарда)            | `bun run test:ci`         | упал тест в шарде                                           |
| Покрытие (слитое)           | `tooling merge-coverage`  | покрытие шардов в сумме ниже 100%                           |
| doctor                      | `vitest-auto-spy doctor`  | дефект набора тестов, который не роняет прогон              |
| perf                        | `vitest-auto-spy perf`    | файл или тест дольше бюджета относительно медианы           |
| Stryker (2 шарда)           | `bun run test:mutation`   | выжил хоть один мутант (break 100%)                         |
| Сборка                      | `bun run build`           | не собирается или превышен бюджет `angular.json`            |
| Вес деплоя                  | `bun run size`            | что-то потяжелело сверх бюджета                             |
| Lighthouse                  | job `lighthouse`          | A11y / Best Practices / SEO не 100, TBT или CLS выше порога |

Первые пять шагов внутри `code-quality` идут с `if: !cancelled()` — один пуш показывает **все**
проблемы сразу, а не по одной за перезапуск.

## Кэш зависимостей

Кэшируется `~/.bun/install/cache` по ключу от `bun.lock`. На pull request'ах composite action
получает `cache-policy: read` — четыре параллельных job'а не гоняются наперегонки, кто первый
зальёт один и тот же архив. Кэш для конкретного `bun.lock` пишет прогон на `main`; ветки его
читают (правило GitHub: ветка видит свой скоуп и скоуп default-ветки).

## Lighthouse: почему Performance — предупреждение

Аудит идёт по артефакту сборки, который раздаёт `python3 -m http.server`: без gzip, без
`Cache-Control`. На таком сервере Performance физически не может быть похож на продовый — при
100 по остальным категориям он даёт 69–70, потому что FCP и LCP тянут вниз несжатые байты.
Поэтому:

- **error** — `categories:accessibility`, `categories:best-practices`, `categories:seo` (ровно
  100, как обещает бейдж в README);
- **error** — `total-blocking-time` (≤ 300 мс) и `cumulative-layout-shift` (≤ 0.1): эти метрики
  зависят от кода, а не от транспорта, и сейчас обе равны нулю;
- **warn** — `categories:performance`: число видно в логе, но пайплайн от него не красный.

Если захочется настоящий гейт на Performance — раздавать артефакт сервером с gzip и
`Cache-Control`, иначе гейт будет мерить не сайт, а `http.server`.

## Локально

```bash
bun run prettier:check && bun run eslint && bun run stylelint:check && bun run typecheck
bun run jscpd && bun run madge
bun run test:ci && bun run coverage:summary
bun run build && bun run assemble && bun run size
```

### Как локально воспроизвести падение мутационных тестов

В упавшем задании **Mutation tests** найди пути к исходникам в разделе `Mutants to kill:` или
в `mutation.html` из артефакта `mutation-<shard>`. Там же можно найти тесты, которые покрывают мутации.

Если у исходников есть соседние спеки, передай пути к исходникам явно из корня репозитория:

```bash
activity=src/app/features/portfolio/sections/projects/github-activity
mutate-file "$activity/github-activity.ts" "$activity/github-activity.util.ts"
```

Для этих файлов соседние спеки — `github-activity.spec.ts` и `github-activity.util.spec.ts`.
Не передавай весь каталог в `/mutate-check`: `mutate-file` остановится на файле без соседней спеки.

Если CI указал на константу без соседней спеки, передай исходник и покрывающий тест штатному Stryker:

```bash
bun run test:mutation --mutate "$activity/github-activity.constant.ts" \
  -- --testFiles "$activity/github-activity.spec.ts"
```

Чтобы прогнать все покрывающие спеки, как в CI, убери `--testFiles`. Файлы только с объявлениями
типов не выбирай отдельными целями мутации.

Lighthouse — так же, как в CI:

```bash
python3 -m http.server 8080 --directory dist/ngportfolio/browser &
bunx lighthouse@12 http://127.0.0.1:8080/ru/ --view
```

## Чего в пайплайне нет и почему

- **Шардирования тестов.** У `@angular/build:unit-test` нет `--shard`, а 110 спеков проходят
  меньше чем за две секунды. Появится минута — есть `--include`.
- **Гейта на апрувы** (в эталоне это `check-approvals`). На GitHub это branch protection, а не
  job.
- **Version-up коммита после мёрджа.** Сайт не версионируется — деплой и есть релиз.
