// Consulta pesada para la distribucion vigente de hobbies_mongo (replica set rs0).
//
// Por que es pesada con los datos actuales (503 estudiantes, 2000 realizaciones
// embebidas, 40 hobbies, 40 recompensas):
//   - Doble $unwind: expande cada documento a nivel de realizacion individual
//     (~2000 filas) recorriendo las dos matrices anidadas de los 503 estudiantes.
//   - Ningun indice aplica: tras el $unwind el motor trabaja en memoria sobre
//     documentos ya materializados, hace COLLSCAN de la coleccion completa.
//   - Tres $lookup contra estudiantes (correlacionados) que vuelven a recorrer
//     y desenrollar toda la coleccion por cada hobby, por cada recompensa y por
//     cada "peer group" (auto-join cuadratico estudiante-hobby).
//   - $unwind extra sobre el arreglo de pares del peer group (expande todavia mas).
//   - Ventanas moviles con $setWindowFields (acumulado ordenado por fecha).
//   - $facet para calcular cinco agregaciones distintas sobre el mismo flujo,
//     incluido un calculo de percentiles ($percentile) sobre los valores.
//
// Ejecutar en cualquier miembro del replica set:
//   docker exec mongo-mongo1-1 mongosh --quiet /work/consulta_pesada.mongodb.js

const d = db.getSiblingDB("hobbies_mongo");

