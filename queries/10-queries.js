const database = db.getSiblingDB("university_grades");

function section(title) {
  print("\n\n===== " + title + " =====");
}

function show(cursor) {
  cursor.toArray().forEach(doc => printjson(doc));
}

const group251 = database.groups.findOne({ code: "ИСТ-213" });
const semSpring = database.semesters.findOne({ academicYear: "2025/2026", term: 2 });
const ivanov = database.students.findOne({ studentNumber: "S-25001" });
const courseDb = database.courses.findOne({ code: "DB-501" });
const courseSe = database.courses.findOne({ code: "SE-502" });
const teacherPetrov = database.teachers.findOne({ personnelNumber: "T-001" });

section("1. Список студентов группы ИСТ-213");
show(database.groups.aggregate([
  { $match: { code: "ИСТ-213" } },
  { $lookup: { from: "students", localField: "_id", foreignField: "groupId", as: "students" } },
  { $unwind: "$students" },
  { $sort: { "students.fullName.lastName": 1, "students.fullName.firstName": 1 } },
  { $project: {
      _id: 0,
      group: "$code",
      studentNumber: "$students.studentNumber",
      fullName: { $concat: ["$students.fullName.lastName", " ", "$students.fullName.firstName"] },
      status: "$students.status"
  } }
]));

section("2. Оценки конкретного студента за семестр");
show(database.grades.aggregate([
  { $match: { studentId: ivanov._id, semesterId: semSpring._id } },
  { $lookup: { from: "courses", localField: "courseId", foreignField: "_id", as: "course" } },
  { $lookup: { from: "teachers", localField: "teacherId", foreignField: "_id", as: "teacher" } },
  { $unwind: "$course" },
  { $unwind: "$teacher" },
  { $sort: { assessedAt: 1 } },
  { $project: {
      _id: 0,
      course: "$course.title",
      teacher: { $concat: ["$teacher.fullName.lastName", " ", "$teacher.fullName.firstName"] },
      attempt: 1,
      score: 1,
      grade5: 1,
      status: 1,
      assessedAt: { $dateToString: { format: "%Y-%m-%d", date: "$assessedAt" } }
  } }
]));

section("3. Средний балл студента по последним попыткам");
show(database.grades.aggregate([
  { $match: { studentId: ivanov._id, semesterId: semSpring._id } },
  { $sort: { attempt: -1 } },
  { $group: { _id: "$offeringId", latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $group: { _id: "$studentId", avgScore: { $avg: "$score" }, avgGrade5: { $avg: "$grade5" }, passedSubjects: { $sum: 1 } } },
  { $lookup: { from: "students", localField: "_id", foreignField: "_id", as: "student" } },
  { $unwind: "$student" },
  { $project: {
      _id: 0,
      student: { $concat: ["$student.fullName.lastName", " ", "$student.fullName.firstName"] },
      avgScore: { $round: ["$avgScore", 2] },
      avgGrade5: { $round: ["$avgGrade5", 2] },
      passedSubjects: 1
  } }
]));

section("4. Средний балл группы по дисциплине Нереляционные БД");
show(database.grades.aggregate([
  { $match: { groupId: group251._id, semesterId: semSpring._id, courseId: courseDb._id } },
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $group: { _id: "$courseId", avgScore: { $avg: "$score" }, avgGrade5: { $avg: "$grade5" }, students: { $sum: 1 } } },
  { $lookup: { from: "courses", localField: "_id", foreignField: "_id", as: "course" } },
  { $unwind: "$course" },
  { $project: { _id: 0, course: "$course.title", avgScore: { $round: ["$avgScore", 2] }, avgGrade5: { $round: ["$avgGrade5", 2] }, students: 1 } }
]));

section("5. Студенты с академической задолженностью по последним попыткам");
show(database.grades.aggregate([
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $match: { status: { $in: ["failed", "not_attested", "absent"] } } },
  { $lookup: { from: "students", localField: "studentId", foreignField: "_id", as: "student" } },
  { $lookup: { from: "courses", localField: "courseId", foreignField: "_id", as: "course" } },
  { $lookup: { from: "groups", localField: "groupId", foreignField: "_id", as: "group" } },
  { $unwind: "$student" },
  { $unwind: "$course" },
  { $unwind: "$group" },
  { $project: {
      _id: 0,
      group: "$group.code",
      student: { $concat: ["$student.fullName.lastName", " ", "$student.fullName.firstName"] },
      course: "$course.title",
      attempt: 1,
      score: 1,
      grade5: 1,
      status: 1
  } }
]));

