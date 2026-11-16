import process from 'node:process';
import { Buffer } from 'node:buffer';
import { networkInterfaces } from 'node:os';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { X509Certificate, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const directory=path.join(root,'.certs');
const tool=path.join(directory,'bin','mkcert.exe');
const caDirectory=path.join(directory,'ca');
const url='https://github.com/FiloSottile/mkcert/releases/download/v1.4.4/mkcert-v1.4.4-windows-amd64.exe';
const privateIp=(ip)=>/^10\./.test(ip)||/^192\.168\./.test(ip)||/^172\.(1[6-9]|2[0-9]|3[01])\./.test(ip);
try {
  if(process.platform!=='win32'||process.arch!=='x64')throw new Error('This setup command currently supports Windows x64. Install mkcert for your platform and supply DEV_HTTPS_CERT and DEV_HTTPS_KEY.');
  const ips=[...new Set(Object.values(networkInterfaces()).flat().filter((n)=>n&&n.family==='IPv4'&&!n.internal&&privateIp(n.address)).map((n)=>n.address))];
  if(!ips.length)throw new Error('Connect this laptop to your private Wi-Fi before preparing phone HTTPS.');
  await mkdir(path.dirname(tool),{recursive:true});await mkdir(caDirectory,{recursive:true});
  try {await access(tool);} catch {
    console.log('Downloading mkcert v1.4.4 from its official GitHub release…');
    const response=await fetch(url);if(!response.ok)throw new Error(`Official download failed (${response.status}).`);
    const bytes=Buffer.from(await response.arrayBuffer());
    if(bytes.length!==4896256||bytes[0]!==0x4d||bytes[1]!==0x5a)throw new Error('The downloaded tool is not the expected Windows release.');
    await writeFile(tool,bytes,{flag:'wx'});
    await writeFile(`${tool}.sha256`,createHash('sha256').update(bytes).digest('hex'));
  }
  const bytes=await readFile(tool),recorded=(await readFile(`${tool}.sha256`,'utf8')).trim();
  if(createHash('sha256').update(bytes).digest('hex')!==recorded)throw new Error('The cached certificate tool changed. Review it before running setup.');
  // No -install: device trust is an explicit manual step, not a global system change.
  execFileSync(tool,['-cert-file',path.join(directory,'dev-cert.pem'),'-key-file',path.join(directory,'dev-key.pem'),'localhost','127.0.0.1','::1',...ips],{env:{...process.env,CAROOT:caDirectory},stdio:'inherit',windowsHide:true});
  const ca=new X509Certificate(await readFile(path.join(caDirectory,'rootCA.pem')));
  const leaf=new X509Certificate(await readFile(path.join(directory,'dev-cert.pem')));
  const metadata={addresses:ips,certificateExpires:leaf.validTo,caFingerprintSha256:ca.fingerprint256};
  await writeFile(path.join(directory,'dev-https.json'),JSON.stringify(metadata,null,2));
  console.log('\nHTTPS certificate created. No device trust settings were changed.');
  console.log(`Certificate fingerprint: ${ca.fingerprint256}`);
  for(const ip of ips){console.log(`Certificate download (while normal HTTP dev server is running): http://${ip}:5173/__dev/nostra-ca.crt`);console.log(`Website after trusting the certificate and running npm run dev:https: https://${ip}:5173`);}
  console.log('Keep rootCA-key.pem and dev-key.pem on this laptop. Only share the public certificate download.');
} catch(error){console.error(error.message);process.exitCode=1;}
