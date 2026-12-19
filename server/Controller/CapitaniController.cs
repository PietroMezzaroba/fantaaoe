using System.Globalization;
using Dapper;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Npgsql;
using static FantaAoe.Api.TorneoUtil;

namespace FantaAoe.Api.Controllers;

// Pagina /capitani: chi può fare il capitano, quali sere può fare l'asta, quale data conviene, e il ruolo capitano.
//  - admin: vede e modifica tutto;
//  - candidato: vede solo le proprie sere e la data fissata;
//  - tutti gli altri: { candidato: false }, niente nomi (le disponibilità non sono pubbliche).
// Le sere sono quelle di fanta_torneo.disponibilita, le stesse di «La tua pagina»: si possono segnare da una parte o dall'altra.

public sealed class CandidatoCapitano
{
    public string IdDiscord { get; set; } = "";
    public string Nome { get; set; } = "";
    public string? Fascia { get; set; }
    public int? Elo { get; set; }
    public bool Iscritto { get; set; }
    public string Risposta { get; set; } = "da_sentire";
    public string Note { get; set; } = "";
    public bool Capitano { get; set; }
    public string? Squadra { get; set; }
    public Dictionary<string, string> Sere { get; set; } = [];
}

public sealed record RichiestaCandidato(string? Risposta, string? Note);

public sealed record RichiestaSera(string? Data, string? Stato);

public sealed record RichiestaDateAsta(string[]? Date);

public sealed record RichiestaDataAsta(string? Data);

[ApiController]
public class CapitaniController : ControllerBase
{
    private const string ChiaveDate = "date_asta_proposte";
    private const string ChiaveData = "data_asta";
    private const int MassimoDate = 14;
    private const int LunghezzaMaxNote = 500;
    private static readonly string[] Risposte = ["si", "da_sentire", "riserva", "no"];
    private static readonly string[] StatiSera = ["disponibile", "forse", "indisponibile"];

    private readonly NpgsqlDataSource? db;
    private readonly CacheRuoli cacheRuoli;
    private readonly PresenzeSito sito;
    private readonly PresenzeAsta presenzeAsta;
    private readonly IHubContext<AstaHub> hub;

    public CapitaniController(CacheRuoli cacheRuoli, PresenzeSito sito, PresenzeAsta presenzeAsta, IHubContext<AstaHub> hub, NpgsqlDataSource? db = null)
    {
        this.cacheRuoli = cacheRuoli;
        this.sito = sito;
        this.presenzeAsta = presenzeAsta;
        this.hub = hub;
        this.db = db;
    }

