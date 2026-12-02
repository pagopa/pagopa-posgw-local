# psp-service mock

A lightweight HTTP mock of the terminal list API exposed by
`pagopa-posgw-psp-service` (POS Interface) to `pagopa-posgw-ci-service`,
built on `json-server@0.17.4` with custom middleware. The response is static:
the mock does not validate the request and does not filter terminals.

Not to be confused with [psp-mock](../psp-mock/README.md), which mocks the
external PSP POS layer called by `pagopa-posgw-psp-service`.

## Endpoints

| Method | Path             | Success                         |
|--------|------------------|---------------------------------|
| `POST` | `/pos/terminals` | 200, fixed list of 3 terminals  |

Other methods on this path return `405` with an `Allow: POST` header.

Success body:

```json
{
  "terminals": [
    { "id": "POS00001", "description": "POS Sportello 01 - Principale", "status": "AVAILABLE" },
    { "id": "POS00002", "description": "POS Sportello 02 - Backup", "status": "UNAVAILABLE", "statusCode": "S0002" },
    { "id": "POS00003", "description": "POS Sportello 03", "status": "MAINTENANCE", "statusCode": "S0003" }
  ]
}
```

## Selecting the response

The response is selected by the `X-Mock-Response` header (case-insensitive).
When omitted or `success`, the success response is returned.

| `X-Mock-Response`     | Status                          |
|-----------------------|---------------------------------|
| `success`             | 200, terminal list              |
| `empty-list`          | 200, `{"terminals": []}`        |
| `bad-request`         | 400                             |
| `unauthorized`        | 401 (empty body)                |
| `forbidden`           | 403                             |
| `not-found`           | 404                             |
| `server-error`        | 500                             |
| `bad-gateway`         | 502                             |
| `service-unavailable` | 503                             |
| `gateway-timeout`     | 504                             |
| `timeout`             | 500 after 30 seconds            |

Error bodies follow `ProblemJson` (`title`, `status`, `detail`). Any other
value (including an empty one) returns `400` with code `INVALID_MOCK_RESPONSE`.

`empty-list` breaks the `minItems: 1` constraint of the response on purpose,
to test how the caller handles it.

## Running

```bash
docker compose up --build --detach psp-service-mock
```

The port defaults to `3003`; override it with `PSP_SERVICE_MOCK_PORT`. Inside
the Docker network use `http://psp-service-mock:3000`.

```bash
curl -i -X POST http://localhost:3003/pos/terminals \
  -H 'Content-Type: application/json' \
  -H 'x-correlation-id: 0f3b2a6e-6f0a-4a0e-9b8e-3d0c7f1e2a10' \
  -H 'X-Mock-Response: not-found' \
  -d '{"psp":{"id":"PSP_001","broker":"INT_123","channel":"CANALE_POS"},"creditorInstitution":{"fiscalCode":"80001230456"}}'
```

Through Traefik the mock is reachable at `http://localhost:8000/psp-service-mock/...`.
Traefik sets `X-Mock-Response: success` in `traefik_conf/conf.yaml`; change it with the following command (f.e. to set the not found response)

```bash
yq -i '.http.middlewares."psp-service-mock-headers".headers.customRequestHeaders."X-Mock-Response" = "not-found"' traefik_conf/conf.yaml
```
using https://github.com/mikefarah/yq
