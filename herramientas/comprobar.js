// npm run comprobar: revisa la configuración sin cambiar nada.
const config = require("../src/lib/config");
const p = require("./pruebas");

let fallos = 0;
const bien = (t) => console.log(`  [OK]    ${t}`);
const aviso = (t) => console.log(`  [AVISO] ${t}`);
const mal = (t) => { fallos++; console.log(`  [FALLO] ${t}`); };

(async () => {
    console.log("\nDiscord");
    try {
        const d = await p.discord(config.token);
        bien(`Bot: ${d.nombre}`);
        d.faltan.length ? mal(`Activa en el Developer Portal (Bot > Privileged Gateway Intents): ${d.faltan.join(", ")}`) : bien("Intents activados");
        if (!config.guildId) aviso("Sin guildId: los comandos se registraran en todos los servidores donde este el bot");
        else if (d.servidores.some((s) => s.id === config.guildId)) bien("El bot está en el servidor configurado");
        else mal(`El bot no está en el servidor ${config.guildId}. Invítalo: ${d.invitacion}`);
    } catch (e) { mal(e.message); }

    console.log("\nBase de datos del hotel");
    if (!config.mysql.activado) mal("Sin configurar");
    else {
        try {
            const r = await p.baseDatos(config.mysql);
            r.problemas.length ? r.problemas.forEach(mal) : bien("Conexión, tablas y permisos correctos");
            if (r.sobra) aviso("Este usuario puede leer las contraseñas. Es mejor uno con permisos mínimos (npm run configurar)");
            const { moderador, administrador } = config.rangos;
            const nombre = (id) => r.rangos.find((x) => x.id === id)?.rank_name;
            if (!moderador || !administrador) mal("Faltan los rangos de staff");
            else if (!nombre(moderador) || !nombre(administrador)) mal("Algun rango de staff no existe en el hotel");
            else if (administrador < moderador) mal("El rango de administrador es inferior al de moderador");
            else bien(`Staff: moderador desde "${nombre(moderador)}", administrador desde "${nombre(administrador)}"`);
        } catch (e) { mal(p.explicar(e)); }
    }

    console.log("\nEmulador (RCON)");
    if (!config.rcon.activado) mal("Sin configurar");
    else {
        try {
            await p.rcon(config.rcon);
            bien("Conexión y clave correctas");
            if (!config.rcon.secreto) aviso("RCON no tiene clave. Es mejor poner una en rcon.secret");
        } catch (e) { mal(e.message); }
    }
    console.log(fallos ? `\n${fallos} cosa(s) por arreglar.\n` : "\nTodo listo. Enciende el bot con: npm start\n");
    process.exitCode = fallos ? 1 : 0;
})();
