# Phone access during development

Laptop Wi-Fi address when configured: 192.168.1.143.
Use the same Wi-Fi on phone and laptop. Keep the backend (npm start in NOSTRA-SERVER)
and Vite (npm run dev in NOSTRA) running. Restart both after the configuration changes.
Open http://192.168.1.143:5173 on the phone. localhost on the phone refers to the phone,
so do not use localhost:5173 there. A new Wi-Fi connection may assign another IP;
Vite prints its current Network URL when it starts.

Vite listens on 0.0.0.0:5173 and proxies /api to 127.0.0.1:4000. Frontend requests use
/api by default, so the phone never tries to connect to its own localhost:4000.
Development backend origins include the laptop's exact private IPv4 addresses on 5173.
Production does not automatically trust these network addresses.
Existing direct frontend-to-API hosting can still override VITE_API_URL with an absolute URL.

If the phone cannot reach the page, check both devices are on the same non-guest Wi-Fi,
that a VPN is not isolating them, and whether Windows asks to allow Node on the private
network. No router port forwarding or firewall disabling is needed for same-Wi-Fi access.

Phone camera capture requires trusted HTTPS. Plain http://192.168.1.143 is suitable for
browsing but is not a browser secure context for getUserMedia/crypto capture APIs.
Do not disable browser security to work around this. Options for the camera are a trusted
local certificate installed on the phone, or an explicitly authorized HTTPS deployment/tunnel.
No public tunnel or certificate trust installation was created automatically.

HTTPS is prepared in vite.config.js: provide a certificate trusted by the phone and set
DEV_HTTPS=1, DEV_HTTPS_KEY=.certs/dev-key.pem, DEV_HTTPS_CERT=.certs/dev-cert.pem in .env.local.
The certificate must cover the actual hostname/IP used. Restart Vite after changing it.
Development certificates/private keys in .certs are ignored by Git.

HTTP and HTTPS origins keep separate browser sessions and IndexedDB data. Use one stable
origin for real capture testing; captures saved on localhost do not appear automatically
on a different IP or on a different device.

Local certificates and npm scripts are now prepared. See HTTPS-IPHONE.md for
the iPhone trust steps and npm run dev:https. No device trust store was changed
automatically. The public certificate download is /__dev/nostra-ca.crt.
