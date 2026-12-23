// Ejecuta todos los comandos contra un hotel simulado. No se conecta a Discord ni al hotel real.
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), net = require("node:net"), assert = require("node:assert");
const { DatabaseSync } = require("node:sqlite");
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "../config.example.json"), "utf8"));
Object.assign(cfg, { guildId: "1", rangos: { moderador: 5, administrador: 7 }, diario: { activado: true, creditos: 100 } });
cfg.mysql.activado = true;
cfg.rcon = { activado: true, host: "127.0.0.1", port: 0, secreto: "clave-ñ" };
const tmp = path.join(os.tmpdir(), `eanbot-test-${process.pid}.json`);
fs.writeFileSync(tmp, JSON.stringify(cfg));
process.env.EANBOT_CONFIG = tmp;
process.env.EANBOT_DB = ":memory:";
const config = require("../src/lib/config");
fs.unlinkSync(tmp);

const hotel = require("../src/lib/hotel"), local = require("../src/lib/local"), { Collection } = require("discord.js");
const comandos = require("../src/lib/cargar").cargarComandos();
const manejador = require("../src/events/interactionCreate");
const tareas = require("../src/lib/tareas");

const db = new DatabaseSync(":memory:");
db.exec(`
CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT COLLATE NOCASE, motto TEXT, look TEXT, rank INT, credits INT, online TEXT, last_online INT, account_created INT, ip_current TEXT, ip_register TEXT, machine_id TEXT);
CREATE TABLE users_settings (user_id INT, achievement_score INT, respects_received INT, online_time INT);
CREATE TABLE users_currency (user_id INT, type INT, amount INT);
CREATE TABLE users_badges (id INTEGER PRIMARY KEY, user_id INT, slot_id INT, badge_code TEXT);
CREATE TABLE permission_ranks (id INT, rank_name TEXT, hidden_rank INT DEFAULT 0);
CREATE TABLE rooms (id INT, name TEXT, description TEXT, owner_id INT, owner_name TEXT, users INT, users_max INT, score INT, state TEXT);
CREATE TABLE guilds (id INT, name TEXT, description TEXT, room_id INT, user_id INT, date_created INT);
CREATE TABLE guilds_members (guild_id INT, user_id INT, level_id INT);
CREATE TABLE items (id INT, user_id INT, item_id INT);
CREATE TABLE items_base (id INT, public_name TEXT, item_name TEXT);
CREATE TABLE catalog_items (id INT, catalog_name TEXT, cost_credits INT, cost_points INT, points_type INT, amount INT, limited_stack INT, limited_sells INT);
CREATE TABLE messenger_friendships (user_one_id INT, user_two_id INT);
CREATE TABLE wordfilter (key TEXT);
CREATE TABLE support_tickets (id INT, state INT, timestamp INT, issue TEXT, sender_id INT, reported_id INT);
CREATE TABLE bans (id INTEGER PRIMARY KEY, user_id INT, ip TEXT, machine_id TEXT, user_staff_id INT, timestamp INT, ban_expire INT, ban_reason TEXT, type TEXT, cfh_topic INT);
INSERT INTO users VALUES (1,'Admin','hola','hd-1',7,5,'1',1,1,'8.8.8.1','8.8.8.1','a'),(2,'Pepe','hey','hd-2',1,50,'1',1,1,'8.8.8.8','8.8.8.8','b'),(3,'Clon','x','hd-3',1,9,'0',1,1,'8.8.8.8','8.8.8.8','c'),(4,'Mod','x','hd-3',5,9,'1',1,1,'127.0.0.1','127.0.0.1','d'),(5,'Local','x','hd-3',1,9,'0',1,1,'127.0.0.1','127.0.0.1',''),(6,'Jefe','x','hd-3',9,9,'0',1,1,'8.8.8.3','8.8.8.3','f');
INSERT INTO users_settings VALUES (1,10,2,9000),(2,20,3,100);
INSERT INTO users_currency VALUES (2,0,5),(2,5,7);
INSERT INTO users_badges VALUES (1,2,1,'ADM'),(2,3,0,'ADM');
INSERT INTO permission_ranks VALUES (1,'Usuario',0),(5,'Mod',1),(7,'Admin',0),(9,'Dueño',0);
INSERT INTO rooms VALUES (10,'Sala *guay*','d',2,'Pepe',3,25,1,'open'),(11,'Oculta','d',2,'Pepe',3,25,1,'invisible');
INSERT INTO guilds VALUES (20,'Grupo','d',10,2,1); INSERT INTO guilds_members VALUES (20,2,0);
INSERT INTO items VALUES (1,2,30); INSERT INTO items_base VALUES (30,'Silla','chair');
INSERT INTO catalog_items VALUES (1,'Silla',3,2,5,1,100,4);
INSERT INTO messenger_friendships VALUES (2,1); INSERT INTO wordfilter VALUES ('feo');
INSERT INTO support_tickets VALUES (1,1,1,'ayuda',2,3);`);
hotel.consulta = async (sql, p = []) => {
    const s = db.prepare(sql);
    return /^SELECT/.test(sql) ? s.all(...p) : { affectedRows: Number(s.run(...p).changes) };
};

