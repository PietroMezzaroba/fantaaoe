using System.Globalization;
using Dapper;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using static FantaAoe.Api.TorneoUtil;

namespace FantaAoe.Api.Controllers;

// Le sfide dei gironi: ogni incontro tra due squadre sono tre sfide, una per fascia, da tre partite (si giocano tutte).
// L'elenco è pubblico; data e risultato li scrivono admin e streamer. Punti e classifica li calcola il client (gironi.js).
[ApiController]
public class SfideController : ControllerBase
{
    private const string Colonne = "id, girone, id_squadra_1 as idsquadra1, id_squadra_2 as idsquadra2, fascia, quando, vinte_1 as vinte1, vinte_2 as vinte2, aggiornata_il";

    private readonly NpgsqlDataSource? db;

    public SfideController(NpgsqlDataSource? db = null)
    {
        this.db = db;
    }

    public sealed class Sfida
    {
        public int Id { get; set; }
        public string Girone { get; set; } = "";
        public int IdSquadra1 { get; set; }
        public int IdSquadra2 { get; set; }
        public string Fascia { get; set; } = "";
        public DateTime? Quando { get; set; } // null = da fissare
        public short? Vinte1 { get; set; } // null = non ancora giocata
        public short? Vinte2 { get; set; }
        public DateTime AggiornataIl { get; set; }
    }

    // AggiornataIl è quella letta prima di modificare: se nel frattempo la sfida è cambiata si risponde 409 e non si sovrascrive niente
    public sealed record RichiestaSfida(string? Quando, short? Vinte1, short? Vinte2, DateTime AggiornataIl);

    [HttpGet("/api/sfide")]
    public async Task<IResult> Elenco()
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        await using var c = await db.OpenConnectionAsync();
        return Results.Ok(await c.QueryAsync<Sfida>($"select {Colonne} from fanta_torneo.sfide order by id"));
    }

    [HttpPut("/api/sfide/{id:int}")]
    public async Task<IResult> Salva(int id, RichiestaSfida req)
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        if (!EAutenticato(User)) return Results.Unauthorized();
        if (!EAdmin(User) && !User.IsInRole(Accesso.Streamer)) return Results.Forbid();

        DateTime? quando = null;
        if (!string.IsNullOrWhiteSpace(req.Quando))
        {
            if (!DateTimeOffset.TryParse(req.Quando, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var d))
                return Results.BadRequest(new { errore = "Data non valida." });
            quando = d.UtcDateTime;
        }
        if ((req.Vinte1 is null) != (req.Vinte2 is null) || req.Vinte1 < 0 || req.Vinte2 < 0 || (req.Vinte1 is not null && req.Vinte1 + req.Vinte2 != 3))
            return Results.BadRequest(new { errore = "Risultato non valido: si giocano tre partite, quindi 3–0, 2–1, 1–2 o 0–3." });

        await using var c = await db.OpenConnectionAsync();
        var nuova = await c.QuerySingleOrDefaultAsync<Sfida>($"""
            update fanta_torneo.sfide
            set quando = @quando, vinte_1 = @vinte1, vinte_2 = @vinte2, aggiornata_il = now(), aggiornata_da = @chi
            where id = @id and aggiornata_il = @letta
            returning {Colonne}
            """, new { id, quando, vinte1 = req.Vinte1, vinte2 = req.Vinte2, chi = DiscordId(User), letta = req.AggiornataIl.ToUniversalTime() });
        if (nuova is not null) return Results.Ok(nuova);
        return await c.ExecuteScalarAsync<bool>("select exists(select 1 from fanta_torneo.sfide where id = @id)", new { id })
            ? Results.Conflict(new { errore = "Qualcuno l'ha appena cambiata: chiudi, ricarica la pagina e riprova." })
            : Results.NotFound(new { errore = "Sfida non trovata." });
    }
}
