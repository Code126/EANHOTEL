// Acceso a la base de datos del hotel (esquema de Polaris).
const net = require("node:net");
const mysql = require("mysql2/promise");
const config = require("./config");
const local = require("./local");
const { ErrorUsuario } = require("./errores");

let pool;
async function consulta(sql, params = []) {
    if (!config.mysql.activado) throw new ErrorUsuario("La conexión con el hotel todavía no está configurada.");
    const { activado, ...conexion } = config.mysql;
    pool ??= mysql.createPool({ ...conexion, charset: "utf8mb4", connectionLimit: 5, connectTimeout: 8000 });
    const [filas] = await pool.query(sql, params);
    return filas;
}
// Se llama siempre a traves de "hotel.consulta" para poder sustituirla en las pruebas.
const hotel = { consulta };

const ahora = () => Math.floor(Date.now() / 1000);
hotel.ahora = ahora;
hotel.fila = async (sql, p) => (await hotel.consulta(sql, p))[0];
hotel.contar = async (sql, p) => Number((await hotel.fila(sql, p))?.n ?? 0);
// Usar con: LIKE ? ESCAPE '!'
hotel.like = (t) => `%${t.replace(/[!%_]/g, "!$&")}%`;

// Nunca se pide password, mail ni auth_ticket.
const COLUMNAS = "users.id, users.username, users.motto, users.look, users.`rank` AS rango, users.credits, users.online, users.last_online, users.account_created, permission_ranks.rank_name AS rango_nombre";
hotel.usuario = async (nombre) => {
    const u = await hotel.fila(`SELECT ${COLUMNAS} FROM users LEFT JOIN permission_ranks ON permission_ranks.id = users.\`rank\` WHERE users.username = ? LIMIT 1`, [nombre]);
    if (!u) throw new ErrorUsuario("No existe ningún usuario con ese nombre en el hotel.");
    return u;
};
hotel.usuarioPorId = (id) => hotel.fila(`SELECT ${COLUMNAS} FROM users LEFT JOIN permission_ranks ON permission_ranks.id = users.\`rank\` WHERE users.id = ? LIMIT 1`, [id]);

hotel.vinculado = async (discordId) => {
    const v = local.una("SELECT habbo_id FROM vinculos WHERE discord_id = ?", discordId);
    const u = v && (await hotel.usuarioPorId(v.habbo_id));
    if (!u) throw new ErrorUsuario("Primero vincula tu cuenta del hotel con `/vincular`.");
    return u;
};
hotel.conectado = (u) => String(u.online) === "1";
hotel.exigirConectado = (u) => {
    if (!hotel.conectado(u)) throw new ErrorUsuario(`**${u.username}** no está conectado al hotel ahora mismo.`);
};

// Prueba las dos conexiones. true: funciona, false: no responde, null: sin configurar.
hotel.comprobar = async () => {
    const probar = (activo, f) => {
        if (!activo) return null;
        let reloj;
        const limite = new Promise((ok) => (reloj = setTimeout(ok, 8000, false)));
        return Promise.race([f().then(() => true, () => false), limite]).finally(() => clearTimeout(reloj));
    };
    const [db, emulador] = await Promise.all([
        probar(config.mysql.activado, () => hotel.consulta("SELECT 1 AS n")),
        probar(config.rcon.activado, () => new Promise((ok, mal) => {
            const s = net.createConnection({ host: config.rcon.host, port: config.rcon.port }, () => { s.destroy(); ok(); });
            s.setTimeout(4000, () => { s.destroy(); mal(); });
            s.on("error", mal);
        })),
    ]);
    return { db, emulador };
};

hotel.baneoActivo = (userId) =>
    hotel.fila("SELECT id, ban_expire, ban_reason FROM bans WHERE user_id = ? AND ban_expire > ? AND type IN ('account', 'super') ORDER BY ban_expire DESC LIMIT 1", [userId, ahora()]);

/**
 * El permiso de staff sale del rango REAL de la cuenta vinculada, leido de la
 * base de datos en cada uso. Si los rangos no estan configurados, se deniega.
 */
hotel.exigirStaff = async (discordId, nivel) => {
    const minimo = Number(config.rangos[nivel]);
    if (!(minimo > 0)) throw new ErrorUsuario("Los rangos de staff no están configurados (`rangos` en config.json).");
    const staff = await hotel.vinculado(discordId);
    if (staff.rango < minimo) throw new ErrorUsuario("Tu rango en el hotel no permite usar este comando.");
    if (await hotel.baneoActivo(staff.id)) throw new ErrorUsuario("Tu cuenta del hotel está baneada.");
    return staff;
};
hotel.objetivo = async (staff, nombre) => {
    const u = await hotel.usuario(nombre);
    if (u.rango >= staff.rango) throw new ErrorUsuario("Solo puedes actuar sobre usuarios con un rango inferior al tuyo.");
    return u;
};

module.exports = hotel;
