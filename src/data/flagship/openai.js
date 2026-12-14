// Rewrites of OpenAI and Pinecone snippets written for the pre-1.0 openai SDK
// (openai.ChatCompletion, removed in openai 1.0) and pinecone.init (removed in
// pinecone 3). The OpenAI snippets use the Responses API, which the current SDK
// documents as its primary interface. They call paid APIs, so they have no
// on-page example; each was run against a local mock of the OpenAI and Pinecone
// HTTP APIs with the versions listed in its prerequisites (openai 3.68,
// pinecone 11.0), not against the live services.
const updatedAt = '2026-12-14T00:00:00.000Z';

export const flagshipOpenai = {
  'python-openai-gpt-4-api-with-function-calling': {
    title: 'OpenAI Function Calling with the Responses API',
    description: 'Let the model call a Python function, run it, and send the result back for the final answer',
    code: `import json

from openai import OpenAI

client = OpenAI()  # reads OPENAI_API_KEY from the environment
MODEL = "gpt-6-luna"

tools = [
    {
        "type": "function",
        "name": "get_weather",
        "description": "Get the current weather for a city",
        "parameters": {
            "type": "object",
            "properties": {
                "city": {"type": "string", "description": "City name, e.g. Paris"},
                "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
            },
            "required": ["city", "unit"],  # strict mode: list every property
            "additionalProperties": False,
        },
        "strict": True,  # the arguments always match the schema
    }
]


def get_weather(city: str, unit: str) -> dict:
    # Call a real weather service here.
    return {"city": city, "temperature": 18, "unit": unit, "conditions": "fog"}


available = {"get_weather": get_weather}
input_items = [{"role": "user", "content": "What's the weather in San Francisco, in celsius?"}]

response = client.responses.create(model=MODEL, input=input_items, tools=tools)
calls = [item for item in response.output if item.type == "function_call"]

if calls:
    # Send back everything the model produced, plus one output per call.
    input_items += response.output
    for call in calls:
        result = available[call.name](**json.loads(call.arguments))
        input_items.append(
            {"type": "function_call_output", "call_id": call.call_id, "output": json.dumps(result)}
        )
    response = client.responses.create(model=MODEL, input=input_items, tools=tools)

print(response.output_text)`,
    explanation: `A function tool is a name, a description and a JSON Schema for the arguments. The model does not run anything itself: when it decides the tool is needed, response.output contains a function_call item with the function name and the arguments as a JSON string. Your code runs the function and returns the result as a function_call_output item with the same call_id.

The second request sends the original user message, everything in the first response.output and the function outputs, so the model sees the whole exchange and writes the answer, read from response.output_text. If the model answers without calling a tool, calls is empty and the first response is printed as is.

With "strict": True the API generates arguments that match the schema, so json.loads and the ** call do not need to deal with missing or extra keys. openai.ChatCompletion was removed in openai 1.0; in Chat Completions the old functions= and function_call= parameters are deprecated in favour of tools=.`,
    prerequisites: ['openai Python SDK with the Responses API; checked with 3.68', 'Python 3.10+', 'OPENAI_API_KEY environment variable'],
    gotchas: [
      'A Responses API function tool is flat: {"type": "function", "name": ..., "parameters": ...}. Chat Completions nests the same fields under "function", so tool definitions copied from Chat Completions code do not fit.',
      'Strict mode needs every property listed in "required" and "additionalProperties": False. For an optional argument, keep it in "required" and allow null, for example "type": ["string", "null"].',
      'The model can return several function_call items in one response. Run each one and send one function_call_output per call_id.',
      'call.arguments is a JSON string, not a dict. Treat the parsed values like user input before acting on them, for example before writing to a database.',
      'Append the whole response.output rather than only the function_call items. That also passes back any reasoning items the model produced, so the second request sees the full turn.',
    ],
    tags: ['openai', 'function-calling', 'tools', 'responses-api'],
    updatedAt,
  },

  'python-openai-embeddings-for-semantic-search': {
    title: 'OpenAI Embeddings for Semantic Search',
    description: 'Embed documents and a query with text-embedding-3-small and rank the documents by cosine similarity',
    code: `import numpy as np
from openai import OpenAI

client = OpenAI()  # reads OPENAI_API_KEY from the environment

documents = [
    "PySpark is a distributed computing framework for big data",
    "SQL is used to query relational databases",
    "Python is a general-purpose programming language",
]


def embed(texts: list[str]) -> np.ndarray:
    # One request embeds the whole list (up to 2048 inputs).
    response = client.embeddings.create(model="text-embedding-3-small", input=texts)
    return np.array([item.embedding for item in response.data])


doc_vectors = embed(documents)  # shape (3, 1536); store these, don't recompute per query
query_vector = embed(["distributed processing of big data"])[0]

# Cosine similarity: 1.0 means same direction, higher means more similar.
scores = doc_vectors @ query_vector / (
    np.linalg.norm(doc_vectors, axis=1) * np.linalg.norm(query_vector)
)
for i in np.argsort(-scores):
    print(f"{scores[i]:.3f}  {documents[i]}")`,
    explanation: `An embedding is a list of floats (1536 of them for text-embedding-3-small) that places texts with similar meaning close together. embeddings.create accepts a list of strings, so all documents are embedded in one request, and response.data holds one embedding per input.

The query is embedded with the same model and compared with every document vector using cosine similarity, computed for all documents at once with NumPy. The highest score is the closest match. Scores are only meaningful relative to each other, so rank by them rather than relying on a fixed threshold.

Embed the documents once and keep the vectors. Beyond a few thousand documents, store them in a vector database (see the Pinecone and Chroma snippets) instead of searching a NumPy array.`,
    prerequisites: ['openai Python SDK; checked with 3.68', 'numpy; checked with 2.5', 'Python 3.10+', 'OPENAI_API_KEY environment variable'],
    gotchas: [
      'Vectors from different models (for example text-embedding-ada-002 from older code and text-embedding-3-small) cannot be compared. Re-embed every document when you switch models.',
      'An input cannot be an empty string and must fit the 8192-token limit. One request takes at most 2048 inputs and 300,000 tokens in total; split larger batches.',
      'When encoding_format is not set, the SDK requests base64 and decodes it for you; item.embedding is still a list of floats.',
      'dimensions= (text-embedding-3 models only) returns shorter vectors that take less storage. Use the same value for documents and queries.',
    ],
    tags: ['openai', 'embeddings', 'semantic-search', 'numpy'],
    updatedAt,
  },

  'python-openai-chat-with-system-prompts': {
    title: 'OpenAI System Prompts and Multi-Turn Conversations',
    description: 'Set a system prompt with instructions and continue the conversation with previous_response_id',
    code: `from openai import OpenAI

client = OpenAI()  # reads OPENAI_API_KEY from the environment

INSTRUCTIONS = (
    "You are a senior data engineer. Give concise, technical answers "
    "and include code only when it helps."
)

first = client.responses.create(
    model="gpt-6-luna",
    instructions=INSTRUCTIONS,  # the system prompt
    input="How do I speed up a slow PySpark join?",
)
print(first.output_text)

# Follow-up turn: previous_response_id makes the API reuse the earlier messages.
second = client.responses.create(
    model="gpt-6-luna",
    instructions=INSTRUCTIONS,  # not carried over from the previous response: send it again
    previous_response_id=first.id,
    input="Show me a code example.",
)
print(second.output_text)`,
    explanation: `In the Responses API the system prompt goes in instructions and the user message in input. response.output_text is the text the model wrote.

For the next turn, pass previous_response_id=first.id and only the new message. Responses are stored by default (store defaults to true), so the API adds the earlier user and assistant messages itself. The instructions of the previous response are not carried over, which is why INSTRUCTIONS is sent with every call; it also means the system prompt can change between turns.

To keep the history yourself instead, for example with store=False, send input as a list of {"role": ..., "content": ...} messages and append each assistant reply (role "assistant") before the next user message.`,
    prerequisites: ['openai Python SDK with the Responses API; checked with 3.68', 'Python 3.10+', 'OPENAI_API_KEY environment variable'],
    gotchas: [
      'instructions are not inherited through previous_response_id. Send them with every request.',
      'Stored responses are kept for at least 30 days by default. With store=False nothing is kept, so chain turns by resending the message list yourself.',
      'The earlier turns still count as input tokens on every request, so long conversations get slower and more expensive. Start a new conversation or summarise once it grows.',
      'max_output_tokens includes reasoning tokens, so a small limit can leave little or no visible text.',
    ],
    tags: ['openai', 'system-prompt', 'conversation', 'responses-api'],
    updatedAt,
  },

  'python-openai-streaming-responses': {
    title: 'Streaming OpenAI Responses',
    description: 'Print the answer piece by piece as it is generated and handle the end-of-stream events',
    code: `from openai import OpenAI

client = OpenAI()  # reads OPENAI_API_KEY from the environment

parts = []
# \`with\` closes the HTTP connection even if the loop stops early.
with client.responses.create(
    model="gpt-6-luna",
    input="Explain what a data pipeline is in three short paragraphs.",
    stream=True,
) as stream:
    for event in stream:
        if event.type == "response.output_text.delta":
            print(event.delta, end="", flush=True)
            parts.append(event.delta)
        elif event.type == "response.completed":
            print(f"\\n\\n[done: {event.response.usage.output_tokens} output tokens]")
        elif event.type == "response.incomplete":
            print(f"\\n\\n[cut off: {event.response.incomplete_details.reason}]")
        elif event.type == "response.failed":
            raise RuntimeError(event.response.error.message)
        elif event.type == "error":
            raise RuntimeError(event.message)

full_text = "".join(parts)  # the whole answer, for logging or storage`,
    explanation: `With stream=True, responses.create returns an iterator of typed server-sent events instead of a finished response. The text arrives in response.output_text.delta events; printing event.delta with flush=True shows it as it is generated, and joining the deltas gives the full text.

The stream ends with response.completed (which carries the final response, including token usage), response.incomplete (stopped early, for example by max_output_tokens) or response.failed. An error event can also arrive. The other event types, such as response.created or response.content_part.added, are ignored here.

Using the stream in a with block closes the HTTP connection when the block exits, including when the loop raises or stops early.`,
    prerequisites: ['openai Python SDK with the Responses API; checked with 3.68', 'Python 3.10+', 'OPENAI_API_KEY environment variable'],
    gotchas: [
      'There is no chunk.choices[0].delta in the Responses API. Check event.type and read event.delta from response.output_text.delta events.',
      'The SDK retries the request that opens the stream, but not a stream that breaks partway, because the text already received would be repeated. Catch openai.APIConnectionError around the loop if you want to retry yourself.',
      'Token usage is only on the response.completed event; delta events carry no counts.',
      'For asyncio code, use AsyncOpenAI and async for over the stream; the events are the same.',
    ],
    tags: ['openai', 'streaming', 'sse', 'responses-api'],
    updatedAt,
  },

  'python-openai-retry-logic-with-exponential-backoff': {
    title: 'OpenAI Retries, Timeouts and Rate-Limit Handling',
    description: 'Configure the SDK built-in retries and timeout, and handle the errors that remain after them',
    code: `import openai
from openai import OpenAI

# The SDK retries connection errors, timeouts, 408, 409, 429 and 5xx responses
# itself, with exponential backoff (0.5s doubling up to 8s) or the server's
# Retry-After. These settings apply to every request made with this client.
client = OpenAI(
    max_retries=5,  # default 2; 0 turns retrying off
    timeout=30.0,  # seconds per attempt; default 600
)


def ask(question: str) -> str | None:
    try:
        response = client.responses.create(model="gpt-6-luna", input=question)
    except openai.RateLimitError as e:
        # Raised only after every retry got a 429.
        print(f"Rate limited after retries: {e.message} (request id {e.request_id})")
        return None
    except openai.APITimeoutError:
        print("Timed out on every attempt")
        return None
    return response.output_text


print(ask("Name three file formats used in data lakes."))

# Different limits for one call, e.g. a background job that can wait longer:
patient = client.with_options(max_retries=10, timeout=120.0)
print(patient.responses.create(model="gpt-6-luna", input="Say hello.").output_text)`,
    explanation: `The SDK retries failed requests itself: connection errors, timeouts, and 408, 409, 429 and 5xx responses. It waits 0.5 seconds before the first retry and doubles the wait each time up to 8 seconds, minus up to 25% random jitter. If the response has a Retry-After (or retry-after-ms) header of up to 2 minutes, that wait is used instead. The defaults are 2 retries and a 10-minute timeout, which is long for most applications.

max_retries and timeout on the client apply to every request; client.with_options(...) returns a copy with other settings for particular calls. The timeout applies to each attempt, so a call can take up to (max_retries + 1) times the timeout, plus the waits, before it fails.

RateLimitError and APITimeoutError reach your code only after the retries are used up, so the except blocks handle the final failure instead of retrying again. Wrapping the call in tenacity or a manual backoff loop multiplies the attempts: 3 outer attempts around 5 SDK retries is up to 18 requests.`,
    prerequisites: ['openai Python SDK; checked with 3.68 (retry behaviour read from its source)', 'Python 3.10+', 'OPENAI_API_KEY environment variable'],
    gotchas: [
      'openai.error.RateLimitError and openai.error.APIError from pre-1.0 code no longer exist. The exceptions are top-level: openai.RateLimitError, openai.APITimeoutError, openai.APIStatusError, openai.APIError.',
      'If Retry-After asks for more than 2 minutes, the SDK does not retry and raises RateLimitError straight away.',
      'APITimeoutError is a subclass of APIConnectionError, and RateLimitError of APIStatusError. List the specific classes first in except clauses.',
      'Set the environment variable OPENAI_LOG=info to log each retry the SDK makes, for example "Retrying request in 0.396825 seconds (retry 1 of 5)".',
      'The SDK retries every 429 the same way. If they persist after the retries, check e.code and e.message from the error body before adding more retries.',
    ],
    tags: ['openai', 'retry', 'rate-limit', 'error-handling'],
    updatedAt,
  },

  'python-openai-json-mode-for-structured-output': {
    title: 'OpenAI Structured Outputs with Pydantic',
    description: 'Get a validated Pydantic object back from the model using a strict JSON schema',
    code: `from openai import OpenAI
from pydantic import BaseModel

client = OpenAI()  # reads OPENAI_API_KEY from the environment


class Person(BaseModel):
    name: str
    age: int | None  # None when the text doesn't say
    occupation: str
    skills: list[str]


response = client.responses.parse(
    model="gpt-6-luna",
    instructions="Extract the person described in the text.",
    input="John Smith is a 30-year-old data engineer. He knows Python, SQL and PySpark.",
    text_format=Person,  # sent as a strict JSON schema
)

person = response.output_parsed  # a Person instance, or None if the model refused
if person is None:
    raise RuntimeError(f"No structured output (status: {response.status})")

print(person.name, person.age, person.skills)
print(person.model_dump_json(indent=2))`,
    explanation: `responses.parse turns the Pydantic class into a JSON schema and sends it as the text format, with type json_schema and strict set to true. The API constrains the reply to that schema, and the SDK parses it into a Person instance, available as response.output_parsed.

This replaces JSON mode ({"type": "json_object"}), which only promised syntactically valid JSON and left the keys to the prompt. With a schema, the field names and types are defined once, in the class, and checked again when the reply is parsed.

In a strict schema every field is required. A value the text may not contain is declared as int | None, and the model returns null for it.`,
    prerequisites: ['openai Python SDK with the Responses API; checked with 3.68', 'pydantic 2.x; checked with 2.14', 'Python 3.10+', 'OPENAI_API_KEY environment variable'],
    gotchas: [
      'Every field is sent as required. Use X | None for values that may be absent.',
      'If the model refuses, output_parsed is None and the message content holds a refusal item instead of text.',
      'If the reply is cut off, for example by max_output_tokens, parse() raises pydantic.ValidationError because the JSON is incomplete. Catch it or raise the limit.',
      'With Chat Completions, the equivalent is client.chat.completions.parse(..., response_format=Person).',
    ],
    tags: ['openai', 'structured-outputs', 'pydantic', 'json-schema'],
    updatedAt,
  },

  'python-pinecone-vector-database-setup': {
    title: 'Pinecone Index Setup with OpenAI Embeddings',
    description: 'Create a Pinecone index, store documents with OpenAI embeddings and metadata, and search them with a filter',
    code: `import time

from openai import OpenAI
from pinecone import DenseVectorQuery, Pinecone

pc = Pinecone()  # reads PINECONE_API_KEY from the environment
openai_client = OpenAI()  # reads OPENAI_API_KEY

INDEX_NAME = "help-articles"
NAMESPACE = "en"

if not pc.indexes.exists(INDEX_NAME):
    pc.indexes.create(  # blocks until the index is ready
        name=INDEX_NAME,
        schema={
            "fields": {
                "embedding": {"type": "dense_vector", "dimension": 1536, "metric": "cosine"},
            }
        },
        deployment={"deployment_type": "managed", "cloud": "aws", "region": "us-east-1"},
    )
index = pc.index(INDEX_NAME)


def embed(texts: list[str]) -> list[list[float]]:
    response = openai_client.embeddings.create(
        model="text-embedding-3-small", input=texts, dimensions=1536
    )
    return [item.embedding for item in response.data]


articles = [
    {"_id": "reset-password", "section": "account",
     "text": "To reset your password, open Settings > Security and choose Reset password."},
    {"_id": "change-email", "section": "account",
     "text": "You can change the email on your account from Settings > Profile."},
    {"_id": "export-data", "section": "privacy",
     "text": "Download all of your data as a ZIP file from Settings > Privacy > Export."},
]

# Fields not declared in the schema (text, section) are stored as metadata.
vectors = embed([a["text"] for a in articles])
index.documents.upsert(
    namespace=NAMESPACE,
    documents=[{**a, "embedding": v} for a, v in zip(articles, vectors)],
)

# Upserts are applied asynchronously: wait until the documents can be read back.
ids = [a["_id"] for a in articles]
while len(index.documents.fetch(namespace=NAMESPACE, ids=ids).documents) < len(ids):
    time.sleep(1)

results = index.documents.search(
    namespace=NAMESPACE,
    top_k=2,
    score_by=[DenseVectorQuery(field="embedding", values=embed(["I forgot my password"])[0])],
    filter={"section": {"$eq": "account"}},  # metadata filter
    include_fields=["text", "section"],  # without this only _id and score come back
)
for doc in results.matches:
    print(f"{doc.score:.3f}  {doc.id}  {doc.text}")`,
    explanation: `pinecone.init() and environments were removed in pinecone 3; the client is now a Pinecone object that reads PINECONE_API_KEY. Since pinecone 10, an index is declared as a schema of named fields plus a deployment: here one dense_vector field called embedding, sized for text-embedding-3-small, in a managed index on AWS us-east-1. indexes.create blocks until the index is ready, and the indexes.exists check makes the script safe to re-run.

Records are documents: a dict with an _id, the vector field, and any other keys, which Pinecone stores as metadata and can filter on. Upserting an existing _id replaces that document. A namespace is a separate partition of the index, and every read and write names one.

search compares the query vector with the embedding field (DenseVectorQuery names it), considers only documents that match the filter, and returns the top_k best matches first. include_fields decides which stored fields come back with each match.`,
    prerequisites: ['pinecone 10+ (schema and deployment API); checked with 11.0, which uses API version 2026-10', 'openai Python SDK; checked with 3.68', 'PINECONE_API_KEY and OPENAI_API_KEY environment variables'],
    gotchas: [
      'pc.create_index(..., spec=ServerlessSpec(...)) and dimension=/metric= still work in pinecone 11 but are deprecated. They create a vector index that is read and written with index.upsert and index.query, not index.documents.',
      'The schema dimension must match the embedding size (1536 here, passed to the embeddings call as dimensions=1536). The schema cannot be changed after the index is created.',
      'Upserts are applied asynchronously, so a search right after an upsert can miss new documents. The fetch loop waits until they can be read back.',
      'search returns only _id and score unless include_fields is set, while fetch returns every field by default.',
      'Document values must be plain JSON types. A NumPy array or numpy.float32 raises PineconeTypeError, so call .tolist() first. Integers above 2**53 are rounded; store large IDs as strings.',
    ],
    tags: ['pinecone', 'vector-db', 'embeddings', 'openai'],
    updatedAt,
  },
};
