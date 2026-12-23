const { Events, MessageFlags, Collection } = require("discord.js");
const config = require("../lib/config");
const hotel = require("../lib/hotel");
const { ErrorUsuario } = require("../lib/errores");
const { responder } = require("../lib/ui");
const componentes = require("../lib/componentes");

const usos = new Collection();
function cooldown(i, cmd) {
    const clave = `${cmd.data.name}:${i.user.id}`;
    const hasta = usos.get(clave) ?? 0;
    if (hasta > Date.now()) throw new ErrorUsuario(`Espera ${Math.ceil((hasta - Date.now()) / 1000)} s antes de repetir este comando.`);
    usos.set(clave, Date.now() + cmd.cooldown * 1000);
    if (usos.size > 5000) usos.sweep((t) => t < Date.now());
}

function explicar(e) {
    if (e instanceof ErrorUsuario) return e.message;
    if (e.code === 50013 || e.code === 50001) return "Me faltan permisos en Discord para hacer eso.";
    if (["ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND", "ER_ACCESS_DENIED_ERROR", "PROTOCOL_CONNECTION_LOST"].includes(e.code)) return "No pude conectar con la base de datos del hotel.";
    if (["ER_NO_SUCH_TABLE", "ER_BAD_FIELD_ERROR"].includes(e.code)) return "La base de datos del hotel no tiene el formato esperado (Polaris).";
    return "Algo salió mal al ejecutar esto.";
}

module.exports = {
    name: Events.InteractionCreate,
    async execute(i) {
        try {
            if (i.isChatInputCommand()) {
                const cmd = i.client.comandos.get(i.commandName);
                if (!cmd) return;
                cooldown(i, cmd);
                if (cmd.espera) await i.deferReply(cmd.privado ? { flags: MessageFlags.Ephemeral } : {});
                if ((cmd.hotel || cmd.staff) && !config.mysql.activado) throw new ErrorUsuario("La conexión con el hotel todavía no está configurada.");
                if (cmd.rcon && !config.rcon.activado) throw new ErrorUsuario("La conexión RCON con el emulador todavía no está configurada.");
                // El staff del hotel solo puede actuar desde el servidor oficial.
                if (cmd.staff && config.guildId && i.guildId !== config.guildId) throw new ErrorUsuario("Este comando solo funciona en el servidor oficial.");
                const staff = cmd.staff ? await hotel.exigirStaff(i.user.id, cmd.staff) : undefined;
                await cmd.ejecutar(i, staff);
            } else if (i.isMessageComponent()) {
                await componentes(i);
            }
        } catch (e) {
            if (!(e instanceof ErrorUsuario)) console.error(`[${i.commandName ?? i.customId}]`, e);
            await responder(i, `❌ ${explicar(e)}`, true).catch(() => {});
        }
    },
};
