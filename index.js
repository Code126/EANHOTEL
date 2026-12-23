const [mayor, menor] = process.versions.node.split(".").map(Number);
if (mayor < 22 || (mayor === 22 && menor < 13)) {
    console.error(`EANBOT necesita Node 22.13 o superior (tienes ${process.version}). Descárgalo en https://nodejs.org`);
    process.exit(1);
}

const { Client, GatewayIntentBits } = require("discord.js");
const { token } = require("./src/lib/config");
const { cargarComandos, cargarEventos } = require("./src/lib/cargar");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
    ],
    allowedMentions: { parse: [] },
});

client.comandos = cargarComandos();
cargarEventos(client);

process.on("unhandledRejection", (e) => console.error("[promesa sin capturar]", e));

client.login(token).catch((e) => {
    console.error(`No se pudo conectar con Discord: ${e.message}\nRevisa la configuración con: npm run comprobar`);
    process.exit(1);
});
