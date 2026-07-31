export type LocalNetworkRequestInit = RequestInit & {
  targetAddressSpace?: 'local';
};

function isPrivateIpv4(hostname: string): boolean {
  const octets = hostname.split('.').map(Number);

  if (
    octets.length !== 4 ||
    octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)
  ) {
    return false;
  }

  const [first, second] = octets;

  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

function isPrivateIpv6(hostname: string): boolean {
  return (
    hostname.includes(':') &&
    (hostname === '::1' ||
      hostname.startsWith('fc') ||
      hostname.startsWith('fd') ||
      hostname.startsWith('fe8') ||
      hostname.startsWith('fe9') ||
      hostname.startsWith('fea') ||
      hostname.startsWith('feb'))
  );
}

export function shouldRequestLocalNetworkAccess(baseUrl: string): boolean {
  try {
    const hostname = new URL(baseUrl).hostname
      .toLowerCase()
      .replace(/^\[/, '')
      .replace(/\]$/, '');

    return (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.ts.net') ||
      isPrivateIpv6(hostname) ||
      isPrivateIpv4(hostname)
    );
  } catch {
    return false;
  }
}

export function localNetworkRequestOptions(
  baseUrl: string,
): Pick<LocalNetworkRequestInit, 'targetAddressSpace'> {
  return shouldRequestLocalNetworkAccess(baseUrl)
    ? { targetAddressSpace: 'local' }
    : {};
}
