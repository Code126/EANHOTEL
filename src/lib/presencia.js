// Estado del bot en Discord: sigue al hotel y va cambiando de mensaje.
//   hotel bien -> en línea · mantenimiento -> ausente · hotel caído -> no molestar
const { ActivityType: T } = require("discord.js");
const config = require("./config");
const hotel = require("./hotel");
const local = require("./local");
const { plural } = require("./ui");

const web = config.hotel.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
const FALLOS_PARA_CAIDO = 2; // un corte de un momento no cuenta como caída
const CADA_DIRECTO = 6; // uno de cada seis mensajes aparece como "Transmitiendo"

const mantenimiento = {
    activo: () => local.una("SELECT valor FROM meta WHERE clave = 'mantenimiento'")?.valor,
    activar: (motivo) => local.ejecutar("INSERT INTO meta VALUES ('mantenimiento', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor", motivo),
    quitar: () => local.ejecutar("DELETE FROM meta WHERE clave = 'mantenimiento'"),
};

const propio = (state) => ({ type: T.Custom, name: "estado", state: state.slice(0, 128) });
const FIJOS = [
    { type: T.Playing, name: web },
    propio("🔗 Une tu cuenta con /vincular"),
    { type: T.Listening, name: "tus sugerencias · /sugerencia" },
    propio("🎨 ¿Quién tiene la mejor sala?"),
    { type: T.Competing, name: "el top de logros · /toplogros" },
    propio("🪑 Moviendo furnis de sitio..."),
    { type: T.Watching, name: "quién entra al hotel" },
    propio("🦆 Contando duckets: 1, 2, 3..."),
    propio("💃 Bailando en la sala de al lado"),
    propio("📖 ¿Necesitas ayuda? Usa /ayuda"),
    propio(`🏨 Tu habitación te espera en ${web}`),
];
const DIRECTOS = [`${config.hotel.nombre} · ${web}`, "un paseo por las salas del hotel", "cómo decorar tu sala"];

// Mensajes según lo que está pasando. Si un dato no está disponible, no se enseña.
async function delMomento() {
    const lista = [];
    const fecha = new Date();
    const hora = fecha.getHours();
    if (hora < 6) lista.push(propio("🌙 De guardia nocturna en el hotel"));
    else if (hora < 12) lista.push(propio("☕ Buenos días desde recepción"));
    if ([0, 6].includes(fecha.getDay())) lista.push(propio("🎉 ¡Es fin de semana! Nos vemos en el hotel"));
    if (fecha.getMonth() === 11 && fecha.getDate() >= 15) lista.push(propio(`🎄 ¡Felices fiestas desde ${config.hotel.nombre}!`));
    if (fecha.getMonth() === 9 && fecha.getDate() >= 25) lista.push(propio("🎃 Hay ruidos raros en el sótano del hotel..."));
    if (local.una("SELECT 1 AS n FROM sorteos WHERE terminado = 0 AND fecha > ? LIMIT 1", hotel.ahora())) lista.push(propio("🎁 ¡Hay un sorteo en marcha! Participa"));
    if (config.mysql.activado) {
        const [gente, salas, usuarios] = await Promise.all([
            hotel.contar("SELECT COUNT(id) AS n FROM users WHERE online = '1'"),
            hotel.contar("SELECT COUNT(id) AS n FROM rooms WHERE users > 0 AND state <> 'invisible'"),
            hotel.contar("SELECT COUNT(id) AS n FROM users"),
        ]).catch(() => [0, 0, 0]);
        if (gente) lista.push({ type: T.Watching, name: `a ${plural(gente, "persona", "personas")} en el hotel` });
        if (salas) lista.push(propio(`🔥 ${plural(salas, "sala", "salas")} con gente ahora mismo`));
        if (usuarios) lista.push(propio(`👥 Ya somos ${plural(usuarios, "habitante", "habitantes")}`));
    }
    return lista;
}

let vuelta = 0, fallos = 0, ultimo = null;
const alAzar = (l) => l[Math.floor(Math.random() * l.length)];

// Decide qué enseñar. Devuelve { modo, status, actividad }.
async function calcular() {
    const motivo = mantenimiento.activo();
    if (motivo) return { modo: "mantenimiento", status: "idle", actividad: propio(`🔧 ${motivo}`) };

    const { db, emulador } = await hotel.comprobar();
    fallos = db === false || emulador === false ? fallos + 1 : 0;
    if (fallos >= FALLOS_PARA_CAIDO) return { modo: "caido", status: "dnd", actividad: propio("🔴 El hotel no responde. ¡Volvemos pronto!") };

    vuelta++;
    const { streamUrl } = config.presencia;
    if (streamUrl && vuelta % CADA_DIRECTO === 0) return { modo: "ok", status: "online", actividad: { type: T.Streaming, name: alAzar(DIRECTOS), url: streamUrl } };
    // Alterna mensajes fijos con los del momento, sin repetir el último.
    const momento = vuelta % 2 ? await delMomento() : [];
    const opciones = (momento.length ? momento : FIJOS).filter((a) => JSON.stringify(a) !== ultimo);
    const actividad = alAzar(opciones.length ? opciones : FIJOS);
    ultimo = JSON.stringify(actividad);
    return { modo: "ok", status: "online", actividad };
}

let modoAnterior = "ok";
async function actualizar(client) {
    const { modo, status, actividad } = await calcular();
    client.user.setPresence({ status, activities: [actividad] });
    if (modo !== modoAnterior) console.log({ ok: "El hotel vuelve a funcionar: bot en línea.", caido: "El hotel no responde: bot en no molestar.", mantenimiento: "Mantenimiento activado: bot ausente." }[modo]);
    modoAnterior = modo;
}

function iniciar(client) {
    // Discord limita los cambios de estado: nunca más de uno cada 15 segundos.
    const cada = Math.max(15, Number(config.presencia.cadaSegundos) || 60) * 1000;
    const paso = () => actualizar(client).catch((e) => console.error("[presencia]", e.message)).finally(() => setTimeout(paso, cada));
    paso();
}
module.exports = { iniciar, actualizar, calcular, mantenimiento };
