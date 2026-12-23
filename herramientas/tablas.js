// Lo único que el bot lee de la base de datos del hotel. De aquí salen los permisos
// de su usuario y la comprobación. No incluye contraseñas, correos, tickets de
// acceso, claves de salas ni mensajes privados. Si un comando nuevo necesita otra
// columna, añádela aquí y vuelve a crear los permisos.
const LECTURA = {
    users: "id username motto look rank credits online last_online account_created ip_current ip_register",
    users_settings: "user_id achievement_score respects_received online_time",
    users_currency: "user_id type amount",
    users_badges: "id user_id slot_id badge_code",
    permission_ranks: "id rank_name level hidden_rank",
    rooms: "id name description owner_id owner_name users users_max score state",
    guilds: "id name description room_id user_id date_created",
    guilds_members: "guild_id user_id level_id",
    items: "id user_id item_id",
    items_base: "id public_name item_name",
    catalog_items: "id catalog_name cost_credits cost_points points_type amount limited_stack limited_sells",
    messenger_friendships: "user_one_id user_two_id",
    wordfilter: "key",
    support_tickets: "id state timestamp issue sender_id reported_id",
    bans: "id user_id user_staff_id timestamp ban_expire ban_reason type",
};
const columnas = (t) => LECTURA[t].split(" ").map((c) => `\`${c}\``).join(", ");

function sqlUsuario({ base, usuario, clave, origenes }) {
    for (const v of [base, usuario, ...origenes]) if (!/^[\w.%:-]+$/.test(v)) throw new Error(`Valor no válido: ${v}`);
    if (!/^[\w-]+$/.test(clave)) throw new Error("La clave generada solo puede tener letras, números y guiones.");
    return origenes.map((o) => {
        const quien = `'${usuario}'@'${o}'`;
        return [
            `CREATE OR REPLACE USER ${quien} IDENTIFIED BY '${clave}';`,
            ...Object.keys(LECTURA).map((t) => `GRANT SELECT (${columnas(t)}) ON \`${base}\`.\`${t}\` TO ${quien};`),
            `GRANT DELETE ON \`${base}\`.\`users_badges\` TO ${quien}; -- para /hquitarplaca`,
        ].join("\n");
    }).join("\n\n");
}
module.exports = { LECTURA, columnas, sqlUsuario };
