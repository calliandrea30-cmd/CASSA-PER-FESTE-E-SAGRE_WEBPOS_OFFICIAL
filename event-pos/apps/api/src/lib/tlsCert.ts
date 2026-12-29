import fs from 'fs';
import os from 'os';
import path from 'path';

export interface LocalNetworkInfo {
  primaryIPs: string[];
  secondaryIPs: string[];
  localIPs: string[];
}

export function getLocalNetworkIPs(): LocalNetworkInfo {
  const primaryIPs: string[] = [];
  const secondaryIPs: string[] = [];
  try {
    for (const [ifName, addrs] of Object.entries(os.networkInterfaces())) {
      const lowerName = ifName.toLowerCase();
      const isVirtual = /vbox|virtualbox|vmware|wsl|vethernet|hyper-v|docker|loopback|tailscale|zerotier/i.test(lowerName);
      for (const a of addrs ?? []) {
        if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) {
          if (isVirtual || a.address === '192.168.56.1') {
            secondaryIPs.push(a.address);
          } else {
            primaryIPs.push(a.address);
          }
        }
      }
    }
  } catch {}
  return {
    primaryIPs,
    secondaryIPs,
    localIPs: [...primaryIPs, ...secondaryIPs],
  };
}

export interface LocalTlsCredentials {
  cert: string;
  key: string;
  ips: string[];
  certPath: string;
}

/**
 * Generates (or loads cached) self-signed TLS certificate for LAN HTTPS.
 * Uses pure-JS `selfsigned` so it works on macOS, Windows, and Linux without requiring OpenSSL CLI.
 */
export async function ensureLocalTlsCert(): Promise<LocalTlsCredentials> {
  const certDir = process.env.SAGRAPOS_CERT_DIR || path.join(os.homedir(), '.sagrapos', 'certs');
  fs.mkdirSync(certDir, { recursive: true });

  const certPath = path.join(certDir, 'local-cert.pem');
  const keyPath = path.join(certDir, 'local-key.pem');
  const metaPath = path.join(certDir, 'local-meta.json');

  const { localIPs } = getLocalNetworkIPs();
  const sortedIps = [...new Set(['127.0.0.1', ...localIPs])].sort();

  try {
    if (fs.existsSync(certPath) && fs.existsSync(keyPath) && fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const ageDays = (Date.now() - (Number(meta.createdAt) || 0)) / (1000 * 60 * 60 * 24);
      const cachedIps: string[] = Array.isArray(meta.ips) ? meta.ips : [];
      const sameIps =
        cachedIps.length === sortedIps.length &&
        cachedIps.every((ip, idx) => ip === sortedIps[idx]);

      if (sameIps && ageDays < 300) {
        return {
          cert: fs.readFileSync(certPath, 'utf8'),
          key: fs.readFileSync(keyPath, 'utf8'),
          ips: sortedIps,
          certPath,
        };
      }
    }
  } catch {
    // Regenerate on any cache read error
  }

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const selfsigned = require('selfsigned');
  const hostname = os.hostname();
  const altNames: Array<{ type: number; value?: string; ip?: string }> = [
    { type: 2, value: 'localhost' },
    { type: 2, value: hostname },
  ];
  if (!hostname.endsWith('.local')) {
    altNames.push({ type: 2, value: `${hostname}.local` });
  }
  for (const ip of sortedIps) {
    altNames.push({ type: 7, ip });
  }

  const pems = await selfsigned.generate(
    [
      { name: 'commonName', value: localIPs[0] || 'localhost' },
      { name: 'organizationName', value: 'SagraPOS Local Network' },
    ],
    {
      keySize: 2048,
      days: 365,
      extensions: [
        { name: 'basicConstraints', cA: false },
        { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
        { name: 'extKeyUsage', serverAuth: true },
        { name: 'subjectAltName', altNames },
      ],
    },
  );

  fs.writeFileSync(certPath, pems.cert, 'utf8');
  fs.writeFileSync(keyPath, pems.private, 'utf8');
  fs.writeFileSync(
    metaPath,
    JSON.stringify({ createdAt: Date.now(), ips: sortedIps, hostname }, null, 2),
    'utf8',
  );

  return {
    cert: pems.cert,
    key: pems.private,
    ips: sortedIps,
    certPath,
  };
}
