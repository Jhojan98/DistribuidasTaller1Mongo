// Carga reproducible del dataset vigente del taller SQL. Destruye SOLO las tres
// colecciones del ejercicio en la base hobbies_mongo.
const fs = require("fs");
const ruta = "/work/datos_csv/";
const d = db.getSiblingDB("hobbies_mongo");

function csv(nombre) {
  const lineas = fs.readFileSync(ruta + nombre, "utf8").trim().split(/\r?\n/);
  function campos(linea) {
    const salida = [];
    let actual = "", comillas = false;
    for (let i = 0; i < linea.length; i++) {
      const c = linea[i];
      if (c === '"') {
        if (comillas && linea[i + 1] === '"') { actual += '"'; i++; }
        else comillas = !comillas;
      } else if (c === "," && !comillas) { salida.push(actual); actual = ""; }
      else actual += c;
    }
    salida.push(actual);
    return salida;
  }
  const cabecera = campos(lineas.shift());
  return lineas.filter(Boolean).map(linea => Object.fromEntries(
    campos(linea).map((valor, i) => [cabecera[i], valor])
  ));
}

const estudiantes = csv("estudiante.csv").map(e => ({
  _id: NumberInt(e.id), nombre: e.nombre, edad: NumberInt(e.edad),
  codigo: e.codigo, hobbies: []
}));
const hobbies = csv("hobby.csv").map(h => ({ _id: NumberInt(h.id), nombre: h.nombre }));
const recompensas = csv("recompensa.csv").map(r => ({
  _id: NumberInt(r.id), nombre: r.nombre, valor: NumberInt(r.valor)
}));
const porEstudiante = new Map(estudiantes.map(e => [Number(e._id), e]));
const porHobby = new Map(hobbies.map(h => [Number(h._id), h]));
const porRecompensa = new Map(recompensas.map(r => [Number(r._id), r]));
const grupos = new Map();
const realizaciones = csv("realizacion_hobby.csv");
for (const fila of realizaciones) {
  const estudiante = porEstudiante.get(Number(fila.estudiante_id));
  const hobby = porHobby.get(Number(fila.hobby_id));
  const recompensa = porRecompensa.get(Number(fila.recompensa_id));
  if (!estudiante || !hobby || !recompensa) throw new Error("Referencia inexistente: " + fila.id);
  const clave = `${fila.estudiante_id}:${fila.hobby_id}`;
  let grupo = grupos.get(clave);
  if (!grupo) {
    grupo = { hobby_id: hobby._id, nombre: hobby.nombre, realizaciones: [] };
    estudiante.hobbies.push(grupo);
    grupos.set(clave, grupo);
  }
  grupo.realizaciones.push({
    realizacion_id: NumberInt(fila.id),
    fecha: new Date(fila.fecha + "T00:00:00Z"),
    recompensa_id: recompensa._id,
    recompensa: recompensa.nombre,
    valor: recompensa.valor
  });
}
for (const nombre of ["estudiantes", "hobbies", "recompensas"]) d.getCollection(nombre).drop();
d.createCollection("estudiantes", { validator: { $jsonSchema: {
  bsonType: "object", required: ["_id", "nombre", "edad", "codigo", "hobbies"],
  properties: {
    _id: { bsonType: "int" }, nombre: { bsonType: "string" },
    edad: { bsonType: "int" }, codigo: { bsonType: "string" },
    pais: { bsonType: "string" }, hobbies: { bsonType: "array" }
  }
}}});
d.estudiantes.insertMany(estudiantes);
d.hobbies.insertMany(hobbies);
d.recompensas.insertMany(recompensas);
d.estudiantes.createIndex({ codigo: 1 }, { unique: true });
d.estudiantes.createIndex({ "hobbies.hobby_id": 1 });
d.estudiantes.createIndex({ pais: 1, "hobbies.hobby_id": 1 });
d.estudiantes.createIndex({ "hobbies.realizaciones.fecha": 1 });
printjson({ estudiantes: d.estudiantes.countDocuments({}), hobbies: d.hobbies.countDocuments({}),
  recompensas: d.recompensas.countDocuments({}), realizaciones: realizaciones.length });
