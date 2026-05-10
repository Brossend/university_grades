const database = db.getSiblingDB("university_grades");
database.dropDatabase();

try {
  database.createUser({
    user: "university_user",
    pwd: "university_password",
    roles: [{ role: "readWrite", db: "university_grades" }]
  });
} catch (e) {
  print("User already exists or could not be created: " + e.message);
}

// -------------------- Collections with JSON Schema validation --------------------
database.createCollection("groups", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["code", "faculty", "program", "course", "degree"],
      properties: {
        code: { bsonType: "string" },
        faculty: { bsonType: "string" },
        program: { bsonType: "string" },
        course: { bsonType: "int", minimum: 1, maximum: 6 },
        degree: { enum: ["bachelor", "master", "specialist"] },
        curatorTeacherId: { bsonType: ["objectId", "null"] }
      }
    }
  }
});

database.createCollection("teachers", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["personnelNumber", "fullName", "email", "department", "position"],
      properties: {
        personnelNumber: { bsonType: "string" },
        fullName: {
          bsonType: "object",
          required: ["lastName", "firstName"],
          properties: {
            lastName: { bsonType: "string" },
            firstName: { bsonType: "string" },
            middleName: { bsonType: ["string", "null"] }
          }
        },
        email: { bsonType: "string" },
        department: { bsonType: "string" },
        position: { bsonType: "string" }
      }
    }
  }
});

database.createCollection("students", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["studentNumber", "fullName", "email", "groupId", "enrollmentYear", "status"],
      properties: {
        studentNumber: { bsonType: "string" },
        fullName: {
          bsonType: "object",
          required: ["lastName", "firstName"],
          properties: {
            lastName: { bsonType: "string" },
            firstName: { bsonType: "string" },
            middleName: { bsonType: ["string", "null"] }
          }
        },
        email: { bsonType: "string" },
        groupId: { bsonType: "objectId" },
        enrollmentYear: { bsonType: "int", minimum: 2000 },
        status: { enum: ["active", "academic_leave", "expelled", "graduated"] }
      }
    }
  }
});

database.createCollection("courses", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["code", "title", "department", "credits", "attestation"],
      properties: {
        code: { bsonType: "string" },
        title: { bsonType: "string" },
        department: { bsonType: "string" },
        credits: { bsonType: "int", minimum: 1, maximum: 15 },
        attestation: { enum: ["exam", "credit", "course_project"] }
      }
    }
  }
});

database.createCollection("semesters", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["academicYear", "term", "dateFrom", "dateTo"],
      properties: {
        academicYear: { bsonType: "string" },
        term: { bsonType: "int", minimum: 1, maximum: 2 },
        dateFrom: { bsonType: "date" },
        dateTo: { bsonType: "date" }
      }
    }
  }
});

database.createCollection("courseOfferings", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["courseId", "teacherId", "groupId", "semesterId", "controlType", "maxScore"],
      properties: {
        courseId: { bsonType: "objectId" },
        teacherId: { bsonType: "objectId" },
        groupId: { bsonType: "objectId" },
        semesterId: { bsonType: "objectId" },
        controlType: { enum: ["exam", "credit", "course_project"] },
        maxScore: { bsonType: "int", minimum: 1 },
        createdAt: { bsonType: "date" }
      }
    }
  }
});

database.createCollection("grades", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["studentId", "offeringId", "courseId", "teacherId", "groupId", "semesterId", "attempt", "score", "grade5", "status", "assessedAt"],
      properties: {
        studentId: { bsonType: "objectId" },
        offeringId: { bsonType: "objectId" },
        courseId: { bsonType: "objectId" },
        teacherId: { bsonType: "objectId" },
        groupId: { bsonType: "objectId" },
        semesterId: { bsonType: "objectId" },
        attempt: { bsonType: "int", minimum: 1 },
        score: { bsonType: ["int", "double"], minimum: 0, maximum: 100 },
        grade5: { bsonType: "int", minimum: 2, maximum: 5 },
        status: { enum: ["passed", "failed", "not_attested", "absent"] },
        assessedAt: { bsonType: "date" },
        comment: { bsonType: ["string", "null"] }
      }
    }
  }
});

// -------------------- Indexes --------------------
database.groups.createIndex({ code: 1 }, { unique: true });
database.groups.createIndex({ faculty: 1, program: 1, course: 1 });

