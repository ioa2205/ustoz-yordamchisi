# Cloudflare R2 Buckets

Phase 11 uses private R2 buckets for user uploads, generated lesson assets, ClassScribe audio, and exports. Public reads should still go through short-lived signed URLs from the backend.

## Buckets

Create one rare-use public bucket and one private bucket per environment:

```bash
ENV=dev
wrangler r2 bucket create "$ENV-public"
wrangler r2 bucket create "$ENV-private"
```

Production uses the same naming pattern:

```bash
ENV=prod
wrangler r2 bucket create "$ENV-public"
wrangler r2 bucket create "$ENV-private"
```

Set backend secrets:

```bash
fly secrets set \
  R2_ACCOUNT_ID="<account-id>" \
  R2_ACCESS_KEY_ID="<access-key-id>" \
  R2_SECRET_ACCESS_KEY="<secret-access-key>" \
  R2_BUCKET_PUBLIC="$ENV-public" \
  R2_BUCKET_PRIVATE="$ENV-private"
```

## Lifecycle

The private bucket should purge soft-deleted files from `_trash/` after 30 days and abort incomplete multipart uploads after 7 days.

```bash
cat > r2-lifecycle.json <<'JSON'
{
  "rules": [
    {
      "id": "delete-trash-after-30-days",
      "enabled": true,
      "conditions": { "prefix": "_trash/" },
      "deleteObjectsTransition": { "condition": { "maxAge": 2592000 } }
    },
    {
      "id": "abort-multipart-after-7-days",
      "enabled": true,
      "abortMultipartUploadsTransition": { "condition": { "maxAge": 604800 } }
    }
  ]
}
JSON

wrangler r2 bucket lifecycle set "$ENV-private" --file r2-lifecycle.json
```

## CORS

Uploads use signed `PUT` URLs and downloads use signed `GET` URLs. Configure permissive CORS on the private bucket so browsers can complete XHR/fetch requests:

```bash
cat > r2-cors.json <<'JSON'
[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
JSON

wrangler r2 bucket cors set "$ENV-private" --file r2-cors.json
```

Retention expectations:

- ClassScribe audio: 90 days.
- Exports: 30 days.
- AI images: indefinite.
- User uploads: indefinite until user delete, then `_trash/` for 30 days.
