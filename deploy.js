// Fuerza el registro de los comandos: npm run deploy
const { REST, Routes } = require("discord.js");
const config = require("./src/lib/config");
const { cargarComandos } = require("./src/lib/cargar");
const { desplegar } = require("./src/lib/desplegar");

(async () => {
    const app = await new REST().setToken(config.token).get(Routes.currentApplication());
    const comandos = cargarComandos();
    await desplegar(comandos, app.id, true);
    console.log(`${comandos.size} comandos registrados.`);
})().catch((e) => {
    console.error("No se pudieron registrar los comandos:", e.message);
    process.exitCode = 1;
});
