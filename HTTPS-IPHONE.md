# Local HTTPS for Nostra (iPhone)

The development certificate has been created for localhost, 127.0.0.1, ::1 and
192.168.1.143. Both devices must use the same private Wi-Fi network. The
certificate is for local development, not public deployment.

## 1. Download the public certificate before switching protocols

Keep the normal frontend running with npm run dev. In Safari on the iPhone open:

http://192.168.1.143:5173/__dev/nostra-ca.crt

The downloaded file is nostra-development-ca.crt. It contains only the public
certificate. The server blocks requests for the whole .certs folder, including
private keys. No private key should be transferred to the phone.

## 2. Trust this certificate on the iPhone

Open Settings, then Profile Downloaded (or General > VPN & Device Management).
Select the downloaded mkcert development certificate and install it. Enter the
iPhone passcode if prompted.

Then open Settings > General > About > Certificate Trust Settings. Enable full
trust for this specific mkcert development certificate. Only install the
certificate from this laptop; trust authorizes certificates signed by this local
CA. Keep its private key on the laptop, and remove the trust entry when local
testing is finished.

Public CA SHA-256 fingerprint:
5E:FD:9F:63:4B:17:26:66:75:F6:C6:4F:03:92:96:2E:9A:E4:B5:12:41:46:D5:F8:D9:35:A8:2D:0D:33:55:D3

No trust store settings have been changed automatically.

## 3. Start the HTTPS frontend

In the frontend terminal, press Ctrl+C to stop the HTTP frontend, then run:

npm run dev:https

Leave npm start running in NOSTRA-SERVER. The browser sends API requests through
the same HTTPS origin; Vite forwards them to the local backend.

Open https://192.168.1.143:5173 in Safari, sign in, open a listing and select Open
live camera. Allow camera access when Safari asks. The site should load without
a certificate warning. If it shows a warning, fix certificate trust rather than
continuing through the warning.

The form should allow live photos and videos, require at least four completed
captures including one photo and one video, and keep completed unsent captures
on the device. Physical-camera and offline/resume testing still need the iPhone.

## Laptop HTTPS

The laptop also needs to trust the same public development CA to open the new
HTTPS frontend without warnings. From the frontend directory the laptop owner
can explicitly install it into the current user's trusted root store with:

certutil -user -addstore Root .certs/ca/rootCA.pem

Then open https://localhost:5173. This command changes certificate trust, so it
has deliberately not been executed automatically. Some browsers may require a
restart or their own certificate import settings.

## Changed Wi-Fi address or certificate renewal

Run npm run https:setup in the frontend directory and restart npm run dev:https.
It reuses the local CA and generates a leaf certificate for the current private
Wi-Fi addresses. If .certs/ca is replaced or deleted, a new CA will be created;
install its public certificate on the test devices again.

HTTP and HTTPS have separate sessions and browser storage. Existing unsent HTTP
captures remain under the old HTTP address and are not automatically copied.
Use one stable HTTPS address for subsequent capture tests.

## What was verified on the laptop

- The certificate is signed by the local CA and covers the Wi-Fi address.
- TLS handshakes succeed with normal verification against this CA for localhost
  and 192.168.1.143.
- The public certificate download returns the matching certificate.
- Direct requests for private keys and the tool directory return HTTP 403.
- The setup scripts and Vite configuration pass code checks.

Official references:
https://github.com/FiloSottile/mkcert
https://support.apple.com/en-us/102390
https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
