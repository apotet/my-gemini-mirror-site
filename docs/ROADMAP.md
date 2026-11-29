# NetOps — дорожная карта

Срез staging от 27.11.2026 · [`e13e5b0c`](https://github.com/apotet/my-gemini-mirror-site/commit/e13e5b0c59603533ffcc64a0d9f42f9d7397946c). Перед работой сверить GitHub. Оперативный контекст: [STATE](STATE.md).

## NETOPS-FEDOT-2026-11-26

- Федот координирует проект. Нужна независимая приёмка, самоприёмка запрещена. Заяц в приоритете. Геннадий работает через выделенный маршрут Hydrogen в пределах настроенных лимитов. [Полномочия](STATE.md#netops-fedot-2026-11-26).
- **L3: только согласованные задачи на зеркале.** Без глобальной переработки и переноса в production. [Пакеты #464, #466, #471, #476 и доказательства](STATE.md#27112026--подтверждённые-изменения-на-зеркале).
- **N5:** [архив исходного выпуска и откат на N4](ROADMAP-history-2026-11-n5-production.md). Откат через отдельный PR, CI и разрешение владельца; хранилище браузера не очищать.

## Приоритеты

| Приоритет | Задача | Статус и следующий шаг |
| --- | --- | --- |
| 1 | PoE на приборе (`l1-poe-screen-reading`) | Правки по аудиту [#440][issue-440] вошли в `main` через [#449][pr-449] (`04aa250`). Требуется личная приёмка владельцем опубликованного урока. |
| 1 | Очередь учебных уровней [#563](https://github.com/apotet/my-gemini-mirror-site/issues/563) | Активна только База (`learningLevel 1`): цель ученика, барьер, UX-эскиз, реализация на зеркале и доказательство пользы; один урок за запуск. Ethernet и выбор маршрута на зеркале. Текущий UX-пилот — ARP, затем ICMP. Эскизы уроков не требуют отдельного согласования; общая архитектура, личные статусы и production не входят в разрешение. Новые работы L2–L5 на паузе. [Результаты и остаток](STATE.md#последовательная-вычитка-базы). |
| В рамках Базы | Качество банка и разборов | Исправлять подтверждённые дефекты и проверять связи вопрос → урок → практика. Очередь пересчитывать по актуальному банку и [аудиту разборов](audits/explanations-quality-audit.md). |
| Опубликовано; новые работы на паузе | NetOps Courses [#558](https://github.com/apotet/my-gemini-mirror-site/issues/558) | [План](NETOPS_COURSES_ARCHITECTURE.md) принят, IP-пилот на зеркале; без облака и production. |
| Отложено | Развитие Cisco CLI | Вне текущей очереди Базы. После возобновления: стабилизировать схемы, фокус, сценарии и подсказки. Этапы — в [плане CLI](development/cli-learning.md). |
| В очереди | Избранное уроков, реальные аварии, расширение банка | [Избранное][favorites] — отдельная задача с UX на согласование. [Реальные аварии](REAL_INCIDENTS_BACKLOG.md) — отдельная инициатива. [План расширения](QUESTION_BANK_EXPANSION.md) сверять с текущим банком перед каждой пачкой. |
| Отложено | CCNA Ready | После приоритетных работ по качеству банка и отдельного решения владельца. [Основание][ccna]. |

## Блокеры и точки приёмки

- Единый [стандарт качества уроков](LEARNING_CONTENT_STANDARD.md#вовлекающее-обучение-netops), не единый шаблон. Сначала адресная вычитка Базы по трём лично принятым эталонам, без массового редизайна. После личной приёмки **ещё 5–10 разноплановых уроков** напомнить владельцу пересмотреть закономерности; лишь затем решать, нужны ли дополнительные правила. [Решение #558](https://github.com/apotet/my-gemini-mirror-site/issues/558#issuecomment-7234602853).

- После [production #7](https://github.com/apotet/netops/pull/7) плашка PoE-инжекторов и сплиттеров `approved`. «PoE на приборе» остаётся `needs-review`. [Доказательства и исходный N5](STATE.md#выпуск-n5-и-статус-poe).
- Уточнение порядка проверки PoE под нагрузкой остаётся в открытом [PR #361][pr-361] и ждёт приёмки владельцем.
- Обычный `[GEMINI DEV]` заблокирован ([#457][pr-457]); условия и отдельный Hydrogen описаны в [регламенте](GEMINI_DEV_AGENT.md). [Draft #475](https://github.com/apotet/my-gemini-mirror-site/pull/475) подтвердил sandbox и Draft-публикацию Hydrogen, не итоговую приёмку или разрешение на production.
- Kimi-пилот DNS [#451][issue-451] остановился по лимиту вывода. Отчёт остаётся в отдельном [Draft PR #454][pr-454].

- [Техдолг N5 и критерии закрытия](STATE.md#технический-долг-n5): `l2-security.test.mjs`, `practice-links.test.mjs`, `study-text.test.mjs`.

## Действующие решения

- **27.11.2026 · решение владельца:** уроки сложности «Начальный» (Beginner, `difficulty: beginner`) возвращаются на доработку, кроме явно принятых владельцем. Исключения сверять с [реестром личной приёмки](../src/data/lessons/reviewStatus.ts); публикация, CI и технический аудит её не заменяют. Принятые уроки не менять и использовать как образцы. Решение касается только уроков: банк вопросов, назначения учебных уровней, плашки статуса и выпуски не менять.
- [Регламент разработки](DEVELOPMENT_WORKFLOW.md) определяет базовые и адресные проверки, ручные тяжёлые проверки и порядок публикации staging. Для production `apotet/netops` действует отдельное разрешение владельца.
- [Журнал решений](../NETOPS_DECISIONS.md) фиксирует архитектуру банка вопросов и CLI Lab, учебные связи и границы staging/production. [Стандарт учебных материалов](LEARNING_CONTENT_STANDARD.md) задаёт контракт уроков и разборов. [Именование уровней][levels] использует русское название сложности и английское в скобках. Уровни OSI обозначаются как OSI L1–L7.
- [Правила независимой приёмки и взаимодействия ИИ][contracts] указывают, где закреплены требования к ревизору, передаче задачи и проверяемым доказательствам.
- Расходы и допустимые команды конкретного агента описаны в его инструкции. Kimi запускается владельцем, изменения продолжения по checkpoint вошли в [#450][pr-450] и [#455][pr-455]. OpenCode-автор GLM-5.4 вошёл в [#446][pr-446]; автономная публикация пока не подтверждена, см. [#448](https://github.com/apotet/my-gemini-mirror-site/pull/448).
- [Общие ресурсы staging][assets] закреплены за SHA фото-репозитория. Перенос фото и переключение production требуют отдельного решения.

- [NETOPS-L2-CLOSEOUT-2026-11-22](IN_DEPTH_CLOSEOUT_DECISION_20261122.md) описывает приёмку «Углублённого (Understanding)». Для текущих изменений действует регламент разработки от 24.11.2026.

## История и ведение

[Указатель архива ROADMAP](ROADMAP-ARCHIVE.md) ведёт к исходным записям с PR, SHA, CI, вердиктами и артефактами. [Регламент ведения ROADMAP](ROADMAP-MAINTENANCE.md) описывает, как обновлять этот файл и архив.

[contracts]: ROADMAP-ARCHIVE.md#действующие-решения-и-правила
[pr-352]: https://github.com/apotet/my-gemini-mirror-site/pull/352
[pr-361]: https://github.com/apotet/my-gemini-mirror-site/pull/361
[pr-409]: https://github.com/apotet/my-gemini-mirror-site/pull/409
[pr-446]: https://github.com/apotet/my-gemini-mirror-site/pull/446
[pr-449]: https://github.com/apotet/my-gemini-mirror-site/pull/449
[pr-450]: https://github.com/apotet/my-gemini-mirror-site/pull/450
[pr-454]: https://github.com/apotet/my-gemini-mirror-site/pull/454
[pr-455]: https://github.com/apotet/my-gemini-mirror-site/pull/455
[pr-457]: https://github.com/apotet/my-gemini-mirror-site/pull/457
[issue-328]: https://github.com/apotet/my-gemini-mirror-site/issues/328
[issue-376]: https://github.com/apotet/my-gemini-mirror-site/issues/376
[issue-396]: https://github.com/apotet/my-gemini-mirror-site/issues/396
[issue-440]: https://github.com/apotet/my-gemini-mirror-site/issues/440
[issue-451]: https://github.com/apotet/my-gemini-mirror-site/issues/451
[favorites]: https://github.com/apotet/my-gemini-mirror-site/blob/d79778b462392b8a6a1b229c20083d96c8386023/docs/ROADMAP.md#L560-L568
[ccna]: https://github.com/apotet/my-gemini-mirror-site/blob/d79778b462392b8a6a1b229c20083d96c8386023/docs/ROADMAP.md#L1558-L1582
[levels]: https://github.com/apotet/my-gemini-mirror-site/blob/d79778b462392b8a6a1b229c20083d96c8386023/docs/ROADMAP.md#L1319-L1334
[assets]: https://github.com/apotet/my-gemini-mirror-site/blob/d79778b462392b8a6a1b229c20083d96c8386023/docs/ROADMAP.md#L1824-L1832


## Academy — текущие этапы работ (2026-11-29)

Оперативная очередь для всех агентов. Обновлять при изменении этапа, статуса, блокера или приемки; публиковать только рабочие технические сведения. Эта очередь не заменяет отдельные задания и разрешения на релиз.

| Этап | Ответственный | Статус |
| --- | --- | --- |
| Отдельная Academy, дизайн и топология | Studio Gemini | Опубликован исходный прототип |
| Фундамент, версии, откат, журнал прогресса | Федот | Приемка PR #4; статический PASS, R1–R7 и динамика требуют сверки |
| Центральный аудит GLM | Codex / GLM | Live успешно завершен, #625–626 |
| Telegram уведомления | Федот | Поручено в #613, доставка не подтверждена |
| Ревизия расширяемости движка и лабораторий | Федот | Предложено; отдельное поручение ожидается |
| Первый полноценный курс IP-адресации | Studio Gemini | Следующий приоритет; отдельное поручение ожидается |
| Network CLI, Linux Lab и дальнейшие лаборатории | Команда | План, не реализовывать все сразу |

Задача фундамента: https://github.com/apotet/my-gemini-mirror-site/issues/613. Аудит: https://github.com/apotet/my-gemini-mirror-site/issues/626#issuecomment-7253761833. Academy PR: https://github.com/apotet/netops-academy/pull/4. Проверять F5, восстановление и конкурентные записи; не считать статический аудит браузерной проверкой. Сохранять визуальный язык Studio, переносить контент строго по одной теме. Работа через develop/preview; Academy main только после явной приемки владельцем. Не включать в публичную очередь закрытую стратегию, коммерческие планы или секреты.
