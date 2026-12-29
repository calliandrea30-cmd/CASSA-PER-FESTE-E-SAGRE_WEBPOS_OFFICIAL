"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getLocalNetworkIPs = getLocalNetworkIPs;
exports.ensureLocalTlsCert = ensureLocalTlsCert;
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const path_1 = __importDefault(require("path"));
function getLocalNetworkIPs() {
    const primaryIPs = [];
    const secondaryIPs = [];
    try {
        for (const [ifName, addrs] of Object.entries(os_1.default.networkInterfaces())) {
            const lowerName = ifName.toLowerCase();
            const isVirtual = /vbox|virtualbox|vmware|wsl|vethernet|hyper-v|docker|loopback|tailscale|zerotier/i.test(lowerName);
            for (const a of addrs ?? []) {
                if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) {
                    if (isVirtual || a.address === '192.168.56.1') {
                        secondaryIPs.push(a.address);
                    }
                    else {
                        primaryIPs.push(a.address);
                    }
                }
            }
        }
    }
    catch { }
    return {
        primaryIPs,
        secondaryIPs,
        localIPs: [...primaryIPs, ...secondaryIPs],
    };
}
/**
 * Generates (or loads cached) self-signed TLS certificate for LAN HTTPS.
 * Uses pure-JS `selfsigned` so it works on macOS, Windows, and Linux without requiring OpenSSL CLI.
 */
async function ensureLocalTlsCert() {
    const certDir = process.env.SAGRAPOS_CERT_DIR || path_1.default.join(os_1.default.homedir(), '.sagrapos', 'certs');
    fs_1.default.mkdirSync(certDir, { recursive: true });
    const certPath = path_1.default.join(certDir, 'local-cert.pem');
    const keyPath = path_1.default.join(certDir, 'local-key.pem');
    const metaPath = path_1.default.join(certDir, 'local-meta.json');
    const { localIPs } = getLocalNetworkIPs();
    const sortedIps = [...new Set(['127.0.0.1', ...localIPs])].sort();
    try {
        if (fs_1.default.existsSync(certPath) && fs_1.default.existsSync(keyPath) && fs_1.default.existsSync(metaPath)) {
            const meta = JSON.parse(fs_1.default.readFileSync(metaPath, 'utf8'));
            const ageDays = (Date.now() - (Number(meta.createdAt) || 0)) / (1000 * 60 * 60 * 24);
            const cachedIps = Array.isArray(meta.ips) ? meta.ips : [];
            const sameIps = cachedIps.length === sortedIps.length &&
                cachedIps.every((ip, idx) => ip === sortedIps[idx]);
            if (sameIps && ageDays < 300) {
                return {
                    cert: fs_1.default.readFileSync(certPath, 'utf8'),
                    key: fs_1.default.readFileSync(keyPath, 'utf8'),
                    ips: sortedIps,
                    certPath,
                };
            }
        }
    }
    catch {
        // Regenerate on any cache read error
    }
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const selfsigned = require('selfsigned');
    const hostname = os_1.default.hostname();
    const altNames = [
        { type: 2, value: 'localhost' },
        { type: 2, value: hostname },
    ];
    if (!hostname.endsWith('.local')) {
        altNames.push({ type: 2, value: `${hostname}.local` });
    }
    for (const ip of sortedIps) {
        altNames.push({ type: 7, ip });
    }
    const pems = await selfsigned.generate([
        { name: 'commonName', value: localIPs[0] || 'localhost' },
        { name: 'organizationName', value: 'SagraPOS Local Network' },
    ], {
        keySize: 2048,
        days: 365,
        extensions: [
            { name: 'basicConstraints', cA: false },
            { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
            { name: 'extKeyUsage', serverAuth: true },
            { name: 'subjectAltName', altNames },
        ],
    });
    fs_1.default.writeFileSync(certPath, pems.cert, 'utf8');
    fs_1.default.writeFileSync(keyPath, pems.private, 'utf8');
    fs_1.default.writeFileSync(metaPath, JSON.stringify({ createdAt: Date.now(), ips: sortedIps, hostname }, null, 2), 'utf8');
    return {
        cert: pems.cert,
        key: pems.private,
        ips: sortedIps,
        certPath,
    };
}
