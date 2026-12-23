// Comprobaciones compartidas por el asistente y "npm run comprobar". Ninguna modifica nada.
const net = require("node:net");
const mysql = require("mysql2/promise");
const { LECTURA, columnas } = require("./tablas");

const API = "https://discord.com/api/v10";
async function discord(token) {
    const pedir = async (ruta) => {
        const r = await fetch(API + ruta, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(15000) });
        if (r.status === 401) throw new Error("Discord no acepta ese token. Genéralo de nuevo en Bot > Reset Token.");
        if (!r.ok) throw new Error(`Discord respondió con el error ${r.status}.`);
        return r.json();
    };
    const app = await pedir("/applications/@me");
    const f = app.flags ?? 0;
    const faltan = [];
    if (!(f & (3 << 14))) faltan.push("Server Members Intent");
    const servidores = await pedir("/users/@me/guilds");
    // Ver, escribir, embeds, archivos, historial, reacciones, encuestas, mencionar roles,
    // gestionar canales/roles/mensajes, expulsar, banear y aislar.
    const permisos = [1, 2, 4, 6, 10, 11, 13, 14, 15, 16, 17, 28, 40, 49].reduce((s, b) => s | (1n << BigInt(b)), 0n);
    return { id: app.id, nombre: app.name, faltan, servidores, invitacion: `https://discord.com/oauth2/authorize?client_id=${app.id}&scope=bot+applications.commands&permissions=${permisos}` };
}

const conectar = ({ activado, ...c }) => mysql.createConnection({ ...c, charset: "utf8mb4", connectTimeout: 8000 });

async function baseDatos(conexion) {
    const db = await conectar(conexion);
    try {
        const problemas = [];
        for (const t of Object.keys(LECTURA)) {
            await db.query(`SELECT ${columnas(t)} FROM \`${t}\` LIMIT 0`).catch((e) => problemas.push(`${t}: ${e.sqlMessage ?? e.message}`));
        }
        const [rangos] = await db.query("SELECT id, rank_name, hidden_rank FROM permission_ranks ORDER BY id").catch(() => [[]]);
        // Avisa si el usuario puede leer más de lo necesario.
        const sobra = await db.query("SELECT password FROM users LIMIT 0").then(() => true, () => false);
        return { problemas, rangos, sobra };
    } finally {
        await db.end().catch(() => {});
    }
}

// Manda una orden que no existe: el emulador comprueba la IP y la clave, y no ejecuta nada.
function rcon({ host, port, secreto }) {
    return new Promise((ok, mal) => {
        let r = "";
        const s = net.createConnection({ host, port }, () => s.write(JSON.stringify({ key: "eanbotprueba", data: {}, secret: secreto || undefined })));
        s.setEncoding("utf8").setTimeout(8000, () => s.destroy(new Error("El emulador no respondió a tiempo.")));
        s.on("data", (d) => (r += d));
        s.on("error", (e) => mal(e.code === "ECONNREFUSED" ? new Error("No hay nada escuchando en esa dirección y puerto.") : e.code === "ECONNRESET" ? new Error("El emulador cortó la conexión. Añade la IP del bot a rcon.allowed.") : e));
        s.on("close", () => {
            if (!r) return mal(new Error("El emulador cerró la conexión. Añade la IP del bot a rcon.allowed."));
            let m;
            try { m = JSON.parse(r).message; } catch { return mal(new Error("La respuesta no parece de Polaris. Revisa el puerto.")); }
            if (m === "unauthorized") return mal(new Error("La clave no coincide con rcon.secret del emulador."));
            if (m !== "unknown command") return mal(new Error(`Respuesta inesperada del emulador: ${m}`));
            ok();
        });
    });
}

function explicar(e) {
    return ({
        ECONNREFUSED: "No hay ninguna base de datos escuchando en esa dirección y puerto.",
        ETIMEDOUT: "La base de datos no respondió a tiempo. Revisa la dirección y el cortafuegos.",
        ENOTFOUND: "No existe esa dirección.",
        ER_ACCESS_DENIED_ERROR: "Usuario o contraseña incorrectos, o ese usuario no puede entrar desde esta máquina.",
        ER_DBACCESS_DENIED_ERROR: "Ese usuario no tiene permiso en esa base de datos.",
        ER_BAD_DB_ERROR: "No existe esa base de datos.",
        ER_HOST_NOT_PRIVILEGED: "La base de datos no permite conexiones desde esta máquina.",
    })[e.code] ?? e.message;
}
module.exports = { discord, baseDatos, rcon, explicar };
