// Weather for a page (12/14): conditions and temperature each from the nearest reading that has it,
// so "Mostly Cloudy" alone (an OAC meeting's, 12/14) gets its temperature.
// Run: node --experimental-strip-types checks/weather.test.ts
import assert from 'node:assert/strict'
import { weatherAt } from '../src/lib/weather.ts'

const when = new Date(Date.now() - 2 * 3600_000)
const at = (min: number) => new Date(when.getTime() + min * 60_000).toISOString()
const obs = (rows: { min: number; text?: string; c?: number | null }[]) => ({
  features: rows.map((r) => ({ properties: { timestamp: at(r.min), textDescription: r.text ?? '', temperature: { value: r.c ?? null } } })),
})
function serve(stations: Record<string, unknown>) {
  globalThis.fetch = (async (url: string) => {
    const u = String(url)
    const body = u.includes('/points/') ? { properties: { observationStations: 'https://api.weather.gov/list' } }
      : u.endsWith('/list') ? { features: Object.keys(stations).map((id) => ({ properties: { stationIdentifier: id } })) }
      : stations[u.match(/stations\/(\w+)\//)![1]]
    return { ok: true, json: async () => body } as Response
  }) as typeof fetch
}

// The nearest reading has the sky but no temperature; one 20 minutes off has the temperature.
serve({ KLIT: obs([{ min: 5, text: 'Mostly Cloudy', c: null }, { min: -20, text: '', c: 12 }]) })
assert.equal(await weatherAt(34.7, -92.3, when), 'Mostly Cloudy, Mid 50s°F')
// The other way round (11/30's "Mid 50s°F" alone).
serve({ KLIT: obs([{ min: 2, text: '', c: 13 }, { min: 40, text: 'Clear', c: null }]) })
assert.equal(await weatherAt(34.7, -92.3, when), 'Clear, Mid 50s°F')
// A station with only the sky: the next station's whole reading.
serve({ KLIT: obs([{ min: 2, text: 'Overcast', c: null }]), KORK: obs([{ min: 10, text: 'Light Rain', c: 6 }]) })
assert.equal(await weatherAt(34.7, -92.3, when), 'Light Rain, Lower 40s°F')
// Only half anywhere: that half, not nothing.
serve({ KLIT: obs([{ min: 2, text: 'Overcast', c: null }]), KORK: obs([]) })
assert.equal(await weatherAt(34.7, -92.3, when), 'Overcast')
// Both in the nearest reading, as before.
serve({ KLIT: obs([{ min: 1, text: 'Clear', c: 18.5 }]) })
assert.equal(await weatherAt(34.7, -92.3, when), 'Clear, Mid 60s°F')
console.log('weather ok')

// A weather line with no temperature gains the one looked up, its own words kept (12/18).
{
  const { hasTemperature, withTemperature } = await import('../src/lib/weather.ts')
  assert.equal(hasTemperature('Mostly Cloudy'), false)
  assert.equal(hasTemperature('Mostly Cloudy, Mid 40s°F'), true)
  assert.equal(hasTemperature('Sunny 72°F'), true)
  assert.equal(withTemperature('Mostly Cloudy', 'Partly Cloudy, Mid 40s°F'), 'Mostly Cloudy, Mid 40s°F', 'the page\'s words stay; only the temperature is added')
  assert.equal(withTemperature('Windy, cold', 'Clear, Upper 30s°F'), 'Windy, cold, Upper 30s°F')
  assert.equal(withTemperature('Clear, Mid 60s°F', 'Clear, Upper 60s°F'), 'Clear, Mid 60s°F', 'one with a temperature is left alone')
  assert.equal(withTemperature('Mostly Cloudy', 'Overcast'), 'Mostly Cloudy', 'nothing to add')
  assert.equal(withTemperature('', 'Clear, Mid 60s°F'), 'Clear, Mid 60s°F')
  console.log('temperature added ok')
}