section("6. Рейтинг студентов группы по среднему баллу");
show(database.grades.aggregate([
  { $match: { groupId: group251._id, semesterId: semSpring._id } },
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $group: { _id: "$studentId", avgGrade5: { $avg: "$grade5" }, avgScore: { $avg: "$score" }, failedCount: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } } } },
  { $lookup: { from: "students", localField: "_id", foreignField: "_id", as: "student" } },
  { $unwind: "$student" },
  { $sort: { avgGrade5: -1, avgScore: -1 } },
  { $project: { _id: 0, student: { $concat: ["$student.fullName.lastName", " ", "$student.fullName.firstName"] }, avgGrade5: { $round: ["$avgGrade5", 2] }, avgScore: { $round: ["$avgScore", 2] }, failedCount: 1 } }
]));

section("7. Экзаменационная ведомость преподавателя Петрова по Нереляционным БД");
show(database.grades.aggregate([
  { $match: { teacherId: teacherPetrov._id, courseId: courseDb._id, semesterId: semSpring._id } },
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $lookup: { from: "students", localField: "studentId", foreignField: "_id", as: "student" } },
  { $lookup: { from: "groups", localField: "groupId", foreignField: "_id", as: "group" } },
  { $unwind: "$student" },
  { $unwind: "$group" },
  { $sort: { "group.code": 1, "student.fullName.lastName": 1 } },
  { $project: { _id: 0, group: "$group.code", studentNumber: "$student.studentNumber", student: { $concat: ["$student.fullName.lastName", " ", "$student.fullName.firstName"] }, score: 1, grade5: 1, status: 1, attempt: 1 } }
]));

section("8. Распределение оценок по дисциплине Программная инженерия 2");
show(database.grades.aggregate([
  { $match: { courseId: courseSe._id, semesterId: semSpring._id } },
  { $sort: { attempt: -1 } },
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, latest: { $first: "$$ROOT" } } },
  { $replaceRoot: { newRoot: "$latest" } },
  { $group: { _id: "$grade5", count: { $sum: 1 } } },
  { $sort: { _id: -1 } },
  { $project: { _id: 0, grade5: "$_id", count: 1 } }
]));

section("9. История пересдач студентов");
show(database.grades.aggregate([
  { $group: { _id: { studentId: "$studentId", offeringId: "$offeringId" }, attempts: { $push: { attempt: "$attempt", score: "$score", grade5: "$grade5", status: "$status", assessedAt: "$assessedAt" } }, attemptsCount: { $sum: 1 }, courseId: { $first: "$courseId" } } },
  { $match: { attemptsCount: { $gt: 1 } } },
  { $lookup: { from: "students", localField: "_id.studentId", foreignField: "_id", as: "student" } },
  { $lookup: { from: "courses", localField: "courseId", foreignField: "_id", as: "course" } },
  { $unwind: "$student" },
  { $unwind: "$course" },
  { $project: { _id: 0, student: { $concat: ["$student.fullName.lastName", " ", "$student.fullName.firstName"] }, course: "$course.title", attemptsCount: 1, attempts: 1 } }
]));

section("10. Поиск студента по ФИО и краткая сводка успеваемости");
show(database.students.aggregate([
  { $match: { $text: { $search: "Иванов" } } },
  { $lookup: { from: "groups", localField: "groupId", foreignField: "_id", as: "group" } },
  { $lookup: { from: "grades", localField: "_id", foreignField: "studentId", as: "grades" } },
  { $unwind: "$group" },
  { $project: {
      _id: 0,
      studentNumber: 1,
      fullName: { $concat: ["$fullName.lastName", " ", "$fullName.firstName"] },
      group: "$group.code",
      gradesCount: { $size: "$grades" },
      failedAttempts: { $size: { $filter: { input: "$grades", as: "g", cond: { $eq: ["$$g.status", "failed"] } } } }
  } }
]));
