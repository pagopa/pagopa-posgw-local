# Node forwarder mock

A lightweight HTTP forwarder for local POS Gateway development and integration
testing. It runs `json-server@0.17.4` with custom middleware and relays a POST
request to the destination supplied in its headers.

See the [Node Forwarder OpenAPI specification](https://raw.githubusercontent.com/pagopa/pagopa-infra/refs/tags/v1.919.2/src/domains/shared-app/api/node_forwarder_api/v1/_openapi.json.tpl).

## Endpoint

The middleware forwards:

```text
POST /forward
```

Requests to other paths or using other methods continue to `json-server`.

## Forwarding headers

The following headers are used to construct the upstream URL:

| Header           | Purpose                                               | Example                                  |
|------------------|-------------------------------------------------------|------------------------------------------|
| `X-Host-Url`     | Upstream scheme and host                              | `http://gpd-mock`                        |
| `X-Host-Port`    | Optional port suffix                                  | `:3000`                                  |
| `X-Host-Path`    | Upstream request path                                 | `/organizations/77777777777/debtpositions` |
| `X-Request-Id`   | Request ID, also forwarded upstream when provided    | `forward-test-001`                       |


The URL is assembled from `X-Host-Url`, `X-Host-Port`, and `X-Host-Path`.
The original POST body is JSON-serialized and sent upstream.

The upstream response status, body, and `Content-Type` are relayed to the
caller. Redirects are not followed automatically. The middleware logs the
request headers used for forwarding and the upstream response; forwarding
requests are yellow, successful responses green, and error responses red.


## Start the mock

Prerequisite: Docker running locally. From the repository root, start the
forwarder and the GPD mock it will forward to:

```sh
docker compose up --build --detach node-forwarder-mock gpd-mock
```

The forwarder is available from the host at `http://localhost:3003`. Other
containers on `pagopa-posgw-net` can reach it at
`http://node-forwarder-mock:3000`.

It is also available through Traefik at
`http://localhost:8000/node-forwarder-mock/forward`. Traefik strips the
`/node-forwarder-mock` prefix, so the middleware receives `POST /forward`.

## Logs and lifecycle

Follow the forwarding logs:

```sh
docker compose logs --follow node-forwarder-mock
```

Restart the container after editing `middleware.js`:

```sh
docker compose restart node-forwarder-mock
```

Stop the forwarder and its upstream mock when finished:

```sh
docker compose stop node-forwarder-mock gpd-mock
```