const pipeline = [
  // 1. Desenrollar las dos matrices anidadas -> una fila por realizacion.
  { $unwind: "$hobbies" },
  { $unwind: "$hobbies.realizaciones" },

  // 2. Aplanar la fila de realizacion.
  { $project: {
      _id: 0,
      estudiante_id: "$_id",
      estudiante: "$nombre",
      edad: "$edad",
      hobby_id: "$hobbies.hobby_id",
      hobby: "$hobbies.nombre",
      recompensa_id: "$hobbies.realizaciones.recompensa_id",
      recompensa: "$hobbies.realizaciones.recompensa",
      valor: "$hobbies.realizaciones.valor",
      fecha: "$hobbies.realizaciones.fecha",
      mes: { $dateToString: { format: "%Y-%m", date: "$hobbies.realizaciones.fecha" } }
  } },

  // 3. Lookup correlacionado #1: cuantas realizaciones totales tiene ese hobby
  //    en TODA la coleccion (re-escanea estudiantes por cada fila).
  { $lookup: {
      from: "estudiantes",
      let: { h: "$hobby_id" },
      pipeline: [
        { $unwind: "$hobbies" },
        { $match: { $expr: { $eq: ["$hobbies.hobby_id", "$$h"] } } },
        { $project: { n: { $size: "$hobbies.realizaciones" } } },
        { $group: { _id: null, total: { $sum: "$n" } } }
      ],
      as: "_hobbyTotal"
  } },
  { $set: { hobby_realizaciones_global: { $ifNull: [{ $first: "$_hobbyTotal.total" }, 0] } } },

  // 4. Lookup correlacionado #2: popularidad de la recompensa en toda la coleccion.
  { $lookup: {
      from: "estudiantes",
      let: { r: "$recompensa_id" },
      pipeline: [
        { $unwind: "$hobbies" },
        { $unwind: "$hobbies.realizaciones" },
        { $match: { $expr: { $eq: ["$hobbies.realizaciones.recompensa_id", "$$r"] } } },
        { $count: "n" }
      ],
      as: "_recompensaTotal"
  } },
  { $set: { recompensa_entregas_global: { $ifNull: [{ $first: "$_recompensaTotal.n" }, 0] } } },

  // 4b. Lookup correlacionado #3 (el mas caro): "peer group". Por cada fila trae
  //     TODOS los estudiantes que practican el mismo hobby y acumula su valor,
  //     generando un auto-join cuadratico estudiante-hobby sobre toda la coleccion.
  { $lookup: {
      from: "estudiantes",
      let: { h: "$hobby_id", yo: "$estudiante_id" },
      pipeline: [
        { $unwind: "$hobbies" },
        { $match: { $expr: { $eq: ["$hobbies.hobby_id", "$$h"] } } },
        { $project: {
            _id: 0,
            peer_id: "$_id",
            es_otro: { $ne: ["$_id", "$$yo"] },
            valor_peer: { $sum: "$hobbies.realizaciones.valor" }
        } }
      ],
      as: "_peers"
  } },
  { $set: {
      peers_mismo_hobby: { $size: "$_peers" },
      peers_valor_total: { $sum: "$_peers.valor_peer" }
  } },

  // 4c. Desenrollar los pares del peer group: expande cada fila por cada peer.
  { $unwind: "$_peers" },

  // 4d. Recolapsar a nivel de realizacion conservando metricas del peer group.
  { $group: {
      _id: {
        estudiante_id: "$estudiante_id", hobby_id: "$hobby_id",
        recompensa_id: "$recompensa_id", fecha: "$fecha"
      },
      estudiante: { $first: "$estudiante" },
      edad: { $first: "$edad" },
      hobby: { $first: "$hobby" },
      recompensa: { $first: "$recompensa" },
      valor: { $first: "$valor" },
      mes: { $first: "$mes" },
      hobby_realizaciones_global: { $first: "$hobby_realizaciones_global" },
      recompensa_entregas_global: { $first: "$recompensa_entregas_global" },
      peers_mismo_hobby: { $first: "$peers_mismo_hobby" },
      peers_valor_total: { $first: "$peers_valor_total" },
      peers_otros: { $sum: { $cond: ["$_peers.es_otro", 1, 0] } }
  } },
  { $project: {
      _id: 0,
      estudiante_id: "$_id.estudiante_id", hobby_id: "$_id.hobby_id",
      recompensa_id: "$_id.recompensa_id", fecha: "$_id.fecha",
      estudiante: 1, edad: 1, hobby: 1, recompensa: 1, valor: 1, mes: 1,
      hobby_realizaciones_global: 1, recompensa_entregas_global: 1,
      peers_mismo_hobby: 1, peers_valor_total: 1, peers_otros: 1
  } },

  // 5. Ventana movil: acumulado de recompensas por estudiante ordenado por fecha.
  { $setWindowFields: {
      partitionBy: "$estudiante_id",
      sortBy: { fecha: 1 },
      output: {
        acumulado_estudiante: {
          $sum: "$valor",
          window: { documents: ["unbounded", "current"] }
        },
        ranking_valor: { $rank: {} }
      }
  } },

  // 6. Cuatro agregaciones sobre el mismo flujo materializado.
  { $facet: {
      por_mes: [
        { $group: { _id: "$mes", realizaciones: { $sum: 1 }, total_valor: { $sum: "$valor" } } },
        { $sort: { _id: 1 } }
      ],
      top_estudiantes: [
        { $group: { _id: "$estudiante_id", estudiante: { $first: "$estudiante" },
            total_valor: { $sum: "$valor" }, realizaciones: { $sum: 1 } } },
        { $sort: { total_valor: -1, _id: 1 } },
        { $limit: 10 }
      ],
      top_hobbies: [
        { $group: { _id: "$hobby_id", hobby: { $first: "$hobby" },
            realizaciones_global: { $first: "$hobby_realizaciones_global" },
            total_valor: { $sum: "$valor" } } },
        { $sort: { total_valor: -1, _id: 1 } },
        { $limit: 10 }
      ],
      global: [
        { $group: { _id: null, realizaciones: { $sum: 1 },
            total_valor: { $sum: "$valor" },
            valor_promedio: { $avg: "$valor" },
            estudiantes_activos: { $addToSet: "$estudiante_id" },
            hobbies_activos: { $addToSet: "$hobby_id" } } },
        { $project: { _id: 0, realizaciones: 1, total_valor: 1,
            valor_promedio: { $round: ["$valor_promedio", 2] },
            estudiantes_activos: { $size: "$estudiantes_activos" },
            hobbies_activos: { $size: "$hobbies_activos" } } }
      ],
      percentiles_valor: [
        { $group: { _id: null,
            p50_p90_p99: { $percentile: { input: "$valor", p: [0.5, 0.9, 0.99], method: "approximate" } },
            valor_min: { $min: "$valor" },
            valor_max: { $max: "$valor" } } },
        { $project: { _id: 0, valor_min: 1, valor_max: 1,
            p50: { $arrayElemAt: ["$p50_p90_p99", 0] },
            p90: { $arrayElemAt: ["$p50_p90_p99", 1] },
            p99: { $arrayElemAt: ["$p50_p90_p99", 2] } } }
      ]
  } }
];

print("=== Resultado de la consulta pesada ===");
printjson(d.estudiantes.aggregate(pipeline, { allowDiskUse: true }).toArray());

// Medicion: tiempo y documentos examinados.
const t0 = Date.now();
d.estudiantes.aggregate(pipeline, { allowDiskUse: true }).toArray();
print("\n=== Tiempo de ejecucion ===");
printjson({ servidor: db.hello().me || "standalone", milisegundos: Date.now() - t0 });

// print("\n=== Plan de ejecucion (primeras etapas) ===");
// const plan = d.estudiantes.explain("executionStats").aggregate(pipeline, { allowDiskUse: true });
// printjson({
//   coleccion_escaneada: plan.stages ? "pipeline" : "n/d",
//   docs_examinados: plan.executionStats ? plan.executionStats.totalDocsExamined : "ver stages"
// });
