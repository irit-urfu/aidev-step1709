# Журнал команд

Windows, Node 24.13.1, npm 11.8.0, Edge 159.0.4402.78, Python 3.9.7 (PYTHONUTF8=1). Локальный preview 127.0.0.1:4173, новый контекст Playwright и синтетические записи. Сеть для установки зависимостей и GitHub. Базовые команды и выходы — base.txt. Длительные десятичные значения p95 сокращены до десятых миллисекунды.

Из корня в PowerShell. Метод получен по SHA b1e8e85c71e4cdc05b8097aa3882c33e4cc1fc72. До подключения подмодуля start и holes вызывались из отдельной копии на том же SHA. Для повторения init нужен локальный закрытый remote, создаваемый один раз командой git init --bare .git/lab12-records.git. Это локальная резервная копия, вне компьютера не восстанавливается.

```powershell
$env:PYTHONUTF8='1'
$w='lab/lab12/work'
$b='75b1479'
git submodule update --init method
python method/checks/run.py start $w
python method/checks/run.py holes $w
python method/checks/run.py next $w --stage init --repo . --base $b
python method/checks/run.py next $w --stage after-a --repo . --base $b
python method/scripts/check_test_tree.py snapshot "$w/tests" "$w/test-manifest.json"
python method/checks/test_runner.py --repo . --base (git rev-parse $b) --tests "$w/tests" --command 'copy /Y acceptance_tests\ready.pw.ts tests\browser\ready.pw.ts && npm.cmd ci --no-audit --no-fund && npm.cmd run e2e -- ready.pw.ts --max-failures=1' --out "$w/evidence.json"
python method/scripts/check_test_tree.py check "$w/tests" "$w/test-manifest.json"
python method/checks/run.py next $w --stage after-e --repo . --base $b
```

start и holes — 0. init — 1 на десятичной записи 43,29999999701977 (сканер распознал карту), после округления — 0. after-a — 0 до тестов и повторно при фиксации красного SHA. snapshot — 0. В evidence.json код браузерного запуска 1. Остановка после первого ожидаемого падения. check — 0. Повторять snapshot только в тестовой сессии при санкционированной правке. Проверка уже сохранённого манифеста выполняется через check.

Предварительный check --stage after-e дал 1 на фразу в conflicts.md. После добавления фактической ссылки и зелёного коммита next after-e — 0. Команды npm в base.txt, green.txt, repeat.txt с кодами, вывод сокращён. Контрольные серии Edge: npm run e2e -- ready.pw.ts -g НФТ-3 --repeat-each=3 (1 до уточнения, 0 после), npm run e2e -- ready.pw.ts -g НФТ-1 --reporter=list,html (0). Также ошибочно сравнили весь tests/browser с манифестом одного файла. Для фактической проверки использовали work/tests и прямое сравнение SHA-256 копии.

```powershell
Push-Location $w
python ../../../method/checks/run.py record-step . J review.md --repo ../../.. --base $b
Pop-Location
python method/checks/run.py next $w --stage package --repo . --base $b --skip-check invisible --approved-by Step1709 --approved-at 2026-12-27 --skip-reason 'ДЗ 12 требует названия коммита со словом методике и отчёт о работе агентов'
python method/checks/run.py merge-gate $w --repo . --base $b --skip-check invisible --approved-by Step1709 --approved-at 2026-12-27 --skip-reason 'ДЗ 12 требует названия коммита со словом методике и отчёт о работе агентов'
```

Контрольный SHA — 1db6bbe. Снимок ворот относится к коду и тестам до экспорта отчёта. Команда next package автоматически перезаписывает поля evidence предыдущих шагов, поэтому независимый отзыв хранится также в review.md.

record-step J, check package без исключения на зелёном SHA, next package и merge-gate с согласованным исключением — все с кодом 0. Сканер sensitive использовал patterns.
