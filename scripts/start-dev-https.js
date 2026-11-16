import process from 'node:process';
import { X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
const root=fileURLToPath(new URL('../',import.meta.url));
try{
  const certificate=new X509Certificate(readFileSync(new URL('../.certs/dev-cert.pem',import.meta.url)));
  readFileSync(new URL('../.certs/dev-key.pem',import.meta.url));
  if(new Date(certificate.validTo)<=new Date())throw new Error('Your development certificate expired. Run npm run https:setup.');
  const currentIps=Object.values(networkInterfaces()).flat().filter((n)=>n&&n.family==='IPv4'&&!n.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(n.address)).map((n)=>n.address);
  if(currentIps.some((ip)=>!certificate.checkIP(ip)))throw new Error('Your Wi-Fi address changed. Run npm run https:setup before using phone HTTPS.');
  const child=spawn(process.execPath,[fileURLToPath(new URL('../node_modules/vite/bin/vite.js',import.meta.url)),...process.argv.slice(2)],{cwd:root,stdio:'inherit',env:{...process.env,DEV_HTTPS:'1'},windowsHide:true});
  child.on('error',(error)=>{console.error(error.message);process.exitCode=1;});
  child.on('exit',(code)=>{process.exitCode=code??0;});
  process.on('SIGINT',()=>child.kill('SIGINT'));
  process.on('SIGTERM',()=>child.kill('SIGTERM'));
}catch(error){console.error(error.code==='ENOENT'?'Run npm run https:setup first to create your development certificate.':error.message);process.exitCode=1;}
