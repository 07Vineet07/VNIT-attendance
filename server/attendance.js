function calculateCompliance(statuses) {
  let present = 0;
  let absent = 0;
  let excused = 0;
  let cancelled = 0;

  for (const s of statuses) {
    if (s === 'present') present++;
    else if (s === 'absent') absent++;
    else if (s === 'excused') excused++;
    else cancelled++;
  }

  const totalCountable = present + absent + excused;

  if (totalCountable === 0) {
    return {
      present,
      absent,
      excused,
      cancelled,
      totalCountable: 0,
      rawPercentage: 100,
      adjustedPercentage: 100,
      zone: 'compliant',
      permissibleAbsences: 0,
      sessionsToRecover: 0,
    };
  }

  const rawPercentage = Number(((present / totalCountable) * 100).toFixed(2));
  const adjustedPercentage = Number((((present + excused) / totalCountable) * 100).toFixed(2));

  // Exact integer checks prevent floating-point drift around 75% (3/4) and 80% (4/5)
  const zone =
    5 * present >= 4 * totalCountable
      ? 'compliant'
      : 4 * present >= 3 * totalCountable
        ? 'warning'
        : 'critical';

  const permissibleAbsences =
    4 * present >= 3 * totalCountable
      ? Math.floor((4 * present - 3 * totalCountable) / 3)
      : 0;

  const sessionsToRecover =
    4 * present < 3 * totalCountable ? 3 * totalCountable - 4 * present : 0;

  return {
    present,
    absent,
    excused,
    cancelled,
    totalCountable,
    rawPercentage,
    adjustedPercentage,
    zone,
    permissibleAbsences,
    sessionsToRecover,
  };
}

module.exports = { calculateCompliance };