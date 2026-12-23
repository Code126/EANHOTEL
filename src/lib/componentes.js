// Botones y menús. El customId tiene la forma "accion:dato".
const { PermissionFlagsBits } = require("discord.js");
const local = require("./local");
const { ErrorUsuario } = require("./errores");
const { enCanal } = require("./registro");
const { embed, responder } = require("./ui");

const acciones = {
    async sorteo(i) {
        const s = local.una("SELECT * FROM sorteos WHERE message_id = ?", i.message.id);
        if (!s || s.terminado || s.fecha <= Date.now() / 1000) throw new ErrorUsuario("Este sorteo ya terminó.");
        const nuevo = local.ejecutar("INSERT OR IGNORE INTO participantes VALUES (?, ?)", i.message.id, i.user.id).changes;
        if (!nuevo) local.ejecutar("DELETE FROM participantes WHERE message_id = ? AND user_id = ?", i.message.id, i.user.id);
        await responder(i, nuevo ? "✅ ¡Ya estás participando! Pulsa otra vez para salir." : "👋 Has salido del sorteo.", true);
    },
    async cerrarticket(i) {
        const t = local.una("SELECT * FROM tickets WHERE channel_id = ?", i.channelId);
        if (!t) throw new ErrorUsuario("Este canal no es un ticket.");
        const rol = local.ajuste(i.guildId, "staff");
        const esStaff = i.memberPermissions.has(PermissionFlagsBits.ManageChannels) || (rol && i.member.roles.cache.has(rol));
        if (i.user.id !== t.user_id && !esStaff) throw new ErrorUsuario("Solo el staff o quien abrió el ticket puede cerrarlo.");
        await i.deferUpdate();
        await i.channel.delete(`Ticket cerrado por ${i.user.tag}`);
        local.ejecutar("DELETE FROM tickets WHERE channel_id = ?", i.channelId);
        await enCanal(i.guild, embed("🎫 Ticket cerrado", `De <@${t.user_id}>, cerrado por ${i.user}.`));
    },
    async ayuda(i) {
        await i.update(require("./ayuda")(i.client.comandos, i.values[0]));
    },
};

module.exports = async (i) => {
    const accion = acciones[i.customId.split(":")[0]];
    if (accion) await accion(i);
};
