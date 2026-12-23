// Datos personales que guarda el bot. Si cambias algo aquí, actualiza PRIVACIDAD.md.
const config = require("./config");
const local = require("./local");
const { enlace } = require("./ui");

const DIA = 86400;
const datosDe = (id) => ({
    vinculo: local.una("SELECT habbo_id, fecha FROM vinculos WHERE discord_id = ?", id) ?? null,
    codigo_pendiente: local.una("SELECT habbo_id, codigo, expira FROM codigos WHERE discord_id = ?", id) ?? null,
    recompensas_diarias: local.todas("SELECT habbo_id, dia FROM diarios WHERE discord_id = ?", id),
    recordatorios: local.todas("SELECT id, texto, fecha FROM recordatorios WHERE user_id = ?", id),
    sorteos: local.todas("SELECT message_id FROM participantes WHERE user_id = ?", id),
    tickets_abiertos: local.todas("SELECT channel_id, fecha FROM tickets WHERE user_id = ?", id),
    advertencias: local.todas("SELECT id, motivo, fecha FROM avisos WHERE user_id = ?", id),
    acciones_como_staff: local.todas("SELECT fecha, staff, accion, objetivo, detalle FROM registro WHERE discord_id = ?", id),
});

// Lo que el usuario puede borrar por sí mismo. Advertencias y registro se conservan por seguridad.
function borrar(id) {
    for (const [tabla, columna] of [["vinculos", "discord_id"], ["codigos", "discord_id"], ["recordatorios", "user_id"], ["participantes", "user_id"]]) local.ejecutar(`DELETE FROM ${tabla} WHERE ${columna} = ?`, id);
}

// Limpieza automática de lo que ya no hace falta.
function limpiar(ahora = Math.floor(Date.now() / 1000)) {
    local.ejecutar("DELETE FROM codigos WHERE expira < ?", ahora);
    local.ejecutar("DELETE FROM diarios WHERE dia < ?", new Date((ahora - 7 * DIA) * 1000).toISOString().slice(0, 10));
    local.ejecutar("DELETE FROM participantes WHERE message_id IN (SELECT message_id FROM sorteos WHERE terminado = 1 AND fecha < ?)", ahora - 30 * DIA);
    local.ejecutar("DELETE FROM sorteos WHERE terminado = 1 AND fecha < ?", ahora - 30 * DIA);
    local.ejecutar("DELETE FROM registro WHERE fecha < ?", ahora - 365 * DIA);
}

const botones = () => [["Condiciones del servicio", config.legal.terminos], ["Política de privacidad", config.legal.privacidad]].filter(([, url]) => url).map(([t, url]) => enlace(t, url));
module.exports = { datosDe, borrar, limpiar, botones };
