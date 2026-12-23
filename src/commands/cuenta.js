// Cuenta del hotel vinculada a Discord.
const crypto = require("node:crypto");
const config = require("../lib/config");
const hotel = require("../lib/hotel");
const local = require("../lib/local");
const rcon = require("../lib/rcon");
const { ErrorUsuario } = require("../lib/errores");
const privacidad = require("../lib/privacidad");
const { comando, texto, elegir, entero, usuario, habbo } = require("../lib/comando");
const { limpio, num, fecha, embed, nota, plural, de, campos, lista, avatarUrl, responder } = require("../lib/ui");

const P = { hotel: true, privado: true };

async function rolVerificado(i, poner) {
    const rol = local.ajuste(i.guildId, "verificado");
    if (!rol) return "";
    try {
        await i.member.roles[poner ? "add" : "remove"](rol);
        return "";
    } catch {
        return "\n⚠️ No pude cambiar tu rol de verificado; avisa al staff.";
    }
}

module.exports = [
    comando("vincular", "Vincula tu cuenta del hotel con Discord", (b) => habbo(b), async (i) => {
        const u = await hotel.usuario(i.options.getString("usuario"));
        const codigo = `EAN-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
        local.ejecutar("INSERT INTO codigos VALUES (?, ?, ?, ?) ON CONFLICT (discord_id) DO UPDATE SET habbo_id = excluded.habbo_id, codigo = excluded.codigo, expira = excluded.expira", i.user.id, u.id, codigo, hotel.ahora() + 900);
        await responder(i, nota(embed("🔗 Vincula tu cuenta", `**1.** Entra al hotel con **${limpio(u.username)}**.\n**2.** Cambia tu lema (misión) por este código:\n\`\`\`\n${codigo}\n\`\`\`\n**3.** Vuelve aquí y usa \`/verificar\`.\n\n⏳ El código caduca ${fecha(hotel.ahora() + 900)}.`).setThumbnail(avatarUrl(u.look)), "Nunca te pediremos tu contraseña"));
    }, P),

    comando("verificar", "Termina de vincular tu cuenta", null, async (i) => {
        const c = local.una("SELECT * FROM codigos WHERE discord_id = ?", i.user.id);
        if (!c || c.expira < hotel.ahora()) throw new ErrorUsuario("No tienes un código activo. Usa `/vincular` primero.");
        const u = await hotel.usuarioPorId(c.habbo_id);
        if (u?.motto?.trim() !== c.codigo) throw new ErrorUsuario(`Tu lema en el hotel todavía no es \`${c.codigo}\`.`);
        // Quien controla la cuenta del hotel: sustituye cualquier vínculo anterior.
        local.ejecutar("DELETE FROM vinculos WHERE discord_id = ? OR habbo_id = ?", i.user.id, u.id);
        local.ejecutar("INSERT INTO vinculos VALUES (?, ?, ?)", i.user.id, u.id, hotel.ahora());
        local.ejecutar("DELETE FROM codigos WHERE discord_id = ?", i.user.id);
        await responder(i, embed("✅ Cuenta vinculada", `Ya eres **${limpio(u.username)}** también en Discord.\nPuedes volver a cambiar tu lema; prueba con \`/lema\` o \`/micuenta\`.${await rolVerificado(i, true)}`, "ok").setThumbnail(avatarUrl(u.look)));
    }, P),

    comando("desvincular", "Desvincula tu cuenta del hotel", null, async (i) => {
        if (!local.ejecutar("DELETE FROM vinculos WHERE discord_id = ?", i.user.id).changes) throw new ErrorUsuario("No tienes ninguna cuenta vinculada.");
        await responder(i, `✅ Cuenta desvinculada.${await rolVerificado(i, false)}`);
    }, { privado: true, espera: true }),

    comando("privacidad", "Mira o borra los datos que el bot guarda sobre ti", (b) => elegir(b, "accion", "Qué quieres hacer", { "Ver mis datos": "ver", "Borrar mis datos": "borrar" }), async (i) => {
        if (i.options.getString("accion") === "borrar") {
            privacidad.borrar(i.user.id);
            const extra = await rolVerificado(i, false);
            return responder(i, { embeds: [embed("✅ Datos borrados", `He borrado tu vínculo con el hotel, tus recordatorios y tus participaciones en sorteos.\n\nPor seguridad se conservan las advertencias, los tickets abiertos y el registro de acciones del staff. Las recompensas diarias se borran solas a los 7 días. Para pedir que se revise algo de eso, habla con el staff.${extra}`, "ok")], components: privacidad.botones() });
        }
        const archivo = { attachment: Buffer.from(JSON.stringify(privacidad.datosDe(i.user.id), null, 2)), name: "mis-datos.json" };
        await responder(i, { embeds: [embed("🔒 Tus datos", "En el archivo está todo lo que el bot guarda sobre ti. Solo lo ves tú.\n\nNunca guarda contraseñas, correos, direcciones IP ni los mensajes que escribes en el servidor.\nPara borrarlos, usa `/privacidad` y elige **Borrar mis datos**.")], files: [archivo], components: privacidad.botones() });
    }, { privado: true, espera: true, cooldown: 10 }),

    comando("micuenta", "Resumen de tu cuenta vinculada", null, async (i) => {
        const u = await hotel.vinculado(i.user.id);
        const v = local.una("SELECT fecha FROM vinculos WHERE discord_id = ?", i.user.id);
        await responder(i, campos(embed(`👤 ${limpio(u.username)}`, `> *${limpio(u.motto)}*`).setThumbnail(avatarUrl(u.look)), { "🛡️ Rango": limpio(u.rango_nombre ?? u.rango), "📶 Estado": hotel.conectado(u) ? "🟢 Conectado" : "⚫ Desconectado", "📅 Registro": fecha(u.account_created, "D"), "🔗 Vinculada": fecha(v.fecha, "D") }));
    }, P),

    comando("saldo", "Tus monedas en el hotel", null, async (i) => {
        const u = await hotel.vinculado(i.user.id);
        const filas = await hotel.consulta("SELECT type, amount FROM users_currency WHERE user_id = ?", [u.id]);
        const saldo = (t) => num(filas.find((f) => f.type === t)?.amount);
        await responder(i, nota(de(campos(embed("💰 Tu saldo"), { "🪙 Créditos": `**${num(u.credits)}**`, "🦆 Duckets": `**${saldo(config.monedas.duckets)}**`, "💎 Diamantes": `**${saldo(config.monedas.diamantes)}**` }), u), "Si estás conectado, puede tardar un poco en actualizarse"));
    }, P),

    comando("inventario", "Los furnis que más tienes", null, async (i) => {
        const u = await hotel.vinculado(i.user.id);
        const filas = await hotel.consulta("SELECT b.public_name, b.item_name, COUNT(*) AS n FROM items INNER JOIN items_base b ON b.id = items.item_id WHERE items.user_id = ? GROUP BY b.id, b.public_name, b.item_name ORDER BY n DESC LIMIT 15", [u.id]);
        const total = await hotel.contar("SELECT COUNT(*) AS n FROM items WHERE user_id = ?", [u.id]);
        await responder(i, de(lista(`🎒 ${plural(total, "furni", "furnis")}`, filas.map((f) => `\`×${num(f.n)}\` ${limpio(f.public_name || f.item_name)}`), "No tienes furnis."), u));
    }, P),

    comando("misamigos", "Tus amigos conectados al hotel", null, async (i) => {
        const u = await hotel.vinculado(i.user.id);
        const filas = await hotel.consulta("SELECT users.username FROM messenger_friendships f INNER JOIN users ON users.id = f.user_two_id WHERE f.user_one_id = ? AND users.online = '1' ORDER BY users.username LIMIT 40", [u.id]);
        await responder(i, lista("👋 Amigos conectados", filas.map((f) => `🟢 ${limpio(f.username)}`), "Ninguno de tus amigos está conectado."));
    }, P),

    comando("lema", "Cambia tu lema del hotel desde Discord", (b) => texto(b, "texto", "Nuevo lema", { max: 38 }), async (i) => {
        const u = await hotel.vinculado(i.user.id);
        if (await hotel.baneoActivo(u.id)) throw new ErrorUsuario("Tu cuenta del hotel está baneada.");
        const motto = i.options.getString("texto").replace(/\p{C}/gu, "");
        // RCON se salta el filtro de palabras del hotel, así que se comprueba aquí.
        const filtro = await hotel.consulta("SELECT `key` AS palabra FROM wordfilter");
        if (filtro.some((f) => f.palabra && motto.toLowerCase().includes(f.palabra.toLowerCase()))) throw new ErrorUsuario("Ese lema contiene palabras no permitidas en el hotel.");
        await rcon.ordenar("setmotto", { user_id: u.id, motto });
        await responder(i, de(embed("✅ Lema cambiado", `> *${limpio(motto)}*`, "ok"), u));
    }, { ...P, rcon: true, cooldown: 30 }),

    comando("ir", "Lleva tu keko a una sala (tienes que estar conectado)", (b) => entero(b, "sala", "ID de la sala", 1, 2147483647), async (i) => {
        const u = await hotel.vinculado(i.user.id);
        hotel.exigirConectado(u);
        const s = await hotel.fila("SELECT id, name FROM rooms WHERE id = ? AND state = 'open' LIMIT 1", [i.options.getInteger("sala")]);
        if (!s) throw new ErrorUsuario("Esa sala no existe o no está abierta.");
        await rcon.ordenar("forwarduser", { user_id: u.id, room_id: s.id });
        await responder(i, `🚪 Te estamos llevando a **${limpio(s.name)}**.`);
    }, { ...P, rcon: true, cooldown: 10 }),

    comando("diario", "Reclama tu recompensa diaria", null, async (i) => {
        if (!config.diario.activado) throw new ErrorUsuario("La recompensa diaria está desactivada.");
        const u = await hotel.vinculado(i.user.id);
        if (await hotel.baneoActivo(u.id)) throw new ErrorUsuario("Tu cuenta del hotel está baneada.");
        const dia = new Date().toISOString().slice(0, 10);
        // Se apunta ANTES de pagar, para que nadie pueda cobrar dos veces.
        if (!local.ejecutar("INSERT OR IGNORE INTO diarios VALUES (?, ?, ?)", u.id, dia, i.user.id).changes) throw new ErrorUsuario("Ya reclamaste la recompensa de hoy. Vuelve mañana.");
        try {
            await rcon.ordenar("givecredits", { user_id: u.id, credits: config.diario.creditos });
        } catch (e) {
            if (!e.enviado) local.ejecutar("DELETE FROM diarios WHERE habbo_id = ? AND dia = ?", u.id, dia);
            throw e;
        }
        await responder(i, nota(de(embed("🎁 Recompensa diaria", `**${limpio(u.username)}** ha recibido **${num(config.diario.creditos)}** créditos.`, "ok"), u), "Vuelve mañana a por más"));
    }, { hotel: true, rcon: true }),

    comando("quien", "Qué cuenta del hotel tiene un usuario de Discord", (b) => usuario(b, "miembro", "Usuario de Discord"), async (i) => {
        const m = i.options.getUser("miembro");
        const v = local.una("SELECT habbo_id FROM vinculos WHERE discord_id = ?", m.id);
        const u = v && (await hotel.usuarioPorId(v.habbo_id));
        if (!u) throw new ErrorUsuario("Ese usuario no ha vinculado su cuenta.");
        await responder(i, embed("🔗 Cuenta vinculada", `${m} es **${limpio(u.username)}** en el hotel.`).setThumbnail(avatarUrl(u.look)));
    }, { hotel: true }),
];
