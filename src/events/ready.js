const { Events } = require("discord.js");
const config = require("../lib/config");
const { desplegar } = require("../lib/desplegar");
const presencia = require("../lib/presencia");
const tareas = require("../lib/tareas");

module.exports = {
    name: Events.ClientReady,
    once: true,
    async execute(client) {
        console.log(`Sesión iniciada como ${client.user.tag}`);
        presencia.iniciar(client);
        tareas.iniciar(client);
        const nuevos = await desplegar(client.comandos, client.application.id);
        console.log(nuevos ? `${client.comandos.size} comandos registrados en Discord` : `${client.comandos.size} comandos cargados (sin cambios)`);
        if (!config.mysql.activado) console.log("Aviso: MySQL del hotel desactivado; los comandos del hotel no funcionarán hasta configurarlo.");
        if (!config.rcon.activado) console.log("Aviso: RCON desactivado; las acciones en vivo no funcionarán hasta configurarlo.");
    },
};
