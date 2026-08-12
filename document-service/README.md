# Reeka Document Service

Deploy this folder as a Docker web service outside the cPanel application.

Required environment variable:

```text
DOCUMENT_SERVICE_TOKEN=<a-long-random-secret>
```

After deployment, add the following to the Reeka cPanel environment:

```text
DOCUMENT_SERVICE_URL=https://your-document-service.example
DOCUMENT_SERVICE_TOKEN=<the-same-secret>
```

The service exposes `GET /health` and authenticated `POST /generate` routes.
