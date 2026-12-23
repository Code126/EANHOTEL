const fs = require("node:fs");
const path = require("node:path");
const { Collection } = require("discord.js");

const archivos = (dir) => fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js")).sort().map((f) => path.join(dir, f));

// Command handler: cada archivo de src/commands exporta un comando o una lista de comandos.
function cargarComandos() {
    const comandos = new Collection();
    for (const archivo of archivos(path.join(__dirname, "../commands"))) {
        for (const c of [require(archivo)].flat()) {
            if (comandos.has(c.data.name)) throw new Error(`Comando duplicado: /${c.data.name} (${archivo})`);
            c.categoria = path.basename(archivo, ".js");
            comandos.set(c.data.name, c);
        }
    }
    if (comandos.size > 100) throw new Error(`Hay ${comandos.size} comandos y Discord permite 100. Agrupa algunos en subcomandos.`);
    return comandos;
}

// Event handler: cada archivo de src/events exporta { name, once?, execute }.
function cargarEventos(client) {
    for (const archivo of archivos(path.join(__dirname, "../events"))) {
        const ev = require(archivo);
        client[ev.once ? "once" : "on"](ev.name, async (...args) => {
            try {
                await ev.execute(...args);
            } catch (e) {
                console.error(`[evento ${ev.name}]`, e);
            }
        });
    }
}
module.exports = { cargarComandos, cargarEventos };
