const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  reset: '\x1b[0m',
};

// Constants for simulating a timeout delay
const timeoutDelay = 30000; // 30 seconds

const terminalsRoute = /^\/pos\/terminals$/;

const problem = (status, title, detail) => ({ title, status, detail });

// Ids are 8 characters and descriptions at most 50, as required by the CI spec (pos_ci_layer.json)
const terminals = [
  { id: 'POS00001', description: 'POS Sportello 01 - Principale', status: 'AVAILABLE' },
  { id: 'POS00002', description: 'POS Sportello 02 - Backup', status: 'UNAVAILABLE', statusCode: 'S0002' },
  { id: 'POS00003', description: 'POS Sportello 03', status: 'MAINTENANCE', statusCode: 'S0003' },
];

// A null body means an empty response
const responses = {
  success: { status: 200, body: { terminals } },
  // violates minItems 1, to exercise the caller's handling of an empty list
  'empty-list': { status: 200, body: { terminals: [] } },
  'bad-request': { status: 400, body: problem(400, 'Bad Request', 'Invalid request payload') },
  unauthorized: { status: 401, body: null },
  forbidden: { status: 403, body: problem(403, 'Forbidden', 'You are not allowed to access this resource') },
  'not-found': { status: 404, body: problem(404, 'Not Found', 'No terminals found') },
  'server-error': { status: 500, body: problem(500, 'Internal Server Error', 'There was an error processing the request') },
  'bad-gateway': { status: 502, body: problem(502, 'Bad Gateway', 'Bad Gateway') },
  'service-unavailable': { status: 503, body: problem(503, 'Service Unavailable', 'Service unavailable') },
  'gateway-timeout': { status: 504, body: problem(504, 'Gateway Timeout', 'Gateway timeout') },
};

// Function for well formatted logging with color coding for accepted and rejected requests
function logRequest(req, status, reason) {
  const accepted = status >= 200 && status < 300;
  const color = accepted ? colors.green : colors.red;
  const label = accepted ? 'ACCEPTED' : 'REJECTED';

  // Keep each request in one log entry; escape control characters.
  const safe = (value) => JSON.stringify(String(value));

  console.log(
    `${color}` +
    [
      `[${new Date().toISOString()}] ${label} | HTTP ${status}`,
      `  Request   : ${req.method} ${safe(req.path)}`,
      `  Corr. ID  : ${safe(req.get('x-correlation-id') ?? '(absent)')}`,
      `  Mock mode : ${safe(req.get('X-Mock-Response') ?? '(absent)')}`,
      `  Reason    : ${reason}`,
    ].join('\n') +
    `${colors.reset}\n`
  );
}

module.exports = (req, res, next) => {
  if (!terminalsRoute.test(req.path)) {
    return next();
  }

  console.log(`Mocking intercept for ${req.method} ${req.path}`);

  if (req.method !== 'POST') {
    res.set('Allow', 'POST');
    return res.status(405).json({
      code: 'METHOD_NOT_ALLOWED',
      message: 'Only POST is supported',
    });
  }

  // Get the value of the X-Mock-Response header from the request
  const mockHeaderValue = req.get('X-Mock-Response')?.toLowerCase() ?? 'success';

  if (mockHeaderValue === 'timeout') {
    setTimeout(() => {
      logRequest(req, 500, 'Internal Server Error (Timeout)');
      res.status(500).json(problem(500, 'Internal Server Error', 'There was an error processing the request'));
    }, timeoutDelay);
    return;
  }

  const response = Object.hasOwn(responses, mockHeaderValue) ? responses[mockHeaderValue] : undefined;

  if (response) {
    logRequest(req, response.status, mockHeaderValue);
    return response.body === null
      ? res.status(response.status).end()
      : res.status(response.status).json(response.body);
  }

  logRequest(req, 400, `Unhandled X-Mock-Response: ${mockHeaderValue}`);
  return res.status(400).json({
    code: 'INVALID_MOCK_RESPONSE',
    message: 'Bad request',
  });
};
