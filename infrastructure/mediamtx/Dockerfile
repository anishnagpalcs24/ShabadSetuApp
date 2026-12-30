FROM bluenviron/mediamtx:1.11.3 AS mediamtx

# Wrap the official scratch binary in minimal Alpine so Docker healthchecks
# and MediaMTX lifecycle hooks (runOnReady / runOnNotReady) can use sh + curl.
FROM alpine:3.21

RUN apk add --no-cache ca-certificates curl

COPY --from=mediamtx /mediamtx /mediamtx
COPY --from=mediamtx /mediamtx.yml /mediamtx.default.yml

ENTRYPOINT ["/mediamtx", "/mediamtx.yml"]
