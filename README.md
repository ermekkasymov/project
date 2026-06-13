# CashFlow & P&L Dashboard — MVP

Реализация MVP по [PRD_CashFlow_Dashboard.md](PRD_CashFlow_Dashboard.md) и [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

## Структура

- `backend/` — FastAPI + SQLAlchemy + SQLite (готова к замене на PostgreSQL)
- `frontend/` — React + TypeScript + Vite

## Запуск backend

```
cd backend
python -m venv venv
./venv/Scripts/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

При первом запуске автоматически создаётся БД `cashflow.db` и демо-данные (период 2025-05).

## Запуск frontend

```
cd frontend
npm install
npm run dev
```

Откройте http://localhost:5173

## Демо-доступы (роли)

| Логин | Пароль | Роль |
|---|---|---|
| cfo | cfo123 | CFO — полный доступ |
| finmanager | fin123 | Финансовый менеджер — ввод P&L |
| treasurer | treas123 | Казначей — ввод Cash Flow и КЛ |
| controller | ctrl123 | Контролёр — только просмотр |

## Реализованные модули (Этап 1 — MVP)

- P&L: факт vs бюджет, светофор отклонений (5/10/50%), тренды
- Меры при отклонениях — автоматическая матрица правил
- Cash Flow на 13 недель — расчёт остатков, мин. резерва, дефицита, алерт-баннер
- Сценарии: Стресс / База / Оптимист
- Кредитная линия: параметры, проценты, ковенанты
- Экспорт в Excel и PDF
- Авторизация по ролям (JWT)
