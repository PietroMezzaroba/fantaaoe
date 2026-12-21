using System.Text;

namespace FantaAoe.Api;

/// <summary>Un messaggio della chat come arriva ai browser. L'id Discord di chi scrive resta sul server.</summary>
public sealed record MessaggioChat(long Id, string Nome, string? Ruolo, string Testo, long QuandoMs);

/// <summary>
/// Chat di chi guarda l'asta. Sta solo in memoria (ultimi 100 messaggi) e non tocca né il database né le offerte:
/// a un riavvio del server riparte vuota. Legge chiunque; scrive chi è entrato con Discord ed è nel server della community.
/// Admin e streamer possono togliere un messaggio, silenziare chi disturba per 10 minuti e chiudere la chat.
/// </summary>
public sealed class ChatAsta
{
    public const int LunghezzaMassima = 200;
    private const int MessaggiTenuti = 100;
    private static readonly TimeSpan Attesa = TimeSpan.FromSeconds(2);
    private static readonly TimeSpan AttesaUguale = TimeSpan.FromSeconds(30);
    public static readonly TimeSpan DurataSilenzio = TimeSpan.FromMinutes(10);

    private sealed record Voce(MessaggioChat Messaggio, string Autore);

    private readonly object blocco = new();
    private readonly List<Voce> messaggi = [];
    private readonly Dictionary<string, (DateTimeOffset Quando, string Testo)> ultimi = new();
    private readonly Dictionary<string, DateTimeOffset> silenziati = new();
    private long prossimoId = 1;
    private bool aperta = true;

    public bool Aperta { get { lock (blocco) return aperta; } }

    public (bool Aperta, MessaggioChat[] Messaggi) Istantanea()
    {
        lock (blocco) return (aperta, messaggi.Select(v => v.Messaggio).ToArray());
    }

    /// <summary>Controlla e aggiunge un messaggio: restituisce il messaggio oppure il motivo del rifiuto.</summary>
    public (MessaggioChat? Messaggio, string? Errore) Aggiungi(string autore, string nome, string? ruolo, string? testo)
    {
        var pulito = Pulisci(testo);
        if (pulito.Length == 0) return (null, "Scrivi qualcosa prima di inviare.");
        if (pulito.Length > LunghezzaMassima) return (null, $"Il messaggio è troppo lungo: al massimo {LunghezzaMassima} caratteri.");
        var adesso = DateTimeOffset.UtcNow;
        lock (blocco)
        {
            if (!aperta) return (null, "La chat è chiusa.");
            if (silenziati.TryGetValue(autore, out var fine))
            {
                if (fine > adesso) return (null, $"Non puoi scrivere ancora per {Math.Ceiling((fine - adesso).TotalMinutes)} min.");
                silenziati.Remove(autore);
            }
            if (ultimi.TryGetValue(autore, out var u))
            {
                if (adesso - u.Quando < Attesa) return (null, "Aspetta un paio di secondi tra un messaggio e l'altro.");
                if (u.Testo == pulito && adesso - u.Quando < AttesaUguale) return (null, "Hai appena scritto la stessa cosa.");
            }
            ultimi[autore] = (adesso, pulito);
            var m = new MessaggioChat(prossimoId++, nome, ruolo, pulito, adesso.ToUnixTimeMilliseconds());
            messaggi.Add(new Voce(m, autore));
            if (messaggi.Count > MessaggiTenuti) messaggi.RemoveRange(0, messaggi.Count - MessaggiTenuti);
            return (m, null);
        }
    }

    /// <returns>gli id dei messaggi tolti</returns>
    public long[] Elimina(long id)
    {
        lock (blocco) return messaggi.RemoveAll(v => v.Messaggio.Id == id) > 0 ? [id] : [];
    }

    /// <summary>Silenzia per 10 minuti chi ha scritto quel messaggio e toglie i suoi messaggi.</summary>
    /// <returns>gli id dei messaggi tolti</returns>
    public long[] Silenzia(long id)
    {
        lock (blocco)
        {
            var autore = messaggi.Find(v => v.Messaggio.Id == id)?.Autore;
            if (autore is null) return [];
            silenziati[autore] = DateTimeOffset.UtcNow + DurataSilenzio;
            var tolti = messaggi.Where(v => v.Autore == autore).Select(v => v.Messaggio.Id).ToArray();
            messaggi.RemoveAll(v => v.Autore == autore);
            return tolti;
        }
    }

    public void Imposta(bool nuovoStato)
    {
        lock (blocco) aperta = nuovoStato;
    }

    // Una riga sola, senza caratteri di controllo o invisibili (anche quelli che ribaltano il testo) e senza pile di accenti
    private static string Pulisci(string? testo)
    {
        if (string.IsNullOrWhiteSpace(testo)) return "";
        if (testo.Length > 1000) testo = testo[..1000];
        var s = new StringBuilder(testo.Length);
        var accenti = 0;
        foreach (var r in testo.EnumerateRunes())
        {
            var c = Rune.GetUnicodeCategory(r);
            if (Rune.IsWhiteSpace(r) || c == System.Globalization.UnicodeCategory.Control)
            {
                if (s.Length > 0 && s[^1] != ' ') s.Append(' ');
                continue;
            }
            // 200D (unisce le emoji) è un carattere di formato ma serve: gli altri si tolgono
            if (c == System.Globalization.UnicodeCategory.Format && r.Value != 0x200D) continue;
            accenti = c is System.Globalization.UnicodeCategory.NonSpacingMark or System.Globalization.UnicodeCategory.EnclosingMark ? accenti + 1 : 0;
            if (accenti > 2) continue;
            s.Append(r.ToString());
        }
        return s.ToString().Trim();
    }
}
