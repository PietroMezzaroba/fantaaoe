using Dapper;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using static FantaAoe.Api.TorneoUtil;

namespace FantaAoe.Api.Controllers;

// Per gli admin: chi è entrato sul sito con Discord (ha una riga in utenti_info) ma non si è iscritto alla sesta edizione.
// Nato il 05/12/2026: sei persone erano entrate senza premere Iscriviti e non c'era modo di vederlo dal sito.
public sealed class EntratoNonIscritto
{
    public string DiscordId { get; set; } = "";
    public string DiscordNome { get; set; } = "";
    public string? PlayerNick { get; set; }
    public DateTime? AggiornatoIl { get; set; }
}

[ApiController]
public class EntratiNonIscrittiController : ControllerBase
{
    private readonly NpgsqlDataSource? db;

    public EntratiNonIscrittiController(NpgsqlDataSource? db = null)
    {
        this.db = db;
    }

    [HttpGet("/api/admin/entrati-non-iscritti")]
    public async Task<IResult> Elenco()
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        if (!EAutenticato(User)) return Results.Unauthorized();
        if (!EAdmin(User)) return Results.Forbid();

        await using var c = await db.OpenConnectionAsync();
        var righe = await c.QueryAsync<EntratoNonIscritto>("""
            select u.discord_id, u.discord_nome, g.nick as player_nick, u.aggiornato_il
            from fanta_torneo.utenti_info f
            join fanta_torneo.utenti_discord u on u.discord_id = f.id_discord
            left join fanta.giocatori g on g.player_id = u.player_id
            where not exists (select 1 from fanta_torneo.utenti_iscritti i where i.id_discord = f.id_discord)
            order by u.aggiornato_il desc nulls last, lower(u.discord_nome)
            """);
        return Results.Ok(righe);
    }
}
