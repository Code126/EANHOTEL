// Consultas públicas del hotel.
const config = require("../lib/config");
const hotel = require("../lib/hotel");
const { mantenimiento } = require("../lib/presencia");
const { ErrorUsuario } = require("../lib/errores");
const { comando, texto, elegir, entero, habbo } = require("../lib/comando");
const { limpio, num, fecha, embed, nota, enlace, BANNER, conBanner, barra, plural, de, campos, lista, puesto, avatarUrl, placaUrl, responder, tiempo } = require("../lib/ui");

const H = { hotel: true };
const ESTADO_SALA = { open: "🟢 Abierta", locked: "🔔 Con timbre", password: "🔑 Con contraseña", invisible: "👻 Invisible" };
const nombre = (i, op = "usuario") => i.options.getString(op);
const filaSala = (s, marca = "🚪") => `${marca} **${limpio(s.name)}**\n${barra(s.users, s.users_max)} ${s.users}/${s.users_max} · 👑 ${limpio(s.owner_name)} · ID \`${s.id}\``;
const filaGrupo = (g) => `🏷️ **${limpio(g.name)}**\n${plural(g.miembros, "miembro", "miembros")} · ID \`${g.id}\``;
const estadisticas = async (id) => (await hotel.fila("SELECT achievement_score, respects_received, online_time FROM users_settings WHERE user_id = ? LIMIT 1", [id])) ?? {};
const VISIBLES = "state <> 'invisible'";
const MIEMBROS = "(SELECT COUNT(*) FROM guilds_members m WHERE m.guild_id = guilds.id AND m.level_id < 3) AS miembros";
const TIPOS = { "Créditos": "creditos", Duckets: "duckets", Diamantes: "diamantes" };

const top = (cmd, desc, titulo, columna, formato) =>
    comando(cmd, desc, null, async (i) => {
        const filas = await hotel.consulta(`SELECT users.username, s.${columna} AS valor FROM users_settings s INNER JOIN users ON users.id = s.user_id ORDER BY s.${columna} DESC LIMIT 10`);
        await responder(i, lista(titulo, filas.map((f, n) => `${puesto(n)} **${limpio(f.username)}** · ${formato(f.valor)}`)));
    }, H);