// RCON simulado con el comportamiento de Polaris.
const ordenes = [];
const servidor = net.createServer((s) => s.once("data", (d) => {
    const o = JSON.parse(d);
    const responder = (status, message = "") => s.end(JSON.stringify({ status, message }));
    if (o.secret !== "clave-ñ") return responder(1, "unauthorized");
    const t = Math.floor(Date.now() / 1000);
    if (o.key === "banuser") db.prepare("INSERT INTO bans (user_id, user_staff_id, timestamp, ban_expire, ban_reason, type) VALUES (?, 0, ?, ?, ?, ?)").run(o.data.user_id, t, t + o.data.duration, o.data.reason, o.data.type);
    if (o.key === "unbanuser" && !db.prepare("UPDATE bans SET ban_expire = 0 WHERE user_id = ? AND ban_expire > ?").run(o.data.user_id, t).changes) return responder(1, "no active ban");
    ordenes.push(o);
    responder(0);
}));

const nadie = async () => {};
const discord = (id) => ({ id, tag: `u${id}`, username: `u${id}`, createdTimestamp: 1e12, displayAvatarURL: () => "https://x.y/a.png", bannerURL: () => "https://x.y/b.png", toString: () => `<@${id}>`, send: nadie });
const enviados = [];
const canal = { id: "50", name: "general", type: 0, createdTimestamp: 1e12, toString: () => "<#50>", permissionOverwrites: { edit: nadie }, setRateLimitPerUser: nadie, bulkDelete: async (m) => m,
    messages: { fetch: async (x) => (typeof x === "string" ? { edit: nadie } : new Collection([["1", { author: { id: "9" }, pinned: false }]])) },
    send: async (m) => { enviados.push(m); m.embeds?.forEach((e) => e.toJSON()); return { id: `m${enviados.length}`, url: "https://x.y", react: nadie }; } };
const rolDe = (id, position) => ({ id, name: "Rol", position, hexColor: "#ffffff", createdTimestamp: 1e12, managed: false, permissions: { any: () => false }, toString: () => `<@&${id}>` });
const miembro = (id, pos) => ({ ...discord(id), user: discord(id), joinedTimestamp: 1e12, roles: { highest: { position: pos }, cache: new Collection(), add: nadie, remove: nadie }, kick: nadie, timeout: nadie });
const guild = { id: "1", name: "EAN", ownerId: "999", memberCount: 5, createdTimestamp: 1e12, iconURL: () => null, roles: { everyone: rolDe("1", 0), cache: new Collection() },
    channels: { cache: new Collection(), fetch: async () => canal, create: async () => canal }, members: { fetch: async (id) => miembro(id, 1) }, bans: { create: nadie, remove: nadie } };
const client = { comandos, ws: { ping: 20 }, user: { ...discord("0"), setPresence: (p) => (client.presencia = p) }, users: { fetch: async (id) => discord(id) }, channels: { fetch: async () => canal } };

const VALORES = { usuario: "Pepe", usuario1: "Pepe", usuario2: "Clon", codigo: "ADM", moneda: "diamantes", duracion: "2h", empieza_en: "2h", en: "1s", opciones: "a|b", fecha: "2026-12-31", hora: "20:30", nombre: "sill", enlace: "https://eanhotel.lol", id: 10, sala: 10, furni: 30, rango: 1, cantidad: 5, minutos: 5, utc: "-05:00", tipo: "account", estado: "activar", accion: "ver" };
async function usar(nombre, { como = "2", op = {}, guildId = "1" } = {}) {
    const cmd = comandos.get(nombre);
    const defs = Object.fromEntries((cmd.data.toJSON().options ?? []).map((o) => [o.name, o]));
    const valor = (n) => {
        if (!defs[n]) throw new Error(`/${nombre} pide una opción que no existe: ${n}`);
        if (n in op) return op[n];
        switch (defs[n].type) {
            case 3: return VALORES[n] ?? "texto de prueba";
            case 4: return VALORES[n] ?? defs[n].min_value;
            case 5: return true;
            case 6: return discord("9");
            case 7: return canal;
            case 8: return rolDe("60", 1);
            default: return null;
        }
    };
    const salida = [];
    const i = { commandName: nombre, client, guild, guildId, user: discord(como), member: { ...miembro(como, 10) }, channel: canal, channelId: "50", deferred: false, replied: false,
        isChatInputCommand: () => true, isMessageComponent: () => false,
        options: { getString: valor, getInteger: valor, getUser: valor, getBoolean: valor, getRole: valor, getChannel: valor, getAttachment: valor, get: (n) => ({ value: valor(n)?.id }) },
        deferReply: async () => (i.deferred = true),
        reply: async (p) => { assert(!i.replied && !i.deferred, "doble respuesta"); i.replied = true; salida.push(p); },
        editReply: async (p) => { assert(i.deferred); i.replied = true; salida.push(p); }, followUp: async (p) => salida.push(p) };
    cmd.cooldown = 0;
    await manejador.execute(i);
    assert.equal(salida.length, 1, `/${nombre} respondió ${salida.length} veces`);
    const p = salida[0];
    return [p.content, ...(p.embeds ?? []).map((e) => JSON.stringify(e.toJSON())), p.poll && JSON.stringify(p.poll)].filter(Boolean).join("\n");
}
const falla = async (texto, ...a) => assert.match(await usar(...a), texto);

