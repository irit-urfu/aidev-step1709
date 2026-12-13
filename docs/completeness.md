# Полнота MVP
Основа: 4139bff, Node 24, локальная IndexedDB. Исходная проверка: npm ci, typecheck, 43 Vitest и 6 Edge E2E прошли. Текущая форма показывала лишь последнюю запись; после reload она не была доступна через интерфейс.
| ФТ | Сценарий | Задачи и код | Проверка | До | После |
|---|---|---|---|---|---|
| 1 | Ввод | T-001/003, domain/validation | validate-create-wish, create.pw | готово | на приёмке |
| 2 | Запись | T-002/004, features/create | create-wish, storage-schema, create.pw | готово | на приёмке |
| 3 | Активные | T-006, storage/wishes и ui/Catalog | lifecycle | не реализовано | на приёмке |
| 4 | Карточка и срок | T-006, ui/Catalog | lifecycle.pw | не реализовано | на приёмке |
| 5 | Окончательный выбор | T-007, storage/wishes | lifecycle | не реализовано | на приёмке |
| 6 | История и сумма | T-008, storage/wishes и ui/Catalog | lifecycle | не реализовано | на приёмке |
| 7 | Нет записи или ошибка | T-006, ui/Catalog | lifecycle | не реализовано | на приёмке |
| 8 | Маршруты и возврат | T-008, ui/main и Catalog | create.pw и lifecycle.pw | требует исправления | на приёмке |

Обязательны С-1–С-3 из product.md. Удаление, редактирование, регистрация, синхронизация, внешние цены и уведомления вне MVP.
