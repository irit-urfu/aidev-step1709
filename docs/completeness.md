# Полнота MVP
Основа: 4139bff, Node 24, локальная IndexedDB. Исходная проверка: npm ci, typecheck, 43 Vitest и 6 Edge E2E прошли. Текущая форма показывала лишь последнюю запись; после reload она не была доступна через интерфейс.
| ФТ | Сценарий | Задачи и код | Проверка | До | После |
|---|---|---|---|---|---|
| 1 | Ввод | T-001/003, domain/validation | validate-create-wish, create.pw | готово | готово |
| 2 | Запись | T-002/004, features/create | create-wish, storage-schema, create.pw | готово | готово |
| 3 | Активные | T-006, storage/wishes и ui/Catalog | lifecycle | не реализовано | готово |
| 4 | Карточка и срок | T-006, ui/Catalog | lifecycle.pw | не реализовано | готово |
| 5 | Окончательный выбор | T-007, storage/wishes | lifecycle | не реализовано | готово |
| 6 | История и сумма | T-008, storage/wishes и ui/Catalog | lifecycle | не реализовано | готово |
| 7 | Нет записи или ошибка | T-006, ui/Catalog | lifecycle | не реализовано | готово |
| 8 | Маршруты и возврат | T-008, ui/main и Catalog | create.pw и lifecycle.pw | требует исправления | готово |

Обязательны С-1–С-3 из product.md. Удаление, редактирование, регистрация, синхронизация, внешние цены и уведомления вне MVP.

## ДЗ 12. Только готовые

ФТ-3а → С-2.1 → Э-1 → T-009 → tests/browser/ready.pw.ts. Доказательства в [отчёте](../lab/lab12/report.md).
