export const SAMPLE_LABS = [
  {
    "id": "lab-cloud-run",
    "icon": "container",
    "title": "Deploy a Containerized Microservice on Cloud Run",
    "hook": "Your team just shipped orders-api and product wants it live before Friday's sale. Build the image, deploy it to Cloud Run, and roll it out to 10% of users first so a bad release never hits everyone.",
    "difficulty": "Intermediate",
    "time": "35 min",
    "filesBase": "https://labs.kraftlab.dev/cloud-run",
    "vars": [
      {
        "name": "PROJECT_ID",
        "bornIn": "Step 1",
        "whereToFind": "Cloud Console project picker, or: gcloud config get-value project",
        "usedIn": "Steps 1, 3, 4",
        "ifWrong": "Errors such as \"project not found\" or \"permission denied\" on every gcloud command"
      },
      {
        "name": "REGION",
        "bornIn": "Step 1",
        "whereToFind": "Choose one yourself; this lab uses us-central1",
        "usedIn": "Steps 1, 3, 4",
        "ifWrong": "The service or repository is created in a different region than the image, so deploy cannot find the image"
      },
      {
        "name": "IMAGE",
        "bornIn": "Step 3",
        "whereToFind": "Artifact Registry > apps > orders-api, or the IMAGES line of the build output in Step 2",
        "usedIn": "Step 3",
        "ifWrong": "Deploy fails with \"Image not found\" or \"manifest unknown\""
      }
    ],
    "steps": [
      {
        "id": "cr-1",
        "title": "Prepare your project and enable APIs",
        "instructions": "Point the `gcloud` CLI at your lab project, then enable the three APIs this lab needs:\n- `run.googleapis.com` to run the service on Cloud Run\n- `cloudbuild.googleapis.com` for Cloud Build, which builds the image\n- `artifactregistry.googleapis.com` for Artifact Registry, which stores it\nFinally, create a Docker repository named `apps` in `$REGION`.",
        "code": "gcloud config set project $PROJECT_ID\ngcloud services enable run.googleapis.com \\\n  cloudbuild.googleapis.com \\\n  artifactregistry.googleapis.com\ngcloud artifacts repositories create apps \\\n  --repository-format=docker --location=$REGION",
        "expectedOutput": "Updated property [core/project].\nOperation \"operations/acf.p2-8841-1c2d\" finished successfully.\nCreated repository [apps].",
        "thinkQuestion": "Cloud Run does not build your code. Which service turns source into an image, and where does that image have to live before Cloud Run can pull it?",
        "thinkAnswer": "Cloud Build compiles your source into a container image, and Artifact Registry stores that versioned image so Cloud Run can pull and deploy it.",
        "checks": [
          "gcloud config get-value project prints my lab project",
          "All three APIs show as ENABLED",
          "The \"apps\" Artifact Registry repository exists in us-central1"
        ],
        "files": [],
        "concepts": [
          {
            "term": "Artifact Registry",
            "what": "Google Cloud's managed storage for container images and other build artifacts.",
            "whyHere": "Cloud Run can only deploy an image it can pull, so the image must live here (or another registry) first.",
            "trap": "Creating the repository in a different region than your service adds latency and egress cost."
          },
          {
            "term": "Cloud Build",
            "what": "A managed service that runs your build steps, such as `docker build`, on Google infrastructure.",
            "whyHere": "It turns your source and Dockerfile into the image that Step 2 pushes to the registry.",
            "trap": "Cloud Build runs as its own service account, so a missing role fails the push, not the build."
          }
        ]
      },
      {
        "id": "cr-2",
        "title": "Containerize the service and build the image",
        "instructions": "Download both files into the service folder, then submit the build from the service root:\n- `Dockerfile` uses a multi-stage build, so the final image stays small and cold starts stay fast\n- `cloudbuild.yaml` builds the image and pushes `orders-api:v1` to Artifact Registry",
        "code": "gcloud builds submit --config cloudbuild.yaml \\\n  --substitutions=_TAG=v1 .",
        "expectedOutput": "DONE\nID: 7c1e2f4a-3b9d-4d0e-9a51-0c8f6e2b7d11\nDURATION: 1M12S\nIMAGES: us-central1-docker.pkg.dev/my-project/apps/orders-api:v1\nSTATUS: SUCCESS",
        "thinkQuestion": "Look at the two `FROM` lines in the `Dockerfile`. Why would the second stage copy `node_modules` from the first instead of running `npm ci` again?",
        "thinkAnswer": "Copying the already-installed `node_modules` reuses the first stage's work and leaves build-only tooling behind, so the final image stays small and builds stay fast.",
        "checks": [
          "Dockerfile and cloudbuild.yaml are in the service root",
          "The build finished with STATUS: SUCCESS",
          "orders-api:v1 appears in Artifact Registry"
        ],
        "files": [
          {
            "name": "Dockerfile",
            "content": "# syntax=docker/dockerfile:1\n# ---- Stage 1: install production dependencies ----\nFROM node:20-slim AS deps\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\n\n# ---- Stage 2: small runtime image ----\nFROM node:20-slim\nENV NODE_ENV=production\nENV PORT=8080\nWORKDIR /app\nCOPY --from=deps /app/node_modules ./node_modules\nCOPY . .\n\n# Cloud Run injects $PORT; the app must listen on 0.0.0.0:$PORT\nEXPOSE 8080\nUSER node\nCMD [\"node\", \"server.js\"]\n"
          },
          {
            "name": "cloudbuild.yaml",
            "content": "# Builds and pushes orders-api to Artifact Registry\nsteps:\n  - name: gcr.io/cloud-builders/docker\n    args:\n      - build\n      - -t\n      - ${_REGION}-docker.pkg.dev/$PROJECT_ID/${_REPO}/orders-api:${_TAG}\n      - .\n  - name: gcr.io/cloud-builders/docker\n    args:\n      - push\n      - ${_REGION}-docker.pkg.dev/$PROJECT_ID/${_REPO}/orders-api:${_TAG}\n\nsubstitutions:\n  _REGION: us-central1\n  _REPO: apps\n  _TAG: v1\n\nimages:\n  - ${_REGION}-docker.pkg.dev/$PROJECT_ID/${_REPO}/orders-api:${_TAG}\n\noptions:\n  logging: CLOUD_LOGGING_ONLY\n"
          }
        ],
        "concepts": [
          {
            "term": "multi-stage build",
            "what": "A Dockerfile pattern that builds in one stage and copies only the needed output into a clean final stage.",
            "whyHere": "Dependencies are installed once, and the shipped image leaves build-only tools behind.",
            "trap": "Copying the whole build stage into the final image throws the size savings away."
          },
          {
            "term": "cold starts",
            "what": "The delay when Cloud Run starts a new container instance to serve a request.",
            "whyHere": "A smaller image pulls and starts faster, which shortens the first-request delay.",
            "trap": "Setting minimum instances hides cold starts but costs money while idle."
          }
        ]
      },
      {
        "id": "cr-3",
        "title": "Deploy and canary-split the traffic",
        "instructions": "Deploy the image as a new revision that gets no traffic, then run a canary rollout:\n- Deploy with `--no-traffic --tag canary` so the revision gets its own test URL\n- Run `traffic-split.sh` to send 10% of requests to the `canary` tag\n- The remaining 90% stays on the stable revision",
        "code": "IMAGE=$REGION-docker.pkg.dev/$PROJECT_ID/apps/orders-api:v1\ngcloud run deploy orders-api --image $IMAGE \\\n  --region $REGION --no-traffic --tag canary \\\n  --allow-unauthenticated\nbash traffic-split.sh canary 10",
        "expectedOutput": "Service [orders-api] revision [orders-api-00002-kaf] has been deployed and is serving 0 percent of traffic.\nSending 10% of traffic to tag 'canary'...\nCurrent split:\nREVISION              TRAFFIC  TAG\norders-api-00001-bez  90%\norders-api-00002-kaf  10%      canary",
        "thinkQuestion": "If the canary starts throwing 5xx errors at 10%, what is the fastest way to protect the other 90% of users: redeploy, delete, or shift traffic?",
        "thinkAnswer": "Shift traffic. Routing 100% back to the stable revision is an instant config change, while redeploying or deleting is slower and riskier.",
        "checks": [
          "A new revision exists with the \"canary\" tag",
          "traffic-split.sh printed a 90 / 10 split",
          "The canary URL returns HTTP 200 on /healthz"
        ],
        "files": [
          {
            "name": "traffic-split.sh",
            "content": "#!/usr/bin/env bash\n# Usage: bash traffic-split.sh <revision-tag> [percent]\nset -euo pipefail\n\nSERVICE=\"${SERVICE:-orders-api}\"\nREGION=\"${REGION:-us-central1}\"\nTAG=\"${1:?usage: traffic-split.sh <revision-tag> [percent]}\"\nPERCENT=\"${2:-10}\"\n\nif [ \"$PERCENT\" -lt 0 ] || [ \"$PERCENT\" -gt 100 ]; then\n  echo \"percent must be between 0 and 100\" >&2\n  exit 1\nfi\n\necho \"Sending ${PERCENT}% of traffic to tag '${TAG}'...\"\ngcloud run services update-traffic \"$SERVICE\" \\\n  --region \"$REGION\" \\\n  --to-tags \"${TAG}=${PERCENT}\"\n\necho \"Current split:\"\ngcloud run services describe \"$SERVICE\" --region \"$REGION\" \\\n  --format=\"table(status.traffic.revisionName, status.traffic.percent, status.traffic.tag)\"\n"
          }
        ],
        "concepts": [
          {
            "term": "revision",
            "what": "An immutable snapshot of your service's code and configuration that Cloud Run creates on every deploy.",
            "whyHere": "Keeping old revisions lets you shift traffic back instantly without redeploying.",
            "trap": "Editing a service always creates a new revision, so old settings are not changed in place."
          },
          {
            "term": "canary",
            "what": "A release strategy that sends a small share of real traffic to the new version first.",
            "whyHere": "Sending 10% of requests limits the blast radius if the new revision is faulty.",
            "trap": "A canary only protects you if you actually watch its error rate before promoting it."
          }
        ]
      },
      {
        "id": "cr-4",
        "title": "Verify, promote, and clean up",
        "instructions": "Watch the error rate on the `canary` revision for a few minutes. If it matches the baseline, promote it with `--to-latest`. Then clean up so nothing keeps billing:\n- Delete the `orders-api` service\n- Delete the `apps` repository",
        "code": "gcloud run services update-traffic orders-api \\\n  --region $REGION --to-latest\n\n# clean up\ngcloud run services delete orders-api --region $REGION --quiet\ngcloud artifacts repositories delete apps --location $REGION --quiet",
        "expectedOutput": "Traffic: 100% orders-api-00002-kaf\nDeleted service [orders-api].\nDeleted repository [apps].",
        "thinkQuestion": "What two numbers would you compare between the canary and the stable revision before deciding to promote?",
        "thinkAnswer": "Compare the error rate (5xx responses) and the latency (for example p95) of the canary against the stable revision under similar traffic.",
        "checks": [
          "Canary error rate matched the stable revision",
          "100% of traffic now points at the new revision",
          "Service and repository are deleted"
        ],
        "files": [],
        "concepts": [
          {
            "term": "error rate",
            "what": "The share of requests that fail, usually counted as 5xx responses.",
            "whyHere": "It is the clearest signal that the canary behaves worse than the stable revision.",
            "trap": "Judging by a handful of requests is noisy, so wait for enough traffic."
          },
          {
            "term": "baseline",
            "what": "The normal level of a metric measured on the stable version.",
            "whyHere": "You can only call the canary healthy by comparing it with the stable revision at the same time.",
            "trap": "Comparing against last week's numbers misses changes in traffic mix."
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "You send 5% of traffic to a new revision and its 5xx rate is 3% while the stable revision sits at 0.1%. What is the best next action?",
        "options": [
          "Wait 24 hours to see whether the error rate settles",
          "Shift traffic back to the stable revision, then investigate the canary logs",
          "Promote the canary to 100% so errors are spread evenly",
          "Delete the whole service and redeploy from scratch"
        ],
        "answer": 1,
        "explain": "Traffic splitting makes rollback an instant routing change. Send users back to the known-good revision first, then debug the canary without user impact."
      },
      {
        "q": "Your container runs fine locally, but Cloud Run reports \"container failed to start and listen on the port defined by PORT\". What is the most likely cause?",
        "options": [
          "The image is larger than 100 MB",
          "The service account is missing the Owner role",
          "The app listens on a hardcoded port or on localhost instead of 0.0.0.0:$PORT",
          "The region does not support Node.js"
        ],
        "answer": 2,
        "explain": "Cloud Run injects the PORT environment variable and probes it from outside the container, so the process must bind to 0.0.0.0 on that port."
      },
      {
        "q": "Why does the Dockerfile in this lab use a multi-stage build?",
        "options": [
          "To keep build tools out of the final image, giving a smaller image and faster cold starts",
          "Cloud Run refuses single-stage Dockerfiles",
          "To run two containers in the same revision",
          "To avoid needing an Artifact Registry repository"
        ],
        "answer": 0,
        "explain": "Only the runtime stage ships. Smaller images pull faster, which directly improves cold-start latency and shrinks the attack surface."
      }
    ]
  },
  {
    "id": "lab-latency",
    "icon": "activity",
    "title": "Debug a High-Latency API & Database Bottleneck",
    "hook": "Checkout p95 jumped from 280 ms to 2.4 s after last week's release and support tickets are piling up. Trace the slow requests to the database, fix the query, and prove the fix with numbers.",
    "difficulty": "Advanced",
    "time": "45 min",
    "filesBase": "https://labs.kraftlab.dev/latency",
    "vars": [
      {
        "name": "DATABASE_URL",
        "bornIn": "Step 2",
        "whereToFind": "Your lab handout, or the Cloud SQL / database connection details page",
        "usedIn": "Step 2",
        "ifWrong": "psql reports \"connection refused\" or \"password authentication failed\", so the index is never created"
      },
      {
        "name": "API_URL",
        "bornIn": "Step 3",
        "whereToFind": "The base URL of the API under test (no trailing slash), from your lab handout",
        "usedIn": "Step 3",
        "ifWrong": "The load test returns 404s or connection errors and the p95 numbers are meaningless"
      }
    ],
    "steps": [
      {
        "id": "lat-1",
        "title": "Find the slowest route in the logs",
        "instructions": "Download `sample-logs.json` and look for the slowest requests, the tail latency your users feel:\n- Keep requests slower than `1000` ms\n- Compare `latency_ms` with `db_ms` to see where the time goes\n- Note which `route` is slowest",
        "code": "jq -r '.[] | select(.latency_ms > 1000) | [.route, .latency_ms, .db_ms] | @tsv' sample-logs.json \\\n  | sort -k2 -nr | head",
        "expectedOutput": "GET /orders\t2487\t2431\nGET /orders\t2398\t2340\nGET /orders\t2310\t2254\nGET /orders\t2276\t2219",
        "thinkQuestion": "If latency_ms is 2,300 and db_ms is 2,250, is the problem in your application code, the network, or the database?",
        "thinkAnswer": "The database. About 98% of the request time is spent in the query, so tuning application code or the network would barely help.",
        "checks": [
          "I listed every request slower than 1 second",
          "I identified the route with the highest latency",
          "I confirmed most of that time is spent in the database"
        ],
        "files": [
          {
            "name": "sample-logs.json",
            "content": "[\n  { \"ts\": \"2026-03-02T10:14:03Z\", \"route\": \"GET /orders\", \"latency_ms\": 2310, \"db_ms\": 2254, \"rows_scanned\": 4180220, \"customer_id\": 4821 },\n  { \"ts\": \"2026-03-02T10:14:05Z\", \"route\": \"GET /orders\", \"latency_ms\": 2487, \"db_ms\": 2431, \"rows_scanned\": 4180220, \"customer_id\": 1190 },\n  { \"ts\": \"2026-03-02T10:14:06Z\", \"route\": \"GET /products\", \"latency_ms\": 94, \"db_ms\": 41, \"rows_scanned\": 120, \"customer_id\": null },\n  { \"ts\": \"2026-03-02T10:14:09Z\", \"route\": \"POST /cart\", \"latency_ms\": 143, \"db_ms\": 62, \"rows_scanned\": 18, \"customer_id\": 7710 },\n  { \"ts\": \"2026-03-02T10:14:11Z\", \"route\": \"GET /orders\", \"latency_ms\": 2398, \"db_ms\": 2340, \"rows_scanned\": 4180220, \"customer_id\": 3302 },\n  { \"ts\": \"2026-03-02T10:14:14Z\", \"route\": \"GET /health\", \"latency_ms\": 4, \"db_ms\": 0, \"rows_scanned\": 0, \"customer_id\": null },\n  { \"ts\": \"2026-03-02T10:14:17Z\", \"route\": \"GET /orders\", \"latency_ms\": 2276, \"db_ms\": 2219, \"rows_scanned\": 4180220, \"customer_id\": 905 },\n  { \"ts\": \"2026-03-02T10:14:20Z\", \"route\": \"POST /checkout\", \"latency_ms\": 311, \"db_ms\": 188, \"rows_scanned\": 54, \"customer_id\": 4821 }\n]\n"
          }
        ],
        "concepts": [
          {
            "term": "tail latency",
            "what": "The response time of the slowest few percent of requests, rather than the typical one.",
            "whyHere": "A route can look fine on average while a slice of users waits seconds.",
            "trap": "Averages hide the tail, so always read percentiles."
          }
        ]
      },
      {
        "id": "lat-2",
        "title": "Explain the query and add the missing index",
        "instructions": "Run `EXPLAIN ANALYZE` on the slow query to confirm a Seq Scan (sequential scan), then apply `query-fix.sql`:\n- Build the index concurrently so writes are not blocked (`CREATE INDEX CONCURRENTLY`)\n- Run `ANALYZE orders` to refresh planner statistics\n- Re-run `EXPLAIN` and look for an `Index Scan`",
        "code": "psql \"$DATABASE_URL\" -f query-fix.sql",
        "expectedOutput": "Limit  (cost=0.43..61.20 rows=20) (actual time=0.041..0.088 rows=20 loops=1)\n  ->  Index Scan using idx_orders_customer_created on orders\n        Index Cond: (customer_id = 4821)\nPlanning Time: 0.214 ms\nExecution Time: 0.121 ms\nCREATE INDEX",
        "thinkQuestion": "The query filters on `customer_id` and sorts by `created_at`. Which column order in a composite index lets Postgres do both without a separate sort?",
        "thinkAnswer": "Put `customer_id` first (equality filter) and `created_at DESC` second. Postgres can then jump to one customer's rows already sorted and stop after the `LIMIT`, with no separate sort.",
        "checks": [
          "EXPLAIN showed a Seq Scan on orders before the fix",
          "The new index was created without errors",
          "EXPLAIN now shows an Index Scan using idx_orders_customer_created"
        ],
        "files": [
          {
            "name": "query-fix.sql",
            "content": "-- 1. Reproduce: expect a Seq Scan on ~4M rows\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT id, status, total_cents, created_at\nFROM orders\nWHERE customer_id = 4821\nORDER BY created_at DESC\nLIMIT 20;\n\n-- 2. Fix: composite index matching the filter + sort\n-- CONCURRENTLY avoids locking writes on a busy table\nCREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_customer_created\n  ON orders (customer_id, created_at DESC);\n\n-- 3. Refresh planner statistics\nANALYZE orders;\n\n-- 4. Re-check: expect an Index Scan and a few milliseconds\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT id, status, total_cents, created_at\nFROM orders\nWHERE customer_id = 4821\nORDER BY created_at DESC\nLIMIT 20;\n"
          }
        ],
        "concepts": [
          {
            "term": "Seq Scan",
            "what": "A query plan step that reads every row of the table to find matches.",
            "whyHere": "On millions of orders rows, scanning everything for one customer is the root cause of the delay.",
            "trap": "A Seq Scan on a tiny table is fine, so only worry when row counts are large."
          },
          {
            "term": "CONCURRENTLY",
            "what": "A Postgres option that builds an index without blocking writes to the table.",
            "whyHere": "Checkout keeps inserting orders while the index builds on the live table.",
            "trap": "It is slower and cannot run inside a transaction, and a failed build leaves an invalid index to drop."
          },
          {
            "term": "planner statistics",
            "what": "Table size and value-distribution data Postgres uses to choose a query plan.",
            "whyHere": "After a new index, fresh statistics help the planner actually pick it.",
            "trap": "Stale statistics can make the planner ignore a perfectly good index."
          }
        ]
      },
      {
        "id": "lat-3",
        "title": "Prove the fix under load",
        "instructions": "One fast request proves nothing. Replay realistic traffic with `hey` and compare p95 latency before and after the index:\n- Use `-z 30s` for a 30 second run\n- Use `-c 25` for 25 concurrent users\n- Compare the `95%` line with your earlier baseline",
        "code": "hey -z 30s -c 25 \"$API_URL/orders?customer_id=4821\" | grep -E \"95%|Requests/sec\"",
        "expectedOutput": "  95% in 0.0412 secs\n  Requests/sec:\t1184.3012",
        "thinkQuestion": "Why is p95 a better health signal for users than the average response time?",
        "thinkAnswer": "Averages hide slow outliers. p95 shows the latency the slowest 5% of users actually experience, which is where incidents like this show up first.",
        "checks": [
          "p95 dropped well below the 2.4 s baseline",
          "No increase in error responses during the test",
          "I recorded before and after numbers for the incident report"
        ],
        "files": [],
        "concepts": [
          {
            "term": "p95",
            "what": "The latency that 95% of requests beat, so only the slowest 5% are slower.",
            "whyHere": "It shows what your slow-but-real users experience, which is where this incident hurt.",
            "trap": "Reading p95 from too few requests gives an unreliable number."
          },
          {
            "term": "baseline",
            "what": "The measurement taken before a change, used as the comparison point.",
            "whyHere": "Without the pre-fix numbers you cannot prove the index helped.",
            "trap": "Comparing runs with different load levels makes the result meaningless."
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "EXPLAIN shows a Seq Scan over 4M rows of \"orders\" for a query filtering on customer_id. What is the most effective first fix?",
        "options": [
          "Double the database instance size",
          "Add an application-level cache for every request",
          "Create an index on (customer_id, created_at)",
          "Increase the API connection timeout"
        ],
        "answer": 2,
        "explain": "The planner scans everything because no index matches the filter. A composite index lets it jump to one customer's rows already sorted by date."
      },
      {
        "q": "You must add that index to a production table that takes constant writes. Which statement is safest?",
        "options": [
          "CREATE INDEX during the lunch rush",
          "CREATE INDEX CONCURRENTLY",
          "DROP TABLE orders and recreate it with the index",
          "ALTER TABLE orders SET UNLOGGED"
        ],
        "answer": 1,
        "explain": "CONCURRENTLY builds the index without taking a lock that blocks inserts and updates. It is slower, but safe for live traffic."
      },
      {
        "q": "After the fix, one test request returns in 40 ms. How should you confirm the incident is resolved?",
        "options": [
          "Close the ticket, since 40 ms is clearly fast",
          "Check only the average latency across the last minute",
          "Compare p95 before and after under the same load test and watch production dashboards",
          "Restart the API so old connections are cleared"
        ],
        "answer": 2,
        "explain": "A single request can be a lucky cache hit. Compare tail latency under equivalent load, then confirm on real production metrics."
      }
    ]
  },
  {
    "id": "lab-eventarc",
    "icon": "cloud",
    "title": "Build an Event-Driven Image Pipeline with Eventarc & Cloud Run",
    "hook": "Your photo app stores every upload in Cloud Storage, but thumbnails and tags are generated by a slow nightly script. Build a serverless pipeline that reacts to each upload within seconds, using a private Cloud Run service triggered by Eventarc.",
    "difficulty": "Intermediate",
    "time": "55 min",
    "filesBase": "https://labs.kraftlab.dev/eventarc-pipeline",
    "vars": [
      {
        "name": "PROJECT_ID",
        "bornIn": "Step 1",
        "whereToFind": "Cloud Console project picker, or: gcloud config get-value project",
        "usedIn": "Steps 1-6",
        "ifWrong": "Every gcloud command targets the wrong project, so buckets and services are created in the wrong place"
      },
      {
        "name": "REGION",
        "bornIn": "Step 1",
        "whereToFind": "Choose one yourself; this lab uses us-central1",
        "usedIn": "Steps 1, 3, 4, 5, 6",
        "ifWrong": "The Eventarc trigger is created in a different location than the bucket and fails with a location mismatch"
      },
      {
        "name": "UPLOAD_BUCKET",
        "bornIn": "Step 1",
        "whereToFind": "The input bucket you create in Step 1 (for example my-project-uploads)",
        "usedIn": "Steps 1, 2, 4, 5, 6",
        "ifWrong": "The trigger watches a bucket that does not exist, so uploads never produce events"
      },
      {
        "name": "PROCESSED_BUCKET",
        "bornIn": "Step 1",
        "whereToFind": "The output bucket you create in Step 1 (for example my-project-processed)",
        "usedIn": "Steps 1, 2, 4, 6",
        "ifWrong": "The service cannot write thumbnails, or you accidentally reuse the upload bucket and cause an event loop"
      },
      {
        "name": "SERVICE_ACCOUNT",
        "bornIn": "Step 2",
        "whereToFind": "The email printed by gcloud iam service-accounts create, ending in .iam.gserviceaccount.com",
        "usedIn": "Steps 2, 4, 5",
        "ifWrong": "Deploy or trigger creation fails with \"service account not found\" or deliveries are rejected with 403"
      }
    ],
    "steps": [
      {
        "id": "ev-1",
        "title": "Enable APIs and create the input and output buckets",
        "instructions": "Turn on the services this pipeline uses, then create two Cloud Storage buckets:\n- `$UPLOAD_BUCKET` receives user uploads and will trigger the pipeline\n- `$PROCESSED_BUCKET` stores thumbnails and label files\nBoth buckets use the same `$REGION`, which Eventarc requires for Storage triggers, and keeping input and output apart prevents an event loop.",
        "code": "gcloud services enable run.googleapis.com eventarc.googleapis.com \\\n  storage.googleapis.com artifactregistry.googleapis.com \\\n  cloudbuild.googleapis.com vision.googleapis.com\nexport UPLOAD_BUCKET=$PROJECT_ID-uploads\nexport PROCESSED_BUCKET=$PROJECT_ID-processed\ngcloud storage buckets create gs://$UPLOAD_BUCKET \\\n  --location=$REGION --uniform-bucket-level-access\ngcloud storage buckets create gs://$PROCESSED_BUCKET \\\n  --location=$REGION --uniform-bucket-level-access",
        "expectedOutput": "Operation \"operations/acf.p2-5521-7b1c\" finished successfully.\nCreating gs://my-project-uploads/...\nCreating gs://my-project-processed/...",
        "thinkQuestion": "Why use two separate buckets for input and output instead of writing thumbnails back into the upload bucket?",
        "thinkAnswer": "Writing results into the bucket that triggers the pipeline would fire the trigger again for every thumbnail and create an endless, billable loop. Separate buckets keep the trigger scoped to real uploads only.",
        "checks": [
          "All six APIs show as enabled",
          "Both buckets exist in the same region",
          "I can see both buckets with gcloud storage ls"
        ],
        "files": [],
        "concepts": [
          {
            "term": "Eventarc",
            "what": "A managed Google Cloud service that routes events from sources like Cloud Storage to targets like Cloud Run.",
            "whyHere": "It will notify your service whenever a file lands in the upload bucket.",
            "trap": "Storage triggers must be created in the same location as the bucket."
          },
          {
            "term": "event loop",
            "what": "A situation where a service's own output triggers the same event again, so it runs forever.",
            "whyHere": "Writing thumbnails back to the upload bucket would re-trigger the pipeline on every thumbnail.",
            "trap": "The loop is invisible at first and shows up as a surprising bill."
          }
        ]
      },
      {
        "id": "ev-2",
        "title": "Configure least-privilege IAM and a service account",
        "instructions": "Create a dedicated identity for the processor instead of using the default compute account, then grant least privilege only:\n- `roles/storage.objectViewer` on the upload bucket to read images\n- `roles/storage.objectCreator` on the processed bucket to write results\n- `roles/eventarc.eventReceiver` so Eventarc can deliver events as this account\nAlso let the Cloud Storage service agent publish events with `roles/pubsub.publisher`.",
        "code": "gcloud iam service-accounts create image-processor \\\n  --display-name=\"Image processor\"\nexport SERVICE_ACCOUNT=image-processor@$PROJECT_ID.iam.gserviceaccount.com\ngcloud storage buckets add-iam-policy-binding gs://$UPLOAD_BUCKET \\\n  --member=serviceAccount:$SERVICE_ACCOUNT --role=roles/storage.objectViewer\ngcloud storage buckets add-iam-policy-binding gs://$PROCESSED_BUCKET \\\n  --member=serviceAccount:$SERVICE_ACCOUNT --role=roles/storage.objectCreator\ngcloud projects add-iam-policy-binding $PROJECT_ID \\\n  --member=serviceAccount:$SERVICE_ACCOUNT --role=roles/eventarc.eventReceiver\nGCS_AGENT=$(gcloud storage service-agent --project=$PROJECT_ID)\ngcloud projects add-iam-policy-binding $PROJECT_ID \\\n  --member=serviceAccount:$GCS_AGENT --role=roles/pubsub.publisher",
        "expectedOutput": "Created service account [image-processor].\nUpdated IAM policy for bucket [my-project-uploads].\nUpdated IAM policy for bucket [my-project-processed].\nUpdated IAM policy for project [my-project].",
        "thinkQuestion": "Why grant `roles/storage.objectCreator` on one bucket instead of `roles/storage.admin` on the whole project?",
        "thinkAnswer": "Least privilege limits the blast radius. The service only needs to create objects in one bucket, while project-wide admin would let a compromised service read, overwrite or delete everything.",
        "checks": [
          "The image-processor service account exists",
          "Viewer on uploads and creator on processed are bound",
          "The Cloud Storage service agent can publish to Pub/Sub"
        ],
        "files": [],
        "concepts": [
          {
            "term": "least privilege",
            "what": "Granting an identity only the permissions it needs, on only the resources it needs.",
            "whyHere": "The processor reads one bucket and writes one bucket, so it gets exactly those roles.",
            "trap": "Broad roles like Editor are convenient but turn any bug into a wider incident."
          },
          {
            "term": "service agent",
            "what": "A Google-managed service account that a Google service uses to act in your project.",
            "whyHere": "The Cloud Storage service agent must be able to publish the upload events Eventarc consumes.",
            "trap": "Skipping this binding makes events vanish silently, with no error in your service."
          }
        ]
      },
      {
        "id": "ev-3",
        "title": "Build the thumbnail and Vision processor service",
        "instructions": "Download the three files into an empty folder, then build and push the image:\n- `main.py` receives the event, makes a 256px thumbnail and asks Cloud Vision for labels\n- `requirements.txt` pins the Python dependencies\n- `Dockerfile` packages the app and starts it with `gunicorn` on `$PORT`\nRead the guard comments in `main.py` before you build: they keep the handler idempotent.",
        "code": "gcloud artifacts repositories create pipeline \\\n  --repository-format=docker --location=$REGION\ngcloud builds submit \\\n  --tag $REGION-docker.pkg.dev/$PROJECT_ID/pipeline/image-processor:v1 .",
        "expectedOutput": "DONE\nID: 5d0c8e21-90ab-4f4e-8b0d-3c7a1e6f2a44\nDURATION: 1M48S\nIMAGES: us-central1-docker.pkg.dev/my-project/pipeline/image-processor:v1\nSTATUS: SUCCESS",
        "thinkQuestion": "Why does `main.py` return HTTP 200 for non-image files instead of an error?",
        "thinkAnswer": "A non-2xx response makes Eventarc retry the delivery. A non-image will never succeed, so returning 200 acknowledges the event and avoids pointless retries.",
        "checks": [
          "main.py, requirements.txt and Dockerfile are in one folder",
          "The build finished with STATUS: SUCCESS",
          "image-processor:v1 appears in Artifact Registry"
        ],
        "files": [
          {
            "name": "main.py",
            "content": "\"\"\"Thumbnail + Vision label processor for Eventarc Cloud Storage events.\"\"\"\nimport json\nimport logging\nimport os\nfrom io import BytesIO\n\nfrom flask import Flask, request\nfrom google.cloud import storage, vision\nfrom PIL import Image\n\napp = Flask(__name__)\nlogging.basicConfig(level=logging.INFO, format=\"%(levelname)s: %(message)s\")\n\nUPLOAD_BUCKET = os.environ[\"UPLOAD_BUCKET\"]\nPROCESSED_BUCKET = os.environ[\"PROCESSED_BUCKET\"]\nTHUMB_SIZE = (256, 256)\n\nstorage_client = storage.Client()\nvision_client = vision.ImageAnnotatorClient()\n\n\n@app.get(\"/healthz\")\ndef healthz():\n    return \"ok\", 200\n\n\n@app.post(\"/\")\ndef handle_event():\n    envelope = request.get_json(silent=True) or {}\n    # Eventarc posts the object metadata as the body (binary CloudEvent).\n    # A structured CloudEvent with a \"data\" field is accepted too.\n    data = envelope.get(\"data\", envelope)\n    bucket, name = data.get(\"bucket\"), data.get(\"name\")\n    content_type = data.get(\"contentType\", \"\")\n    event_id = request.headers.get(\"ce-id\", envelope.get(\"id\", \"unknown\"))\n\n    # Guard 1: only react to the upload bucket (prevents output -> trigger loops)\n    if bucket != UPLOAD_BUCKET or not name:\n        logging.warning(\"Ignoring event %s from bucket %s\", event_id, bucket)\n        return \"ignored\", 200\n\n    # Guard 2: a non-image will never succeed, so acknowledge instead of retrying\n    if not content_type.startswith(\"image/\"):\n        logging.info(\"Skipping non-image %s (%s)\", name, content_type)\n        return \"skipped\", 200\n\n    out_bucket = storage_client.bucket(PROCESSED_BUCKET)\n    thumb_blob = out_bucket.blob(f\"thumbnails/{name}\")\n\n    # Idempotency: Eventarc delivers at least once, so duplicates must be harmless\n    if thumb_blob.exists():\n        logging.info(\"Already processed %s (event %s)\", name, event_id)\n        return \"duplicate\", 200\n\n    raw = storage_client.bucket(bucket).blob(name).download_as_bytes()\n\n    image = Image.open(BytesIO(raw))\n    image.thumbnail(THUMB_SIZE)\n    buf = BytesIO()\n    image.convert(\"RGB\").save(buf, format=\"JPEG\", quality=85)\n\n    response = vision_client.label_detection(image=vision.Image(content=raw))\n    labels = [label.description for label in response.label_annotations[:5]]\n\n    # Write labels first and the thumbnail last: the thumbnail marks completion\n    out_bucket.blob(f\"labels/{name}.json\").upload_from_string(\n        json.dumps({\"source\": f\"gs://{bucket}/{name}\", \"labels\": labels}),\n        content_type=\"application/json\",\n    )\n    thumb_blob.upload_from_string(buf.getvalue(), content_type=\"image/jpeg\")\n\n    logging.info(\"SUCCESS: wrote thumbnails/%s and labels/%s.json %s\", name, name, labels)\n    return \"ok\", 200\n"
          },
          {
            "name": "requirements.txt",
            "content": "flask==3.0.3\ngunicorn==22.0.0\npillow==10.4.0\ngoogle-cloud-storage==2.18.2\ngoogle-cloud-vision==3.7.4\n"
          },
          {
            "name": "Dockerfile",
            "content": "FROM python:3.12-slim\n\nENV PYTHONUNBUFFERED=1\nENV PORT=8080\nWORKDIR /app\n\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY main.py .\n\nUSER nobody\n# Cloud Run injects $PORT; one worker with threads keeps memory predictable\nCMD exec gunicorn --bind :$PORT --workers 1 --threads 8 --timeout 0 main:app\n"
          }
        ],
        "concepts": [
          {
            "term": "idempotent",
            "what": "An operation that gives the same result no matter how many times it runs.",
            "whyHere": "Events can arrive twice, so processing the same upload again must not cause harm.",
            "trap": "Random output names or counters break idempotency."
          },
          {
            "term": "Cloud Vision",
            "what": "Google's image analysis API that returns labels, text and objects found in a picture.",
            "whyHere": "The service uses it to tag each uploaded image with descriptive labels.",
            "trap": "The API must be enabled in the project or calls fail with a permission error."
          }
        ]
      },
      {
        "id": "ev-4",
        "title": "Deploy a private Cloud Run receiver",
        "instructions": "Deploy the image as a private service, so only authenticated callers can reach it:\n- `--no-allow-unauthenticated` blocks anonymous requests\n- `--service-account` runs the code as the least-privilege identity from Step 2\n- `--set-env-vars` passes the two bucket names to `main.py`\nThen grant the invoker role to `$SERVICE_ACCOUNT` with `roles/run.invoker`.",
        "code": "gcloud run deploy image-processor \\\n  --image $REGION-docker.pkg.dev/$PROJECT_ID/pipeline/image-processor:v1 \\\n  --region $REGION --no-allow-unauthenticated \\\n  --service-account $SERVICE_ACCOUNT \\\n  --set-env-vars UPLOAD_BUCKET=$UPLOAD_BUCKET,PROCESSED_BUCKET=$PROCESSED_BUCKET \\\n  --memory 512Mi\ngcloud run services add-iam-policy-binding image-processor \\\n  --region $REGION \\\n  --member=serviceAccount:$SERVICE_ACCOUNT --role=roles/run.invoker",
        "expectedOutput": "Service [image-processor] revision [image-processor-00001-kef] has been deployed and is serving 100 percent of traffic.\nService URL: https://image-processor-abc123-uc.a.run.app\nUpdated IAM policy for service [image-processor].",
        "thinkQuestion": "A browser request to the service URL returns `403 Forbidden`. Is the deployment broken?",
        "thinkAnswer": "No, that is exactly what `--no-allow-unauthenticated` is for. Only callers holding `roles/run.invoker`, here the trigger's service account, can invoke the service.",
        "checks": [
          "The service is deployed with --no-allow-unauthenticated",
          "Opening the URL in a browser returns 403",
          "The service account holds roles/run.invoker on the service"
        ],
        "files": [],
        "concepts": [
          {
            "term": "private service",
            "what": "A Cloud Run service that rejects requests that are not authenticated.",
            "whyHere": "Only Eventarc should be able to call the image processor, not the public internet.",
            "trap": "A browser getting 403 here is a sign it works, not that it is broken."
          },
          {
            "term": "invoker role",
            "what": "The IAM role `roles/run.invoker` that allows calling a Cloud Run service.",
            "whyHere": "The trigger's service account needs it on this service or every delivery is refused.",
            "trap": "Granting it to allUsers would make the service public again."
          }
        ]
      },
      {
        "id": "ev-5",
        "title": "Wire up the Eventarc Storage trigger",
        "instructions": "Create an Eventarc trigger that sends every finalized upload to the private service. Download `create-trigger.sh` and run it with your variables exported:\n- The event type is `google.cloud.storage.object.v1.finalized`\n- The bucket filter limits events to `$UPLOAD_BUCKET`\n- The trigger signs deliveries as `$SERVICE_ACCOUNT`",
        "code": "export PROJECT_ID REGION UPLOAD_BUCKET SERVICE_ACCOUNT\nbash create-trigger.sh",
        "expectedOutput": "Creating trigger [image-upload-trigger] in project [my-project], location [us-central1]...done.\nTrigger status:\nNAME                  BUCKET              SERVICE\nimage-upload-trigger  my-project-uploads  image-processor",
        "thinkQuestion": "Why must the trigger's `--service-account` hold `roles/run.invoker` on the Cloud Run service?",
        "thinkAnswer": "Eventarc calls your private service with an identity token minted for that service account. Without `roles/run.invoker`, Cloud Run rejects every delivery with 403.",
        "checks": [
          "The trigger image-upload-trigger is listed",
          "Its bucket filter matches my upload bucket",
          "The trigger location equals the bucket region"
        ],
        "files": [
          {
            "name": "create-trigger.sh",
            "content": "#!/usr/bin/env bash\n# Creates an Eventarc trigger: new object in the upload bucket -> private Cloud Run service.\nset -euo pipefail\n\n: \"${PROJECT_ID:?set PROJECT_ID}\"\n: \"${REGION:?set REGION}\"\n: \"${UPLOAD_BUCKET:?set UPLOAD_BUCKET}\"\n: \"${SERVICE_ACCOUNT:?set SERVICE_ACCOUNT}\"\n\n# Storage triggers must be created in the same location as the bucket.\ngcloud eventarc triggers create image-upload-trigger \\\n  --project=\"$PROJECT_ID\" \\\n  --location=\"$REGION\" \\\n  --destination-run-service=image-processor \\\n  --destination-run-region=\"$REGION\" \\\n  --destination-run-path=\"/\" \\\n  --event-filters=\"type=google.cloud.storage.object.v1.finalized\" \\\n  --event-filters=\"bucket=$UPLOAD_BUCKET\" \\\n  --service-account=\"$SERVICE_ACCOUNT\"\n\necho \"Trigger status:\"\ngcloud eventarc triggers list --location=\"$REGION\" \\\n  --format=\"table(name.basename(), eventFilters[0].value, destination.cloudRun.service)\"\n"
          }
        ],
        "concepts": [
          {
            "term": "Eventarc trigger",
            "what": "A rule that matches events by type and filters and delivers them to a destination.",
            "whyHere": "It connects the upload bucket to your Cloud Run service.",
            "trap": "A trigger in the wrong location never fires, and gives no obvious error."
          },
          {
            "term": "finalized",
            "what": "The Cloud Storage event emitted when an object upload completes successfully.",
            "whyHere": "You want to process an image only once it is fully written.",
            "trap": "Overwriting an object emits another finalized event, so updates re-trigger too."
          }
        ]
      },
      {
        "id": "ev-6",
        "title": "Upload a test image, verify the logs, and clean up",
        "instructions": "Upload a photo and watch the pipeline work end to end:\n- Copy any JPEG to `$UPLOAD_BUCKET` and wait a few seconds\n- List `thumbnails/` in `$PROCESSED_BUCKET` and read the Cloud Run logs\n- Optionally replay `sample-event.json` (set its `bucket` to yours) to see the duplicate guard skip it\nFinish by deleting the trigger, the service and both buckets.",
        "code": "gcloud storage cp ./cat.jpg gs://$UPLOAD_BUCKET/cat.jpg\nsleep 10\ngcloud storage ls gs://$PROCESSED_BUCKET/thumbnails/\ngcloud run services logs read image-processor \\\n  --region $REGION --limit 5\n\n# optional: replay the event (expect a duplicate response)\ncurl -s -X POST $(gcloud run services describe image-processor \\\n  --region $REGION --format='value(status.url)') \\\n  -H \"Authorization: Bearer $(gcloud auth print-identity-token)\" \\\n  -H 'Content-Type: application/json' -d @sample-event.json\n\n# clean up\ngcloud eventarc triggers delete image-upload-trigger \\\n  --location $REGION --quiet\ngcloud run services delete image-processor --region $REGION --quiet\ngcloud storage rm -r gs://$UPLOAD_BUCKET gs://$PROCESSED_BUCKET",
        "expectedOutput": "Copying file://cat.jpg to gs://my-project-uploads/cat.jpg\ngs://my-project-processed/thumbnails/cat.jpg\nINFO: SUCCESS: wrote thumbnails/cat.jpg and labels/cat.jpg.json ['Cat', 'Whiskers', 'Small to medium-sized cats']\nduplicate",
        "thinkQuestion": "The thumbnail exists but the labels file is missing. Where do you look first, and why?",
        "thinkAnswer": "Start with the `image-processor` Cloud Run logs. The handler logs one line per event, and Vision errors such as a disabled API or quota show up there, tied to the event's `ce-id`.",
        "checks": [
          "thumbnails/cat.jpg appears in the processed bucket",
          "The logs show a SUCCESS line for the upload",
          "The trigger, service and buckets are deleted"
        ],
        "files": [
          {
            "name": "sample-event.json",
            "content": "{\n  \"specversion\": \"1.0\",\n  \"type\": \"google.cloud.storage.object.v1.finalized\",\n  \"source\": \"//storage.googleapis.com/projects/_/buckets/my-project-uploads\",\n  \"subject\": \"objects/cat.jpg\",\n  \"id\": \"9035174523185432\",\n  \"time\": \"2026-03-02T10:41:07.318Z\",\n  \"datacontenttype\": \"application/json\",\n  \"data\": {\n    \"bucket\": \"my-project-uploads\",\n    \"name\": \"cat.jpg\",\n    \"contentType\": \"image/jpeg\",\n    \"size\": \"184329\",\n    \"generation\": \"1772448067318213\",\n    \"storageClass\": \"STANDARD\",\n    \"timeCreated\": \"2026-03-02T10:41:07.318Z\"\n  }\n}\n"
          }
        ],
        "concepts": [
          {
            "term": "Cloud Run logs",
            "what": "The request and application log lines Cloud Run sends to Cloud Logging.",
            "whyHere": "Each processed event writes one line, so it is your first stop when something is missing.",
            "trap": "Logs can lag a few seconds, so wait before concluding nothing happened."
          },
          {
            "term": "duplicate guard",
            "what": "A check in the code that skips work already done for the same input.",
            "whyHere": "It makes retried events harmless by skipping files with an existing thumbnail.",
            "trap": "A guard that checks too early can skip work that only half finished."
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "You need to react when an object lands in Cloud Storage and call a private Cloud Run service. Why use an Eventarc trigger instead of wiring Pub/Sub notifications yourself?",
        "options": [
          "Eventarc is the only service that can read Cloud Storage events",
          "Eventarc manages the transport and authenticated delivery to Cloud Run for you, using the standard CloudEvents format",
          "Eventarc runs your image processing code faster than Cloud Run can",
          "Pub/Sub cannot deliver messages to Cloud Run at all"
        ],
        "answer": 1,
        "explain": "Eventarc handles the plumbing: event filtering, delivery with an identity token, retries and CloudEvents formatting. You only supply the destination service."
      },
      {
        "q": "Your Cloud Run service is deployed with `--no-allow-unauthenticated`. Every Eventarc delivery fails with 403 although the service starts fine. What is missing?",
        "options": [
          "`roles/run.invoker` for the trigger's service account on that service",
          "Public access for `allUsers` so Eventarc can reach it",
          "More memory on the Cloud Run revision",
          "A bucket in a different region"
        ],
        "answer": 0,
        "explain": "A private service only accepts callers with `roles/run.invoker`. Granting it to the trigger's service account keeps the service private while allowing deliveries."
      },
      {
        "q": "Eventarc delivers each event at least once. A retry arrives after your handler already wrote the thumbnail. Which design is best?",
        "options": [
          "Turn retries off so duplicates can never happen",
          "Add a random suffix to every output file name",
          "Make the result deterministic and skip or safely overwrite it, so a duplicate is harmless",
          "Raise the concurrency to 1000 so retries finish faster"
        ],
        "answer": 2,
        "explain": "At-least-once delivery means duplicates will happen. A deterministic output name plus an existence check makes the handler idempotent."
      },
      {
        "q": "Your handler starts writing thumbnails into the same bucket that fires the trigger, and invocations explode. What is the right fix?",
        "options": [
          "Raise the maximum number of Cloud Run instances",
          "Delete the trigger after every upload",
          "Make the service public so retries succeed",
          "Write outputs to a separate bucket and ignore events from any bucket other than the upload bucket"
        ],
        "answer": 3,
        "explain": "Each thumbnail write creates a new event, so the pipeline feeds itself. Separate buckets, plus a bucket guard in code, break the loop."
      }
    ]
  },
  {
    "id": "lab-gke-autopilot",
    "icon": "server",
    "title": "Deploy & Autoscale a Multi-Tier App on GKE Autopilot",
    "hook": "Black Friday traffic is coming and your two-tier shop must survive it without anyone babysitting nodes. Stand up a GKE Autopilot cluster, give pods least-privilege Google identities, and let the autoscaler absorb a live load test.",
    "difficulty": "Advanced",
    "time": "65 min",
    "filesBase": "https://labs.kraftlab.dev/gke-autopilot",
    "vars": [
      {
        "name": "PROJECT_ID",
        "bornIn": "Step 1",
        "whereToFind": "Cloud Console project picker, or: gcloud config get-value project",
        "usedIn": "Steps 1-6",
        "ifWrong": "Cluster, secrets and IAM are created in the wrong project"
      },
      {
        "name": "REGION",
        "bornIn": "Step 1",
        "whereToFind": "Choose one yourself; Autopilot clusters are regional, this lab uses us-central1",
        "usedIn": "Steps 1, 6",
        "ifWrong": "get-credentials cannot find the cluster and kubectl keeps pointing at the wrong context"
      },
      {
        "name": "CLUSTER_NAME",
        "bornIn": "Step 1",
        "whereToFind": "Pick a name when you create the cluster (this lab uses shop-cluster)",
        "usedIn": "Steps 1, 6",
        "ifWrong": "get-credentials fails with \"cluster not found\" and teardown deletes nothing"
      },
      {
        "name": "NAMESPACE",
        "bornIn": "Step 2",
        "whereToFind": "Pick a name for the app namespace (this lab uses shop)",
        "usedIn": "Steps 2-6",
        "ifWrong": "The Workload Identity binding names a namespace that does not match, so pods get 403 from Google APIs"
      },
      {
        "name": "KSA_NAME",
        "bornIn": "Step 2",
        "whereToFind": "Pick a name for the Kubernetes service account (this lab uses shop-backend-ksa)",
        "usedIn": "Steps 2, 3, 4",
        "ifWrong": "Pods run as the wrong identity and cannot read the secret"
      }
    ],
    "steps": [
      {
        "id": "gke-1",
        "title": "Provision a GKE Autopilot cluster and fetch credentials",
        "instructions": "Create a regional Autopilot cluster, then point `kubectl` at it:\n- `create-auto` makes a fully managed cluster with no node pools to configure\n- `get-credentials` writes the cluster to your local `kubeconfig`\n- Export the lab variables once so later commands and `envsubst` can reuse them\nCluster creation takes about 8 minutes.",
        "code": "gcloud services enable container.googleapis.com secretmanager.googleapis.com\nexport PROJECT_ID=$(gcloud config get-value project)\nexport REGION=us-central1 CLUSTER_NAME=shop-cluster\nexport NAMESPACE=shop KSA_NAME=shop-backend-ksa\ngcloud container clusters create-auto $CLUSTER_NAME \\\n  --region $REGION --project $PROJECT_ID\ngcloud container clusters get-credentials $CLUSTER_NAME \\\n  --region $REGION --project $PROJECT_ID\nkubectl cluster-info",
        "expectedOutput": "Creating cluster shop-cluster in us-central1... Cluster is being health-checked (Kubernetes Control Plane is healthy)...done.\nkubeconfig entry generated for shop-cluster.\nKubernetes control plane is running at https://34.123.45.67",
        "thinkQuestion": "Autopilot shows few or no nodes right after creation. Does that mean the cluster is broken?",
        "thinkAnswer": "No. Autopilot provisions and bills nodes from your pods' resource requests, so nodes appear as workloads are scheduled. You do not manage them directly.",
        "checks": [
          "gcloud reports the cluster as RUNNING",
          "kubectl cluster-info prints a control plane URL",
          "I exported all lab variables in my shell"
        ],
        "files": [],
        "concepts": [
          {
            "term": "Autopilot",
            "what": "A GKE mode where Google manages nodes, scaling and security, and you pay per pod request.",
            "whyHere": "The shop gets a production-grade cluster without anyone sizing or patching nodes.",
            "trap": "Pods must declare resource requests, since billing and scheduling are based on them."
          },
          {
            "term": "node pools",
            "what": "Groups of identically configured machines that run your pods in a GKE Standard cluster.",
            "whyHere": "Autopilot hides them, so there is nothing to size, upgrade or autoscale yourself.",
            "trap": "Looking for nodes right after creation shows few or none, which is normal."
          }
        ]
      },
      {
        "id": "gke-2",
        "title": "Bind Workload Identity Federation for pod-level IAM",
        "instructions": "Give pods their own Google identity instead of sharing the node's:\n- Create a Google service account `shop-backend` for the backend\n- Allow the Kubernetes service account `$KSA_NAME` in `$NAMESPACE` to impersonate it with `roles/iam.workloadIdentityUser`\n- Autopilot clusters already have Workload Identity turned on, so no cluster flags are needed",
        "code": "export GSA_EMAIL=shop-backend@$PROJECT_ID.iam.gserviceaccount.com\ngcloud iam service-accounts create shop-backend \\\n  --display-name=\"Shop backend\"\ngcloud iam service-accounts add-iam-policy-binding $GSA_EMAIL \\\n  --role roles/iam.workloadIdentityUser \\\n  --member \"serviceAccount:$PROJECT_ID.svc.id.goog[$NAMESPACE/$KSA_NAME]\"",
        "expectedOutput": "Created service account [shop-backend].\nUpdated IAM policy for serviceAccount [shop-backend@my-project.iam.gserviceaccount.com].\nbindings:\n- members:\n  - serviceAccount:my-project.svc.id.goog[shop/shop-backend-ksa]\n  role: roles/iam.workloadIdentityUser",
        "thinkQuestion": "Why bind a Kubernetes service account to a Google service account instead of using the node's service account for every pod?",
        "thinkAnswer": "Node service accounts are shared by every pod on the node, so one compromised pod inherits all of its permissions. Workload Identity gives each workload its own short-lived, least-privilege identity.",
        "checks": [
          "The shop-backend Google service account exists",
          "The binding lists my namespace and KSA name",
          "I understand why no service account keys are used"
        ],
        "files": [],
        "concepts": [
          {
            "term": "Workload Identity",
            "what": "A GKE feature that lets a Kubernetes service account act as a Google service account without keys.",
            "whyHere": "The backend pod can read one secret without any long-lived credential in the cluster.",
            "trap": "The member string must match the namespace and service account name exactly, or access is denied."
          },
          {
            "term": "impersonate",
            "what": "To act with the permissions of another identity, after being allowed to.",
            "whyHere": "The pod's Kubernetes identity borrows the Google service account's access.",
            "trap": "Granting impersonation too widely lets other pods borrow the same access."
          }
        ]
      },
      {
        "id": "gke-3",
        "title": "Store app credentials in Secret Manager and create the namespace",
        "instructions": "Keep the database password in Secret Manager, out of Git and out of Kubernetes manifests:\n- Create the secret `shop-db-password` and grant only `roles/secretmanager.secretAccessor` on that one secret\n- Download `namespace-rbac.yaml`, which defines the namespace, the annotated service account and a read-only RBAC role\n- Render the file with `envsubst` so your variables are filled in",
        "code": "printf 's3cr3t-demo-password' | gcloud secrets create shop-db-password \\\n  --data-file=- --replication-policy=automatic\ngcloud secrets add-iam-policy-binding shop-db-password \\\n  --member serviceAccount:$GSA_EMAIL \\\n  --role roles/secretmanager.secretAccessor\nenvsubst < namespace-rbac.yaml | kubectl apply -f -\nkubectl get serviceaccount $KSA_NAME -n $NAMESPACE",
        "expectedOutput": "Created version [1] of the secret [shop-db-password].\nUpdated IAM policy for secret [shop-db-password].\nnamespace/shop created\nserviceaccount/shop-backend-ksa created\nrole.rbac.authorization.k8s.io/app-config-reader created\nrolebinding.rbac.authorization.k8s.io/app-config-reader-binding created",
        "thinkQuestion": "Why store the database password in Secret Manager rather than in a Kubernetes `Secret` manifest committed with the app?",
        "thinkAnswer": "Kubernetes Secrets are only base64-encoded and end up in Git history. Secret Manager adds encryption, IAM-controlled access, audit logs and versioning, and pods read it through their Workload Identity.",
        "checks": [
          "The secret shop-db-password has version 1",
          "Only the backend service account can access it",
          "The namespace and annotated service account exist"
        ],
        "files": [
          {
            "name": "namespace-rbac.yaml",
            "content": "# Applied with: envsubst < namespace-rbac.yaml | kubectl apply -f -\napiVersion: v1\nkind: Namespace\nmetadata:\n  name: ${NAMESPACE}\n  labels:\n    app.kubernetes.io/part-of: shop\n---\napiVersion: v1\nkind: ServiceAccount\nmetadata:\n  name: ${KSA_NAME}\n  namespace: ${NAMESPACE}\n  annotations:\n    # Links this Kubernetes service account to the Google service account\n    iam.gke.io/gcp-service-account: ${GSA_EMAIL}\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: app-config-reader\n  namespace: ${NAMESPACE}\nrules:\n  - apiGroups: [\"\"]\n    resources: [\"configmaps\"]\n    verbs: [\"get\", \"list\"]\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  name: app-config-reader-binding\n  namespace: ${NAMESPACE}\nsubjects:\n  - kind: ServiceAccount\n    name: ${KSA_NAME}\n    namespace: ${NAMESPACE}\nroleRef:\n  kind: Role\n  name: app-config-reader\n  apiGroup: rbac.authorization.k8s.io\n"
          }
        ],
        "concepts": [
          {
            "term": "Secret Manager",
            "what": "A Google Cloud service that stores secrets with encryption, versioning, IAM and audit logs.",
            "whyHere": "The backend reads its database password here instead of from a manifest.",
            "trap": "Granting access at the project level exposes every secret, so bind per secret."
          },
          {
            "term": "RBAC",
            "what": "Role-based access control: Kubernetes rules about who can do what to which resources.",
            "whyHere": "The role limits what the backend's service account can read inside the namespace.",
            "trap": "RBAC controls Kubernetes API access, not Google Cloud IAM access."
          }
        ]
      },
      {
        "id": "gke-4",
        "title": "Deploy backend and frontend manifests with health probes",
        "instructions": "Deploy both tiers and expose them:\n- `deployment.yaml` defines `backend` and `frontend` with CPU and memory requests, a readinessProbe and a livenessProbe\n- `service.yaml` keeps `backend` internal (ClusterIP) and puts `frontend` behind a `LoadBalancer`\n- Wait for the rollout before you test",
        "code": "envsubst < deployment.yaml | kubectl apply -f -\nenvsubst < service.yaml | kubectl apply -f -\nkubectl rollout status deployment/backend -n $NAMESPACE\nkubectl rollout status deployment/frontend -n $NAMESPACE\nkubectl get pods,svc -n $NAMESPACE",
        "expectedOutput": "deployment.apps/backend created\ndeployment.apps/frontend created\nservice/backend created\nservice/frontend created\ndeployment \"backend\" successfully rolled out\ndeployment \"frontend\" successfully rolled out",
        "thinkQuestion": "A pod shows `Running` but receives no traffic from its Service. Which probe controls that, and why?",
        "thinkAnswer": "The readiness probe. A pod only joins a Service's endpoints while its readiness probe passes, whereas the liveness probe restarts containers that are stuck.",
        "checks": [
          "Both deployments report successfully rolled out",
          "The frontend Service has an external IP",
          "Pods show READY 1/1"
        ],
        "files": [
          {
            "name": "deployment.yaml",
            "content": "# Applied with: envsubst < deployment.yaml | kubectl apply -f -\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: backend\n  namespace: ${NAMESPACE}\n  labels: { app: shop, tier: backend }\nspec:\n  replicas: 2\n  selector:\n    matchLabels: { app: shop, tier: backend }\n  template:\n    metadata:\n      labels: { app: shop, tier: backend }\n    spec:\n      serviceAccountName: ${KSA_NAME}\n      containers:\n        - name: backend\n          image: us-docker.pkg.dev/google-samples/containers/gke/hello-app:1.0\n          ports:\n            - containerPort: 8080\n          resources:\n            requests: { cpu: 250m, memory: 256Mi }\n            limits: { cpu: 500m, memory: 512Mi }\n          readinessProbe:          # gates traffic: pod joins the Service when ready\n            httpGet: { path: /, port: 8080 }\n            initialDelaySeconds: 5\n            periodSeconds: 5\n          livenessProbe:           # restarts the container if it hangs\n            httpGet: { path: /, port: 8080 }\n            initialDelaySeconds: 15\n            periodSeconds: 10\n---\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: frontend\n  namespace: ${NAMESPACE}\n  labels: { app: shop, tier: frontend }\nspec:\n  replicas: 2\n  selector:\n    matchLabels: { app: shop, tier: frontend }\n  template:\n    metadata:\n      labels: { app: shop, tier: frontend }\n    spec:\n      containers:\n        - name: frontend\n          image: nginx:1.27-alpine\n          ports:\n            - containerPort: 80\n          resources:\n            requests: { cpu: 250m, memory: 256Mi }\n            limits: { cpu: 500m, memory: 512Mi }\n          readinessProbe:\n            httpGet: { path: /, port: 80 }\n            initialDelaySeconds: 3\n            periodSeconds: 5\n          livenessProbe:\n            httpGet: { path: /, port: 80 }\n            initialDelaySeconds: 10\n            periodSeconds: 10\n"
          },
          {
            "name": "service.yaml",
            "content": "# Applied with: envsubst < service.yaml | kubectl apply -f -\napiVersion: v1\nkind: Service\nmetadata:\n  name: backend\n  namespace: ${NAMESPACE}\nspec:\n  type: ClusterIP            # internal only: reachable as http://backend\n  selector: { app: shop, tier: backend }\n  ports:\n    - port: 80\n      targetPort: 8080\n---\napiVersion: v1\nkind: Service\nmetadata:\n  name: frontend\n  namespace: ${NAMESPACE}\nspec:\n  type: LoadBalancer         # public entry point\n  selector: { app: shop, tier: frontend }\n  ports:\n    - port: 80\n      targetPort: 80\n"
          }
        ],
        "concepts": [
          {
            "term": "readinessProbe",
            "what": "A health check that decides whether a pod should receive traffic.",
            "whyHere": "New pods join the Service only after they respond, so users never hit a half-started pod.",
            "trap": "A probe that is too strict keeps pods out of rotation forever."
          },
          {
            "term": "livenessProbe",
            "what": "A health check that restarts a container when it stops responding.",
            "whyHere": "It recovers a hung backend automatically without anyone paging.",
            "trap": "A short timeout can kill slow-starting pods in a restart loop."
          },
          {
            "term": "ClusterIP",
            "what": "A Service type that gives an internal-only virtual IP reachable inside the cluster.",
            "whyHere": "The frontend reaches the backend by name, and the internet cannot.",
            "trap": "A ClusterIP Service is not reachable from your laptop without a port-forward."
          }
        ]
      },
      {
        "id": "gke-5",
        "title": "Configure the Horizontal Pod Autoscaler and run a load test",
        "instructions": "Let the frontend scale with demand using a Horizontal Pod Autoscaler (HPA):\n- `hpa.yaml` targets `50%` average CPU of the pod's request, between `2` and `10` replicas\n- `load-gen.sh` runs a temporary `busybox` pod that hammers the frontend from inside the cluster\n- Watch `kubectl get hpa` in one terminal while the test runs in another, then press `Ctrl+C`",
        "code": "envsubst < hpa.yaml | kubectl apply -f -\n# terminal 1: start the load\nbash load-gen.sh 180\n# terminal 2: watch scaling (Ctrl+C to stop)\nkubectl get hpa frontend -n $NAMESPACE -w",
        "expectedOutput": "NAME       REFERENCE             TARGETS    MINPODS   MAXPODS   REPLICAS   AGE\nfrontend   Deployment/frontend   12%/50%    2         10        2          40s\nfrontend   Deployment/frontend   187%/50%   2         10        2          2m\nfrontend   Deployment/frontend   96%/50%    2         10        6          3m",
        "thinkQuestion": "Why run the load generator inside the cluster instead of from your laptop?",
        "thinkAnswer": "In-cluster requests reach the Service directly, free of internet latency and bandwidth limits, so CPU load on the pods is generated quickly and predictably.",
        "checks": [
          "The HPA shows a numeric CPU target, not unknown",
          "Replicas increased above 2 during the test",
          "The load-gen pod was removed afterwards"
        ],
        "files": [
          {
            "name": "hpa.yaml",
            "content": "# Applied with: envsubst < hpa.yaml | kubectl apply -f -\napiVersion: autoscaling/v2\nkind: HorizontalPodAutoscaler\nmetadata:\n  name: frontend\n  namespace: ${NAMESPACE}\nspec:\n  scaleTargetRef:\n    apiVersion: apps/v1\n    kind: Deployment\n    name: frontend\n  minReplicas: 2\n  maxReplicas: 10\n  metrics:\n    - type: Resource\n      resource:\n        name: cpu\n        target:\n          type: Utilization\n          averageUtilization: 50   # percent of the CPU *request*\n  behavior:\n    scaleDown:\n      stabilizationWindowSeconds: 120\n"
          },
          {
            "name": "load-gen.sh",
            "content": "#!/usr/bin/env bash\n# Usage: bash load-gen.sh [seconds]   (default 180)\nset -euo pipefail\n\nNAMESPACE=\"${NAMESPACE:?set NAMESPACE}\"\nDURATION=\"${1:-180}\"\n\necho \"Generating load against http://frontend.${NAMESPACE} for ${DURATION}s...\"\nkubectl run load-gen -n \"$NAMESPACE\" --image=busybox:1.36 \\\n  --restart=Never --rm -i -- /bin/sh -c \\\n  \"end=\\$((\\$(date +%s)+${DURATION})); \\\n   while [ \\$(date +%s) -lt \\$end ]; do wget -q -O- http://frontend >/dev/null; done\"\necho \"Load test finished.\"\n"
          }
        ],
        "concepts": [
          {
            "term": "HPA",
            "what": "The Horizontal Pod Autoscaler, which adds or removes pod replicas based on a metric.",
            "whyHere": "It lets the frontend absorb the load test by scaling from 2 toward 10 pods.",
            "trap": "Without CPU requests on the pods the HPA shows unknown and never scales."
          },
          {
            "term": "average CPU",
            "what": "The mean CPU use across pods, shown as a percentage of each pod's CPU request.",
            "whyHere": "Crossing the 50% target is what triggers new replicas.",
            "trap": "It is measured against requests, not limits or node capacity."
          }
        ]
      },
      {
        "id": "gke-6",
        "title": "Inspect scaling events, test a rollback, and tear down",
        "instructions": "Review what the autoscaler did, then break a release on purpose:\n- Read the SuccessfulRescale events from `kubectl describe hpa`\n- Roll `backend` to a tag that does not exist and watch the rollout stall\n- Recover with `kubectl rollout undo`, then delete everything so nothing keeps billing",
        "code": "kubectl describe hpa frontend -n $NAMESPACE | tail -n 8\nkubectl set image deployment/backend \\\n  backend=us-docker.pkg.dev/google-samples/containers/gke/hello-app:9.9 \\\n  -n $NAMESPACE\nkubectl rollout status deployment/backend -n $NAMESPACE --timeout=60s\nkubectl rollout undo deployment/backend -n $NAMESPACE\n\n# teardown\nkubectl delete namespace $NAMESPACE\ngcloud secrets delete shop-db-password --quiet\ngcloud iam service-accounts delete $GSA_EMAIL --quiet\ngcloud container clusters delete $CLUSTER_NAME --region $REGION --quiet",
        "expectedOutput": "Normal  SuccessfulRescale  2m  horizontal-pod-autoscaler  New size: 6; reason: cpu resource utilization (percentage of request) above target\nWaiting for deployment \"backend\" rollout to finish: 1 out of 2 new replicas have been updated...\nerror: timed out waiting for the condition\ndeployment.apps/backend rolled back",
        "thinkQuestion": "During the bad rollout, why do users still get responses from the backend?",
        "thinkAnswer": "Rolling updates keep the old ready pods serving until new pods pass readiness. The broken pods never become ready, so the Service never routes traffic to them.",
        "checks": [
          "The HPA events show a SuccessfulRescale",
          "The bad rollout stalled without an outage",
          "The cluster, secret and service account are deleted"
        ],
        "files": [],
        "concepts": [
          {
            "term": "SuccessfulRescale",
            "what": "The event Kubernetes records each time the HPA changes the replica count.",
            "whyHere": "It is the evidence that autoscaling reacted to your load test.",
            "trap": "Scale-down happens slowly on purpose, so replicas stay high for a while after the load ends."
          },
          {
            "term": "rollout",
            "what": "The process of gradually replacing old pods with new ones during an update.",
            "whyHere": "The bad image never becomes ready, so the old pods keep serving users while the rollout stalls.",
            "trap": "A stalled rollout does not roll itself back, so you must run rollout undo."
          }
        ]
      }
    ],
    "quiz": [
      {
        "q": "A small team wants to run a web app without managing node pools, patching or capacity planning, and prefers to pay for the resources its pods request. Which GKE mode fits best?",
        "options": [
          "GKE Autopilot",
          "GKE Standard with a manually sized node pool",
          "A Compute Engine managed instance group",
          "GKE Standard with a Spot node pool"
        ],
        "answer": 0,
        "explain": "Autopilot manages nodes for you and bills per pod resource request, which removes node pool and capacity work."
      },
      {
        "q": "Pods of one app must read a single Secret Manager secret. Which approach follows best practice?",
        "options": [
          "Grant secretAccessor to the node service account used by every pod",
          "Download a service account key and mount it as a Kubernetes Secret",
          "Use Workload Identity: bind the pod's Kubernetes service account to a Google service account that can access only that secret",
          "Make the secret readable by all authenticated users"
        ],
        "answer": 2,
        "explain": "Workload Identity gives each workload a scoped, keyless identity. Node accounts are shared and keys can leak."
      },
      {
        "q": "A pod needs 40 seconds to warm its caches. Users get errors during warm-up, and a liveness probe with a short timeout keeps killing the pod. What should you change?",
        "options": [
          "Remove every probe from the Deployment",
          "Add a readiness probe so traffic waits for warm-up, and a startup probe or longer initial delay so liveness does not kill the pod",
          "Set replicas to 100 so some pods are always ready",
          "Poll liveness every second so failures are caught quickly"
        ],
        "answer": 1,
        "explain": "Readiness controls when a pod receives traffic, liveness controls restarts. A startup probe or longer delay protects slow starters."
      },
      {
        "q": "An HPA targeting 50% CPU shows `<unknown>/50%` and never scales. What is the most likely cause?",
        "options": [
          "The namespace is missing a label",
          "Autopilot clusters do not support the HPA",
          "The load generator is too weak to register",
          "The Deployment's containers define no CPU `resources.requests`"
        ],
        "answer": 3,
        "explain": "HPA computes utilization as a percentage of the CPU request. With no request there is nothing to measure against."
      }
    ]
  }
];
