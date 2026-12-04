const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  reset: '\x1b[0m',
};

function logForwardEvent(req, event) {
  const hasResponse = event.status !== undefined;
  const accepted = hasResponse && event.status >= 200 && event.status < 300;
  const color = !hasResponse ? colors.yellow : accepted ? colors.green : colors.red;
  const label = !hasResponse ? 'FORWARDING' : accepted ? 'ACCEPTED' : 'REJECTED';
  const safe = (value) => JSON.stringify(String(value ?? '(absent)'));

  const fields = [
    `[${new Date().toISOString()}] ${label}${hasResponse ? ` | HTTP ${event.status}` : ''}`,
    `  Request       : ${req.method} ${safe(req.path)}`,
    `  X-Host-Url    : ${safe(event.uri)}`,
    `  X-Host-Port   : ${safe(event.port)}`,
    `  X-Host-Path   : ${safe(event.path)}`,
    `  X-Request-Id  : ${safe(event.requestId)}`,
    `  Content-Type  : ${safe(event.contentType)}`,
  ];

  if (event.response !== undefined) {
    fields.push(`  Response      : ${safe(event.response)}`);
  }
  if (event.reason) {
    fields.push(`  Reason        : ${safe(event.reason)}`);
  }

  console.log(`${color}${fields.join('\n')}${colors.reset}\n`);
}

module.exports = async function (req, res, next) {
  if (req.path !== '/forward' || req.method !== 'POST') {
    return next();
  }
  
  const uri = req.get('X-Host-Url');
  const port = req.get('X-Host-Port');
  let path = req.get('X-Host-Path');
  // Check if the path start with a slash and add it if missing
  if (!(path && path.startsWith('/'))) {
    path = '/' + path;
  }
  const requestId = req.get('X-Request-Id');
  const contentType = req.get('Content-Type');
  const logFields = { uri, port, path, requestId, contentType };
  logForwardEvent(req, {
    ...logFields,
    reason: 'Forwarding request to upstream service',
  });

  try { 
    // remove all the initial slashes from the URI
    const cleanHost = uri.replace(/^\/+/, '');
    const baseUrl = cleanHost.startsWith('http') ? cleanHost : `http://${cleanHost}`;

    const origin = `${baseUrl}${port ? `:${port}` : ''}`;
    
    const targetUrl = new URL(path || '', origin);
    const headers = {};

    if (requestId) {
      headers['X-Request-Id'] = requestId;
    }
    if (contentType) {
      headers['Content-Type'] = contentType;
    }

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: req.body !== undefined ? JSON.stringify(req.body) : undefined,
      redirect: 'manual',
    });

    const responseBody = Buffer.from(await upstream.arrayBuffer());
    const responseContentType = upstream.headers.get('content-type');

    logForwardEvent(req, {
      ...logFields,
      status: upstream.status,
      contentType: responseContentType,
      response: responseBody.toString('utf8'),
      reason: upstream.statusText,
    });

    res.status(upstream.status);
    if (responseContentType) {
      res.set('content-type', responseContentType);
    }

    return res.send(responseBody);
  } catch (error) {
    logForwardEvent(req, {
      ...logFields,
      status: 502,
      response: JSON.stringify({ error: 'Upstream service unavailable' }),
      reason: error.message,
    });

    return res.status(502).json({ error: 'Upstream service unavailable' });
  }
};