database.teachers.createIndex({ personnelNumber: 1 }, { unique: true });
database.teachers.createIndex({ email: 1 }, { unique: true });
database.teachers.createIndex({ department: 1 });

database.students.createIndex({ studentNumber: 1 }, { unique: true });
database.students.createIndex({ email: 1 }, { unique: true });
database.students.createIndex({ groupId: 1, "fullName.lastName": 1, "fullName.firstName": 1 });
database.students.createIndex({ "fullName.lastName": "text", "fullName.firstName": "text", email: "text" });

database.courses.createIndex({ code: 1 }, { unique: true });
database.courses.createIndex({ title: "text", department: "text" });

database.semesters.createIndex({ academicYear: 1, term: 1 }, { unique: true });

database.courseOfferings.createIndex({ groupId: 1, semesterId: 1, courseId: 1 }, { unique: true });
database.courseOfferings.createIndex({ teacherId: 1, semesterId: 1 });
database.courseOfferings.createIndex({ courseId: 1, semesterId: 1 });

database.grades.createIndex({ studentId: 1, offeringId: 1, attempt: 1 }, { unique: true });
database.grades.createIndex({ studentId: 1, semesterId: 1 });
database.grades.createIndex({ groupId: 1, semesterId: 1, courseId: 1 });
database.grades.createIndex({ teacherId: 1, assessedAt: -1 });
database.grades.createIndex({ offeringId: 1, grade5: 1 });
database.grades.createIndex({ status: 1, grade5: 1 });
database.grades.createIndex({ groupId: 1, semesterId: 1, status: 1 }, { partialFilterExpression: { status: { $in: ["failed", "not_attested", "absent"] } } });

// -------------------- Seed data --------------------
const groupIvt251 = new ObjectId();
const groupIvt241 = new ObjectId();

const teacherPetrov = new ObjectId();
const teacherSidorova = new ObjectId();
const teacherKim = new ObjectId();

const studentIvanov = new ObjectId();
const studentSmirnova = new ObjectId();
const studentKuznetsov = new ObjectId();
const studentVolkova = new ObjectId();
const studentOrlov = new ObjectId();
const studentFedorova = new ObjectId();
const studentNikolaev = new ObjectId();
const studentMorozova = new ObjectId();

const courseDb = new ObjectId();
const courseSe = new ObjectId();
const courseAlgorithms = new ObjectId();
const courseNetworks = new ObjectId();

const semFall = new ObjectId();
const semSpring = new ObjectId();

const offeringDbIvt251 = new ObjectId();
const offeringSeIvt251 = new ObjectId();
const offeringAlgIvt251 = new ObjectId();
const offeringNetIvt251 = new ObjectId();
const offeringDbIvt241 = new ObjectId();
const offeringSeIvt241 = new ObjectId();

const now = new Date();

database.teachers.insertMany([
  { _id: teacherPetrov, personnelNumber: "T-001", fullName: { lastName: "Петров", firstName: "Андрей", middleName: "Викторович" }, email: "petrov@university.local", department: "Кафедра ИС", position: "доцент" },
  { _id: teacherSidorova, personnelNumber: "T-002", fullName: { lastName: "Сидорова", firstName: "Мария", middleName: "Игоревна" }, email: "sidorova@university.local", department: "Кафедра программной инженерии", position: "старший преподаватель" },
  { _id: teacherKim, personnelNumber: "T-003", fullName: { lastName: "Ким", firstName: "Денис", middleName: "Олегович" }, email: "kim@university.local", department: "Кафедра вычислительной техники", position: "доцент" }
]);

database.groups.insertMany([
  { _id: groupIvt251, code: "ИСТ-213", faculty: "Институт радиоэлектроники и ИТ", program: "Информатика и вычислительная техника", course: 1, degree: "master", curatorTeacherId: teacherSidorova },
  { _id: groupIvt241, code: "ИСТ-214", faculty: "Институт радиоэлектроники и ИТ", program: "Информатика и вычислительная техника", course: 2, degree: "master", curatorTeacherId: teacherPetrov }
]);

