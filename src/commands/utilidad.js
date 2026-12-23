const crypto = require("node:crypto");
const { version, ChannelType } = require("discord.js");
const local = require("../lib/local");
const ayuda = require("../lib/ayuda");
const { ErrorUsuario } = require("../lib/errores");
const { comando, texto, entero, usuario } = require("../lib/comando");
const { limpio, num, fecha, embed, campos, lista, responder, duracion, tiempo } = require("../lib/ui");

const seg = (ms) => Math.floor(ms / 1000);
const quien = (b) => usuario(b, "usuario", "Usuario (tú, si lo dejas vacío)", false);
const elegido = (i) => i.options.getUser("usuario") ?? i.user;

module.exports = [
    comando("ayuda", "Lista de comandos del bot", null, (i) => responder(i, ayuda(i.client.comandos), true)),
    comando("bot", "Información del bot", null, (i) =>
        responder(i, campos(embed("🤖 EANBOT"), { "📖 Comandos": i.client.comandos.size, "⏱️ Encendido": tiempo(process.uptime()), "📶 Latencia": `${Math.max(0, Math.round(i.client.ws.ping))} ms`, "💾 Memoria": `${Math.round(process.memoryUsage().rss / 1048576)} MB`, "discord.js": version, Node: process.version }))),
    comando("servidor", "Información del servidor de Discord", null, (i) => {
        const g = i.guild;
        return responder(i, campos(embed(`🌐 ${limpio(g.name)}`).setThumbnail(g.iconURL()), { "👥 Miembros": num(g.memberCount), "💬 Canales": g.channels.cache.size, "🏷️ Roles": g.roles.cache.size, "🚀 Mejoras": g.premiumSubscriptionCount ?? 0, "👑 Dueño": `<@${g.ownerId}>`, "📅 Creado": fecha(seg(g.createdTimestamp), "D") }));
    }),
    comando("usuario", "Información de un usuario de Discord", quien, async (i) => {
        const u = elegido(i);
        const m = await i.guild.members.fetch(u.id).catch(() => null);
        await responder(i, campos(embed(`👤 ${limpio(u.tag)}`, `${u}`).setThumbnail(u.displayAvatarURL({ size: 256 })), { "🔢 ID": `\`${u.id}\``, "📅 Cuenta creada": fecha(seg(u.createdTimestamp), "D"), "👋 Se unió": m ? fecha(seg(m.joinedTimestamp), "D") : "No está en el servidor", "🏷️ Roles": m ? m.roles.cache.filter((r) => r.id !== i.guildId).map(String).slice(0, 15).join(" ") : "—" }));
    }),
    comando("avatar", "Avatar de un usuario", quien, (i) => responder(i, embed(`🖼️ Avatar de ${limpio(elegido(i).username)}`).setImage(elegido(i).displayAvatarURL({ size: 1024 })))),
    comando("banner", "Banner de un usuario", quien, async (i) => {
        const u = await i.client.users.fetch(elegido(i).id, { force: true });
        if (!u.bannerURL()) throw new ErrorUsuario("Ese usuario no tiene banner.");
        await responder(i, embed(`🖼️ Banner de ${limpio(u.username)}`).setImage(u.bannerURL({ size: 1024 })));
    }),
    comando("rol", "Información de un rol", (b) => b.addRoleOption((o) => o.setName("rol").setDescription("Rol").setRequired(true)), (i) => {
        const r = i.options.getRole("rol");
        return responder(i, campos(embed(`🏷️ ${limpio(r.name)}`, `${r}`).setColor(r.hexColor === "#000000" ? null : r.hexColor), { "🔢 ID": `\`${r.id}\``, "🎨 Color": r.hexColor, "📊 Posición": r.position, "📣 Mencionable": r.mentionable ? "Sí" : "No", "📌 Separado": r.hoist ? "Sí" : "No", "📅 Creado": fecha(seg(r.createdTimestamp), "D") }));
    }),
    comando("canal", "Información de un canal", (b) => b.addChannelOption((o) => o.setName("canal").setDescription("Canal (este, si lo dejas vacío)")), (i) => {
        const c = i.options.getChannel("canal") ?? i.channel;
        return responder(i, campos(embed(`#${limpio(c.name)}`, c.topic ?? undefined), { "🔢 ID": `\`${c.id}\``, "💬 Tipo": ChannelType[c.type], "📅 Creado": fecha(seg(c.createdTimestamp), "D") }));
    }),
    comando("recordar", "Te recuerdo algo por mensaje directo", (b) => { texto(b, "en", "Ejemplos: 10m, 2h, 1d12h", { max: 20 }); texto(b, "texto", "Qué quieres recordar", { max: 1000 }); }, (i) => {
        const cuando = seg(Date.now()) + duracion(i.options.getString("en"), 365 * 86400);
        if (local.una("SELECT COUNT(*) AS n FROM recordatorios WHERE user_id = ?", i.user.id).n >= 20) throw new ErrorUsuario("Ya tienes 20 recordatorios. Borra alguno con `/borrarrecordatorio`.");
        local.ejecutar("INSERT INTO recordatorios (user_id, channel_id, texto, fecha) VALUES (?, ?, ?, ?)", i.user.id, i.channelId, i.options.getString("texto"), cuando);
        return responder(i, `⏰ Te lo recordaré ${fecha(cuando)}.`, true);
    }),
    comando("recordatorios", "Tus recordatorios pendientes", null, (i) =>
        responder(i, lista("⏰ Tus recordatorios", local.todas("SELECT * FROM recordatorios WHERE user_id = ? ORDER BY fecha", i.user.id).map((r) => `\`#${r.id}\` **${limpio(r.texto).slice(0, 150)}**\n${fecha(r.fecha)}`), "No tienes recordatorios."), true)),
    comando("borrarrecordatorio", "Borra un recordatorio", (b) => entero(b, "numero", "Número del recordatorio", 1, 2147483647), (i) => {
        if (!local.ejecutar("DELETE FROM recordatorios WHERE id = ? AND user_id = ?", i.options.getInteger("numero"), i.user.id).changes) throw new ErrorUsuario("No tienes ningún recordatorio con ese número.");
        return responder(i, "✅ Recordatorio borrado.", true);
    }),
    comando("encuesta", "Crea una encuesta", (b) => { texto(b, "pregunta", "Pregunta", { max: 300 }); texto(b, "opciones", "Entre 2 y 10 opciones separadas por |", { max: 600 }); entero(b, "horas", "Duración en horas (24 por defecto)", 1, 768, false); b.addBooleanOption((o) => o.setName("varias").setDescription("Permitir varias respuestas")); }, (i) => {
        const ops = i.options.getString("opciones").split("|").map((o) => o.trim()).filter(Boolean);
        if (ops.length < 2 || ops.length > 10 || ops.some((o) => o.length > 55)) throw new ErrorUsuario("Escribe entre 2 y 10 opciones separadas por `|`, de 55 caracteres como máximo.");
        return responder(i, { poll: { question: { text: i.options.getString("pregunta") }, answers: ops.map((text) => ({ text })), duration: i.options.getInteger("horas") ?? 24, allowMultiselect: i.options.getBoolean("varias") ?? false } });
    }, { cooldown: 15 }),
    comando("fecha", "Muestra una fecha en la hora local de cada persona", (b) => { texto(b, "fecha", "AAAA-MM-DD", { max: 10 }); texto(b, "hora", "HH:MM", { max: 5 }); texto(b, "utc", "Tu zona, por ejemplo -05:00 (UTC por defecto)", { req: false, max: 6 }); }, (i) => {
        const [f, h, z] = ["fecha", "hora", "utc"].map((o) => i.options.getString(o));
        const t = /^\d{4}-\d\d-\d\d$/.test(f) && /^\d\d:\d\d$/.test(h) && /^[+-]\d\d:\d\d$/.test(z ?? "+00:00") ? Date.parse(`${f}T${h}:00${z ?? "+00:00"}`) : NaN;
        if (!(t > 0)) throw new ErrorUsuario("Usa el formato `2026-12-31`, `20:30` y `-05:00`.");
        return responder(i, `🗓️ ${fecha(seg(t), "F")} (${fecha(seg(t))})\nPara copiar: \`${fecha(seg(t), "F")}\``);
    }),
    comando("moneda", "Cara o cruz", null, (i) => responder(i, `🪙 ¡${crypto.randomInt(2) ? "Cara" : "Cruz"}!`)),
    comando("dado", "Tira uno o varios dados", (b) => { entero(b, "caras", "Caras (6 por defecto)", 2, 1000, false); entero(b, "cantidad", "Cuántos dados", 1, 20, false); }, (i) => {
        const caras = i.options.getInteger("caras") ?? 6;
        const t = Array.from({ length: i.options.getInteger("cantidad") ?? 1 }, () => crypto.randomInt(1, caras + 1));
        return responder(i, `🎲 **${t.join(" · ")}**${t.length > 1 ? `\nTotal: **${t.reduce((a, b) => a + b)}**` : ""}`);
    }),
    comando("elegir", "Elige una opción al azar", (b) => texto(b, "opciones", "Opciones separadas por |", { max: 1000 }), (i) => {
        const ops = i.options.getString("opciones").split("|").map((o) => o.trim()).filter(Boolean);
        if (ops.length < 2) throw new ErrorUsuario("Escribe al menos dos opciones separadas por `|`.");
        return responder(i, `🤔 Elijo: **${limpio(ops[crypto.randomInt(ops.length)])}**`);
    }),
];
