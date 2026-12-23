// Moderación del servidor de Discord.
const { PermissionFlagsBits: P } = require("discord.js");
const local = require("../lib/local");
const { ErrorUsuario } = require("../lib/errores");
const { enCanal } = require("../lib/registro");
const { comando, texto, entero, usuario } = require("../lib/comando");
const { limpio, fecha, embed, nota, campos, lista, responder, duracion, tiempo } = require("../lib/ui");

const E = (permiso, extra) => ({ permiso, espera: true, ...extra });
const motivoDe = (i) => i.options.getString("motivo") ?? "Sin motivo";
const conMotivo = (b, req = false) => texto(b, "motivo", "Motivo", { req, max: 300 });
const razon = (i) => `${i.user.tag}: ${motivoDe(i)}`.slice(0, 512);

// Comprueba la jerarquía de roles de quien usa el comando.
async function miembro(i, obligatorio = true) {
    const u = i.options.getUser("usuario");
    const m = await i.guild.members.fetch(u.id).catch(() => null);
    if (!m) {
        if (obligatorio) throw new ErrorUsuario("Ese usuario no está en el servidor.");
        return null;
    }
    if (u.id === i.user.id) throw new ErrorUsuario("No puedes hacerte eso a ti mismo.");
    if (m.id === i.guild.ownerId || (i.user.id !== i.guild.ownerId && m.roles.highest.position >= i.member.roles.highest.position)) throw new ErrorUsuario("Ese usuario tiene un rol igual o superior al tuyo.");
    return m;
}
// Resultado visible en el canal.
const sancion = (i, titulo, u, datos, tono) => nota(campos(embed(titulo, null, tono).setThumbnail(u.displayAvatarURL()), { "👤 Usuario": `${u}`, ...datos }), `Por ${i.user.username}`).setTimestamp();
const anotar = (i, accion, quien, detalle) => enCanal(i.guild, campos(embed(`🔨 ${accion}`, null, /^(Des|Fin)/.test(accion) ? "ok" : "sancion"), { "🎯 Objetivo": `${quien}`, "👮 Moderador": `${i.user}`, "📝 Detalle": limpio(detalle) }).setTimestamp());

const cerrar = (cmd, desc, valor, hecho) =>
    comando(cmd, desc, null, async (i) => {
        await i.channel.permissionOverwrites.edit(i.guild.roles.everyone, { SendMessages: valor }, { reason: i.user.tag });
        await anotar(i, hecho, i.channel, "—");
        await responder(i, `${hecho}.`);
    }, E(P.ManageChannels));