database.students.insertMany([
  { _id: studentIvanov, studentNumber: "S-25001", fullName: { lastName: "Иванов", firstName: "Иван", middleName: "Сергеевич" }, email: "ivanov@student.local", groupId: groupIvt251, enrollmentYear: 2025, status: "active" },
  { _id: studentSmirnova, studentNumber: "S-25002", fullName: { lastName: "Смирнова", firstName: "Анна", middleName: "Павловна" }, email: "smirnova@student.local", groupId: groupIvt251, enrollmentYear: 2025, status: "active" },
  { _id: studentKuznetsov, studentNumber: "S-25003", fullName: { lastName: "Кузнецов", firstName: "Павел", middleName: "Ильич" }, email: "kuznetsov@student.local", groupId: groupIvt251, enrollmentYear: 2025, status: "active" },
  { _id: studentVolkova, studentNumber: "S-25004", fullName: { lastName: "Волкова", firstName: "Елена", middleName: "Романовна" }, email: "volkova@student.local", groupId: groupIvt251, enrollmentYear: 2025, status: "active" },
  { _id: studentOrlov, studentNumber: "S-24001", fullName: { lastName: "Орлов", firstName: "Никита", middleName: "Алексеевич" }, email: "orlov@student.local", groupId: groupIvt241, enrollmentYear: 2024, status: "active" },
  { _id: studentFedorova, studentNumber: "S-24002", fullName: { lastName: "Фёдорова", firstName: "Ксения", middleName: "Дмитриевна" }, email: "fedorova@student.local", groupId: groupIvt241, enrollmentYear: 2024, status: "active" },
  { _id: studentNikolaev, studentNumber: "S-24003", fullName: { lastName: "Николаев", firstName: "Артём", middleName: "Олегович" }, email: "nikolaev@student.local", groupId: groupIvt241, enrollmentYear: 2024, status: "academic_leave" },
  { _id: studentMorozova, studentNumber: "S-24004", fullName: { lastName: "Морозова", firstName: "Дарья", middleName: "Ивановна" }, email: "morozova@student.local", groupId: groupIvt241, enrollmentYear: 2024, status: "active" }
]);

database.courses.insertMany([
  { _id: courseDb, code: "DB-501", title: "Нереляционные базы данных", department: "Кафедра ИС", credits: 4, attestation: "exam" },
  { _id: courseSe, code: "SE-502", title: "Программная инженерия 2", department: "Кафедра программной инженерии", credits: 5, attestation: "exam" },
  { _id: courseAlgorithms, code: "ALG-503", title: "Алгоритмы и структуры данных", department: "Кафедра вычислительной техники", credits: 4, attestation: "exam" },
  { _id: courseNetworks, code: "NET-504", title: "Компьютерные сети", department: "Кафедра вычислительной техники", credits: 3, attestation: "credit" }
]);

database.semesters.insertMany([
  { _id: semFall, academicYear: "2025/2026", term: 1, dateFrom: new Date("2025-09-01"), dateTo: new Date("2026-01-25") },
  { _id: semSpring, academicYear: "2025/2026", term: 2, dateFrom: new Date("2026-02-09"), dateTo: new Date("2026-06-30") }
]);

database.courseOfferings.insertMany([
  { _id: offeringDbIvt251, courseId: courseDb, teacherId: teacherPetrov, groupId: groupIvt251, semesterId: semSpring, controlType: "exam", maxScore: 100, createdAt: now },
  { _id: offeringSeIvt251, courseId: courseSe, teacherId: teacherSidorova, groupId: groupIvt251, semesterId: semSpring, controlType: "exam", maxScore: 100, createdAt: now },
  { _id: offeringAlgIvt251, courseId: courseAlgorithms, teacherId: teacherKim, groupId: groupIvt251, semesterId: semSpring, controlType: "exam", maxScore: 100, createdAt: now },
  { _id: offeringNetIvt251, courseId: courseNetworks, teacherId: teacherKim, groupId: groupIvt251, semesterId: semSpring, controlType: "credit", maxScore: 100, createdAt: now },
  { _id: offeringDbIvt241, courseId: courseDb, teacherId: teacherPetrov, groupId: groupIvt241, semesterId: semSpring, controlType: "exam", maxScore: 100, createdAt: now },
  { _id: offeringSeIvt241, courseId: courseSe, teacherId: teacherSidorova, groupId: groupIvt241, semesterId: semSpring, controlType: "exam", maxScore: 100, createdAt: now }
]);

function grade(studentId, offeringId, courseId, teacherId, groupId, semesterId, attempt, score, grade5, status, assessedAt, comment = null) {
  return { studentId, offeringId, courseId, teacherId, groupId, semesterId, attempt, score, grade5, status, assessedAt: new Date(assessedAt), comment };
}

