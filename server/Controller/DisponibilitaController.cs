using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Dapper;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Npgsql;
using static FantaAoe.Api.TorneoUtil;

namespace FantaAoe.Api.Controllers;

[ApiController]
public class DisponibilitaController : ControllerBase
{
    private readonly NpgsqlDataSource? db;

    public DisponibilitaController(NpgsqlDataSource? db = null)
    {
        this.db = db;
    }

    [HttpGet("/api/disponibilita/mie")]
    public async Task<IResult> Mie()
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        if (!EAutenticato(User)) return Results.Unauthorized();
        var did = DiscordId(User)!;
        await using var c = await db.OpenConnectionAsync();
        var righe = await c.QueryAsync<DisponibilitaRiga>("""
            select id, discord_id, data, stato, fascia_oraria, note, aggiornata_il
            from fanta_torneo.disponibilita
            where discord_id = @did and data >= current_date - 1 and data <= current_date + 28
            order by data asc
            """, new { did });
        return Results.Ok(righe);
    }

    public sealed class GiocatoreSere
    {
        public string Nome { get; set; } = "";
        public bool Capitano { get; set; }
        public Dictionary<string, string> Sere { get; set; } = []; // giorno (YYYY-MM-DD) -> disponibile, forse, indisponibile
    }

    public sealed class SquadraSere
    {
        public int Id { get; set; }
        public string Nome { get; set; } = "";
        public List<GiocatoreSere> Giocatori { get; set; } = [];
    }

    private sealed class RigaRosa { public int IdSquadra { get; set; } public string Squadra { get; set; } = ""; public string IdDiscord { get; set; } = ""; public string Nome { get; set; } = ""; public bool Capitano { get; set; } }

    // Le sere di tutte le squadre, per fissare le partite. Solo admin e streamer: le disponibilità non sono pubbliche.
    // Le note dei giocatori e gli ID Discord restano fuori apposta.
    [HttpGet("/api/disponibilita/squadre")]
    public async Task<IResult> Squadre()
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        if (!EAutenticato(User)) return Results.Unauthorized();
        if (!EAdmin(User) && !User.IsInRole(Accesso.Streamer)) return Results.Forbid();

        await using var c = await db.OpenConnectionAsync();
        // la rosa di ogni squadra: chi è stato comprato all'asta più il capitano (union: il capitano una volta sola)
        var rosa = (await c.QueryAsync<RigaRosa>("""
            select s.id as id_squadra, s.nome as squadra, m.id_discord,
                   coalesce(i.nickname, u.discord_nome, '') as nome,
                   coalesce(m.id_discord = s.id_capitano, false) as capitano
            from fanta_torneo.squadre s
            join (select id_squadra, id_iscritto as id_discord from fanta_torneo.asta_giocatori_acquistati
                  union
                  select id, id_capitano from fanta_torneo.squadre where id_capitano is not null) m on m.id_squadra = s.id
            left join fanta_torneo.utenti_iscritti i on i.id_discord = m.id_discord
            left join fanta_torneo.utenti_discord u on u.discord_id = m.id_discord
            order by s.nome, capitano desc, lower(coalesce(i.nickname, u.discord_nome, ''))
            """)).ToList();
        // un giorno in più per parte: il database va con l'ora UTC, i 14 giorni da mostrare li sceglie il client
        var sere = (await c.QueryAsync<DisponibilitaRiga>("""
            select id, discord_id, data, stato
            from fanta_torneo.disponibilita
            where discord_id = any(@ids) and data >= current_date - 1 and data <= current_date + 15
            """, new { ids = rosa.Select(r => r.IdDiscord).Distinct().ToArray() }))
            .ToLookup(r => r.DiscordId);

        var squadre = rosa.GroupBy(r => (r.IdSquadra, r.Squadra)).Select(g => new SquadraSere
        {
            Id = g.Key.IdSquadra,
            Nome = g.Key.Squadra,
            Giocatori = g.Select(r => new GiocatoreSere
            {
                Nome = r.Nome,
                Capitano = r.Capitano,
                Sere = sere[r.IdDiscord].ToDictionary(x => x.Data.ToString("yyyy-MM-dd"), x => x.Stato),
            }).ToList(),
        });
        return Results.Ok(squadre);
    }

    [HttpPut("/api/disponibilita")]
    public async Task<IResult> Salva(RichiestaDisponibilita req)
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        if (!EAutenticato(User)) return Results.Unauthorized();
        var did = DiscordId(User)!;

        if (!DateOnly.TryParse(req.Data, out var dataGiorno))
            return Results.BadRequest(new { errore = "Data non valida (usa YYYY-MM-DD)." });
        var stato = (req.Stato ?? "").Trim().ToLowerInvariant();
        if (stato is not ("disponibile" or "forse" or "indisponibile"))
            return Results.BadRequest(new { errore = "Stato non valido." });

        await using var c = await db.OpenConnectionAsync();
        await c.ExecuteAsync("""
            insert into fanta_torneo.disponibilita (discord_id, data, stato, fascia_oraria, note, aggiornata_il)
            values (@did, @data, @stato, @fascia, @note, now())
            on conflict (discord_id, data) do update
            set stato = excluded.stato,
                fascia_oraria = excluded.fascia_oraria,
                note = excluded.note,
                aggiornata_il = now()
            """, new
        {
            did,
            data = dataGiorno.ToDateTime(TimeOnly.MinValue),
            stato,
            fascia = string.IsNullOrWhiteSpace(req.FasciaOraria) ? null : req.FasciaOraria.Trim(),
            note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim(),
        });
        return Results.Ok(new { ok = true });
    }
}
