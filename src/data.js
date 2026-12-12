export const SAMPLE_LABS = [
  {
    id: 'lab-cloud-run',
    icon: 'container',
    title: 'Deploy a Containerized Microservice on Cloud Run',
    hook:
      'Your team just shipped orders-api and product wants it live before Friday\'s sale. Build the image, deploy it to Cloud Run, and roll it out to 10% of users first so a bad release never hits everyone.',
    difficulty: 'Intermediate',
    time: '35 min',
    filesBase: 'https://labs.kraftlab.dev/cloud-run',
    vars: [
      { name: 'PROJECT_ID', bornIn: 'Step 1', whereToFind: 'Cloud Console project picker, or: gcloud config get-value project', usedIn: 'Steps 1, 3, 4', ifWrong: 'Errors such as "project not found" or "permission denied" on every gcloud command' },
      { name: 'REGION', bornIn: 'Step 1', whereToFind: 'Choose one yourself; this lab uses us-central1', usedIn: 'Steps 1, 3, 4', ifWrong: 'The service or repository is created in a different region than the image, so deploy cannot find the image' },
      { name: 'IMAGE', bornIn: 'Step 3', whereToFind: 'Artifact Registry > apps > orders-api, or the IMAGES line of the build output in Step 2', usedIn: 'Step 3', ifWrong: 'Deploy fails with "Image not found" or "manifest unknown"' },
    ],
    steps: [
      {
        id: 'cr-1',
        title: 'Prepare your project and enable APIs',
        instructions:
          'Point the `gcloud` CLI at your lab project, then enable the three APIs this lab needs:\n- `run.googleapis.com` to run the service on Cloud Run\n- `cloudbuild.googleapis.com` to build the image\n- `artifactregistry.googleapis.com` to store it\nFinally, create a Docker repository named `apps` in `$REGION`.',
        code:
          'gcloud config set project $PROJECT_ID\ngcloud services enable run.googleapis.com \\\n  cloudbuild.googleapis.com \\\n  artifactregistry.googleapis.com\ngcloud artifacts repositories create apps \\\n  --repository-format=docker --location=$REGION',
        expectedOutput:
          'Updated property [core/project].\nOperation "operations/acf.p2-8841-1c2d" finished successfully.\nCreated repository [apps].',
        thinkQuestion:
          'Cloud Run does not build your code. Which service turns source into an image, and where does that image have to live before Cloud Run can pull it?',
        thinkAnswer:
          'Cloud Build compiles your source into a container image, and Artifact Registry stores that versioned image so Cloud Run can pull and deploy it.',
        checks: [
          'gcloud config get-value project prints my lab project',
          'All three APIs show as ENABLED',
          'The "apps" Artifact Registry repository exists in us-central1',
        ],
        files: [],
      },
      {
        id: 'cr-2',
        title: 'Containerize the service and build the image',
        instructions:
          'Download both files into the service folder, then submit the build from the service root:\n- `Dockerfile` uses a multi-stage build, so the final image only carries production dependencies\n- `cloudbuild.yaml` builds the image and pushes `orders-api:v1` to Artifact Registry',
        code: 'gcloud builds submit --config cloudbuild.yaml \\\n  --substitutions=_TAG=v1 .',
        expectedOutput:
          'DONE\nID: 7c1e2f4a-3b9d-4d0e-9a51-0c8f6e2b7d11\nDURATION: 1M12S\nIMAGES: us-central1-docker.pkg.dev/my-project/apps/orders-api:v1\nSTATUS: SUCCESS',
        thinkQuestion:
          'Look at the two `FROM` lines in the `Dockerfile`. Why would the second stage copy `node_modules` from the first instead of running `npm ci` again?',
        thinkAnswer:
          'Copying the already-installed `node_modules` reuses the first stage\'s work and leaves build-only tooling behind, so the final image stays small and builds stay fast.',
        checks: [
          'Dockerfile and cloudbuild.yaml are in the service root',
          'The build finished with STATUS: SUCCESS',
          'orders-api:v1 appears in Artifact Registry',
        ],
        files: [
          {
            name: 'Dockerfile',
            content:
              '# syntax=docker/dockerfile:1\n# ---- Stage 1: install production dependencies ----\nFROM node:20-slim AS deps\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\n\n# ---- Stage 2: small runtime image ----\nFROM node:20-slim\nENV NODE_ENV=production\nENV PORT=8080\nWORKDIR /app\nCOPY --from=deps /app/node_modules ./node_modules\nCOPY . .\n\n# Cloud Run injects $PORT; the app must listen on 0.0.0.0:$PORT\nEXPOSE 8080\nUSER node\nCMD ["node", "server.js"]\n',
          },
          {
            name: 'cloudbuild.yaml',
            content:
              '# Builds and pushes orders-api to Artifact Registry\nsteps:\n  - name: gcr.io/cloud-builders/docker\n    args:\n      - build\n      - -t\n      - ${_REGION}-docker.pkg.dev/$PROJECT_ID/${_REPO}/orders-api:${_TAG}\n      - .\n  - name: gcr.io/cloud-builders/docker\n    args:\n      - push\n      - ${_REGION}-docker.pkg.dev/$PROJECT_ID/${_REPO}/orders-api:${_TAG}\n\nsubstitutions:\n  _REGION: us-central1\n  _REPO: apps\n  _TAG: v1\n\nimages:\n  - ${_REGION}-docker.pkg.dev/$PROJECT_ID/${_REPO}/orders-api:${_TAG}\n\noptions:\n  logging: CLOUD_LOGGING_ONLY\n',
          },
        ],
      },
      {
        id: 'cr-3',
        title: 'Deploy and canary-split the traffic',
        instructions:
          'Deploy the image as a new revision that gets no traffic, then split traffic:\n- Deploy with `--no-traffic --tag canary` so the revision gets its own test URL\n- Run `traffic-split.sh` to send 10% of requests to the `canary` tag\n- The remaining 90% stays on the stable revision',
        code:
          'IMAGE=$REGION-docker.pkg.dev/$PROJECT_ID/apps/orders-api:v1\ngcloud run deploy orders-api --image $IMAGE \\\n  --region $REGION --no-traffic --tag canary \\\n  --allow-unauthenticated\nbash traffic-split.sh canary 10',
        expectedOutput:
          'Service [orders-api] revision [orders-api-00002-kaf] has been deployed and is serving 0 percent of traffic.\nSending 10% of traffic to tag \'canary\'...\nCurrent split:\nREVISION              TRAFFIC  TAG\norders-api-00001-bez  90%\norders-api-00002-kaf  10%      canary',
        thinkQuestion:
          'If the canary starts throwing 5xx errors at 10%, what is the fastest way to protect the other 90% of users: redeploy, delete, or shift traffic?',
        thinkAnswer:
          'Shift traffic. Routing 100% back to the stable revision is an instant config change, while redeploying or deleting is slower and riskier.',
        checks: [
          'A new revision exists with the "canary" tag',
          'traffic-split.sh printed a 90 / 10 split',
          'The canary URL returns HTTP 200 on /healthz',
        ],
        files: [
          {
            name: 'traffic-split.sh',
            content:
              '#!/usr/bin/env bash\n# Usage: bash traffic-split.sh <revision-tag> [percent]\nset -euo pipefail\n\nSERVICE="${SERVICE:-orders-api}"\nREGION="${REGION:-us-central1}"\nTAG="${1:?usage: traffic-split.sh <revision-tag> [percent]}"\nPERCENT="${2:-10}"\n\nif [ "$PERCENT" -lt 0 ] || [ "$PERCENT" -gt 100 ]; then\n  echo "percent must be between 0 and 100" >&2\n  exit 1\nfi\n\necho "Sending ${PERCENT}% of traffic to tag \'${TAG}\'..."\ngcloud run services update-traffic "$SERVICE" \\\n  --region "$REGION" \\\n  --to-tags "${TAG}=${PERCENT}"\n\necho "Current split:"\ngcloud run services describe "$SERVICE" --region "$REGION" \\\n  --format="table(status.traffic.revisionName, status.traffic.percent, status.traffic.tag)"\n',
          },
        ],
      },
      {
        id: 'cr-4',
        title: 'Verify, promote, and clean up',
        instructions:
          'Watch the error rate on the `canary` revision for a few minutes. If it matches the baseline, promote it with `--to-latest`. Then clean up so nothing keeps billing:\n- Delete the `orders-api` service\n- Delete the `apps` repository',
        code:
          'gcloud run services update-traffic orders-api \\\n  --region $REGION --to-latest\n\n# clean up\ngcloud run services delete orders-api --region $REGION --quiet\ngcloud artifacts repositories delete apps --location $REGION --quiet',
        expectedOutput:
          'Traffic: 100% orders-api-00002-kaf\nDeleted service [orders-api].\nDeleted repository [apps].',
        thinkQuestion:
          'What two numbers would you compare between the canary and the stable revision before deciding to promote?',
        thinkAnswer:
          'Compare the error rate (5xx responses) and the latency (for example p95) of the canary against the stable revision under similar traffic.',
        checks: [
          'Canary error rate matched the stable revision',
          '100% of traffic now points at the new revision',
          'Service and repository are deleted',
        ],
        files: [],
      },
    ],
    quiz: [
      {
        q: 'You send 5% of traffic to a new revision and its 5xx rate is 3% while the stable revision sits at 0.1%. What is the best next action?',
        options: [
          'Wait 24 hours to see whether the error rate settles',
          'Shift traffic back to the stable revision, then investigate the canary logs',
          'Promote the canary to 100% so errors are spread evenly',
          'Delete the whole service and redeploy from scratch',
        ],
        answer: 1,
        explain:
          'Traffic splitting makes rollback an instant routing change. Send users back to the known-good revision first, then debug the canary without user impact.',
      },
      {
        q: 'Your container runs fine locally, but Cloud Run reports "container failed to start and listen on the port defined by PORT". What is the most likely cause?',
        options: [
          'The image is larger than 100 MB',
          'The service account is missing the Owner role',
          'The app listens on a hardcoded port or on localhost instead of 0.0.0.0:$PORT',
          'The region does not support Node.js',
        ],
        answer: 2,
        explain:
          'Cloud Run injects the PORT environment variable and probes it from outside the container, so the process must bind to 0.0.0.0 on that port.',
      },
      {
        q: 'Why does the Dockerfile in this lab use a multi-stage build?',
        options: [
          'To keep build tools out of the final image, giving a smaller image and faster cold starts',
          'Cloud Run refuses single-stage Dockerfiles',
          'To run two containers in the same revision',
          'To avoid needing an Artifact Registry repository',
        ],
        answer: 0,
        explain:
          'Only the runtime stage ships. Smaller images pull faster, which directly improves cold-start latency and shrinks the attack surface.',
      },
    ],
  },
  {
    id: 'lab-latency',
    icon: 'activity',
    title: 'Debug a High-Latency API & Database Bottleneck',
    hook:
      'Checkout p95 jumped from 280 ms to 2.4 s after last week\'s release and support tickets are piling up. Trace the slow requests to the database, fix the query, and prove the fix with numbers.',
    difficulty: 'Advanced',
    time: '45 min',
    filesBase: 'https://labs.kraftlab.dev/latency',
    vars: [
      { name: 'DATABASE_URL', bornIn: 'Step 2', whereToFind: 'Your lab handout, or the Cloud SQL / database connection details page', usedIn: 'Step 2', ifWrong: 'psql reports "connection refused" or "password authentication failed", so the index is never created' },
      { name: 'API_URL', bornIn: 'Step 3', whereToFind: 'The base URL of the API under test (no trailing slash), from your lab handout', usedIn: 'Step 3', ifWrong: 'The load test returns 404s or connection errors and the p95 numbers are meaningless' },
    ],
    steps: [
      {
        id: 'lat-1',
        title: 'Find the slowest route in the logs',
        instructions:
          'Download `sample-logs.json` and rank requests by latency:\n- Keep requests slower than `1000` ms\n- Compare `latency_ms` with `db_ms` to see where the time goes\n- Note which `route` is slowest',
        code:
          "jq -r '.[] | select(.latency_ms > 1000) | [.route, .latency_ms, .db_ms] | @tsv' sample-logs.json \\\n  | sort -k2 -nr | head",
        expectedOutput:
          'GET /orders\t2487\t2431\nGET /orders\t2398\t2340\nGET /orders\t2310\t2254\nGET /orders\t2276\t2219',
        thinkQuestion:
          'If latency_ms is 2,300 and db_ms is 2,250, is the problem in your application code, the network, or the database?',
        thinkAnswer:
          'The database. About 98% of the request time is spent in the query, so tuning application code or the network would barely help.',
        checks: [
          'I listed every request slower than 1 second',
          'I identified the route with the highest latency',
          'I confirmed most of that time is spent in the database',
        ],
        files: [
          {
            name: 'sample-logs.json',
            content:
              '[\n  { "ts": "2026-03-02T10:14:03Z", "route": "GET /orders", "latency_ms": 2310, "db_ms": 2254, "rows_scanned": 4180220, "customer_id": 4821 },\n  { "ts": "2026-03-02T10:14:05Z", "route": "GET /orders", "latency_ms": 2487, "db_ms": 2431, "rows_scanned": 4180220, "customer_id": 1190 },\n  { "ts": "2026-03-02T10:14:06Z", "route": "GET /products", "latency_ms": 94, "db_ms": 41, "rows_scanned": 120, "customer_id": null },\n  { "ts": "2026-03-02T10:14:09Z", "route": "POST /cart", "latency_ms": 143, "db_ms": 62, "rows_scanned": 18, "customer_id": 7710 },\n  { "ts": "2026-03-02T10:14:11Z", "route": "GET /orders", "latency_ms": 2398, "db_ms": 2340, "rows_scanned": 4180220, "customer_id": 3302 },\n  { "ts": "2026-03-02T10:14:14Z", "route": "GET /health", "latency_ms": 4, "db_ms": 0, "rows_scanned": 0, "customer_id": null },\n  { "ts": "2026-03-02T10:14:17Z", "route": "GET /orders", "latency_ms": 2276, "db_ms": 2219, "rows_scanned": 4180220, "customer_id": 905 },\n  { "ts": "2026-03-02T10:14:20Z", "route": "POST /checkout", "latency_ms": 311, "db_ms": 188, "rows_scanned": 54, "customer_id": 4821 }\n]\n',
          },
        ],
      },
      {
        id: 'lat-2',
        title: 'Explain the query and add the missing index',
        instructions:
          'Run `EXPLAIN ANALYZE` on the slow query to confirm a sequential scan, then apply `query-fix.sql`:\n- Build the index with `CREATE INDEX CONCURRENTLY` so writes are not blocked\n- Run `ANALYZE orders` to refresh planner statistics\n- Re-run `EXPLAIN` and look for an `Index Scan`',
        code: 'psql "$DATABASE_URL" -f query-fix.sql',
        expectedOutput:
          'Limit  (cost=0.43..61.20 rows=20) (actual time=0.041..0.088 rows=20 loops=1)\n  ->  Index Scan using idx_orders_customer_created on orders\n        Index Cond: (customer_id = 4821)\nPlanning Time: 0.214 ms\nExecution Time: 0.121 ms\nCREATE INDEX',
        thinkQuestion:
          'The query filters on `customer_id` and sorts by `created_at`. Which column order in a composite index lets Postgres do both without a separate sort?',
        thinkAnswer:
          'Put `customer_id` first (equality filter) and `created_at DESC` second. Postgres can then jump to one customer\'s rows already sorted and stop after the `LIMIT`, with no separate sort.',
        checks: [
          'EXPLAIN showed a Seq Scan on orders before the fix',
          'The new index was created without errors',
          'EXPLAIN now shows an Index Scan using idx_orders_customer_created',
        ],
        files: [
          {
            name: 'query-fix.sql',
            content:
              "-- 1. Reproduce: expect a Seq Scan on ~4M rows\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT id, status, total_cents, created_at\nFROM orders\nWHERE customer_id = 4821\nORDER BY created_at DESC\nLIMIT 20;\n\n-- 2. Fix: composite index matching the filter + sort\n-- CONCURRENTLY avoids locking writes on a busy table\nCREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_customer_created\n  ON orders (customer_id, created_at DESC);\n\n-- 3. Refresh planner statistics\nANALYZE orders;\n\n-- 4. Re-check: expect an Index Scan and a few milliseconds\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT id, status, total_cents, created_at\nFROM orders\nWHERE customer_id = 4821\nORDER BY created_at DESC\nLIMIT 20;\n",
          },
        ],
      },
      {
        id: 'lat-3',
        title: 'Prove the fix under load',
        instructions:
          'One fast request proves nothing. Replay realistic traffic with `hey` and compare p95 latency before and after the index:\n- Use `-z 30s` for a 30 second run\n- Use `-c 25` for 25 concurrent users\n- Compare the `95%` line with your earlier baseline',
        code:
          'hey -z 30s -c 25 "$API_URL/orders?customer_id=4821" | grep -E "95%|Requests/sec"',
        expectedOutput:
          '  95% in 0.0412 secs\n  Requests/sec:\t1184.3012',
        thinkQuestion:
          'Why is p95 a better health signal for users than the average response time?',
        thinkAnswer:
          'Averages hide slow outliers. p95 shows the latency the slowest 5% of users actually experience, which is where incidents like this show up first.',
        checks: [
          'p95 dropped well below the 2.4 s baseline',
          'No increase in error responses during the test',
          'I recorded before and after numbers for the incident report',
        ],
        files: [],
      },
    ],
    quiz: [
      {
        q: 'EXPLAIN shows a Seq Scan over 4M rows of "orders" for a query filtering on customer_id. What is the most effective first fix?',
        options: [
          'Double the database instance size',
          'Add an application-level cache for every request',
          'Create an index on (customer_id, created_at)',
          'Increase the API connection timeout',
        ],
        answer: 2,
        explain:
          'The planner scans everything because no index matches the filter. A composite index lets it jump to one customer\'s rows already sorted by date.',
      },
      {
        q: 'You must add that index to a production table that takes constant writes. Which statement is safest?',
        options: [
          'CREATE INDEX during the lunch rush',
          'CREATE INDEX CONCURRENTLY',
          'DROP TABLE orders and recreate it with the index',
          'ALTER TABLE orders SET UNLOGGED',
        ],
        answer: 1,
        explain:
          'CONCURRENTLY builds the index without taking a lock that blocks inserts and updates. It is slower, but safe for live traffic.',
      },
      {
        q: 'After the fix, one test request returns in 40 ms. How should you confirm the incident is resolved?',
        options: [
          'Close the ticket, since 40 ms is clearly fast',
          'Check only the average latency across the last minute',
          'Compare p95 before and after under the same load test and watch production dashboards',
          'Restart the API so old connections are cleared',
        ],
        answer: 2,
        explain:
          'A single request can be a lucky cache hit. Compare tail latency under equivalent load, then confirm on real production metrics.',
      },
    ],
  },
];
