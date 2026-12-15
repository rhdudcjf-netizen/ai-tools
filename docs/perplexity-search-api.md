---
agent:
  instructions: Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.
  endpoint: https://docs.perplexity.ai/.well-known/search?q={query}
  method: GET
  documentation: https://developers.cloudflare.com/ai-search/how-to/search-for-agents/
---

> ## Documentation Index
> Fetch the complete documentation index at: https://docs.perplexity.ai/llms.txt
> Use this file to discover all available pages before exploring further.

# Perplexity Search API

> Send a query to POST /search and get ranked web results as JSON: title, URL, extracted page text, and dates for each result.

## Overview

The Search API returns ranked web results for your application code to process. Send `POST https://api.perplexity.ai/search` with a `query`, then read the ranked entries from `results[]`. Each result has the page title, the URL, and text extracted from the page that is relevant to your query. Dates are included when they are known. The request has no `model` field, and the response has no generated answer. For a generated answer with citations, use the [Agent API](https://docs.perplexity.ai/docs/agent-api/quickstart.md).

| Need | API |
| - | - |
| Ranked URLs, titles, and page text | Search API |
| Generated answer with citations | [Agent API](https://docs.perplexity.ai/docs/agent-api/quickstart.md) |
| Direct model access with your own prompts and tools | [Orchestrator API](https://docs.perplexity.ai/docs/orchestrator/quickstart.md) |

A complete request has one endpoint, two headers, and a JSON body:

```http theme={null}
POST https://api.perplexity.ai/search
Authorization: Bearer $PERPLEXITY_API_KEY
Content-Type: application/json

{
  "query": "latest battery recycling policy",
  "max_results": 5
}
```

* `query` is the only required field. It accepts one string or an array of up to five strings.
* Do not send `model` or `messages`. The Search API does not use them.
* Do not call `/chat/completions` to get search results.

You can call the endpoint directly or through a library:

| Interface | Call |
| - | - |
| HTTP | `POST https://api.perplexity.ai/search` |
| Perplexity Python library (`perplexityai`) | `client.search.create()` |
| Perplexity TypeScript SDK (`@perplexity-ai/perplexity_ai`) | `client.search.create()` |

Search is billed per successful request, with no token charges. See [Search API pricing](https://docs.perplexity.ai/docs/getting-started/pricing.md#search-api-pricing).

## Authentication

Create an API key in the [API Console](https://console.perplexity.ai/project/keys) and set it as an environment variable. Both libraries read `PERPLEXITY_API_KEY` automatically, and direct HTTP requests send it as `Authorization: Bearer $PERPLEXITY_API_KEY`.

> [tab] macOS/Linux
>
> ```bash theme={null}
> export PERPLEXITY_API_KEY="your_api_key_here"
> ```

> [tab] Windows
>
> ```powershell theme={null}
> setx PERPLEXITY_API_KEY "your_api_key_here"
> ```

Confirm the key is set without printing it:

> [tab] macOS/Linux
>
> ```bash theme={null}
> test -n "$PERPLEXITY_API_KEY" && echo "PERPLEXITY_API_KEY is set" || echo "PERPLEXITY_API_KEY is not set"
> ```

> [tab] Windows
>
> ```powershell theme={null}
> if ($env:PERPLEXITY_API_KEY) { "PERPLEXITY_API_KEY is set" } else { "PERPLEXITY_API_KEY is not set" }
> ```

> [!WARNING]
>
> Do not print the key or any part of it. Commands like `env` or `echo "$PERPLEXITY_API_KEY"` can expose it in terminal output and logs. Do not paste a real key into code, fixtures, or commit messages.

## Installation

```bash Python theme={null}
pip install perplexityai
```

```bash Typescript theme={null}
npm install @perplexity-ai/perplexity_ai
```

## Make a request

Send a `query` and the number of results you want in `max_results` (1 to 20, default 10):

```python Python theme={null}
from perplexity import Perplexity

client = Perplexity()

search = client.search.create(
    query="latest battery recycling policy",
    max_results=5
)

for result in search.results:
    print(f"{result.title}: {result.url}")
```

```typescript Typescript theme={null}
import Perplexity from '@perplexity-ai/perplexity_ai';

const client = new Perplexity();

const search = await client.search.create({
    query: "latest battery recycling policy",
    max_results: 5
});

for (const result of search.results) {
    console.log(`${result.title}: ${result.url}`);
}
```

```bash cURL theme={null}
curl -X POST 'https://api.perplexity.ai/search' \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "latest battery recycling policy",
    "max_results": 5
  }' | jq
```

The response has a `results` array and a request `id`. Snippets are shortened here.

```json theme={null}
{
  "results": [
    {
      "title": "02023R1542-20260813 - EN - EUR-Lex - European Union",
      "url": "https://eur-lex.europa.eu/eli/reg/2023/1542/2026-08-13/eng",
      "snippet": "Regulation (EU) 2023/1542 of the European Parliament and of the Council of 12 July 2023 concerning batteries and waste batteries, amending Directive 2008/98/EC and...",
      "date": "2026-08-13",
      "last_updated": "2026-12-07"
    },
    {
      "title": "Waste Batteries: Commission finds recycling targets remain fit for purpose",
      "url": "https://environment.ec.europa.eu/news/waste-batteries-recycling-targets-remain-fit-purpose-2026-09-11_en",
      "snippet": "Waste batteries recycling targets remain fit for purpose - Environment\n...\n3. Waste Batteries: Commission finds recycling targets remain fit for purpose\n# Waste...",
      "date": "2026-09-11",
      "last_updated": "2026-10-02"
    },
    {
      "title": "Battery Stewardship - CalRecycle Home Page",
      "url": "https://calrecycle.ca.gov/epr/batteries/",
      "snippet": "Battery Stewardship - CalRecycle Home Page\n# Battery Stewardship\nThe Responsible Battery Recycling Act holds the battery industry responsible for the collection...",
      "last_updated": "2026-12-08"
    },
    {
      "title": "Batteries - Environment - European Commission",
      "url": "https://environment.ec.europa.eu/topics/waste-and-recycling/batteries_en",
      "snippet": "Batteries - Environment - European Commission\n# Batteries\n## Overview\nThe EU Framework on Batteries regulates the entire lifecycle of batteries...",
      "date": "2026-06-09",
      "last_updated": "2026-12-08"
    },
    {
      "title": "Bill Text - SB-501 Responsible Battery Recycling Act of 2022: covered batteries.",
      "url": "https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB501",
      "snippet": "Bill Text - SB-501 Responsible Battery Recycling Act of 2022: covered batteries.\n- Bill Information >>\n- Bill Search >>\n...\n# SB-501 Responsible Battery Recycling Act of...",
      "date": "2026-09-21",
      "last_updated": "2026-12-08"
    }
  ],
  "id": "e8c9aa84-73a6-4221-ae07-9dddfa848439"
}
```

## Response fields

| Field | Contents |
| - | - |
| `results` | Ranked results, best match first |
| `results[].title` | Page title |
| `results[].url` | Page URL |
| `results[].snippet` | Text extracted from the page that is relevant to your query. It is not the full page. |
| `results[].date` | Publication date (`YYYY-MM-DD`). Omitted when the publication date is unknown, as in the third result above. |
| `results[].last_updated` | Date the page was last updated (`YYYY-MM-DD`), when known |
| `id` | Request ID |

Every result has `title`, `url`, and `snippet`. The `date` and `last_updated` fields can be absent, so read them with a fallback, for example `result.date or "unknown"` in Python.

The order of `results` is the ranking. The first entry is the best match. The response has no generated answer and no `choices` field.

## Add Search to your application

Call the Search API from server-side code. Each example below adds a `POST /api/search` route to your application. The route reads `PERPLEXITY_API_KEY` from the server environment, sends the query to the Search API, checks for an error before it reads the results, and returns `results[]` to the caller. It returns HTTP 400 when the request has no query, and HTTP 502 when the Search API returns an error or the request to the Search API fails.

The Python example is a Flask application. Install Flask with `pip install flask` and save the example as `app.py`. The TypeScript example is a Next.js route handler. Save it as `app/api/search/route.ts` in a Next.js project.

```python Python theme={null}
from flask import Flask, jsonify, request
from perplexity import APIConnectionError, APIStatusError, Perplexity

app = Flask(__name__)
client = Perplexity()  # Reads PERPLEXITY_API_KEY from the environment.


@app.post("/api/search")
def search_route():
    body = request.get_json(silent=True)
    query = body.get("query") if isinstance(body, dict) else None
    if not isinstance(query, str) or not query.strip():
        return jsonify(error="query is required"), 400

    try:
        search = client.search.create(query=query, max_results=5)
    except APIStatusError as error:
        return jsonify(error=f"Search API returned HTTP {error.status_code}"), 502
    except APIConnectionError:
        return jsonify(error="Search API request failed"), 502

    return jsonify(results=[result.to_dict() for result in search.results])
```

```typescript Typescript theme={null}
type SearchResult = {
    title: string;
    url: string;
    snippet: string;
    date?: string | null;
    last_updated?: string | null;
};

type SearchResponse = {
    id: string;
    results: SearchResult[];
};

export async function POST(request: Request) {
    const apiKey = process.env.PERPLEXITY_API_KEY;
    if (!apiKey) {
        return Response.json({ error: "PERPLEXITY_API_KEY is not set" }, { status: 500 });
    }

    const body = await request.json().catch(() => null);
    const query = body?.query;
    if (typeof query !== "string" || !query.trim()) {
        return Response.json({ error: "query is required" }, { status: 400 });
    }

    let response: Response;
    try {
        response = await fetch("https://api.perplexity.ai/search", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ query, max_results: 5 })
        });
    } catch {
        return Response.json({ error: "Search API request failed" }, { status: 502 });
    }

    if (!response.ok) {
        return Response.json(
            { error: `Search API returned HTTP ${response.status}` },
            { status: 502 }
        );
    }

    const search: SearchResponse = await response.json();
    return Response.json({ results: search.results });
}
```

Start your server, then send a query to the route. For Next.js, run `npx next dev`. The development server listens on port 3000. For Flask, run `python -m flask --app app run` and change the port in the command below to 5000.

```bash theme={null}
curl -X POST 'http://localhost:3000/api/search' \
  -H "Content-Type: application/json" \
  -d '{"query": "latest battery recycling policy"}' | jq
```

The route returns `{"results": [...]}` with the same result objects that the Search API returned.

The route has no authentication. Before you deploy it, add authentication and a rate limit, because each successful request that the route sends is billed to your account.

Keep the API key on the server. Browser code calls your route, not `api.perplexity.ai`. In Next.js, do not add the `NEXT_PUBLIC_` prefix to the variable name: Next.js puts the values of variables with that prefix into the JavaScript that it sends to the browser. See [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables).

## Send several queries

Pass `query` as an array of up to five strings to search several angles of a topic in one request. `max_results` sets the maximum for the combined `results` list, not for each query, so increase it when you send several queries. Then keep the first result for each `url` before you store the results or pass them to a model. The first result is the one with the highest rank.

```python Python theme={null}
from perplexity import Perplexity

client = Perplexity()

search = client.search.create(
    query=[
        "EU battery regulation recycling targets",
        "US battery recycling policy",
        "battery recycling policy in Japan"
    ],
    max_results=10
)

seen_urls = set()
unique_results = []
for result in search.results:
    if result.url not in seen_urls:
        seen_urls.add(result.url)
        unique_results.append(result)

for result in unique_results:
    print(f"{result.title}: {result.url}")
```

```typescript Typescript theme={null}
import Perplexity from '@perplexity-ai/perplexity_ai';

const client = new Perplexity();

const search = await client.search.create({
    query: [
        "EU battery regulation recycling targets",
        "US battery recycling policy",
        "battery recycling policy in Japan"
    ],
    max_results: 10
});

const seenUrls = new Set<string>();
const uniqueResults = search.results.filter((result) => {
    if (seenUrls.has(result.url)) {
        return false;
    }
    seenUrls.add(result.url);
    return true;
});

for (const result of uniqueResults) {
    console.log(`${result.title}: ${result.url}`);
}
```

```bash cURL theme={null}
curl -X POST 'https://api.perplexity.ai/search' \
  -H "Authorization: Bearer $PERPLEXITY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": [
      "EU battery regulation recycling targets",
      "US battery recycling policy",
      "battery recycling policy in Japan"
    ],
    "max_results": 10
  }' | jq
```

A request with more than five queries returns HTTP `400`. For billing and rate limits on requests with several queries, see [Several queries in one request](https://docs.perplexity.ai/docs/search/overview.md#several-queries-in-one-request).

## Common mistakes

| Mistake | Fix |
| - | - |
| You call `/chat/completions` with a `sonar` model to get search results. | Call `POST https://api.perplexity.ai/search`. |
| You send `model` and `messages`. | Send `query` and Search controls such as `max_results`. A request with no `query` returns HTTP `400` with the message `query validation: query is required`. |
| You read `choices[0].message`. | Read `results[]`. A Search response has no `choices` field. |
| You expect generated text in the response. | Return the result objects to your code. For a generated answer with citations, use the [Agent API](https://docs.perplexity.ai/docs/agent-api/quickstart.md). |
| You call the Search API from browser code. | Call it from a server route so that the API key stays on the server. See [Add Search to your application](#add-search-to-your-application). |
| You expect `max_results` results for each query. | `max_results` sets the maximum for the combined list. Increase it when you send several queries. |
| You pass results from several queries through unchanged. | Keep the first result for each `url`. See [Send several queries](#send-several-queries). |

## Next Steps

> [card] [How Search Works](https://docs.perplexity.ai/docs/search/overview.md)
>
> Search types, request controls, limits, errors, and billing for requests with several queries.

> [card] [Filters](https://docs.perplexity.ai/docs/search/filters/date-time-filters.md)
>
> Restrict results by date, language, and domain.

> [card] [Use Search in Your Agent](https://docs.perplexity.ai/docs/search/agent-sdks/openai.md)
>
> Call Search as a tool from the OpenAI, Anthropic, or Gemini SDK.

> [card] [API Reference](https://docs.perplexity.ai/api-reference/search-post.md)
>
> Every request parameter, the response schema, and error responses.
