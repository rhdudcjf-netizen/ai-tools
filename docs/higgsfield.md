---
agent:
  instructions: Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.
  endpoint: https://docs.higgsfield.ai/docs/.well-known/search?q={query}
  method: GET
  documentation: https://developers.cloudflare.com/ai-search/how-to/search-for-agents/
---

> ## Documentation Index
> Fetch the complete documentation index at: https://docs.higgsfield.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# API reference

> Reference for Higgsfield image and video generation operations, request status, and cancellation.

The API reference is generated from the public OpenAPI specification. It includes model-specific generation schemas plus the shared status and cancellation operations.

**Base URL:** `https://api.higgsfield.ai`

All endpoints require the [`Authorization` header](https://docs.higgsfield.ai/docs/authentication). Generation submissions also accept an optional [`Idempotency-Key`](https://docs.higgsfield.ai/docs/concepts/idempotency) for safe retries.

Use the generation endpoint available to your account. Use **Get request status** in the sidebar to retrieve state and output for an existing request. Use **Cancel a queued request** to stop work that has not started processing.

For the complete integration flow, start with the [Quickstart](https://docs.higgsfield.ai/docs/quickstart.md) and [Requests and lifecycle](https://docs.higgsfield.ai/docs/concepts/requests.md).


## Related topics

- [Model API Reference](https://docs.higgsfield.ai/docs/models.md)
- [Seedance 2.5 — Reference to video API](https://docs.higgsfield.ai/docs/models/seedance-2-5/reference-to-video.md)
- [Seedance 2.0 — Reference to video API](https://docs.higgsfield.ai/docs/models/seedance-2/reference-to-video.md)
- [Wan 2.6 — Reference to video API](https://docs.higgsfield.ai/docs/models/wan-2-6/reference-to-video.md)
- [Wan 2.7 — Reference to video API](https://docs.higgsfield.ai/docs/models/wan-2-7/reference-to-video.md)


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.
---
agent:
  instructions: Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.
  endpoint: https://docs.higgsfield.ai/docs/.well-known/search?q={query}
  method: GET
  documentation: https://developers.cloudflare.com/ai-search/how-to/search-for-agents/
---

> ## Documentation Index
> Fetch the complete documentation index at: https://docs.higgsfield.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# Requests and lifecycle

> Understand asynchronous generation requests and their terminal states.

Generation is asynchronous. A successful submission creates a request and returns immediately while the work continues in the background.

## Request lifecycle

| Status | Terminal | Meaning |
| - | :-: | - |
| `queued` | No | The request is waiting to start and may still be canceled. |
| `in_progress` | No | Generation has started and can no longer be canceled. |
| `completed` | Yes | Output URLs are available in the response. |
| `failed` | Yes | Generation failed. The response may include an `error`. |
| `nsfw` | Yes | Input or output was rejected by content moderation. |
| `canceled` | Yes | The request was canceled before processing started. |

Store the `request_id` as soon as a request is accepted. It is the stable identifier used by polling, cancellation, webhook deduplication, and support.

> [!TIP]
>
> Send an [`Idempotency-Key`](https://docs.higgsfield.ai/docs/concepts/idempotency) with generation submissions so an ambiguous timeout can be retried without creating a duplicate request.

## Initial response

```json theme={"theme":{"light":"github-light","dark":"github-dark"}}
{
  "status": "queued",
  "request_id": "d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff",
  "status_url": "https://api.higgsfield.ai/requests/d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff/status",
  "cancel_url": "https://api.higgsfield.ai/requests/d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff/cancel",
  "expires_after": 604800
}
```

Use the URLs from the response instead of constructing them manually. `expires_after` is how long, in seconds, the request's data is kept after it finishes. See [Data retention and deletion](https://docs.higgsfield.ai/docs/enterprise/data-retention.md).

## Completed output

The output field depends on the model's output type.

```json Image theme={"theme":{"light":"github-light","dark":"github-dark"}}
{
  "status": "completed",
  "request_id": "d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff",
  "expires_at": "2026-10-31T12:05:12.481Z",
  "images": [
    { "url": "https://cdn.example.com/image-1.jpg" },
    { "url": "https://cdn.example.com/image-2.jpg" }
  ]
}
```

```json Video theme={"theme":{"light":"github-light","dark":"github-dark"}}
{
  "status": "completed",
  "request_id": "d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff",
  "video": {
    "url": "https://cdn.example.com/video.mp4"
  }
}
```

```json Audio theme={"theme":{"light":"github-light","dark":"github-dark"}}
{
  "status": "completed",
  "request_id": "d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff",
  "audio": {
    "url": "https://cdn.example.com/audio.mp3"
  },
  "audios": [
    { "url": "https://cdn.example.com/audio.mp3" }
  ]
}
```

Some video and 3D operations can return additional artifacts such as `zip`, `mov`, `jsx`, `fbx`, or `ply`.

Once a request finishes, its status response includes `expires_at`: the time after which its files are deleted and output URLs stop working.

## Cancel a request

Cancellation is available only while every job in the request remains queued.

```bash theme={"theme":{"light":"github-light","dark":"github-dark"}}
curl --request POST \
  --url "https://api.higgsfield.ai/requests/${REQUEST_ID}/cancel" \
  --header "Authorization: Key ${HF_API_KEY_ID}:${HF_API_KEY_SECRET}"
```

A successful cancellation returns `202 Accepted` with an empty body. If processing has started, the API returns `400 Bad Request`.

## Delete a request

Delete a finished request's files, prompt and parameters immediately:

```bash theme={"theme":{"light":"github-light","dark":"github-dark"}}
curl --request DELETE \
  --url "https://api.higgsfield.ai/requests/${REQUEST_ID}" \
  --header "Authorization: Key ${HF_API_KEY_ID}:${HF_API_KEY_SECRET}"
```

The API returns `200 OK` with `{"request_id": "...", "status": "deleted"}`, also when the request was already deleted. A request that is still `queued` or `in_progress` returns `409 Conflict`. Billing records are kept.

> [!NOTE]
>
> Request data is kept for seven days after the request finishes, or less if you [shorten the retention](https://docs.higgsfield.ai/docs/enterprise/data-retention.md). Copy completed media to your own storage if you need it for longer.


## Related topics

- [Higgsfield API](https://docs.higgsfield.ai/docs/index.md)
- [FAQ](https://docs.higgsfield.ai/docs/help/faq.md)
- [How the API works](https://docs.higgsfield.ai/docs/how-to/introduction.md)
- [API reference](https://docs.higgsfield.ai/docs/api-reference/overview.md)
- [Support](https://docs.higgsfield.ai/docs/help/support.md)


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.
---
agent:
  instructions: Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.
  endpoint: https://docs.higgsfield.ai/docs/.well-known/search?q={query}
  method: GET
  documentation: https://developers.cloudflare.com/ai-search/how-to/search-for-agents/
---

> ## Documentation Index
> Fetch the complete documentation index at: https://docs.higgsfield.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# Client libraries

> Use the official Python and TypeScript SDKs.

Official SDKs handle authentication, submission, polling, cancellation, and file uploads. Use them only in trusted server-side environments.

> [card] [Python](https://github.com/higgsfield-ai/higgsfield-client)
>
> Synchronous and asynchronous APIs for Python 3.8+.

> [card] [Node.js and TypeScript](https://github.com/higgsfield-ai/higgsfield-js)
>
> Typed server-side client with automatic polling and retries.

## Python

### Install

```bash theme={"theme":{"light":"github-light","dark":"github-dark"}}
pip install higgsfield-client
```

### Configure credentials

```bash theme={"theme":{"light":"github-light","dark":"github-dark"}}
export HF_KEY="your-api-key-id:your-api-key-secret"
```

### Submit and wait

```python Synchronous theme={"theme":{"light":"github-light","dark":"github-dark"}}
import higgsfield_client

result = higgsfield_client.subscribe(
    "higgsfield-ai/soul/v2/standard",
    arguments={
        "prompt": "Editorial portrait in soft daylight",
    },
)

print(result["images"][0]["url"])
```

```python Asynchronous theme={"theme":{"light":"github-light","dark":"github-dark"}}
import asyncio

import higgsfield_client


async def main():
    result = await higgsfield_client.subscribe_async(
        "higgsfield-ai/soul/v2/standard",
        arguments={
            "prompt": "Editorial portrait in soft daylight",
        },
    )
    print(result["images"][0]["url"])


asyncio.run(main())
```

Use `submit` or `submit_async` when you need a request controller for explicit polling, status checks, or cancellation. The Python SDK also provides `upload`, `upload_file`, and `upload_image` helpers.

## Node.js and TypeScript

### Install

```bash theme={"theme":{"light":"github-light","dark":"github-dark"}}
npm install @higgsfield/client
```

### Configure credentials

```bash theme={"theme":{"light":"github-light","dark":"github-dark"}}
export HF_CREDENTIALS="your-api-key-id:your-api-key-secret"
```

### Submit and wait

```typescript theme={"theme":{"light":"github-light","dark":"github-dark"}}
import { config, higgsfield } from "@higgsfield/client/v2";

config({
  credentials: process.env.HF_CREDENTIALS,
});

const result = await higgsfield.subscribe(
  "higgsfield-ai/soul/v2/standard",
  {
    input: {
      prompt: "Editorial portrait in soft daylight",
    },
    withPolling: true,
  },
);

if (result.status === "completed") {
  console.log(result.images?.[0]?.url);
}
```

The v2 TypeScript client is server-side only and blocks browser use to prevent credential exposure.

## Choose an integration style

| Requirement | Recommended API |
| - | - |
| Script or prototype | `subscribe` / `subscribe_async` |
| Worker with explicit lifecycle control | `submit` / `submit_async` |
| Existing request ID | `status`, `result`, or `cancel` |
| Production event-driven integration | Submit with a webhook and keep status polling as recovery |

See the [Python SDK repository](https://github.com/higgsfield-ai/higgsfield-client) and [TypeScript SDK repository](https://github.com/higgsfield-ai/higgsfield-js) for the complete client APIs.


## Related topics

- [FAQ](https://docs.higgsfield.ai/docs/help/faq.md)
- [Support](https://docs.higgsfield.ai/docs/help/support.md)
- [Webhooks](https://docs.higgsfield.ai/docs/how-to/webhooks.md)
- [Rate limits](https://docs.higgsfield.ai/docs/concepts/rate-limits.md)
- [Idempotent requests](https://docs.higgsfield.ai/docs/concepts/idempotency.md)


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.
---
agent:
  instructions: Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.
  endpoint: https://docs.higgsfield.ai/docs/.well-known/search?q={query}
  method: GET
  documentation: https://developers.cloudflare.com/ai-search/how-to/search-for-agents/
---

> ## Documentation Index
> Fetch the complete documentation index at: https://docs.higgsfield.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# Higgsfield API

> Generate images and videos through one authenticated, asynchronous API.

Higgsfield provides one integration point for generative media models. Submit a request to a model endpoint, then poll for the result or receive a webhook when processing finishes.

> [card] [Run your first request](https://docs.higgsfield.ai/docs/quickstart.md)
>
> Create credentials and complete a generation from submission to result.

> [card] [Get an API key](https://console.higgsfield.ai)
>
> Create and manage server-side credentials in Higgsfield Console.

## Make a request

Every model uses the same authentication and asynchronous request lifecycle. The JSON body depends on the selected model.

Start with [Genjutsu motion transfer](https://docs.higgsfield.ai/docs/models/genjutsu/motion-transfer.md). Replace the example media URLs with publicly accessible URLs for your own video and reference image. The source video must be at least 4 seconds long.

```bash Genjutsu theme={"theme":{"light":"github-light","dark":"github-dark"}}
curl --request POST \
  --url https://api.higgsfield.ai/higgsfield/genjutsu/motion-transfer/v1.0 \
  --header "Authorization: Key ${HF_API_KEY_ID}:${HF_API_KEY_SECRET}" \
  --header "Content-Type: application/json" \
  --data '{
    "video_url": "https://example.com/input.mp4",
    "image_urls": ["https://example.com/input.jpg"]
  }'
```

```bash SOUL V2 theme={"theme":{"light":"github-light","dark":"github-dark"}}
curl --request POST \
  --url https://api.higgsfield.ai/higgsfield-ai/soul/v2/standard \
  --header "Authorization: Key ${HF_API_KEY_ID}:${HF_API_KEY_SECRET}" \
  --header "Content-Type: application/json" \
  --data '{
    "prompt": "Editorial portrait in soft daylight"
  }'
```

The API immediately returns a request identifier and links for checking or canceling the request.

```json theme={"theme":{"light":"github-light","dark":"github-dark"}}
{
  "status": "queued",
  "request_id": "d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff",
  "status_url": "https://api.higgsfield.ai/requests/d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff/status",
  "cancel_url": "https://api.higgsfield.ai/requests/d7e6c0f3-6699-4f6c-bb45-2ad7fd9158ff/cancel"
}
```

## Choose your path

> [card] [Build a prototype](https://docs.higgsfield.ai/docs/how-to/sdk.md)
>
> Use the Python or TypeScript SDK to submit a request and wait for its result.

> [card] [Ship to production](https://docs.higgsfield.ai/docs/concepts/requests.md)
>
> Learn the request lifecycle, polling, webhooks, errors, and limits.

> [card] [Upload media](https://docs.higgsfield.ai/docs/concepts/file-uploads.md)
>
> Upload input files to Higgsfield storage before generation.

> [!NOTE]
>
> Output files are available for at least seven days. Download completed output to your own storage for long-term retention.


## Related topics

- [Enterprise API](https://docs.higgsfield.ai/docs/enterprise/overview.md)
- [How the API works](https://docs.higgsfield.ai/docs/how-to/introduction.md)
- [Model API Reference](https://docs.higgsfield.ai/docs/models.md)
- [Genjutsu API](https://docs.higgsfield.ai/docs/models/genjutsu.md)
- [API reference](https://docs.higgsfield.ai/docs/api-reference/overview.md)


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.
---
agent:
  instructions: Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.
  endpoint: https://docs.higgsfield.ai/docs/.well-known/search?q={query}
  method: GET
  documentation: https://developers.cloudflare.com/ai-search/how-to/search-for-agents/
---

> ## Documentation Index
> Fetch the complete documentation index at: https://docs.higgsfield.ai/docs/llms.txt
> Use this file to discover all available pages before exploring further.

# Model API Reference

> Choose a Higgsfield image or video model and open its API reference or Playground.

Use the Higgsfield API to generate images and videos with leading foundation models through one asynchronous request lifecycle.

## Choose a model category

▶

Video Generation API
Genjutsu, Seedance, Kling, Wan, Happy Horse, Cinema Studio, MiniMax, LTX, PixVerse, and Grok.

↗

[Open](https://docs.higgsfield.ai/docs/models/video-generation.md)

◇

Image Generation API
SOUL, Soul ID training, Marketing Studio, Ads Studio, Grok, Recraft, Qwen Image, Ideogram, and Z-Image.

↗

[Open](https://docs.higgsfield.ai/docs/models/image-generation.md)

## How the catalog works

The sidebar is organized by output type and model family. Every workflow page includes its request schema, required fields, supported values, examples, and response instructions. Generation endpoints also link to the API Playground.

> [!NOTE]
>
> Endpoint fields vary by model and workflow. Use the exact schema documented on the selected model page.

## Availability

The catalog documents 84 entries: 17 Image and 67 Video. Soul ID is a training workflow. Availability and access can change; check the [API Console](https://console.higgsfield.ai) for your account.


## Related topics

- [API reference](https://docs.higgsfield.ai/docs/api-reference/overview.md)
- [Seedance 2.5 — Reference to video API](https://docs.higgsfield.ai/docs/models/seedance-2-5/reference-to-video.md)
- [Seedance 2.0 — Reference to video API](https://docs.higgsfield.ai/docs/models/seedance-2/reference-to-video.md)
- [Wan 2.6 — Reference to video API](https://docs.higgsfield.ai/docs/models/wan-2-6/reference-to-video.md)
- [Wan 2.7 — Reference to video API](https://docs.higgsfield.ai/docs/models/wan-2-7/reference-to-video.md)


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.
