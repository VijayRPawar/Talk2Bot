function startOfUtcDay(d) {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

function daysBetweenUtc(a, b) {
  const ms = startOfUtcDay(a).getTime() - startOfUtcDay(b).getTime();
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

/**
 * Updates user streak based on calendar day (UTC). Call after successful auth activity.
 */
export async function updateUserStreak(user) {
  const now = new Date();
  const last = user.lastActiveDate ? new Date(user.lastActiveDate) : null;

  if (!last) {
    user.streakCount = 1;
    user.lastActiveDate = now;
    await user.save();
    return user;
  }

  const diff = daysBetweenUtc(now, last);

  if (diff === 0) {
    return user;
  }
  if (diff === 1) {
    user.streakCount = (user.streakCount || 0) + 1;
  } else {
    user.streakCount = 1;
  }
  user.lastActiveDate = now;
  await user.save();
  return user;
}
