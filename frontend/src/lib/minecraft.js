const DEFAULT_PORTS = {
  java: 25565,
  bedrock: 19132,
  crossplay: 25565,
  both: 25565,
};

export function getEditionLabel(edition) {
  const value = (edition || 'java').toLowerCase();
  if (value === 'bedrock') return 'Bedrock (MCPE)';
  if (value === 'crossplay' || value === 'both') return 'Java & Bedrock crossplay';
  return 'Java';
}

/**
 * Returns the address players should type into Minecraft, including the port
 * only when it differs from the edition's default port.
 */
export function getServerAddress(server) {
  const ip = (server?.ip_address || '').trim();
  if (!ip) return '';
  if (ip.includes(':')) return ip;

  const edition = (server?.edition || 'java').toLowerCase();
  const defaultPort = DEFAULT_PORTS[edition] ?? DEFAULT_PORTS.java;
  const port = Number(server?.port) || defaultPort;

  return port === defaultPort ? ip : `${ip}:${port}`;
}

export function getGamemodes(server) {
  if (!Array.isArray(server?.gamemodes)) return [];
  return server.gamemodes.filter((mode) => typeof mode === 'string' && mode.trim());
}