    private IResult? SoloAdmin()
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        if (!EAutenticato(User)) return Results.Unauthorized();
        return EAdmin(User) ? null : Results.Forbid();
    }

    private static bool LeggiGiorno(string? testo, out DateOnly giorno) =>
        DateOnly.TryParseExact(testo, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out giorno);

    private static string Iso(DateOnly giorno) => giorno.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static async Task<(string[] Date, string? Data)> LeggiDate(NpgsqlConnection c)
    {
        var valori = (await c.QueryAsync<(string Chiave, string Valore)>(
            "select chiave, valore from fanta_torneo.configurazioni where chiave = any(@chiavi)",
            new { chiavi = new[] { ChiaveDate, ChiaveData } })).ToDictionary(x => x.Chiave, x => x.Valore);
        // i valori si possono cambiare anche a mano dalla scheda Configurazioni: quello che non è una data si salta
        var date = valori.GetValueOrDefault(ChiaveDate, "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(d => LeggiGiorno(d, out _)).Distinct().Order(StringComparer.Ordinal).ToArray();
        var data = valori.GetValueOrDefault(ChiaveData, "").Trim();
        return (date, LeggiGiorno(data, out _) ? data : null);
    }

    [HttpGet("/api/capitani")]
    public async Task<IResult> Elenco()
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        if (!EAutenticato(User)) return Results.Unauthorized();
        var did = DiscordId(User)!;
        var admin = EAdmin(User);

        await using var c = await db.OpenConnectionAsync();
        // ci sono i candidati e, sempre, chi ha già il ruolo capitano (anche se il ruolo gliel'ha dato l'admin o Discord)
        var candidati = (await c.QueryAsync<CandidatoCapitano>("""
            select u.discord_id as id_discord, coalesce(i.nickname, u.discord_nome) as nome, i.fascia,
                   coalesce(nullif(i.elo_calcolato, 0), g.elo_1v1_massimo_storico, g.elo_1v1) as elo, (i.id_discord is not null) as iscritto,
                   coalesce(k.risposta, 'si') as risposta, coalesce(k.note, '') as note,
                   (cap.id_utente is not null) as capitano, s.nome as squadra
            from fanta_torneo.utenti_discord u
            left join fanta_torneo.capitani_candidati k on k.id_discord = u.discord_id
            left join fanta_torneo.utenti_iscritti i on i.id_discord = u.discord_id
            left join fanta.giocatori g on g.player_id = u.player_id
            left join (select ur.id_utente from fanta_torneo.utenti_ruoli ur
                       join fanta_torneo.ruoli r on r.id_ruolo = ur.id_ruolo and r.chiave_ruolo = 'capitano') cap on cap.id_utente = u.discord_id
            left join lateral (select nome from fanta_torneo.squadre where id_capitano = u.discord_id order by id limit 1) s on true
            where (k.id_discord is not null or cap.id_utente is not null) and (@admin or u.discord_id = @did)
            order by elo desc nulls last, lower(coalesce(i.nickname, u.discord_nome)), u.discord_id
            """, new { admin, did })).ToList();

        if (!admin && candidati.Count == 0) return Results.Ok(new { admin, candidato = false });

        var (date, dataAsta) = await LeggiDate(c);
        var giorni = date.Select(d => DateOnly.ParseExact(d, "yyyy-MM-dd", CultureInfo.InvariantCulture).ToDateTime(TimeOnly.MinValue)).ToArray();
        var sere = await c.QueryAsync<(string Id, string Giorno, string Stato)>("""
            select discord_id, to_char(data, 'YYYY-MM-DD'), stato
            from fanta_torneo.disponibilita
            where discord_id = any(@ids) and data = any(@giorni::date[])
            """, new { ids = candidati.Select(x => x.IdDiscord).ToArray(), giorni });
        var perId = candidati.ToDictionary(x => x.IdDiscord);
        foreach (var s in sere) perId[s.Id].Sere[s.Giorno] = s.Stato;

        // le note sono appunti degli admin: al candidato non arrivano
        if (!admin) foreach (var x in candidati) x.Note = "";

        return Results.Ok(new { admin, candidato = candidati.Any(x => x.IdDiscord == did), io = did, date, dataAsta, candidati });
    }

    // Aggiunge un candidato o ne cambia risposta e note (campi omessi = invariati)
    [HttpPut("/api/capitani/{id}")]
    public async Task<IResult> Salva(string id, RichiestaCandidato req)
    {
        if (SoloAdmin() is { } no) return no;
        if (req.Risposta is not null && !Risposte.Contains(req.Risposta))
            return Results.BadRequest(new { errore = "Risposta non valida." });
        var note = req.Note?.Trim();
        if (note?.Length > LunghezzaMaxNote)
            return Results.BadRequest(new { errore = $"Le note possono avere al massimo {LunghezzaMaxNote} caratteri." });

        await using var c = await db!.OpenConnectionAsync();
        if (!await c.ExecuteScalarAsync<bool>("select exists(select 1 from fanta_torneo.utenti_discord where discord_id = @id)", new { id }))
            return Results.NotFound(new { errore = "Utente non trovato." });
        await c.ExecuteAsync("""
            insert into fanta_torneo.capitani_candidati (id_discord, risposta, note)
            values (@id, coalesce(@risposta, 'da_sentire'), coalesce(@note, ''))
            on conflict (id_discord) do update
            set risposta = coalesce(@risposta, capitani_candidati.risposta),
                note = coalesce(@note, capitani_candidati.note),
                aggiornato_il = now()
            """, new { id, risposta = req.Risposta, note });
        return Results.Ok(new { ok = true });
    }

    [HttpDelete("/api/capitani/{id}")]
    public async Task<IResult> Togli(string id)
    {
        if (SoloAdmin() is { } no) return no;
        await using var c = await db!.OpenConnectionAsync();
        if (await ECapitanoNelDb(c, id))
            return Results.Conflict(new { errore = "È già capitano: prima togli il ruolo, poi puoi toglierlo dall'elenco." });
        var righe = await c.ExecuteAsync("delete from fanta_torneo.capitani_candidati where id_discord = @id", new { id });
        return righe == 0 ? Results.NotFound(new { errore = "Candidato non trovato." }) : Results.Ok(new { ok = true });
    }

    // Una sera di un candidato: la segna l'admin per tutti, il candidato solo per sé. Stato vuoto = torna "non si sa".
    [HttpPut("/api/capitani/{id}/sera")]
    public async Task<IResult> Sera(string id, RichiestaSera req)
    {
        if (db is null) return Results.Problem("Database non configurato", statusCode: 503);
        if (!EAutenticato(User)) return Results.Unauthorized();
        if (!EAdmin(User) && id != DiscordId(User)) return Results.Forbid();
        if (!LeggiGiorno(req.Data, out var giorno)) return Results.BadRequest(new { errore = "Data non valida (usa AAAA-MM-GG)." });
        var stato = string.IsNullOrWhiteSpace(req.Stato) ? null : req.Stato.Trim();
        if (stato is not null && !StatiSera.Contains(stato)) return Results.BadRequest(new { errore = "Stato non valido." });

        await using var c = await db.OpenConnectionAsync();
        var (date, _) = await LeggiDate(c);
        if (!date.Contains(Iso(giorno))) return Results.BadRequest(new { errore = "Questo giorno non è tra quelli proposti per l'asta." });
        if (!await ECapitanoNelDb(c, id)
            && !await c.ExecuteScalarAsync<bool>("select exists(select 1 from fanta_torneo.capitani_candidati where id_discord = @id)", new { id }))
            return Results.NotFound(new { errore = "Candidato non trovato." });

        var data = giorno.ToDateTime(TimeOnly.MinValue);
        if (stato is null)
            await c.ExecuteAsync("delete from fanta_torneo.disponibilita where discord_id = @id and data = @data::date", new { id, data });
        else
            await c.ExecuteAsync("""
                insert into fanta_torneo.disponibilita (discord_id, data, stato, aggiornata_il)
                values (@id, @data::date, @stato, now())
                on conflict (discord_id, data) do update set stato = excluded.stato, aggiornata_il = now()
                """, new { id, data, stato });
        return Results.Ok(new { ok = true });
    }

    // Le date tra cui scegliere (colonne della griglia)
    [HttpPut("/api/capitani/date-proposte")]
    public async Task<IResult> DateProposte(RichiestaDateAsta req)
    {
        if (SoloAdmin() is { } no) return no;
        var date = new SortedSet<string>(StringComparer.Ordinal);
        foreach (var d in req.Date ?? [])
        {
            if (!LeggiGiorno(d, out var g)) return Results.BadRequest(new { errore = "Una delle date non è valida (usa AAAA-MM-GG)." });
            date.Add(Iso(g));
        }
        if (date.Count > MassimoDate) return Results.BadRequest(new { errore = $"Al massimo {MassimoDate} date." });
        return await SalvaConfigurazione(ChiaveDate, string.Join(',', date));
    }

    // Il giorno dell'asta; vuoto = di nuovo da decidere
    [HttpPut("/api/capitani/data-asta")]
    public async Task<IResult> DataAsta(RichiestaDataAsta req)
    {
        if (SoloAdmin() is { } no) return no;
        if (string.IsNullOrWhiteSpace(req.Data)) return await SalvaConfigurazione(ChiaveData, "");
        return LeggiGiorno(req.Data, out var g)
            ? await SalvaConfigurazione(ChiaveData, Iso(g))
            : Results.BadRequest(new { errore = "Data non valida (usa AAAA-MM-GG)." });
    }

    private async Task<IResult> SalvaConfigurazione(string chiave, string valore)
    {
        await using var c = await db!.OpenConnectionAsync();
        var righe = await c.ExecuteAsync("update fanta_torneo.configurazioni set valore = @valore where chiave = @chiave", new { chiave, valore });
        return righe == 0
            ? Results.Problem($"La configurazione \"{chiave}\" manca: va lanciato lo script 2026-12-15-capitani-asta.sql.", statusCode: 500)
            : Results.Ok(new { ok = true });
    }

    private static Task<bool> ECapitanoNelDb(NpgsqlConnection c, string id) => c.ExecuteScalarAsync<bool>("""
        select exists(select 1 from fanta_torneo.utenti_ruoli ur
                      join fanta_torneo.ruoli r on r.id_ruolo = ur.id_ruolo
                      where ur.id_utente = @id and r.chiave_ruolo = 'capitano')
        """, new { id });

    // «Incorona»: ruolo capitano e portafoglio con il credito iniziale configurato (se il portafoglio c'è già non si tocca)
    [HttpPost("/api/capitani/{id}/incorona")]
    public async Task<IResult> Incorona(string id)
    {
        if (SoloAdmin() is { } no) return no;
        await using var c = await db!.OpenConnectionAsync();
        // il capitano entra nella sua squadra come giocatore: senza iscrizione la squadra non si può creare
        if (!await c.ExecuteScalarAsync<bool>("select exists(select 1 from fanta_torneo.utenti_iscritti where id_discord = @id)", new { id }))
            return Results.BadRequest(new { errore = "Per fare il capitano deve prima essere iscritto al FantaAge." });
        var valore = await c.ExecuteScalarAsync<string?>("select valore from fanta_torneo.configurazioni where chiave = 'credito_iniziale'");
        if (!int.TryParse(valore, out var credito) || credito < 0)
            return Results.Problem("La configurazione \"credito_iniziale\" manca o non è un numero valido.", statusCode: 500);

        await using var tx = await c.BeginTransactionAsync();
        await c.ExecuteAsync("insert into fanta_torneo.utenti_info (id_discord) values (@id) on conflict (id_discord) do nothing", new { id }, tx);
        await c.ExecuteAsync("""
            insert into fanta_torneo.utenti_ruoli (id_utente, id_ruolo)
            select @id, id_ruolo from fanta_torneo.ruoli where chiave_ruolo = 'capitano'
            on conflict (id_utente, id_ruolo) do nothing
            """, new { id }, tx);
        await c.ExecuteAsync("""
            insert into fanta_torneo.asta_portafoglio_utente (id_utente, credito_iniziale, credito_residuo)
            values (@id, @credito, @credito)
            on conflict (id_utente) do nothing
            """, new { id, credito }, tx);
        await c.ExecuteAsync("""
            insert into fanta_torneo.capitani_candidati (id_discord, risposta) values (@id, 'si')
            on conflict (id_discord) do update set risposta = 'si', aggiornato_il = now()
            """, new { id }, tx);
        await tx.CommitAsync();
        await AvvisaRuoli(id);
        return Results.Ok(new { ok = true });
    }

    // Toglie il ruolo, il portafoglio e il posto nell'ordine di chiamata. Non si può se guida già una squadra.
    [HttpDelete("/api/capitani/{id}/incorona")]
    public async Task<IResult> TogliCorona(string id)
    {
        if (SoloAdmin() is { } no) return no;
        await using var c = await db!.OpenConnectionAsync();
        var squadra = await c.ExecuteScalarAsync<string?>("select nome from fanta_torneo.squadre where id_capitano = @id order by id limit 1", new { id });
        if (squadra is not null)
            return Results.Conflict(new { errore = $"Guida già la squadra {squadra}: cambia prima il capitano della squadra." });

        await using var tx = await c.BeginTransactionAsync();
        // resta nell'elenco dei candidati anche se il ruolo gli era stato dato da un'altra parte
        await c.ExecuteAsync("insert into fanta_torneo.capitani_candidati (id_discord, risposta) values (@id, 'si') on conflict (id_discord) do nothing", new { id }, tx);
        await c.ExecuteAsync("""
            delete from fanta_torneo.utenti_ruoli
            where id_utente = @id and id_ruolo in (select id_ruolo from fanta_torneo.ruoli where chiave_ruolo = 'capitano')
            """, new { id }, tx);
        await c.ExecuteAsync("delete from fanta_torneo.asta_portafoglio_utente where id_utente = @id", new { id }, tx);
        await c.ExecuteAsync("delete from fanta_torneo.asta_ordine_capitani where id_utente = @id", new { id }, tx);
        await tx.CommitAsync();
        await AvvisaRuoli(id);
        return Results.Ok(new { ok = true });
    }

    // Come in AdminController.ModificaUtente: chi è sul sito vede subito il ruolo nuovo, senza rifare l'accesso
    private async Task AvvisaRuoli(string id)
    {
        cacheRuoli.Invalida(id);
        if (await cacheRuoli.Leggi(id) is not { } ruoli) return;
        var online = sito.AggiornaRuoli(id, ruoli);
        var conns = sito.ConnessioniDiUtente(id);
        if (conns.Length > 0) await hub.Clients.Clients(conns).SendAsync(AstaHub.EventoRuoliAggiornati, ruoli);
        if (online) await hub.Clients.Group(AstaHub.GruppoAdminOnline).SendAsync(AstaHub.EventoOnline, sito.Istantanea(presenzeAsta));
    }
}
