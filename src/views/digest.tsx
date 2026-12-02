import type { DigestRow, Night } from '../digest/types.js';

const dash = '—';

export function DigestPage({ night }: { night: Night }) {
  return (
    <>
      <h1>digest · {night.night}</h1>
      {night.rows.length === 0 ? (
        <p class="mute">nothing ran</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>job</th><th>owner</th><th>runs</th><th>retries</th><th>last</th><th>last error</th><th>first</th><th>last time</th>
            </tr>
          </thead>
          <tbody>
            {night.rows.map((r: DigestRow) => (
              <tr>
                <td>{r.job}</td>
                <td>{r.owner ?? dash}</td>
                <td>{r.runs}</td>
                <td class={r.retries >= 3 ? 'warn' : ''}>{r.retries >= 3 ? `${r.retries} !` : r.retries}</td>
                <td class={r.lastStatus === 'fail' ? 'warn' : ''}>{r.lastStatus === 'fail' ? 'fail !' : r.lastStatus}</td>
                <td>{r.lastError ?? dash}</td>
                <td>{r.firstAt}</td>
                <td>{r.lastAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {night.badLines > 0 ? <p class="mute">{night.badLines} line(s) in the log could not be read</p> : null}
      <p><a href="/">back to status</a></p>
    </>
  );
}
