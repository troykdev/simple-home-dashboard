import {
  createConnection,
  createLongLivedTokenAuth,
  ERR_CANNOT_CONNECT,
  ERR_HASS_HOST_REQUIRED,
  ERR_INVALID_AUTH,
  ERR_INVALID_HTTPS_TO_HTTP,
  type Connection,
} from 'home-assistant-js-websocket'

const ERROR_CODES: Record<number, string> = {
  [ERR_CANNOT_CONNECT]: 'cannot_connect',
  [ERR_INVALID_AUTH]: 'invalid_auth',
  [ERR_HASS_HOST_REQUIRED]: 'cannot_connect',
  [ERR_INVALID_HTTPS_TO_HTTP]: 'invalid_https_to_http',
}

export async function connectToHomeAssistant(hassUrl: string, accessToken: string): Promise<Connection> {
  const auth = createLongLivedTokenAuth(hassUrl, accessToken)
  try {
    return await createConnection({ auth })
  } catch (err) {
    const code = typeof err === 'number' ? ERROR_CODES[err] : undefined
    throw new Error(code ?? 'unknown')
  }
}
