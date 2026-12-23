const path = require("node:path");
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, escapeMarkdown } = require("discord.js");
const config = require("./config");
const { ErrorUsuario } = require("./errores");

const limpio = (t) => escapeMarkdown(String(t ?? "")) || "—";
const recortar = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const num = (n) => Number(n ?? 0).toLocaleString("es-ES");
const fecha = (seg, estilo = "R") => (Number(seg) > 0 ? `<t:${Math.floor(seg)}:${estilo}>` : "—");

// --- Diseño de los embeds: se cambia aquí para todo el bot ---
// Color de la marca (config.json) para la información; estos, según el resultado de una acción.
const COLOR = { ok: "#3BA55D", error: "#ED4245", sancion: "#E67E22", aviso: "#F0B232" };
const TONOS = [[/^❌/u, "error"], [/^(✅|🎁|🔊|🔓|🎖️)/u, "ok"], [/^(🔨|👢|🔇|🔒)/u, "sancion"], [/^(⚠️|🐢)/u, "aviso"]];

const embed = (titulo, descripcion, tono) => {
    const e = new EmbedBuilder().setColor(COLOR[tono] ?? config.color).setTitle(recortar(titulo, 256)).setFooter({ text: config.hotel.nombre });
    if (descripcion) e.setDescription(recortar(descripcion, 4096));
    return e;
};
const campos = (e, obj) => e.addFields(Object.entries(obj).map(([name, v]) => ({ name, value: recortar(String(v ?? "—") || "—", 1024), inline: true })));
// Mensaje corto de una frase; el color sale del emoji inicial.
const aviso = (texto) => new EmbedBuilder().setColor(COLOR[TONOS.find(([r]) => r.test(texto))?.[1]] ?? config.color).setDescription(recortar(texto, 4096));
const nota = (e, texto) => e.setFooter({ text: `${config.hotel.nombre} · ${texto}` });
const enlace = (etiqueta, url) => new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel(etiqueta).setStyle(ButtonStyle.Link).setURL(url));
// Imagen de recursos/banner.png: añade BANNER a "files" y usa conBanner en el embed.
const BANNER = { attachment: path.join(__dirname, "../../recursos/banner.png"), name: "banner.png" };
const conBanner = (e) => e.setImage("attachment://banner.png");
const barra = (n, max, largo = 8) => {
    const llenos = max > 0 ? Math.min(largo, Math.ceil((n / max) * largo)) : 0;
    return "▰".repeat(llenos) + "▱".repeat(largo - llenos);
};
const plural = (n, uno, varios) => `${num(n)} ${Number(n) === 1 ? uno : varios}`;
const lista = (titulo, filas, vacio = "No hay resultados.") => embed(titulo, filas.length ? filas.join("\n") : vacio);
const puesto = (i) => ["🥇", "🥈", "🥉"][i] ?? `\`#${i + 1}\``;

const avatarUrl = (look) => config.hotel.avatarUrl.replace("{look}", encodeURIComponent(look));
const cabezaUrl = (look) => { const url = avatarUrl(look); return url.includes("?") ? `${url}&headonly=1` : url; };
const de = (e, u) => e.setAuthor({ name: u.username, iconURL: cabezaUrl(u.look) }); // cabecera con la cara del keko
const placaUrl = (codigo) => config.hotel.placaUrl.replace("{codigo}", encodeURIComponent(codigo));

// Acepta texto (se convierte en embed), un embed o un payload completo. Sirve tanto si se hizo defer como si no.
function responder(i, contenido, privado = false) {
    if (typeof contenido === "string") contenido = aviso(contenido);
    const payload = contenido instanceof EmbedBuilder ? { embeds: [contenido] } : { ...contenido };
    const icono = i.client?.user?.displayAvatarURL();
    for (const e of payload.embeds ?? []) if (icono && e.data.footer && !e.data.footer.icon_url) e.setFooter({ text: e.data.footer.text, iconURL: icono });
    // En un botón, editReply cambiaría el mensaje original.
    if (i.deferred && !i.replied && !i.isMessageComponent()) return i.editReply(payload);
    if (privado) payload.flags = MessageFlags.Ephemeral;
    return i.replied || i.deferred ? i.followUp(payload) : i.reply(payload);
}

// "10m", "2h", "1d 12h" -> segundos
function duracion(texto, max = Infinity) {
    const t = texto.toLowerCase().replace(/\s+/g, "");
    if (!/^(\d{1,6}[smhd])+$/.test(t)) throw new ErrorUsuario("Duración no válida. Ejemplos: `30m`, `2h`, `1d12h`.");
    const u = { s: 1, m: 60, h: 3600, d: 86400 };
    const total = [...t.matchAll(/(\d+)([smhd])/g)].reduce((s, m) => s + m[1] * u[m[2]], 0);
    if (total < 1 || total > max) throw new ErrorUsuario(`La duración máxima es de ${Math.floor(max / 86400)} días y la mínima de 1 segundo.`);
    return total;
}
const tiempo = (seg) => {
    const s = Math.floor(Number(seg) || 0);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return [d && `${d} d`, h && `${h} h`, `${m} min`].filter(Boolean).join(" ");
};

module.exports = { limpio, num, fecha, embed, aviso, nota, enlace, BANNER, conBanner, barra, plural, de, campos, lista, puesto, avatarUrl, placaUrl, responder, duracion, tiempo };
