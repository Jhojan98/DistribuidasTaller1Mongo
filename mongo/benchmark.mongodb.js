// Misma consulta 9 sobre los mismos datos: ejecutar en mongo_single y mongo1.
const d = db.getSiblingDB("hobbies_mongo");
if (d.estudiantes.countDocuments({}) !== 500) throw new Error("Cargue primero el dataset limpio");
const pipeline = [
  { $project: { _id: 0, estudiante_id: "$_id", estudiante: "$nombre",
    cantidad_realizaciones: { $sum: { $map: { input: "$hobbies", as: "h",
      in: { $size: "$$h.realizaciones" } } } },
    total_recompensas: { $sum: { $map: { input: "$hobbies", as: "h",
      in: { $sum: "$$h.realizaciones.valor" } } } }
  } },
  { $sort: { total_recompensas: -1, estudiante_id: 1 } }
];
function consulta() { return d.estudiantes.aggregate(pipeline).toArray(); }
for (let i = 0; i < 5; i++) consulta();
const tiempos = [];
for (let i = 0; i < 30; i++) {
  const inicio = process.hrtime.bigint();
  const resultado = consulta();
  if (resultado.length !== 500) throw new Error("Conteo inesperado");
  tiempos.push(Number(process.hrtime.bigint() - inicio) / 1e6);
}
tiempos.sort((a, b) => a - b);
printjson({ servidor: db.hello().me || "standalone", muestras: 30,
  mediana_ms: (tiempos[14] + tiempos[15]) / 2,
  p95_ms: tiempos[Math.ceil(0.95 * tiempos.length) - 1],
  documentos_examinados: d.estudiantes.explain("executionStats").aggregate(pipeline)
    .stages[0].$cursor.executionStats.totalDocsExamined });
