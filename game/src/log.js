// The exploration log: the mission's diary. Every visit, discovery, dock
// and warning is one dated entry, kept in order. The renderer shows the
// latest entries in the side panel; the end screens print the whole log.
// Entries carry a mission clock time, so the log reads like a real record.

export const LOG_CAP = 40;

export function createLog() {
  const entries = [];

  function stamp(seconds) {
    const total = Math.floor(seconds);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `T+${mm}:${ss}`;
  }

  /** Add an entry. `kind` is 'info', 'find' or 'warn'; it picks the marker. */
  function add(kind, text, seconds) {
    entries.push({ kind, text, time: stamp(seconds ?? 0) });
    if (entries.length > LOG_CAP) entries.shift();
  }

  function info(text, seconds) {
    add('info', text, seconds);
  }

  function find(text, seconds) {
    add('find', text, seconds);
  }

  function warn(text, seconds) {
    add('warn', text, seconds);
  }

  /** The last `count` entries, oldest first, for the side panel. */
  function recent(count) {
    return entries.slice(-count);
  }

  /** One line for the end screens: how many findings, warnings and notes. */
  function summary() {
    const finds = entries.filter((e) => e.kind === 'find').length;
    const warns = entries.filter((e) => e.kind === 'warn').length;
    return `${finds} ${finds === 1 ? 'discovery' : 'discoveries'}, ${warns} ${warns === 1 ? 'warning' : 'warnings'}`;
  }

  function all() {
    return entries.slice();
  }

  function clear() {
    entries.length = 0;
  }

  return { entries, add, info, find, warn, recent, summary, all, clear };
}
