// Base de datos propia del bot (SQLite). No toca la base de datos del hotel.
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const archivo = process.env.EANBOT_DB ?? path.join(__dirname, "../../data/eanbot.sqlite");
if (archivo !== ":memory:") fs.mkdirSync(path.dirname(archivo), { recursive: true });

const db = new DatabaseSync(archivo);
db.exec(`
CREATE TABLE IF NOT EXISTS meta (clave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE IF NOT EXISTS vinculos (discord_id TEXT PRIMARY KEY, habbo_id INTEGER UNIQUE NOT NULL, fecha INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS codigos (discord_id TEXT PRIMARY KEY, habbo_id INTEGER NOT NULL, codigo TEXT NOT NULL, expira INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS diarios (habbo_id INTEGER, dia TEXT, discord_id TEXT, PRIMARY KEY (habbo_id, dia), UNIQUE (discord_id, dia));
CREATE TABLE IF NOT EXISTS ajustes (guild_id TEXT, clave TEXT, valor TEXT, PRIMARY KEY (guild_id, clave));
CREATE TABLE IF NOT EXISTS avisos (id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT, user_id TEXT, mod_id TEXT, motivo TEXT, fecha INTEGER);
CREATE TABLE IF NOT EXISTS recordatorios (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, channel_id TEXT, texto TEXT, fecha INTEGER);
CREATE TABLE IF NOT EXISTS sorteos (message_id TEXT PRIMARY KEY, channel_id TEXT, premio TEXT, ganadores INTEGER, fecha INTEGER, terminado INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS participantes (message_id TEXT, user_id TEXT, PRIMARY KEY (message_id, user_id));
CREATE TABLE IF NOT EXISTS tickets (channel_id TEXT PRIMARY KEY, guild_id TEXT, user_id TEXT, fecha INTEGER);
CREATE TABLE IF NOT EXISTS registro (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha INTEGER, discord_id TEXT, staff TEXT, accion TEXT, objetivo TEXT, detalle TEXT);
`);

const una = (sql, ...p) => db.prepare(sql).get(...p);
const todas = (sql, ...p) => db.prepare(sql).all(...p);
const ejecutar = (sql, ...p) => db.prepare(sql).run(...p);

const ajuste = (guildId, clave) => una("SELECT valor FROM ajustes WHERE guild_id = ? AND clave = ?", guildId, clave)?.valor;
const guardarAjuste = (guildId, clave, valor) =>
    ejecutar("INSERT INTO ajustes VALUES (?, ?, ?) ON CONFLICT (guild_id, clave) DO UPDATE SET valor = excluded.valor", guildId, clave, valor);

module.exports = { una, todas, ejecutar, ajuste, guardarAjuste };
