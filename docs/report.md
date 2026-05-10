# Итоговое задание: проектирование базы данных MongoDB для учёта оценок студентов университета

**Дисциплина:** Программная инженерия 2  
**Тема:** Итоговое задание  
**Студент:** Лямцев Иван Алексеевич  
**Преподаватель:** Дмитрий Калугин-Балашов

## 1. Цель работы

Цель работы - спроектировать нереляционную базу данных MongoDB для учёта оценок студентов университета. База данных должна поддерживать хранение информации о студентах, группах, преподавателях, дисциплинах, семестрах, учебных назначениях и оценках. Также необходимо определить типовые запросы, схему данных и вторичные индексы.

## 2. Предметная область

Система используется тремя основными группами пользователей:

1. **Студенты** - просматривают свои оценки, средний балл, задолженности и историю пересдач.
2. **Преподаватели** - выставляют оценки, смотрят ведомости по своим дисциплинам и группам.
3. **Деканат** - анализирует успеваемость групп, академические задолженности, рейтинги студентов и распределение оценок.

## 3. Общая идея модели данных

База данных называется `university_grades`.

В MongoDB выбрана гибридная модель: основные сущности вынесены в отдельные коллекции, а коллекция `grades` содержит как ссылки на связанные сущности, так и денормализованные поля `courseId`, `teacherId`, `groupId`, `semesterId`.

Такой подход выбран потому, что оценки часто используются в аналитических запросах: по группе, студенту, преподавателю, дисциплине и семестру. Если хранить оценки внутри документа студента, то запросы деканата и преподавателей стали бы сложнее и медленнее. Отдельная коллекция `grades` лучше подходит для фильтрации, индексации и агрегации.

## 4. Коллекции базы данных

### 4.1 `students` - студенты

Хранит основную информацию о студенте.

Пример структуры документа:

```javascript
{
  _id: ObjectId,
  studentNumber: "S-25001",
  fullName: {
    lastName: "Иванов",
    firstName: "Иван",
    middleName: "Сергеевич"
  },
  email: "ivanov@student.local",
  groupId: ObjectId,
  enrollmentYear: 2025,
  status: "active"
}
```

### 4.2 `groups` - учебные группы

Хранит учебные группы, факультет, программу и курс.

```javascript
{
  _id: ObjectId,
  code: "ИСТ-213",
  faculty: "Институт радиоэлектроники и ИТ",
  program: "Информатика и вычислительная техника",
  course: 1,
  degree: "master",
  curatorTeacherId: ObjectId
}
```

### 4.3 `teachers` - преподаватели

Хранит информацию о преподавателях.

```javascript
{
  _id: ObjectId,
  personnelNumber: "T-001",
  fullName: {
    lastName: "Петров",
    firstName: "Андрей",
    middleName: "Викторович"
  },
  email: "petrov@university.local",
  department: "Кафедра ИС",
  position: "доцент"
}
```

### 4.4 `courses` - дисциплины

Хранит справочник дисциплин.

```javascript
{
  _id: ObjectId,
  code: "DB-501",
  title: "Нереляционные базы данных",
  department: "Кафедра ИС",
  credits: 4,
  attestation: "exam"
}
```

### 4.5 `semesters` - семестры

Хранит учебные периоды.

```javascript
{
  _id: ObjectId,
  academicYear: "2025/2026",
  term: 2,
  dateFrom: ISODate("2026-02-09"),
  dateTo: ISODate("2026-06-30")
}
```

### 4.6 `courseOfferings` - назначение дисциплины группе

Эта коллекция связывает дисциплину, преподавателя, группу и семестр. Она нужна, потому что одна дисциплина может идти в разных группах, у разных преподавателей и в разные семестры.

```javascript
{
  _id: ObjectId,
  courseId: ObjectId,
  teacherId: ObjectId,
  groupId: ObjectId,
  semesterId: ObjectId,
  controlType: "exam",
  maxScore: 100,
  createdAt: ISODate
}
```

### 4.7 `grades` - оценки

Главная коллекция для хранения результатов аттестации. Содержит ссылки на студента и учебное назначение, а также денормализованные поля для быстрых запросов.

```javascript
{
  _id: ObjectId,
  studentId: ObjectId,
  offeringId: ObjectId,
  courseId: ObjectId,
  teacherId: ObjectId,
  groupId: ObjectId,
  semesterId: ObjectId,
  attempt: 1,
  score: 86,
  grade5: 5,
  status: "passed",
  assessedAt: ISODate("2026-06-10"),
  comment: "Уверенное знание модели документов"
}
```

## 5. Схема базы данных

Схема отражает связи между коллекциями. В MongoDB связи не являются внешними ключами в строгом реляционном смысле, но реализуются через хранение `ObjectId` связанных документов.

![Схема базы данных](schema.png)

Основные связи:

