FROM node:24-alpine
RUN apk add --no-cache nginx
WORKDIR /app
COPY package.json server.js model.js schedule.json weights.json proxy.mjs nginx.conf smoke.mjs test.js ./
COPY public/ public/
RUN mkdir data && chown node:node data
USER node
ENV PORT=10000
EXPOSE 10000
RUN node proxy.mjs --check
RUN node --test test.js && (node proxy.mjs & pid=$!; \
    trap 'kill "$pid" 2>/dev/null || true' EXIT; \
    for i in 1 2 3 4 5 6 7 8 9 10; do \
      wget -q -O /dev/null http://127.0.0.1:10000/api/health && break; sleep 1; \
    done; node smoke.mjs http://127.0.0.1:10000)
CMD ["node", "proxy.mjs"]
