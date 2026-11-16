export function verificationReadiness({ number, consent, evidence = {}, recording, challenge, expired = false, sellerKind, cameraBusy = false, busy = false }) {
  const missing = [];
  if (!/^[0-9]{11}$/.test(number || '')) missing.push('Enter your 11-digit NIN.');
  if (!evidence.identityPhoto) missing.push('Choose and upload your identity document photo.');
  if (!evidence.selfieVideo && !(recording?.blob && recording.challenge === challenge)) missing.push('Record your live selfie video using the displayed code.');
  if (sellerKind === 'BUSINESS' && !evidence.businessDocument) missing.push('Choose and upload your business registration document.');
  if (!consent) missing.push('Tick the confirmation checkbox.');
  if (expired) missing.push('Wait for a fresh recording code, then record a new selfie video.');
  if (cameraBusy) missing.push('Finish the camera recording.');
  return { ready: !busy && missing.length === 0, missing };
}
