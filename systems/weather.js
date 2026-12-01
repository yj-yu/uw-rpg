// Presentation inspired by Gwanak RPG's campus day summary (original UW implementation):
// https://github.com/yj-yu/gwanak-rpg/blob/a58d442588db098b307e39819497ffcd7a21982c/npc-mind.js#L632
const endpoint = new URL('https://api.open-meteo.com/v1/forecast');
endpoint.search = new URLSearchParams({
  latitude: '47.6572', longitude: '-122.3078',
  current: 'temperature_2m,weather_code', temperature_unit: 'fahrenheit',
  timeformat: 'unixtime', timezone: 'America/Los_Angeles'
});
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric',
  hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
});
const conditions = new Map([
  [0, 'Clear'], [1, 'Mostly clear'], [2, 'Partly cloudy'], [3, 'Overcast'],
  ...[45, 48].map(code => [code, 'Fog']),
  ...[51, 53, 55].map(code => [code, 'Drizzle']),
  ...[56, 57].map(code => [code, 'Freezing drizzle']),
  ...[61, 63, 65].map(code => [code, 'Rain']),
  ...[66, 67].map(code => [code, 'Freezing rain']),
  ...[71, 73, 75, 77].map(code => [code, 'Snow']),
  ...[80, 81, 82].map(code => [code, 'Rain showers']),
  ...[85, 86].map(code => [code, 'Snow showers']),
  ...[95, 96, 99].map(code => [code, 'Thunderstorms'])
]);

const summary = document.querySelector('#campus-weather');
let report;
let fetchFailed = false;

function render() {
  if (!report) {
    summary.textContent = fetchFailed
      ? 'Seattle weather unavailable · ' + clock.format(Date.now())
      : 'Checking Seattle weather…';
    return;
  }
  const stale = Date.now() - report.time > 90 * 60_000;
  const label = stale ? 'Outdated Seattle weather' : fetchFailed ? 'Last Seattle report' : 'Seattle weather';
  summary.textContent = label + ' · ' + report.description + ' · ' + clock.format(report.time);
}

async function refresh() {
  try {
    const response = await fetch(endpoint, {signal: AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Weather unavailable');
    const {current, current_units: units} = await response.json();
    const time = current?.time * 1000;
    if (!Number.isFinite(current?.time) || time <= 0 || time > Date.now() + 5 * 60_000 ||
        !Number.isFinite(current.temperature_2m) || units?.temperature_2m !== '°F') {
      throw new Error('Invalid weather report');
    }
    const temperature = Math.round(current.temperature_2m) + ' °F';
    const condition = conditions.get(current.weather_code);
    if (!report || time >= report.time) {
      report = {time, description: condition ? condition + ', ' + temperature : temperature};
    }
    fetchFailed = false;
  } catch {
    fetchFailed = true;
  }
  render();
}

refresh();
setInterval(refresh, 15 * 60_000);
setInterval(render, 60_000);
