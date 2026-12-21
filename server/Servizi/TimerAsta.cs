using Dapper;
using Microsoft.AspNetCore.SignalR;
using Npgsql;
using FantaAoe.Api.Controllers;

namespace FantaAoe.Api;

/// <summary>
/// Timer dell'asta: da quando c'è una prima puntata, ogni offerta lo riporta al valore iniziale (configurazioni.timer_asta_secondi);
/// quando scade, l'offerta si chiude da sola come se lo streamer avesse premuto "Termina offerta".
/// La scadenza è salvata nel database (configurazioni.scadenza_asta), così sopravvive a un riavvio del server.
/// </summary>
public sealed class TimerAsta(NpgsqlDataSource? db, IHubContext<AstaHub> hub, ILogger<TimerAsta> log) : IHostedService
{
    // si guarda la scadenza un attimo dopo: Task.Delay può svegliarsi un millesimo prima dell'ora scritta nel database
    private static readonly TimeSpan Margine = TimeSpan.FromMilliseconds(30);
    private static readonly TimeSpan PausaTraTentativi = TimeSpan.FromMilliseconds(300);
    private const int TentativiMassimi = 20;

    private CancellationTokenSource? attesa;
    private readonly object blocco = new();

    // All'avvio del server riprende il timer di un'offerta rimasta in corso
    public async Task StartAsync(CancellationToken ct)
    {
        if (db is null) return;
        try
        {
            await using var c = await db.OpenConnectionAsync(ct);
            var scadenzaMs = await c.ExecuteScalarAsync<long?>("""
                select (extract(epoch from s.valore::timestamptz) * 1000)::bigint
                from fanta_torneo.configurazioni s
                join fanta_torneo.configurazioni f on f.chiave = 'fase_flusso_asta' and f.valore = 'fase di acquisto'
                where s.chiave = 'scadenza_asta'
                """);
            if (scadenzaMs is { } ms) Pianifica(DateTimeOffset.FromUnixTimeMilliseconds(ms));
        }
        catch (Exception e)
        {
            log.LogWarning(e, "Timer dell'asta: impossibile riprendere la scadenza all'avvio");
        }
    }

    public Task StopAsync(CancellationToken ct)
    {
        Annulla();
        return Task.CompletedTask;
    }

    /// <summary>Fissa (o sposta) la scadenza: alla scadenza l'offerta si chiude da sola.</summary>
    public void Pianifica(DateTimeOffset scadenza)
    {
        CancellationToken token;
        lock (blocco)
        {
            attesa?.Cancel();
            attesa = new CancellationTokenSource();
            token = attesa.Token;
        }
        _ = Attendi(scadenza, token);
    }

    /// <summary>Spegne il timer (offerta chiusa a mano o conclusa).</summary>
    public void Annulla()
    {
        lock (blocco)
        {
            attesa?.Cancel();
            attesa = null;
        }
    }

    private async Task Attendi(DateTimeOffset scadenza, CancellationToken token)
    {
        try
        {
            var ritardo = scadenza - DateTimeOffset.UtcNow + Margine;
            if (ritardo > TimeSpan.Zero) await Task.Delay(ritardo, token);
            // Se il database dice che manca ancora un attimo, o non risponde, si riprova: altrimenti l'offerta resterebbe
            // ferma a zero finché lo streamer non la chiude a mano. Un rilancio o una pausa annullano questa attesa (token).
            for (var tentativo = 1; tentativo <= TentativiMassimi; tentativo++)
            {
                token.ThrowIfCancellationRequested();
                try
                {
                    if (await Scatta()) return;
                }
                catch (Exception e) when (e is not OperationCanceledException)
                {
                    log.LogError(e, "Timer dell'asta: errore alla scadenza (tentativo {Tentativo})", tentativo);
                }
                await Task.Delay(PausaTraTentativi, token);
            }
            log.LogError("Timer dell'asta: offerta non chiusa dopo {Tentativi} tentativi, la chiude lo streamer", TentativiMassimi);
        }
        catch (OperationCanceledException)
        {
            // timer spostato o spento: nessuna chiusura
        }
        catch (Exception e)
        {
            log.LogError(e, "Timer dell'asta: errore alla scadenza");
        }
    }

    /// <returns>true se non c'è altro da fare; false se per il database la scadenza non è ancora passata</returns>
    private async Task<bool> Scatta()
    {
        if (db is null) return true;
        await using var c = await db.OpenConnectionAsync();
        var errore = await AstaController.ChiudiOfferta(c, soloSeScaduta: true);
        if (errore is { } e) return e.Errore != AstaController.NonAncoraScaduto; // altrimenti: nessuna offerta da chiudere
        await AstaController.Notifica(hub, c, "acquisto");
        return true;
    }
}
