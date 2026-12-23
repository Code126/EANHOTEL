// Cliente RCON de Polaris: una conexión TCP por mensaje, JSON {key, data, secret}.
const net = require("node:net");
const config = require("./config");
const { ErrorUsuario } = require("./errores");

function enviar(key, data = {}) {
    const cuerpo = JSON.stringify({ key, data, ...(config.rcon.secreto && { secret: config.rcon.secreto }) });

    return new Promise((resolve, reject) => {
        let respuesta = "";
        let conectado = false;
        const fallo = (texto) => {
            const e = new ErrorUsuario(texto);
            e.enviado = conectado; // true: el hotel pudo haber ejecutado la orden
            socket.destroy();
            reject(e);
        };
        const socket = net.createConnection({ host: config.rcon.host, port: config.rcon.port }, () => {
            conectado = true;
            socket.write(cuerpo);
        });
        socket.setTimeout(8000, () => fallo("El hotel no respondió a tiempo. Comprueba si la acción se aplicó antes de repetirla."));
        socket.setEncoding("utf8");
        socket.on("data", (d) => (respuesta += d));
        socket.on("error", () => fallo(conectado ? "Se cortó la conexión con el hotel. Comprueba si la acción se aplicó antes de repetirla." : "No pude conectar con el emulador (RCON)."));
        socket.on("close", () => {
            try {
                resolve(JSON.parse(respuesta));
            } catch {
                fallo(respuesta ? "El emulador rechazó la orden." : "El emulador cerró la conexión sin responder. Revisa `rcon.allowed`.");
            }
        });
    });
}

// Mensajes de Polaris que conviene explicar en español.
const MOTIVOS = {
    unauthorized: "la clave `rcon.secreto` de config.json no coincide con `rcon.secret` del emulador",
    "unknown command": "ese comando está desactivado en el emulador",
    "rate limited": "demasiadas órdenes seguidas; espera un momento",
    "user not found": "no encontró a ese usuario",
    "no active ban": "ese usuario no tiene baneos activos",
    "rank exceeds rcon ceiling": "el rango supera el máximo permitido por RCON",
};
const ESTADOS = { 2: "no encontró a ese usuario, o no está conectado", 3: "no encontró esa sala" };

// Envia y falla si el emulador devuelve un estado distinto de 0.
async function ordenar(key, data) {
    const r = await enviar(key, data);
    if (r.status !== 0) {
        const motivo = MOTIVOS[r.message] ?? (r.message?.trim() || ESTADOS[r.status]);
        const e = new ErrorUsuario(`El hotel no pudo completar la acción${motivo ? `: ${motivo}` : ""}.`);
        e.enviado = r.status === 4; // solo un error interno deja dudas; el resto se rechaza sin aplicar nada
        throw e;
    }
    return r;
}

module.exports = { ordenar };