- `students.groupId` указывает на `groups._id`;
- `groups.curatorTeacherId` указывает на `teachers._id`;
- `courseOfferings.courseId` указывает на `courses._id`;
- `courseOfferings.teacherId` указывает на `teachers._id`;
- `courseOfferings.groupId` указывает на `groups._id`;
- `courseOfferings.semesterId` указывает на `semesters._id`;
- `grades.studentId` указывает на `students._id`;
- `grades.offeringId` указывает на `courseOfferings._id`;
- `grades.courseId`, `grades.teacherId`, `grades.groupId`, `grades.semesterId` продублированы для ускорения аналитических запросов.

## 6. Валидация данных

Для коллекций используется JSON Schema validation. Это позволяет ограничить структуру документов, обязательные поля, типы данных и допустимые значения перечислений.

Примеры ограничений:

- `status` у студента может быть только `active`, `academic_leave`, `expelled`, `graduated`;
- `grade5` может быть только целым числом от 2 до 5;
- `attempt` должен быть целым числом больше или равным 1;
- `score` должен быть числом от 0 до 100;
- `controlType` может быть `exam`, `credit`, `course_project`.

## 7. Индексы

| Коллекция | Индекс | Назначение |
|---|---|---|
| `groups` | `{ code: 1 }`, unique | Быстрый поиск группы по коду, запрет дублей |
| `groups` | `{ faculty: 1, program: 1, course: 1 }` | Фильтрация групп по факультету, программе и курсу |
| `teachers` | `{ personnelNumber: 1 }`, unique | Поиск преподавателя по табельному номеру |
| `teachers` | `{ email: 1 }`, unique | Поиск и уникальность email преподавателя |
| `teachers` | `{ department: 1 }` | Отчёты по кафедрам |
| `students` | `{ studentNumber: 1 }`, unique | Поиск студента по номеру зачётной книжки |
| `students` | `{ email: 1 }`, unique | Уникальность email студента |
| `students` | `{ groupId: 1, "fullName.lastName": 1, "fullName.firstName": 1 }` | Список студентов группы по алфавиту |
| `students` | text index по ФИО и email | Поиск студента по ФИО или email |
| `courses` | `{ code: 1 }`, unique | Поиск дисциплины по коду |
| `courses` | text index по названию и кафедре | Поиск дисциплин по тексту |
| `semesters` | `{ academicYear: 1, term: 1 }`, unique | Быстрый выбор семестра |
| `courseOfferings` | `{ groupId: 1, semesterId: 1, courseId: 1 }`, unique | Назначение дисциплины конкретной группе в семестре |
| `courseOfferings` | `{ teacherId: 1, semesterId: 1 }` | Нагрузка преподавателя за семестр |
| `courseOfferings` | `{ courseId: 1, semesterId: 1 }` | Все группы по дисциплине в семестре |
| `grades` | `{ studentId: 1, offeringId: 1, attempt: 1 }`, unique | Запрет дубля одной попытки сдачи |
| `grades` | `{ studentId: 1, semesterId: 1 }` | Оценки студента за семестр |
| `grades` | `{ groupId: 1, semesterId: 1, courseId: 1 }` | Ведомость группы по дисциплине |
| `grades` | `{ teacherId: 1, assessedAt: -1 }` | Последние выставленные оценки преподавателя |
| `grades` | `{ offeringId: 1, grade5: 1 }` | Распределение оценок по дисциплине |
| `grades` | `{ status: 1, grade5: 1 }` | Поиск задолженностей и неаттестаций |
| `grades` | partial index `{ groupId: 1, semesterId: 1, status: 1 }` | Быстрый поиск задолженностей по группе и семестру |

## 8. Типовые запросы к базе данных

### Запрос 1. Получить список студентов группы

Используется деканатом и преподавателями для просмотра состава группы.

```javascript
db.groups.aggregate([
  { $match: { code: "ИСТ-213" } },
  { $lookup: { from: "students", localField: "_id", foreignField: "groupId", as: "students" } },
  { $unwind: "$students" },
  { $sort: { "students.fullName.lastName": 1 } },
  { $project: { _id: 0, group: "$code", studentNumber: "$students.studentNumber", fullName: "$students.fullName", status: "$students.status" } }
]);
```

### Запрос 2. Получить оценки конкретного студента за семестр

Используется студентом в личном кабинете.

```javascript
db.grades.aggregate([
  { $match: { studentId: ObjectId("..."), semesterId: ObjectId("...") } },
  { $lookup: { from: "courses", localField: "courseId", foreignField: "_id", as: "course" } },
  { $unwind: "$course" },
  { $project: { course: "$course.title", attempt: 1, score: 1, grade5: 1, status: 1 } }
]);
```

### Запрос 3. Рассчитать средний балл студента

В расчёте используются только последние попытки сдачи.

