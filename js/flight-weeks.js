(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.UCAAFlightWeeks = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const DAY = 86400000, WEEK = 7 * DAY;
  function weekKey(date = new Date()) {
    const d = new Date(date);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    const year = d.getUTCFullYear();
    const week = Math.ceil(((d - Date.UTC(year, 0, 1)) / DAY + 1) / 7);
    return `${year}-W${String(week).padStart(2, '0')}`;
  }
  function monday(key) {
    const m = /^(\d{4})-W(\d{2})$/.exec(key);
    if (!m) throw new Error('Invalid ISO week: ' + key);
    const jan4 = new Date(Date.UTC(+m[1], 0, 4));
    const d = new Date(+jan4 - ((jan4.getUTCDay() || 7) - 1) * DAY + (+m[2] - 1) * WEEK);
    if (weekKey(d) !== key) throw new Error('Invalid ISO week: ' + key);
    return d;
  }
  function shiftWeek(key, offset) { return weekKey(new Date(+monday(key) + offset * WEEK)); }
  function weekPlan(manifest, archive, now = new Date()) {
    if (!manifest || !Array.isArray(archive?.flights)) throw new Error('Flight archive unavailable');
    if (manifest.archiveFlights != null && manifest.archiveFlights !== archive.flights.length)
      throw new Error('Flight archive count mismatch');
    if (manifest.generatedAt && archive.generatedAt !== manifest.generatedAt)
      throw new Error('Flight archive generation mismatch');
    const legacy = n => n === 0 ? shiftWeek(`${manifest.year}-W01`, -1) : `${manifest.year}-W${String(n).padStart(2, '0')}`;
    const archiveThrough = manifest.archiveThrough || legacy(Number(manifest.archiveThroughWeek ?? archive.throughWeek));
    if (archive.throughWeekKey && archive.throughWeekKey !== archiveThrough) throw new Error('Flight archive cutoff mismatch');
    const declared = manifest.liveWeekKey || (manifest.liveFile || '').replace(/\.json$/, '') || legacy(Number(manifest.liveWeek));
    monday(archiveThrough); monday(declared);
    const liveWeekKey = [weekKey(now), declared].sort().pop();
    const weekKeys = [];
    for (let d = +monday(archiveThrough) + WEEK; d <= +monday(liveWeekKey); d += WEEK) {
      if (weekKeys.length >= 5200) throw new Error('Excessive flight week range');
      weekKeys.push(weekKey(new Date(d)));
    }
    if (!weekKeys.length) throw new Error('Invalid flight archive cutoff');
    return {archiveThrough, liveWeekKey, weekKeys};
  }
  return {weekKey, monday, shiftWeek, weekPlan};
});
