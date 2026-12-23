// Acciones de staff en el hotel. El permiso sale del rango de la cuenta vinculada.
const { PermissionFlagsBits } = require("discord.js");
const config = require("../lib/config");
const hotel = require("../lib/hotel");
const local = require("../lib/local");
const rcon = require("../lib/rcon");
const { ErrorUsuario } = require("../lib/errores");
const { registrar } = require("../lib/registro");
const { comando, texto, elegir, entero, usuario, habbo } = require("../lib/comando");
const { limpio, num, fecha, embed, nota, de, campos, lista, avatarUrl, responder, duracion, tiempo } = require("../lib/ui");

const base = { hotel: true, privado: true, permiso: PermissionFlagsBits.ModerateMembers };
const MOD = { ...base, staff: "moderador" };
const ADM = { ...base, staff: "administrador" };
const R = (nivel) => ({ ...nivel, rcon: true });
const objetivo = (i, staff) => hotel.objetivo(staff, i.options.getString("usuario"));
const DIEZ_AÑOS = 315_360_000;
// Resultado de una acción: keko del usuario, datos y quién la hizo.
const hecho = (staff, titulo, u, datos, tono = "ok") => nota(campos(embed(titulo, null, tono).setThumbnail(avatarUrl(u.look)), { "👤 Usuario": `**${limpio(u.username)}**`, ...datos }), `Por ${staff.username}`).setTimestamp();

// Una IP local o compartida por muchas cuentas suele ser la del proxy, no la del jugador.
async function ipUtil(ip) {
    if (!ip || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|0\.0\.0\.0|f[cd]|fe80)/i.test(ip)) return false;
    return (await hotel.contar("SELECT COUNT(id) AS n FROM users WHERE ip_current = ?", [ip])) <= 10;
}

const dar = (cmd, moneda, enviar) =>
    comando(cmd, `Da ${moneda} a un usuario del hotel`, (b) => { habbo(b); entero(b, "cantidad", "Cantidad", 1, config.limites.monedasPorComando); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        const n = i.options.getInteger("cantidad");
        await enviar(u, n);
        await registrar(i, staff.username, `Dar ${moneda}`, u.username, num(n));
        await responder(i, hecho(staff, "✅ Monedas enviadas", u, { "💰 Cantidad": `**${num(n)}** ${moneda}` }));
    }, R(ADM));
const puntos = (u, type, n) => rcon.ordenar("givepoints", { user_id: u.id, type, points: n });

const orden = (cmd, desc, key, resultado) =>
    comando(cmd, desc, null, async (i, staff) => {
        await rcon.ordenar(key);
        await registrar(i, staff.username, desc, "Hotel");
        await responder(i, `✅ ${resultado}`);
    }, { ...R(ADM), cooldown: 30 });

