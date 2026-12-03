# Node forwarder mock

A lightweight HTTP forwarder for local POS Gateway development and integration
testing. It runs `json-server@0.17.4` with custom middleware and relays a POST
request to the destination supplied in its headers.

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
| `Content-Type`   | Content type, also forwarded upstream when provided  | `application/json`                       |

The URL is assembled from `X-Host-Url`, `X-Host-Port`, and `X-Host-Path`.
The original POST body is JSON-serialized and sent upstream.

The upstream response status, body, and `Content-Type` are relayed to the
caller. Redirects are not followed automatically. The middleware logs the
request headers used for forwarding and the upstream response; forwarding
requests are yellow, successful responses green, and error responses red.

> **Local development only:** the destination is provided by request headers.
> Do not expose this service to untrusted clients or networks.

## Start the mock

Prerequisite: Docker running locally. From the repository root, start the
forwarder and the GPD mock it will forward to:

```sh
NODE_FORWARDER_MOCK_PORT=3003 GPD_MOCK_PORT=3002 \
  docker compose up --build --detach node-forwarder-mock gpd-mock
```

The forwarder is available from the host at `http://localhost:3003`. Other
containers on `pagopa-posgw-net` can reach it at
`http://node-forwarder-mock:3000`.

## Send requests

Forward a POST to the GPD mock:

```sh
curl -i -X POST http://localhost:3003/forward \
  -H 'X-Host-Url: http://gpd-mock' \
  -H 'X-Host-Port: :3000' \
  -H 'X-Host-Path: /organizations/77777777777/debtpositions' \
  -H 'X-Request-Id: forward-test-001' \
  -H 'Content-Type: application/json' \
  -d '{"iupd":"forward-test-001"}'
```

The GPD mock returns `201 Created` for this create-position path, and the
forwarder returns the upstream response to `curl`.

To check that an upstream `404` is also relayed, send a path that the GPD mock
does not handle:

```sh
curl -i -X POST http://localhost:3003/forward \
  -H 'X-Host-Url: http://gpd-mock' \
  -H 'X-Host-Port: :3000' \
  -H 'X-Host-Path: /unknown-path' \
  -H 'Content-Type: application/json' \
  -d '{}'
```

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