database.grades.insertMany([
  grade(studentIvanov, offeringDbIvt251, courseDb, teacherPetrov, groupIvt251, semSpring, 1, 86, 5, "passed", "2026-06-10", "Уверенное знание модели документов"),
  grade(studentIvanov, offeringSeIvt251, courseSe, teacherSidorova, groupIvt251, semSpring, 1, 78, 4, "passed", "2026-06-12"),
  grade(studentIvanov, offeringAlgIvt251, courseAlgorithms, teacherKim, groupIvt251, semSpring, 1, 68, 3, "passed", "2026-06-14"),
  grade(studentIvanov, offeringNetIvt251, courseNetworks, teacherKim, groupIvt251, semSpring, 1, 91, 5, "passed", "2026-06-15"),

  grade(studentSmirnova, offeringDbIvt251, courseDb, teacherPetrov, groupIvt251, semSpring, 1, 93, 5, "passed", "2026-06-10"),
  grade(studentSmirnova, offeringSeIvt251, courseSe, teacherSidorova, groupIvt251, semSpring, 1, 88, 5, "passed", "2026-06-12"),
  grade(studentSmirnova, offeringAlgIvt251, courseAlgorithms, teacherKim, groupIvt251, semSpring, 1, 84, 4, "passed", "2026-06-14"),
  grade(studentSmirnova, offeringNetIvt251, courseNetworks, teacherKim, groupIvt251, semSpring, 1, 96, 5, "passed", "2026-06-15"),

  grade(studentKuznetsov, offeringDbIvt251, courseDb, teacherPetrov, groupIvt251, semSpring, 1, 57, 2, "failed", "2026-06-10", "Не набран минимальный балл"),
  grade(studentKuznetsov, offeringDbIvt251, courseDb, teacherPetrov, groupIvt251, semSpring, 2, 71, 4, "passed", "2026-06-25", "Пересдача успешна"),
  grade(studentKuznetsov, offeringSeIvt251, courseSe, teacherSidorova, groupIvt251, semSpring, 1, 64, 3, "passed", "2026-06-12"),
  grade(studentKuznetsov, offeringAlgIvt251, courseAlgorithms, teacherKim, groupIvt251, semSpring, 1, 52, 2, "failed", "2026-06-14", "Требуется пересдача"),
  grade(studentKuznetsov, offeringNetIvt251, courseNetworks, teacherKim, groupIvt251, semSpring, 1, 72, 4, "passed", "2026-06-15"),

  grade(studentVolkova, offeringDbIvt251, courseDb, teacherPetrov, groupIvt251, semSpring, 1, 75, 4, "passed", "2026-06-10"),
  grade(studentVolkova, offeringSeIvt251, courseSe, teacherSidorova, groupIvt251, semSpring, 1, 82, 4, "passed", "2026-06-12"),
  grade(studentVolkova, offeringAlgIvt251, courseAlgorithms, teacherKim, groupIvt251, semSpring, 1, 79, 4, "passed", "2026-06-14"),
  grade(studentVolkova, offeringNetIvt251, courseNetworks, teacherKim, groupIvt251, semSpring, 1, 88, 5, "passed", "2026-06-15"),

  grade(studentOrlov, offeringDbIvt241, courseDb, teacherPetrov, groupIvt241, semSpring, 1, 69, 3, "passed", "2026-06-11"),
  grade(studentOrlov, offeringSeIvt241, courseSe, teacherSidorova, groupIvt241, semSpring, 1, 76, 4, "passed", "2026-06-13"),
  grade(studentFedorova, offeringDbIvt241, courseDb, teacherPetrov, groupIvt241, semSpring, 1, 90, 5, "passed", "2026-06-11"),
  grade(studentFedorova, offeringSeIvt241, courseSe, teacherSidorova, groupIvt241, semSpring, 1, 92, 5, "passed", "2026-06-13"),
  grade(studentMorozova, offeringDbIvt241, courseDb, teacherPetrov, groupIvt241, semSpring, 1, 48, 2, "failed", "2026-06-11", "Не сдан экзамен"),
  grade(studentMorozova, offeringSeIvt241, courseSe, teacherSidorova, groupIvt241, semSpring, 1, 70, 4, "passed", "2026-06-13")
]);

print("Database university_grades has been initialized successfully.");
