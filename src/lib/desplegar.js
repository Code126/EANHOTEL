// Registra los comandos en Discord. Si no han cambiado desde la última vez, no hace nada.
const crypto = require("node:crypto");
const { REST, Routes } = require("discord.js");
const config = require("./config");
const local = require("./local");

async function desplegar(comandos, appId, forzar = false) {
    const body = comandos.map((c) => c.data.toJSON());
    const ruta = config.guildId ? Routes.applicationGuildCommands(appId, config.guildId) : Routes.applicationCommands(appId);
    const hash = crypto.createHash("sha256").update(ruta + JSON.stringify(body)).digest("hex");
    if (!forzar && local.una("SELECT valor FROM meta WHERE clave = 'comandos'")?.valor === hash) return false;
    await new REST().setToken(config.token).put(ruta, { body });
    local.ejecutar("INSERT INTO meta VALUES ('comandos', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", hash);
    return true;
}
module.exports = { desplegar };
