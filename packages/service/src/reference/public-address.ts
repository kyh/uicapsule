import { BlockList, isIP } from "node:net";

const blocked = new BlockList();

for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] satisfies [string, number][]) {
  blocked.addSubnet(address, prefix, "ipv4");
}

for (const [address, prefix] of [
  ["::", 96],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] satisfies [string, number][]) {
  blocked.addSubnet(address, prefix, "ipv6");
}

const SIX_TO_FOUR = 0x20_02;

const TEREDO = 0x20_01;

const HEXTET = 0x1_00_00;

const BYTE = 0x1_00;

const hextetsOf = (address: string) => {
  const host = new URL(`http://[${address}]`).hostname.slice(1, -1);
  const [head = "", tail] = host.split("::");
  const left = head === "" ? [] : head.split(":");
  const right = tail === undefined || tail === "" ? [] : tail.split(":");
  const gap = Array.from({ length: 8 - left.length - right.length }, () => "0");

  return [...left, ...gap, ...right].map((hextet) => Number.parseInt(hextet, 16));
};

const ipv4Of = (high: number, low: number) =>
  [Math.trunc(high / BYTE), high % BYTE, Math.trunc(low / BYTE), low % BYTE].join(".");

const embeddedIpv4 = (address: string) => {
  const hextets = hextetsOf(address);
  const [first, second = 0, third = 0, fourth = 0] = hextets;
  const [seventh = 0, eighth = 0] = hextets.slice(6);

  if (first === SIX_TO_FOUR) {
    return [ipv4Of(second, third)];
  }

  if (first === TEREDO && second === 0) {
    return [ipv4Of(third, fourth), ipv4Of(HEXTET - 1 - seventh, HEXTET - 1 - eighth)];
  }

  return [];
};

/**
 * Whether an address is on the public internet: not loopback, private, link-local, reserved or
 * multicast. An IPv6 address that carries an IPv4 one is judged by it too: IPv4-mapped (which
 * `BlockList` checks against the IPv4 subnets itself), 6to4 (`2002::/16`, its gateway) and Teredo
 * (`2001::/32`, its server and its client, stored inverted).
 */
export const isPublicAddress = (address: string) => {
  const family = isIP(address);

  if (family === 4) {
    return !blocked.check(address, "ipv4");
  }

  if (family !== 6 || blocked.check(address, "ipv6")) {
    return false;
  }

  return embeddedIpv4(address).every((ipv4) => !blocked.check(ipv4, "ipv4"));
};

/** Resolves a hostname to every address it has. */
export type Lookup = (hostname: string) => Promise<{ address: string }[]>;

/** The error for a link whose host is not on the public internet. */
export const notPublic = () => new Error("This link doesn't point to a public site");

/** Every address `hostname` resolves to, refused unless there is one and each is public. */
export const publicAddresses = async (hostname: string, lookup: Lookup) => {
  const addresses = await lookup(hostname);

  if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
    throw notPublic();
  }

  return addresses;
};
