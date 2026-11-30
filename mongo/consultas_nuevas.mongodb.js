// Consultas para mostrar hobbies no destacados en el guion del primer taller.
// El dataset original ya contiene entre 49 y 51 realizaciones por hobby.
const d = db.getSiblingDB("hobbies_mongo");
function mostrar(titulo, cursor) {
  print("\n=== " + titulo + " ===");
  cursor.forEach(printjson);
}
const destacados = [22, 24, 29, 31, 32, 37, 39, 40];

// 1. Una ficha completa: las fechas y recompensas de Pescar en volcanes
// están dentro del documento del estudiante. No necesita $lookup.
mostrar("1. Pescar en volcanes: historial embebido", d.estudiantes.find(
  { "hobbies.hobby_id": 22 },
  { nombre: 1, codigo: 1, hobbies: { $elemMatch: { hobby_id: 22 } } }
).sort({ _id: 1 }).limit(3));

// 2. Cuatro estudiantes combinaron Secar la ropa en agua con
// Cepillarse con agua del inodoro. $all busca dos valores dentro del arreglo.
mostrar("2. Pareja improbable de hobbies", d.estudiantes.aggregate([
  { $match: { "hobbies.hobby_id": { $all: [29, 37] } } },
  { $project: { _id: 0, estudiante_id: "$_id", estudiante: "$nombre",
    hobbies: { $map: { input: { $filter: { input: "$hobbies", as: "h",
      cond: { $in: ["$$h.hobby_id", [29, 37]] } } }, as: "h",
      in: { nombre: "$$h.nombre", veces: { $size: "$$h.realizaciones" } } } } } },
  { $sort: { estudiante_id: 1 } }
]));

// 3. Calendario de tres hobbies concretos: cambia el mes y observa que
// su actividad no depende solo del valor de la recompensa.
mostrar("3. Actividad por mes y hobby", d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  { $match: { "hobbies.hobby_id": { $in: [22, 37, 39] } } },
  { $unwind: "$hobbies.realizaciones" },
  { $group: { _id: { mes: { $dateToString: { format: "%Y-%m",
    date: "$hobbies.realizaciones.fecha", timezone: "UTC" } },
    hobby_id: "$hobbies.hobby_id", hobby: "$hobbies.nombre" },
    realizaciones: { $sum: 1 } } },
  { $project: { _id: 0, mes: "$_id.mes", hobby_id: "$_id.hobby_id",
    hobby: "$_id.hobby", realizaciones: 1 } },
  { $sort: { mes: 1, hobby_id: 1 } }
]));

// 4. Estudiantes con al menos dos hobbies del conjunto menos mostrado.
// $filter y $map trabajan directamente sobre los arreglos embebidos.
mostrar("4. Coleccionistas de hobbies inesperados", d.estudiantes.aggregate([
  { $project: { _id: 0, estudiante_id: "$_id", estudiante: "$nombre",
    elegidos: { $filter: { input: "$hobbies", as: "h",
      cond: { $in: ["$$h.hobby_id", destacados] } } } } },
  { $match: { "elegidos.1": { $exists: true } } },
  { $project: { estudiante_id: 1, estudiante: 1,
    hobbies: "$elegidos.nombre", cantidad_hobbies: { $size: "$elegidos" },
    realizaciones: { $sum: { $map: { input: "$elegidos", as: "h",
      in: { $size: "$$h.realizaciones" } } } } } },
  { $sort: { cantidad_hobbies: -1, realizaciones: -1, estudiante_id: 1 } },
  { $limit: 10 }
]));

// 5. Para estos hobbies, ¿qué recompensa aporta más en total? Aquí sí
// desplegamos los arreglos para agrupar las realizaciones individuales.
mostrar("5. Recompensas de otros hobbies", d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  { $match: { "hobbies.hobby_id": { $in: destacados } } },
  { $unwind: "$hobbies.realizaciones" },
  { $group: { _id: { id: "$hobbies.hobby_id", nombre: "$hobbies.nombre",
    recompensa: "$hobbies.realizaciones.recompensa" },
    entregas: { $sum: 1 }, total: { $sum: "$hobbies.realizaciones.valor" } } },
  { $project: { _id: 0, hobby_id: "$_id.id", hobby: "$_id.nombre",
    recompensa: "$_id.recompensa", entregas: 1, total: 1 } },
  { $sort: { total: -1, hobby_id: 1 } }
]));

// 6. El índice multikey de hobbies.hobby_id permite buscar dentro del arreglo.
const plan = d.estudiantes.find({ "hobbies.hobby_id": 22 }).explain("executionStats");
print("\n=== 6. Índice sobre un campo del arreglo ===");
printjson({ plan: plan.queryPlanner.winningPlan,
  resultados: plan.executionStats.nReturned,
  claves_examinadas: plan.executionStats.totalKeysExamined,
  documentos_examinados: plan.executionStats.totalDocsExamined });