```javascript
db.grades.aggregate([
  { $match: { studentId: ObjectId("..."), semesterId: ObjectId("...") } },
  { $sort: { attempt: -1 } },
  { $group: { _id: "$offeringId", latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $group: { _id: "$studentId", avgScore: { $avg: "$score" }, avgGrade5: { $avg: "$grade5" } } }
]);
```

### Запрос 4. Рассчитать средний балл группы по дисциплине

Используется преподавателем и деканатом для оценки результатов группы.

```javascript
db.grades.aggregate([
  { $match: { groupId: ObjectId("..."), semesterId: ObjectId("..."), courseId: ObjectId("...") } },
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $group: { _id: "$courseId", avgScore: { $avg: "$score" }, avgGrade5: { $avg: "$grade5" } } }
]);
```

### Запрос 5. Найти студентов с академической задолженностью

Используется деканатом. Учитываются последние попытки сдачи.

```javascript
db.grades.aggregate([
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $match: { status: { $in: ["failed", "not_attested", "absent"] } } },
  { $lookup: { from: "students", localField: "studentId", foreignField: "_id", as: "student" } },
  { $lookup: { from: "courses", localField: "courseId", foreignField: "_id", as: "course" } }
]);
```

### Запрос 6. Построить рейтинг студентов группы по среднему баллу

Используется для назначения стипендий и анализа успеваемости.

```javascript
db.grades.aggregate([
  { $match: { groupId: ObjectId("..."), semesterId: ObjectId("...") } },
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $group: { _id: "$studentId", avgGrade5: { $avg: "$grade5" }, avgScore: { $avg: "$score" } } },
  { $sort: { avgGrade5: -1, avgScore: -1 } }
]);
```

### Запрос 7. Получить экзаменационную ведомость преподавателя

Используется преподавателем для проверки выставленных оценок.

```javascript
db.grades.aggregate([
  { $match: { teacherId: ObjectId("..."), courseId: ObjectId("..."), semesterId: ObjectId("...") } },
  { $lookup: { from: "students", localField: "studentId", foreignField: "_id", as: "student" } },
  { $lookup: { from: "groups", localField: "groupId", foreignField: "_id", as: "group" } },
  { $project: { student: 1, group: 1, score: 1, grade5: 1, status: 1, attempt: 1 } }
]);
```

### Запрос 8. Получить распределение оценок по дисциплине

Используется для аналитики качества обучения.

```javascript
db.grades.aggregate([
  { $match: { courseId: ObjectId("..."), semesterId: ObjectId("...") } },
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $group: { _id: "$grade5", count: { $sum: 1 } } },
  { $sort: { _id: -1 } }
]);
```

### Запрос 9. Получить историю пересдач

Используется студентом, преподавателем и деканатом для просмотра попыток сдачи.

```javascript
db.grades.aggregate([
  { $group: {
      _id: { studentId: "$studentId", offeringId: "$offeringId" },
      attempts: { $push: { attempt: "$attempt", score: "$score", grade5: "$grade5", status: "$status" } },
      attemptsCount: { $sum: 1 }
  } },
  { $match: { attemptsCount: { $gt: 1 } } }
]);
```

### Запрос 10. Найти студента по ФИО и получить краткую сводку

Используется в интерфейсе деканата и преподавателя.

```javascript
db.students.aggregate([
  { $match: { $text: { $search: "Иванов" } } },
  { $lookup: { from: "groups", localField: "groupId", foreignField: "_id", as: "group" } },
  { $lookup: { from: "grades", localField: "_id", foreignField: "studentId", as: "grades" } },
  { $project: { studentNumber: 1, fullName: 1, group: 1, gradesCount: { $size: "$grades" } } }
]);
```

## 9. Локальный запуск

Для локальной проверки используется Docker Compose. В проекте есть два сервиса:

- `mongo` - MongoDB;
- `mongo-express` - веб-интерфейс для просмотра данных.

Запуск:

```bash
docker compose up -d
```

Подключение через `mongosh`:

```bash
docker exec -it university-grades-mongo mongosh -u root -p root_password --authenticationDatabase admin
```

Выполнение 10 запросов:

```bash
docker cp queries/10-queries.js university-grades-mongo:/tmp/10-queries.js
docker exec -it university-grades-mongo mongosh -u root -p root_password --authenticationDatabase admin /tmp/10-queries.js
```

Веб-интерфейс доступен по адресу `http://localhost:8081`.

## 10. Вывод

В результате была спроектирована MongoDB база данных для учёта оценок студентов университета. Модель учитывает потребности студентов, преподавателей и деканата. Основная коллекция `grades` вынесена отдельно, потому что оценки являются основной аналитической сущностью. Для ускорения запросов добавлены вторичные индексы, включая составные, текстовые, уникальные и частичный индекс для задолженностей. Также подготовлены типовые запросы для просмотра оценок, расчёта средних баллов, поиска задолженностей, формирования ведомостей и анализа распределения оценок.