module.exports = [
    comando("hotel", "Enlace y datos para entrar al hotel", null, (i) =>
        responder(i, { files: [BANNER], embeds: [conBanner(embed(`🏨 ${config.hotel.nombre}`, `Entra, haz amigos y decora tu sala.\n\n🔗 Vincula tu cuenta con \`/vincular\`\n📖 Mira todos los comandos con \`/ayuda\``)).setURL(config.hotel.url)], components: [enlace("Entrar al hotel", config.hotel.url)] })),

    comando("estadohotel", "Comprueba si el hotel y sus conexiones funcionan", null, async (i) => {
        const { db, emulador } = await hotel.comprobar();
        const ver = (v) => (v === null ? "⚪ Sin configurar" : v ? "🟢 Funciona" : "🔴 No responde");
        const motivo = mantenimiento.activo();
        const e = motivo ? embed("🔧 Hotel en mantenimiento", `> ${limpio(motivo)}`, "aviso") : db === false || emulador === false ? embed("🔴 El hotel tiene problemas", null, "error") : embed("📡 Estado del hotel");
        await responder(i, campos(e, { "🗄️ Base de datos": ver(db), "🎮 Emulador": ver(emulador), "🌐 Web": config.hotel.url }));
    }, { espera: true, cooldown: 10 }),

    comando("online", "Cuántos usuarios hay conectados", null, async (i) => {
        const n = await hotel.contar("SELECT COUNT(id) AS n FROM users WHERE online = '1'");
        await responder(i, embed("🟢 Ahora mismo en el hotel", `# ${plural(n, "usuario", "usuarios")}\nMira quiénes son con \`/conectados\`.`).setTimestamp());
    }, H),

    comando("conectados", "Lista de usuarios conectados", null, async (i) => {
        const filas = await hotel.consulta("SELECT username FROM users WHERE online = '1' ORDER BY username LIMIT 60");
        await responder(i, embed("🟢 Usuarios conectados", filas.map((f) => `**${limpio(f.username)}**`).join(" · ") || "No hay nadie conectado."));
    }, H),

    comando("perfil", "Muestra el perfil de un usuario del hotel", (b) => habbo(b), async (i) => {
        const u = await hotel.usuario(nombre(i));
        const s = await estadisticas(u.id);
        await responder(i, campos(embed(limpio(u.username), `${hotel.conectado(u) ? "🟢 Conectado ahora" : `⚫ Visto ${fecha(u.last_online)}`}\n> *${limpio(u.motto)}*`).setThumbnail(avatarUrl(u.look)), {
            "🛡️ Rango": limpio(u.rango_nombre ?? u.rango), "🏆 Logros": num(s.achievement_score), "❤️ Respetos": num(s.respects_received),
            "⏱️ Tiempo en línea": tiempo(s.online_time), "📅 Registro": fecha(u.account_created, "D"),
        }));
    }, H),

    comando("keko", "Muestra el keko de un usuario", (b) => habbo(b), async (i) => {
        const u = await hotel.usuario(nombre(i));
        await responder(i, embed(`🧍 Keko de ${limpio(u.username)}`, `> *${limpio(u.motto)}*`).setImage(avatarUrl(u.look)));
    }, H),

    comando("comparar", "Compara a dos usuarios del hotel", (b) => { habbo(b, true, "usuario1"); habbo(b, true, "usuario2"); }, async (i) => {
        const datos = await Promise.all(["usuario1", "usuario2"].map(async (op) => {
            const u = await hotel.usuario(nombre(i, op));
            const s = await estadisticas(u.id);
            const placas = await hotel.contar("SELECT COUNT(*) AS n FROM users_badges WHERE user_id = ?", [u.id]);
            return { nombre: limpio(u.username), valores: [s.achievement_score, s.respects_received, s.online_time, placas].map((v) => Number(v ?? 0)) };
        }));
        const FILAS = [["🏆 Logros", num], ["❤️ Respetos", num], ["⏱️ Tiempo", tiempo], ["🎖️ Placas", num]];
        // El valor más alto de cada fila va en negrita y con una marca.
        const columna = (n) => FILAS.map(([t, f], k) => { const [yo, otro] = [datos[n].valores[k], datos[1 - n].valores[k]]; return `${t}: ${yo > otro && f(yo) !== f(otro) ? `**${f(yo)}** ◀` : f(yo)}`; }).join("\n");
        await responder(i, embed(`⚔️ ${datos[0].nombre} contra ${datos[1].nombre}`).addFields(datos.map((d, n) => ({ name: d.nombre, value: columna(n), inline: true }))));
    }, H),

    comando("placas", "Placas de un usuario", (b) => habbo(b), async (i) => {
        const u = await hotel.usuario(nombre(i));
        const filas = await hotel.consulta("SELECT badge_code, slot_id FROM users_badges WHERE user_id = ? ORDER BY slot_id = 0, slot_id, id DESC LIMIT 40", [u.id]);
        const total = await hotel.contar("SELECT COUNT(*) AS n FROM users_badges WHERE user_id = ?", [u.id]);
        const e = de(embed(`🎖️ ${plural(total, "placa", "placas")}`, filas.map((f) => `${f.slot_id > 0 ? "⭐ " : ""}\`${f.badge_code}\``).join("  ") || "No tiene placas."), u);
        if (filas.some((f) => f.slot_id > 0)) nota(e, "⭐ = la lleva puesta");
        if (filas[0]) e.setThumbnail(placaUrl(filas[0].badge_code));
        await responder(i, e);
    }, H),

    comando("placa", "Información de una placa por su código", (b) => texto(b, "codigo", "Código de la placa, por ejemplo ADM", { max: 50 }), async (i) => {
        const codigo = i.options.getString("codigo");
        const n = await hotel.contar("SELECT COUNT(*) AS n FROM users_badges WHERE badge_code = ?", [codigo]);
        await responder(i, embed(`🎖️ Placa ${limpio(codigo)}`, `${Number(n) === 1 ? "La tiene" : "La tienen"} **${plural(n, "usuario", "usuarios")}**.`).setImage(placaUrl(codigo)));
    }, H),

    comando("salas", "Salas de un usuario", (b) => habbo(b), async (i) => {
        const u = await hotel.usuario(nombre(i));
        const filas = await hotel.consulta(`SELECT id, name, users, users_max, owner_name FROM rooms WHERE owner_id = ? AND ${VISIBLES} ORDER BY users DESC, score DESC LIMIT 15`, [u.id]);
        await responder(i, de(lista("🚪 Salas", filas.map((s) => filaSala(s)), "No tiene salas visibles."), u));
    }, H),

    comando("sala", "Información de una sala por su ID", (b) => entero(b, "id", "ID de la sala", 1, 2147483647), async (i) => {
        const s = await hotel.fila(`SELECT id, name, description, owner_name, users, users_max, score, state FROM rooms WHERE id = ? AND ${VISIBLES} LIMIT 1`, [i.options.getInteger("id")]);
        if (!s) throw new ErrorUsuario("No existe ninguna sala visible con ese ID.");
        await responder(i, campos(embed(`🚪 ${limpio(s.name)}`, `> ${limpio(s.description)}`), { "👑 Dueño": limpio(s.owner_name), "👥 Gente": `${barra(s.users, s.users_max)} ${s.users}/${s.users_max}`, "⭐ Puntos": num(s.score), "🚦 Estado": ESTADO_SALA[s.state] ?? s.state, "🔢 ID": `\`${s.id}\``, "🚀 Entrar": `\`/ir ${s.id}\`` }));
    }, H),

    comando("salaspopulares", "Salas con más gente ahora mismo", null, async (i) => {
        const filas = await hotel.consulta(`SELECT id, name, users, users_max, owner_name FROM rooms WHERE users > 0 AND ${VISIBLES} ORDER BY users DESC LIMIT 10`);
        await responder(i, lista("🔥 Salas populares", filas.map((s, n) => filaSala(s, puesto(n))), "No hay salas con gente ahora mismo."));
    }, H),

    comando("buscarsala", "Busca salas por nombre", (b) => texto(b, "texto", "Parte del nombre", { min: 2, max: 50 }), async (i) => {
        const filas = await hotel.consulta(`SELECT id, name, users, users_max, owner_name FROM rooms WHERE name LIKE ? ESCAPE '!' AND ${VISIBLES} ORDER BY users DESC, score DESC LIMIT 10`, [hotel.like(i.options.getString("texto"))]);
        await responder(i, lista("🔎 Salas encontradas", filas.map((s) => filaSala(s))));
    }, H),

    comando("grupo", "Información de un grupo por su ID", (b) => entero(b, "id", "ID del grupo", 1, 2147483647), async (i) => {
        const g = await hotel.fila(`SELECT guilds.id, guilds.name, guilds.description, guilds.room_id, guilds.date_created, users.username, ${MIEMBROS} FROM guilds LEFT JOIN users ON users.id = guilds.user_id WHERE guilds.id = ? LIMIT 1`, [i.options.getInteger("id")]);
        if (!g) throw new ErrorUsuario("No existe ningún grupo con ese ID.");
        await responder(i, campos(embed(`👥 ${limpio(g.name)}`, `> ${limpio(g.description)}`), { "👑 Dueño": limpio(g.username), "👥 Miembros": num(g.miembros), "🚪 Sala": `ID \`${g.room_id}\``, "📅 Creado": fecha(g.date_created, "D") }));
    }, H),

    comando("grupos", "Grupos de un usuario", (b) => habbo(b), async (i) => {
        const u = await hotel.usuario(nombre(i));
        const filas = await hotel.consulta(`SELECT guilds.id, guilds.name, ${MIEMBROS} FROM guilds INNER JOIN guilds_members gm ON gm.guild_id = guilds.id WHERE gm.user_id = ? AND gm.level_id < 3 ORDER BY gm.level_id LIMIT 15`, [u.id]);
        await responder(i, de(lista("👥 Grupos", filas.map(filaGrupo), "No está en ningún grupo."), u));
    }, H),

    comando("buscargrupo", "Busca grupos por nombre", (b) => texto(b, "texto", "Parte del nombre", { min: 2, max: 50 }), async (i) => {
        const filas = await hotel.consulta(`SELECT guilds.id, guilds.name, ${MIEMBROS} FROM guilds WHERE guilds.name LIKE ? ESCAPE '!' LIMIT 10`, [hotel.like(i.options.getString("texto"))]);
        await responder(i, lista("🔎 Grupos encontrados", filas.map(filaGrupo)));
    }, H),

    ...[["staff", "Equipo del hotel", "", "🛡️ Equipo del hotel"], ["staffonline", "Staff conectado ahora mismo", "AND users.online = '1'", "🛡️ Staff conectado"]].map(([cmd, desc, filtro, titulo]) =>
        comando(cmd, desc, null, async (i) => {
            if (!(config.rangos.moderador > 0)) throw new ErrorUsuario("Los rangos de staff no están configurados.");
            const filas = await hotel.consulta(`SELECT users.username, users.online, permission_ranks.rank_name FROM users INNER JOIN permission_ranks ON permission_ranks.id = users.\`rank\` WHERE users.\`rank\` >= ? AND permission_ranks.hidden_rank = 0 ${filtro} ORDER BY users.\`rank\` DESC, users.username LIMIT 50`, [config.rangos.moderador]);
            const rangos = Map.groupBy(filas, (f) => f.rank_name);
            const texto = [...rangos].map(([rango, gente]) => `### ${limpio(rango)}\n${gente.map((f) => `${hotel.conectado(f) ? "🟢" : "⚫"} ${limpio(f.username)}`).join("\n")}`);
            await responder(i, nota(lista(titulo, texto, "No hay staff conectado."), "🟢 conectado · ⚫ desconectado"));
        }, H)),

    comando("ricos", "Usuarios con más monedas", (b) => elegir(b, "moneda", "Tipo de moneda", TIPOS), async (i) => {
        const m = i.options.getString("moneda");
        const filas = m === "creditos"
            ? await hotel.consulta("SELECT username, credits AS valor FROM users ORDER BY credits DESC LIMIT 10")
            : await hotel.consulta("SELECT users.username, c.amount AS valor FROM users_currency c INNER JOIN users ON users.id = c.user_id WHERE c.type = ? ORDER BY c.amount DESC LIMIT 10", [config.monedas[m]]);
        await responder(i, lista(`💰 Top ${m === "creditos" ? "créditos" : m}`, filas.map((f, n) => `${puesto(n)} **${limpio(f.username)}** · ${num(f.valor)}`)));
    }, H),
    top("topconectados", "Usuarios con más tiempo en línea", "⏱️ Más tiempo en línea", "online_time", tiempo),
    top("toplogros", "Usuarios con más puntos de logros", "🏆 Top logros", "achievement_score", num),
    top("toprespetos", "Usuarios con más respetos recibidos", "❤️ Top respetos", "respects_received", num),

    comando("nuevos", "Últimos usuarios registrados", null, async (i) => {
        const filas = await hotel.consulta("SELECT username, account_created FROM users ORDER BY id DESC LIMIT 10");
        await responder(i, lista("🆕 Últimos registros", filas.map((f) => `**${limpio(f.username)}** · ${fecha(f.account_created)}`)));
    }, H),

    comando("estadisticas", "Estadísticas generales del hotel", null, async (i) => {
        const [u, o, s, g, f] = await Promise.all(["users", "users WHERE online = '1'", "rooms", "guilds", "items"].map((t) => hotel.contar(`SELECT COUNT(id) AS n FROM ${t}`)));
        await responder(i, campos(embed(`📊 ${config.hotel.nombre} en números`), { "👤 Usuarios": num(u), "🟢 Conectados": num(o), "🚪 Salas": num(s), "👥 Grupos": num(g), "🪑 Furnis": num(f) }).setTimestamp());
    }, { ...H, cooldown: 30 }),

    comando("furni", "Busca un furni por nombre", (b) => texto(b, "nombre", "Nombre del furni", { min: 2, max: 50 }), async (i) => {
        const q = hotel.like(nombre(i, "nombre"));
        const filas = await hotel.consulta("SELECT id, public_name, item_name FROM items_base WHERE public_name LIKE ? ESCAPE '!' OR item_name LIKE ? ESCAPE '!' ORDER BY public_name LIMIT 15", [q, q]);
        await responder(i, lista("🪑 Furnis encontrados", filas.map((f) => `**${limpio(f.public_name || f.item_name)}**\n\`${f.item_name}\` · ID \`${f.id}\``)));
    }, H),

    comando("precio", "Precio de un furni en el catálogo", (b) => texto(b, "nombre", "Nombre en el catálogo", { min: 2, max: 50 }), async (i) => {
        const filas = await hotel.consulta("SELECT catalog_name, cost_credits, cost_points, points_type, amount FROM catalog_items WHERE catalog_name LIKE ? ESCAPE '!' ORDER BY catalog_name LIMIT 15", [hotel.like(nombre(i, "nombre"))]);
        const moneda = (t) => Object.entries(config.monedas).find(([, v]) => v === t)?.[0] ?? `puntos (tipo ${t})`;
        await responder(i, lista("🏷️ Precios", filas.map((f) => `**${limpio(f.catalog_name)}**${f.amount > 1 ? ` x${f.amount}` : ""} — ${[f.cost_credits > 0 && `${num(f.cost_credits)} créditos`, f.cost_points > 0 && `${num(f.cost_points)} ${moneda(f.points_type)}`].filter(Boolean).join(" + ") || "Gratis"}`)));
    }, H),

    comando("raros", "Últimos furnis limitados (LTD)", null, async (i) => {
        const filas = await hotel.consulta("SELECT catalog_name, limited_stack, limited_sells FROM catalog_items WHERE limited_stack > 0 ORDER BY id DESC LIMIT 15");
        await responder(i, lista("💎 Furnis limitados", filas.map((f) => `**${limpio(f.catalog_name)}** \n${barra(f.limited_sells, f.limited_stack)} ${f.limited_sells >= f.limited_stack ? `Agotado (${num(f.limited_stack)})` : `Quedan **${num(f.limited_stack - f.limited_sells)}** de ${num(f.limited_stack)}`}`)));
    }, H),
];
