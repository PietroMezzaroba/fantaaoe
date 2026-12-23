// I prossimi giorni del calendario, a partire da oggi (ora del dispositivo), con le etichette in italiano.
export function prossimiGiorni(quanti = 14) {
  const fmt = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric' })
  const fmtLungo = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
  const oggi = new Date()
  oggi.setHours(12, 0, 0, 0)
  return Array.from({ length: quanti }, (_, i) => {
    const d = new Date(oggi)
    d.setDate(oggi.getDate() + i)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { iso, breve: fmt.format(d), lungo: fmtLungo.format(d), weekend: d.getDay() === 0 || d.getDay() === 6 }
  })
}
