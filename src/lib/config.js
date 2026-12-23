const fs = require("node:fs");
const path = require("node:path");

// EANBOT_CONFIG permite usar otro archivo (por ejemplo, en las pruebas).
const archivo = process.env.EANBOT_CONFIG ?? path.join(__dirname, "../../config.json");
const base = JSON.parse(fs.readFileSync(path.join(__dirname, "../../config.example.json"), "utf8"));

function salir(texto) {
    console.error(texto);
    process.exit(1);
}

let propia;
try {
    propia = JSON.parse(fs.readFileSync(archivo, "utf8").replace(/^\uFEFF/, ""));
} catch (e) {
    salir(e.code === "ENOENT" ? "Falta config.json. Créalo con: npm run configurar" : `config.json tiene un error de formato: ${e.message}`);
}

// Lo que falte en config.json toma el valor de config.example.json.
const esObjeto = (v) => v && typeof v === "object" && !Array.isArray(v);
const unir = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, esObjeto(a[k]) && esObjeto(b[k]) ? unir(a[k], b[k]) : (b[k] ?? a[k])]));
module.exports = unir(base, propia);
