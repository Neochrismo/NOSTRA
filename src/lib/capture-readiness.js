export function captureReadiness(captures) {
  const complete = [...new Map(captures.filter((c) => c.blob || c.status === 'READY').map((c) => [c.id, c])).values()];
  const photos = complete.filter((c) => c.mediaType === 'IMAGE').length;
  const videos = complete.filter((c) => c.mediaType === 'SHORT_VIDEO').length;
  const remaining = Math.max(0, 4 - complete.length);
  const missing = [];
  if (remaining) missing.push(`${remaining} more capture${remaining === 1 ? '' : 's'}`);
  if (!photos) missing.push('at least one photo');
  if (!videos) missing.push('at least one video');
  return { total: complete.length, photos, videos, ready: complete.length >= 4 && photos >= 1 && videos >= 1, message: missing.length ? `Before submitting: ${missing.join(', ')}. You can save a draft at any time.` : 'Your captures meet the minimum: four total, including a photo and a video.' };
}
