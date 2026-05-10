# University Grades MongoDB

Локальный проект для итогового задания по проектированию MongoDB базы данных учёта оценок студентов университета.

## Запуск

```bash
docker compose up -d
```

MongoDB будет доступна на `localhost:27017`, mongo-express - на `http://localhost:8081`.

Логин в mongo-express:

- user: `admin`
- password: `admin`

## Подключение через mongosh

```bash
docker exec -it university-grades-mongo mongosh -u root -p root_password --authenticationDatabase admin
```

Далее:

```javascript
use university_grades
show collections
```

## Запуск 10 типовых запросов

```bash
docker cp queries/10-queries.js university-grades-mongo:/tmp/10-queries.js
docker exec -it university-grades-mongo mongosh -u root -p root_password --authenticationDatabase admin /tmp/10-queries.js
```

## Повторная инициализация данных

Init-скрипт выполняется только при первом создании volume. Чтобы пересоздать БД с нуля:

```bash
docker compose down -v
docker compose up -d
```

## Состав проекта

- `docker-compose.yml` - локальный запуск MongoDB и mongo-express.
- `init/01-schema-and-seed.js` - создание коллекций, JSON Schema validation, индексов и тестовых данных.
- `queries/10-queries.js` - 10 типовых запросов к базе.
- `docs/` - отчёт и схема базы данных.