module.exports = [
    comando("banear", "Banea a un usuario del servidor de Discord", (b) => { usuario(b, "usuario", "Usuario"); conMotivo(b); entero(b, "borrar_dias", "Días de mensajes a borrar", 0, 7, false); }, async (i) => {
        await miembro(i, false);
        const u = i.options.getUser("usuario");
        await i.guild.bans.create(u.id, { reason: razon(i), deleteMessageSeconds: (i.options.getInteger("borrar_dias") ?? 0) * 86400 });
        await anotar(i, "Baneo", u, motivoDe(i));
        await responder(i, sancion(i, "🔨 Usuario baneado", u, { "📝 Motivo": limpio(motivoDe(i)) }, "error"));
    }, E(P.BanMembers)),
    comando("desbanear", "Quita el baneo a un usuario de Discord", (b) => { texto(b, "id", "ID del usuario", { min: 17, max: 20 }); conMotivo(b); }, async (i) => {
        const id = i.options.getString("id");
        if (!/^\d+$/.test(id)) throw new ErrorUsuario("El ID solo tiene números.");
        await i.guild.bans.remove(id, razon(i)).catch((e) => { throw e.code === 10026 ? new ErrorUsuario("Ese usuario no está baneado.") : e; });
        await anotar(i, "Desbaneo", `<@${id}>`, motivoDe(i));
        await responder(i, `✅ <@${id}> ya no está baneado.`);
    }, E(P.BanMembers)),
    comando("expulsar", "Expulsa a un usuario del servidor", (b) => { usuario(b, "usuario", "Usuario"); conMotivo(b); }, async (i) => {
        const m = await miembro(i);
        await m.kick(razon(i));
        await anotar(i, "Expulsión", m, motivoDe(i));
        await responder(i, sancion(i, "👢 Usuario expulsado", m, { "📝 Motivo": limpio(motivoDe(i)) }, "sancion"));
    }, E(P.KickMembers)),
    comando("aislar", "Aísla temporalmente a un usuario", (b) => { usuario(b, "usuario", "Usuario"); texto(b, "duracion", "Ejemplos: 10m, 2h, 7d (máximo 28d)", { max: 20 }); conMotivo(b); }, async (i) => {
        const m = await miembro(i);
        const seg = duracion(i.options.getString("duracion"), 28 * 86400);
        await m.timeout(seg * 1000, razon(i));
        await anotar(i, "Aislamiento", m, `${tiempo(seg)} · ${motivoDe(i)}`);
        await responder(i, sancion(i, "🔇 Usuario aislado", m, { "⏱️ Duración": tiempo(seg), "📝 Motivo": limpio(motivoDe(i)) }, "sancion"));
    }, E(P.ModerateMembers)),
    comando("desaislar", "Quita el aislamiento a un usuario", (b) => usuario(b, "usuario", "Usuario"), async (i) => {
        const m = await miembro(i);
        await m.timeout(null, i.user.tag);
        await anotar(i, "Fin de aislamiento", m, "—");
        await responder(i, `🔊 ${m} ya puede hablar.`);
    }, E(P.ModerateMembers)),
    comando("advertir", "Advierte a un usuario", (b) => { usuario(b, "usuario", "Usuario"); conMotivo(b, true); }, async (i) => {
        const m = await miembro(i);
        local.ejecutar("INSERT INTO avisos (guild_id, user_id, mod_id, motivo, fecha) VALUES (?, ?, ?, ?, ?)", i.guildId, m.id, i.user.id, motivoDe(i), Math.floor(Date.now() / 1000));
        const n = local.una("SELECT COUNT(*) AS n FROM avisos WHERE guild_id = ? AND user_id = ?", i.guildId, m.id).n;
        await m.send({ embeds: [embed(`⚠️ Advertencia en ${limpio(i.guild.name)}`, `>>> ${limpio(motivoDe(i))}`, "aviso")] }).catch(() => {});
        await anotar(i, "Advertencia", m, motivoDe(i));
        await responder(i, sancion(i, "⚠️ Usuario advertido", m, { "🔢 Advertencias": n, "📝 Motivo": limpio(motivoDe(i)) }, "aviso"));
    }, E(P.ModerateMembers)),
    comando("advertencias", "Lista las advertencias de un usuario", (b) => usuario(b, "usuario", "Usuario"), async (i) => {
        const u = i.options.getUser("usuario");
        const filas = local.todas("SELECT * FROM avisos WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT 20", i.guildId, u.id);
        await responder(i, lista(`⚠️ Advertencias de ${limpio(u.tag)}`, filas.map((f) => `\`#${f.id}\` **${limpio(f.motivo)}**\n${fecha(f.fecha, "d")} · por <@${f.mod_id}>`), "No tiene advertencias."), true);
    }, { permiso: P.ModerateMembers }),
    comando("quitaradvertencia", "Elimina una advertencia por su número", (b) => entero(b, "numero", "Número de la advertencia", 1, 2147483647), async (i) => {
        const n = i.options.getInteger("numero");
        if (!local.ejecutar("DELETE FROM avisos WHERE id = ? AND guild_id = ?", n, i.guildId).changes) throw new ErrorUsuario("No existe esa advertencia.");
        await responder(i, `✅ Advertencia #${n} eliminada.`, true);
    }, { permiso: P.ModerateMembers }),
    comando("limpiar", "Borra mensajes recientes del canal", (b) => { entero(b, "cantidad", "Cuántos mensajes revisar", 1, 100); usuario(b, "usuario", "Solo los de este usuario", false); }, async (i) => {
        const u = i.options.getUser("usuario");
        let mensajes = await i.channel.messages.fetch({ limit: i.options.getInteger("cantidad") });
        if (u) mensajes = mensajes.filter((m) => m.author.id === u.id);
        const borrados = await i.channel.bulkDelete(mensajes.filter((m) => !m.pinned), true);
        await anotar(i, "Limpieza", i.channel, `${borrados.size} mensajes`);
        await responder(i, `🧹 ${borrados.size} mensajes borrados. Los fijados y los de más de 14 días no se borran.`);
    }, E(P.ManageMessages, { privado: true })),
    comando("lento", "Activa el modo lento en el canal", (b) => entero(b, "segundos", "Segundos entre mensajes (0 para quitarlo)", 0, 21600), async (i) => {
        const s = i.options.getInteger("segundos");
        await i.channel.setRateLimitPerUser(s, i.user.tag);
        await responder(i, s ? `🐢 Modo lento: ${s} s entre mensajes.` : "✅ Modo lento desactivado.");
    }, E(P.ManageChannels)),
    cerrar("bloquear", "Impide escribir en este canal", false, "🔒 Canal bloqueado"),
    cerrar("desbloquear", "Permite escribir otra vez en este canal", null, "🔓 Canal desbloqueado"),
];