(async () => {
    await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
    config.rcon.port = servidor.address().port;
    const errores = [];
    const original = console.error;
    console.error = (...a) => errores.push(a.map((x) => x?.stack ?? x).join(" "));

    // --- Vinculación ---
    await falla(/Primero vincula/, "saldo");
    await usar("vincular");
    await falla(/todavía no es/, "verificar"); // sin cambiar el lema no se verifica
    db.exec(`UPDATE users SET motto = '${local.una("SELECT codigo FROM codigos").codigo}' WHERE id = 2`);
    await falla(/✅/, "verificar");
    // --- Permisos ---
    await falla(/no permite/, "hbanear"); // un usuario normal no es staff
    local.ejecutar("INSERT INTO vinculos VALUES ('100', 1, 1), ('400', 4, 1)");
    const mod = { como: "400" }, adm = { como: "100" };
    await falla(/no permite/, "hcreditos", mod); // moderador no es administrador
    await falla(/inferior/, "hbanear", { ...mod, op: { usuario: "Admin" } });
    await falla(/inferior/, "hexpulsar", { ...mod, op: { usuario: "Mod" } });
    await falla(/inferiores/, "hrango", { ...adm, op: { rango: 7 } });
    await falla(/servidor oficial/, "hinfo", { ...adm, guildId: "2" });
    await falla(/No es seguro/, "hbanear", { ...adm, op: { usuario: "Local", tipo: "ip" } });
    config.rangos.moderador = 0;
    await falla(/no están configurados/, "hinfo", adm);
    config.rangos.moderador = 5;
    assert.equal(ordenes.length, 0, "Un comando denegado llegó al hotel");
    // --- Polaris ---
    db.exec("INSERT INTO bans (user_id, user_staff_id, timestamp, ban_expire, ban_reason, type) VALUES (3, 6, 1, 4000000000, 'x', 'account')");
    await falla(/rango superior/, "hdesbanear", { ...adm, op: { usuario: "Clon" } });
    db.exec("DELETE FROM bans");
    await falla(/no tiene baneos activos/, "hdesbanear", { ...adm, op: { usuario: "Clon" } });
    config.rcon.secreto = "mala";
    await falla(/no coincide/, "hcreditos", adm);
    config.rcon.secreto = "clave-ñ";
    assert.equal(ordenes.length, 0);
    const equipo = await usar("staff");
    assert(equipo.includes("Admin") && !/\bMod\b/.test(equipo), "Un rango oculto aparece en /staff");
    // --- Reglas ---
    await falla(/no permitidas/, "lema", { op: { texto: "que FEO" } });
    await falla(/No existe ninguna sala/, "sala", { op: { id: 11 } });
    await falla(/ha recibido/, "diario");
    await falla(/Ya reclamaste/, "diario");
    assert.equal(ordenes.filter((o) => o.key === "givecredits").length, 1);
    local.ejecutar("DELETE FROM diarios");
    await falla(/igual o superior/, "expulsar", { op: { usuario: discord("999") } });

    // --- Todos los comandos, uno a uno ---
    await usar("configurar");
    const orden = [...comandos.keys()].filter((n) => !["vincular", "verificar", "desvincular", "hdesvincular", "quitaradvertencia", "borrarrecordatorio", "hquitarplaca", "hdesbanear"].includes(n));
    const op = { buscargrupo: { texto: "grup" }, grupo: { id: 20 }, buscarsala: { texto: "sala" }, desbanear: { id: "12345678901234567" }, hregistro: { staff: null }, quien: { miembro: discord("2") }, precio: { nombre: "sill" } };
    let bien = 0;
    const probar = async (n, extra = {}) => {
        const cmd = comandos.get(n);
        const r = await usar(n, { como: cmd.staff ? "100" : "2", op: op[n], ...extra });
        if (/"description":"❌/.test(r)) errores.push(`/${n}: ${r}`);
        else bien++;
    };
    for (const n of orden) await probar(n);
    await probar("hdesbanear");
    await probar("hquitarplaca", { op: { usuario: "Clon" } });
    await probar("quitaradvertencia");
    await probar("borrarrecordatorio");
    await probar("vincular");
    db.exec(`UPDATE users SET motto = '${local.una("SELECT codigo FROM codigos").codigo}' WHERE id = 2`);
    await probar("verificar");
    await probar("hdesvincular", { op: { miembro: discord("2") } });
    local.ejecutar("INSERT INTO vinculos VALUES ('2', 2, 1)");
    await probar("desvincular");

    // --- Privacidad ---
    const privacidad = require("../src/lib/privacidad");
    local.ejecutar("INSERT INTO vinculos VALUES ('55', 77, 1)");
    local.ejecutar("INSERT INTO recordatorios (user_id, channel_id, texto, fecha) VALUES ('55', '1', 'x', 9999999999)");
    local.ejecutar("INSERT INTO avisos (guild_id, user_id, mod_id, motivo, fecha) VALUES ('1', '55', '2', 'x', 1)");
    await falla(/Datos borrados/, "privacidad", { como: "55", op: { accion: "borrar" } });
    const quedan = privacidad.datosDe("55");
    assert(!quedan.vinculo && !quedan.recordatorios.length && quedan.advertencias.length === 1);
    const ya = Math.floor(Date.now() / 1000), registros = () => local.una("SELECT COUNT(*) AS n FROM registro").n;
    const recientes = registros();
    local.ejecutar("INSERT INTO registro (fecha, staff) VALUES (?, 'viejo')", ya - 366 * 86400);
    local.ejecutar("INSERT INTO codigos VALUES ('55', 77, 'x', ?), ('56', 78, 'y', ?)", ya - 1, ya + 500);
    local.ejecutar("INSERT INTO diarios VALUES (77, '2020-01-01', '55')");
    privacidad.limpiar();
    assert.equal(registros(), recientes);
    assert(!privacidad.datosDe("55").codigo_pendiente && privacidad.datosDe("56").codigo_pendiente);
    assert.equal(privacidad.datosDe("55").recompensas_diarias.length, 0);

    // --- Estado del bot ---
    const presencia = require("../src/lib/presencia");
    const estado = async () => { await presencia.actualizar(client); return client.presencia; };
    assert.equal(client.presencia.status, "idle"); // /mantenimiento lo dejó activado
    await usar("mantenimiento", { op: { estado: "quitar" } });
    const vistos = [];
    for (let k = 0; k < 60; k++) vistos.push(await estado());
    assert(vistos.every((p) => p.status === "online" && (p.activities[0].state ?? p.activities[0].name).length <= 128));
    assert.equal(vistos.filter((p) => p.activities[0].type === 1 && p.activities[0].url).length, 10);
    assert(new Set(vistos.map((p) => JSON.stringify(p))).size > 8, "El estado casi no cambia");
    const puerto = config.rcon.port;
    config.rcon.port = 1;
    assert.equal((await estado()).status, "online"); // un fallo suelto no cuenta
    assert.equal((await estado()).status, "dnd");
    config.rcon.port = puerto;
    assert.equal((await estado()).status, "online");

    // --- Tareas: el sorteo elige ganador una sola vez ---
    const s = local.una("SELECT * FROM sorteos");
    local.ejecutar("UPDATE sorteos SET fecha = 1");
    local.ejecutar("INSERT INTO participantes VALUES (?, '77')", s.message_id);
    const antes = enviados.length;
    await tareas.revisar(client);
    await tareas.revisar(client);
    assert.equal(enviados.length, antes + 1);
    assert.match(enviados.at(-1).content, /<@77>/);
    for (const m of enviados) for (const e of m.embeds ?? []) assert(e.length <= 6000, "Un embed supera el límite de Discord");
    // --- RCON caído: se avisa y la recompensa diaria no se pierde ---
    local.ejecutar("INSERT INTO vinculos VALUES ('2', 2, 1)");
    local.ejecutar("DELETE FROM diarios");
    await new Promise((ok) => servidor.close(ok));
    await falla(/No pude conectar con el emulador/, "diario");
    assert.equal(local.una("SELECT COUNT(*) AS n FROM diarios").n, 0);

    console.error = original;
    if (errores.length) throw new Error(errores.join("\n"));
    assert.equal(bien, comandos.size);
    console.log(`OK: ${bien} comandos ejecutados, ${ordenes.length} órdenes RCON, permisos y tareas correctos.`);
})().catch((e) => { servidor.close(); console.log("FALLO:", e.message); process.exit(1); });