module.exports = [
    comando("hinfo", "Ficha de un usuario para el staff", (b) => habbo(b), async (i) => {
        const u = await hotel.usuario(i.options.getString("usuario"));
        const [ban, total, v] = [await hotel.baneoActivo(u.id), await hotel.contar("SELECT COUNT(*) AS n FROM bans WHERE user_id = ?", [u.id]), local.una("SELECT discord_id FROM vinculos WHERE habbo_id = ?", u.id)];
        await responder(i, campos(embed(`🗂️ ${limpio(u.username)}`, `> *${limpio(u.motto)}*`, ban ? "error" : undefined).setThumbnail(avatarUrl(u.look)), {
            "🔢 ID": `\`${u.id}\``, "🛡️ Rango": `${limpio(u.rango_nombre)} (${u.rango})`, "📶 Estado": hotel.conectado(u) ? "🟢 Conectado" : `⚫ ${fecha(u.last_online)}`, "📅 Registro": fecha(u.account_created, "D"),
            "🪙 Créditos": num(u.credits), "🔗 Discord": v ? `<@${v.discord_id}>` : "Sin vincular", "🔨 Baneos": num(total), "⛔ Baneo activo": ban ? `Hasta ${fecha(ban.ban_expire, "f")}` : "No",
        }));
    }, MOD),

    comando("halerta", "Envía una alerta a todo el hotel", (b) => { texto(b, "mensaje", "Mensaje", { max: 500 }); texto(b, "enlace", "Enlace opcional (https://...)", { req: false, max: 200 }); }, async (i, staff) => {
        const url = i.options.getString("enlace") ?? "";
        if (url && !/^https:\/\//i.test(url)) throw new ErrorUsuario("El enlace tiene que empezar por https://");
        const mensaje = i.options.getString("mensaje");
        await rcon.ordenar("hotelalert", { message: `${mensaje}\r\r- ${staff.username}`, url });
        await registrar(i, staff.username, "Alerta al hotel", "Todos", mensaje);
        await responder(i, nota(embed("📢 Alerta enviada a todo el hotel", `>>> ${limpio(mensaje)}`, "ok"), `Por ${staff.username}`).setTimestamp());
    }, { ...R(ADM), cooldown: 15 }),

    comando("hstaffalerta", "Envía una alerta al staff conectado al hotel", (b) => texto(b, "mensaje", "Mensaje", { max: 500 }), async (i, staff) => {
        const mensaje = i.options.getString("mensaje");
        await rcon.ordenar("staffalert", { message: `${mensaje}\r\r- ${staff.username} (Discord)` });
        await registrar(i, staff.username, "Alerta al staff", "Staff", mensaje);
        await responder(i, nota(embed("🛡️ Alerta enviada al staff conectado", `>>> ${limpio(mensaje)}`, "ok"), `Por ${staff.username}`).setTimestamp());
    }, R(MOD)),

    comando("halertar", "Envía una alerta a un usuario conectado", (b) => { habbo(b); texto(b, "mensaje", "Mensaje", { max: 500 }); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        hotel.exigirConectado(u);
        const mensaje = i.options.getString("mensaje");
        await rcon.ordenar("alertuser", { user_id: u.id, message: mensaje });
        await registrar(i, staff.username, "Alertar", u.username, mensaje);
        await responder(i, hecho(staff, "✅ Alerta enviada", u, { "💬 Mensaje": limpio(mensaje) }));
    }, R(MOD)),

    comando("hexpulsar", "Desconecta a un usuario del hotel", (b) => { habbo(b); texto(b, "motivo", "Motivo", { max: 200 }); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        hotel.exigirConectado(u);
        await rcon.ordenar("disconnect", { user_id: u.id, username: u.username });
        const motivo = i.options.getString("motivo");
        await registrar(i, staff.username, "Desconectar", u.username, motivo);
        await responder(i, hecho(staff, "👢 Usuario desconectado", u, { "📝 Motivo": limpio(motivo) }, "sancion"));
    }, R(MOD)),

    comando("hsilenciar", "Silencia a un usuario en el hotel", (b) => { habbo(b); entero(b, "minutos", "Minutos (0 para quitar el silencio)", 0, 10080); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        const min = i.options.getInteger("minutos");
        await rcon.ordenar("muteuser", { user_id: u.id, duration: min * 60 });
        await registrar(i, staff.username, min ? "Silenciar" : "Quitar silencio", u.username, `${min} min`);
        await responder(i, min ? hecho(staff, "🔇 Usuario silenciado", u, { "⏱️ Duración": tiempo(min * 60) }, "sancion") : hecho(staff, "🔊 Ya puede hablar", u));
    }, R(MOD)),

    comando("hbanear", "Banea a un usuario del hotel", (b) => { habbo(b); texto(b, "duracion", "Ejemplos: 2h, 7d, permanente", { max: 20 }); texto(b, "motivo", "Motivo", { max: 170 }); elegir(b, "tipo", "Qué se banea (por defecto, la cuenta)", { Cuenta: "account", IP: "ip" }, false); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        const d = i.options.getString("duracion").toLowerCase();
        const seg = d.startsWith("perm") ? DIEZ_AÑOS : duracion(d, DIEZ_AÑOS);
        const tipo = i.options.getString("tipo") ?? "account";
        const motivo = i.options.getString("motivo");
        const { ip_current: ip } = await hotel.fila("SELECT ip_current FROM users WHERE id = ?", [u.id]);
        if (tipo === "ip" && !(await ipUtil(ip))) throw new ErrorUsuario("No es seguro banear esa IP: es local o la comparten muchas cuentas, así que bloquearías a más gente. Banea la cuenta.");
        // Polaris guarda el baneo y desconecta al usuario. Queda a nombre del sistema, así que se anota quien fue.
        await rcon.ordenar("banuser", { user_id: u.id, duration: seg, reason: `${motivo} (${staff.username})`, type: tipo });
        await registrar(i, staff.username, `Banear (${tipo === "ip" ? "IP" : "cuenta"})`, u.username, `${d} · ${motivo}`);
        await responder(i, hecho(staff, "🔨 Usuario baneado", u, { "🎯 Tipo": tipo === "ip" ? "IP" : "Cuenta", "⏳ Hasta": seg === DIEZ_AÑOS ? "Permanente" : fecha(hotel.ahora() + seg, "f"), "📝 Motivo": limpio(motivo) }, "error"));
    }, R(MOD)),

    comando("hdesbanear", "Quita los baneos activos de un usuario", (b) => habbo(b), async (i, staff) => {
        const u = await hotel.usuario(i.options.getString("usuario"));
        // unbanuser no comprueba rangos: un baneo puesto por alguien superior no se puede quitar desde aquí.
        const superior = await hotel.contar("SELECT COUNT(*) AS n FROM bans INNER JOIN users s ON s.id = bans.user_staff_id WHERE bans.user_id = ? AND bans.ban_expire > ? AND s.`rank` > ?", [u.id, hotel.ahora(), staff.rango]);
        if (superior) throw new ErrorUsuario("Ese baneo lo puso alguien con un rango superior al tuyo.");
        await rcon.ordenar("unbanuser", { user_id: u.id });
        await registrar(i, staff.username, "Desbanear", u.username);
        await responder(i, hecho(staff, "✅ Baneo retirado", u));
    }, R(ADM)),

    comando("hbaneos", "Historial de baneos de un usuario", (b) => habbo(b), async (i) => {
        const u = await hotel.usuario(i.options.getString("usuario"));
        const filas = await hotel.consulta("SELECT b.timestamp, b.ban_expire, b.ban_reason, b.type, s.username AS staff FROM bans b LEFT JOIN users s ON s.id = b.user_staff_id WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 10", [u.id]);
        await responder(i, nota(de(lista("🔨 Historial de baneos", filas.map((f) => `${f.ban_expire > hotel.ahora() ? "🔴" : "⚪"} **${limpio(f.ban_reason)}**\n${fecha(f.timestamp, "d")} → ${fecha(f.ban_expire, "d")} · ${f.type === "account" ? "cuenta" : f.type} · por ${limpio(f.staff)}`), "No tiene baneos."), u), "🔴 activo · ⚪ terminado"));
    }, MOD),

    dar("hcreditos", "créditos", (u, n) => rcon.ordenar("givecredits", { user_id: u.id, credits: n })),
    dar("hduckets", "duckets", (u, n) => rcon.ordenar("givepixels", { user_id: u.id, pixels: n })),
    dar("hdiamantes", "diamantes", (u, n) => puntos(u, config.monedas.diamantes, n)),

    comando("hplaca", "Da una placa a un usuario", (b) => { habbo(b); texto(b, "codigo", "Código de la placa", { max: 32 }); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        const codigo = i.options.getString("codigo");
        if (!/^[\w-]+$/.test(codigo)) throw new ErrorUsuario("El código solo puede tener letras, números, guiones y guiones bajos.");
        await rcon.ordenar("givebadge", { user_id: u.id, badge: codigo });
        await registrar(i, staff.username, "Dar placa", u.username, codigo);
        await responder(i, hecho(staff, "🎖️ Placa entregada", u, { "🏷️ Placa": `\`${codigo}\`` }));
    }, R(ADM)),

    comando("hquitarplaca", "Quita una placa a un usuario desconectado", (b) => { habbo(b); texto(b, "codigo", "Código de la placa", { max: 32 }); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        if (hotel.conectado(u)) throw new ErrorUsuario("El usuario tiene que estar desconectado para quitarle una placa.");
        const codigo = i.options.getString("codigo");
        const r = await hotel.consulta("DELETE FROM users_badges WHERE user_id = ? AND badge_code = ?", [u.id, codigo]);
        if (!r.affectedRows) throw new ErrorUsuario("Ese usuario no tiene esa placa.");
        await registrar(i, staff.username, "Quitar placa", u.username, codigo);
        await responder(i, hecho(staff, "✅ Placa retirada", u, { "🏷️ Placa": limpio(codigo) }, "sancion"));
    }, ADM),

    comando("hrango", "Cambia el rango de un usuario", (b) => { habbo(b); entero(b, "rango", "ID del rango", 1, 1000); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        const id = i.options.getInteger("rango");
        if (id >= staff.rango) throw new ErrorUsuario("Solo puedes dar rangos inferiores al tuyo.");
        const rango = await hotel.fila("SELECT rank_name FROM permission_ranks WHERE id = ? LIMIT 1", [id]);
        if (!rango) throw new ErrorUsuario("Ese rango no existe.");
        await rcon.ordenar("setrank", { user_id: u.id, rank: id });
        await registrar(i, staff.username, "Cambiar rango", u.username, `${u.rango} → ${id} (${rango.rank_name})`);
        await responder(i, hecho(staff, "✅ Rango cambiado", u, { "⬅️ Antes": limpio(u.rango_nombre ?? u.rango), "➡️ Ahora": `**${limpio(rango.rank_name)}**` }));
    }, R(ADM)),

    comando("hregalo", "Envía un furni de regalo a un usuario", (b) => { habbo(b); entero(b, "furni", "ID del furni (búscalo con /furni)", 1, 2147483647); texto(b, "mensaje", "Mensaje del regalo", { req: false, max: 100 }); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        const f = await hotel.fila("SELECT id, public_name, item_name FROM items_base WHERE id = ? LIMIT 1", [i.options.getInteger("furni")]);
        if (!f) throw new ErrorUsuario("No existe ningún furni con ese ID.");
        await rcon.ordenar("sendgift", { user_id: u.id, itemid: f.id, message: (i.options.getString("mensaje") ?? "").replace(/\p{C}/gu, " ") });
        await registrar(i, staff.username, "Enviar regalo", u.username, `${f.public_name || f.item_name} (${f.id})`);
        await responder(i, hecho(staff, "🎁 Regalo enviado", u, { "🪑 Furni": limpio(f.public_name || f.item_name) }));
    }, R(ADM)),

    comando("henviar", "Lleva a un usuario conectado a una sala", (b) => { habbo(b); entero(b, "sala", "ID de la sala", 1, 2147483647); }, async (i, staff) => {
        const u = await objetivo(i, staff);
        hotel.exigirConectado(u);
        const s = await hotel.fila("SELECT id, name FROM rooms WHERE id = ? LIMIT 1", [i.options.getInteger("sala")]);
        if (!s) throw new ErrorUsuario("Esa sala no existe.");
        await rcon.ordenar("forwarduser", { user_id: u.id, room_id: s.id });
        await registrar(i, staff.username, "Enviar a sala", u.username, `${s.name} (${s.id})`);
        await responder(i, hecho(staff, "🚪 Usuario enviado a una sala", u, { "🚪 Sala": limpio(s.name) }));
    }, R(MOD)),

    orden("hcatalogo", "Recarga el catálogo del hotel", "updatecatalog", "Catálogo recargado."),
    orden("hfiltro", "Recarga el filtro de palabras del hotel", "updatewordfilter", "Filtro de palabras recargado."),

    comando("hclones", "Cuentas que comparten IP con un usuario", (b) => habbo(b), async (i, staff) => {
        const u = await objetivo(i, staff);
        const { ip_current: ip } = await hotel.fila("SELECT ip_current FROM users WHERE id = ?", [u.id]);
        if (!(await ipUtil(ip))) throw new ErrorUsuario("La IP guardada es local o la comparten muchas cuentas, así que el resultado no sería fiable.");
        const filas = await hotel.consulta("SELECT username, last_online FROM users WHERE (ip_current = ? OR ip_register = ?) AND id <> ? ORDER BY last_online DESC LIMIT 20", [ip, ip, u.id]);
        await registrar(i, staff.username, "Consultar clones", u.username);
        await responder(i, de(lista("👯 Posibles clones", filas.map((f) => `**${limpio(f.username)}** · ${fecha(f.last_online)}`), "No comparte IP con ninguna cuenta."), u).setFooter({ text: "Compartir IP no demuestra que sean la misma persona." }));
    }, ADM),

    comando("htickets", "Reportes abiertos en el hotel", null, async (i) => {
        const filas = await hotel.consulta("SELECT t.id, t.state, t.timestamp, t.issue, s.username AS emisor, r.username AS reportado FROM support_tickets t LEFT JOIN users s ON s.id = t.sender_id LEFT JOIN users r ON r.id = t.reported_id WHERE t.state <> 0 ORDER BY t.id DESC LIMIT 10");
        await responder(i, lista("📮 Reportes abiertos", filas.map((f) => `${Number(f.state) === 2 ? "🟡" : "🔴"} **#${f.id}** · ${limpio(f.emisor)} → ${limpio(f.reportado)} · ${fecha(f.timestamp)}\n> ${limpio(f.issue).replace(/\s+/g, " ").slice(0, 200)}`), "No hay reportes abiertos."));
    }, MOD),

    comando("hregistro", "Últimas acciones del staff con el bot", (b) => habbo(b, false, "staff"), async (i) => {
        const s = i.options.getString("staff");
        const filas = s ? local.todas("SELECT * FROM registro WHERE staff = ? COLLATE NOCASE ORDER BY id DESC LIMIT 15", s) : local.todas("SELECT * FROM registro ORDER BY id DESC LIMIT 15");
        await responder(i, lista("📜 Registro del staff", filas.map((f) => `**${limpio(f.accion)}** → ${limpio(f.objetivo)}${f.detalle ? ` · ${limpio(f.detalle).slice(0, 120)}` : ""}\n${limpio(f.staff)} · ${fecha(f.fecha)}`)));
    }, ADM),

    comando("hdesvincular", "Desvincula la cuenta de hotel de un usuario de Discord", (b) => usuario(b, "miembro", "Usuario de Discord"), async (i, staff) => {
        const m = i.options.getUser("miembro");
        const v = local.una("SELECT habbo_id FROM vinculos WHERE discord_id = ?", m.id);
        if (!v) throw new ErrorUsuario("Ese usuario no tiene ninguna cuenta vinculada.");
        const u = await hotel.usuarioPorId(v.habbo_id);
        if (u && u.rango >= staff.rango) throw new ErrorUsuario("Solo puedes actuar sobre usuarios con un rango inferior al tuyo.");
        local.ejecutar("DELETE FROM vinculos WHERE discord_id = ?", m.id);
        const rol = local.ajuste(i.guildId, "verificado");
        const miembro = rol && (await i.guild.members.fetch(m.id).catch(() => null));
        await miembro?.roles.remove(rol).catch(() => {});
        await registrar(i, staff.username, "Desvincular", u?.username ?? String(v.habbo_id), m.tag);
        await responder(i, `✅ Cuenta de ${m} desvinculada.`);
    }, ADM),
];
