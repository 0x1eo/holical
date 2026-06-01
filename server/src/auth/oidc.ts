import { Issuer, generators, type Client } from 'openid-client';
import { config } from '../config.js';

let cachedClient: Client | null = null;

/**
 * Lazily discover the OIDC provider (Authentik exposes a standard
 * /.well-known/openid-configuration under its issuer URL) and build a client.
 */
export async function getOidcClient(): Promise<Client> {
  if (cachedClient) return cachedClient;
  if (!config.oidc.enabled) {
    throw new Error('OIDC is not configured.');
  }
  const issuer = await Issuer.discover(config.oidc.issuer);
  cachedClient = new issuer.Client({
    client_id: config.oidc.clientId,
    client_secret: config.oidc.clientSecret,
    redirect_uris: [config.oidc.redirectUri],
    response_types: ['code'],
  });
  return cachedClient;
}

export interface OidcHandshake {
  url: string;
  state: string;
  nonce: string;
  codeVerifier: string;
}

export async function buildAuthUrl(): Promise<OidcHandshake> {
  const client = await getOidcClient();
  const codeVerifier = generators.codeVerifier();
  const codeChallenge = generators.codeChallenge(codeVerifier);
  const state = generators.state();
  const nonce = generators.nonce();
  const url = client.authorizationUrl({
    scope: config.oidc.scopes,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
    nonce,
  });
  return { url, state, nonce, codeVerifier };
}

export interface OidcClaims {
  sub: string;
  email?: string;
  name?: string;
}

export async function handleCallback(
  callbackParams: Record<string, string>,
  handshake: { state: string; nonce: string; codeVerifier: string },
): Promise<OidcClaims> {
  const client = await getOidcClient();
  const tokenSet = await client.callback(
    config.oidc.redirectUri,
    callbackParams,
    {
      code_verifier: handshake.codeVerifier,
      state: handshake.state,
      nonce: handshake.nonce,
    },
  );
  const claims = tokenSet.claims();
  return {
    sub: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : undefined,
    name:
      typeof claims.name === 'string'
        ? claims.name
        : typeof claims.preferred_username === 'string'
          ? claims.preferred_username
          : undefined,
  };
}
