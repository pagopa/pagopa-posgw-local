# psp-service mock

Static mock of the terminal list API exposed by `pagopa-posgw-psp-service` to
`pagopa-posgw-ci-service`, built on `json-server@0.17.4`. `POST /pos/terminals`
always returns 200 with the same 3 terminals (see `middleware.js`); the request
is not validated.

Not to be confused with [psp-mock](../psp-mock/README.md), which mocks the
external PSP called by `pagopa-posgw-psp-service`.

```bash
docker compose up --build --detach psp-service-mock
curl -i -X POST http://localhost:3003/pos/terminals -H 'Content-Type: application/json' -d '{}'
```

The port defaults to `3003` (`PSP_SERVICE_MOCK_PORT`); inside the Docker network
use `http://psp-service-mock:3000`, or `http://pagopa-posgw-traefik/psp-service-mock`
through Traefik (as `pagopa-posgw-ci-service` does).
