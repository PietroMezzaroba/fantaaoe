using Dapper;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace FantaAoe.Api.Controllers;

/// <summary>
/// Elenco pubblico degli iscritti alla 6ª edizione, per la pagina /iscritti.
/// Mostra solo quello che serve a chi guarda: nickname, ELO 1v1 di riferimento, stato e data.
/// Niente id Discord, niente note degli admin, niente dati personali.
/// </summary>
[ApiController]
public class IscrittiPubblicoController : ControllerBase
{
    private readonly NpgsqlDataSource? db;

    public IscrittiPubblicoController(NpgsqlDataSource? db = null)
    {
        this.db = db;
    }

    [HttpGet("/api/iscritti")]
    public async Task<IResult> Elenco()
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);

        await using var c = await db.OpenConnectionAsync();

        // Prima che l'asta cominci le rose non esistono: la colonna "squadra" resta vuota (le squadre di prova non si mostrano)
        var stato = await c.ExecuteScalarAsync<string?>("select valore from fanta_torneo.configurazioni where chiave = 'stato_globale_asta'");
        var mostraSquadre = stato is not ("iscrizione" or "fine iscrizione");

        var righe = await c.QueryAsync("""
            select coalesce(i.nickname, u.discord_nome, 'senza nome') as nick,
                   coalesce(nullif(i.elo_calcolato, 0), g.elo_1v1_massimo_storico, g.elo_1v1) as "elo1v1",
                   g.player_id as "playerId",
                   i.fascia,
                   i.seeding,
                   case when @mostraSquadre then sq.nome else null end as squadra,
                   i.stato_validazione as stato,
                   i.data_iscrizione as "iscrittoIl"
            from fanta_torneo.utenti_iscritti i
            left join fanta_torneo.utenti_discord u on u.discord_id = i.id_discord
            left join fanta.giocatori g on g.player_id = u.player_id
            left join lateral (
                select s.nome
                from fanta_torneo.asta_giocatori_acquistati a
                join fanta_torneo.squadre s on s.id = a.id_squadra
                where a.id_iscritto = i.id_discord
                order by a.id
                limit 1
            ) sq on true
            order by i.data_iscrizione, lower(coalesce(i.nickname, u.discord_nome, ''))
            """, new { mostraSquadre });
        return Results.Ok(righe);
    }
}
