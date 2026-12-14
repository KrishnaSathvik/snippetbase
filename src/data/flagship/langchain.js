// Rewrites of LangChain snippets that used import paths and classes removed in
// LangChain 1.x (langchain.llms, langchain.embeddings, langchain.vectorstores, the
// old chains, memory and agents). They need an OpenAI key, so they have no
// on-page example; each was run end to end against a local mock of the OpenAI
// API with the versions listed in its prerequisites, with deprecation warnings
// turned into errors. The mock checks that the code runs, not answer quality.
const updatedAt = '2026-12-14T00:00:00.000Z';

export const flagshipLangchain = {
  'python-langchain-basic-rag-pipeline': {
    title: 'Basic RAG Pipeline with LangChain (LCEL)',
    description: 'Split a text file, embed it into a vector store and answer questions from the retrieved chunks',
    code: `from pathlib import Path

from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_core.vectorstores import InMemoryVectorStore
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter

# 1. Load and split
text = Path("documents.txt").read_text(encoding="utf-8")
docs = [Document(page_content=text, metadata={"source": "documents.txt"})]
splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
chunks = splitter.split_documents(docs)

# 2. Embed the chunks into an in-memory vector store
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")
vector_store = InMemoryVectorStore.from_documents(chunks, embeddings)
retriever = vector_store.as_retriever(search_kwargs={"k": 3})

# 3. Prompt + model
prompt = ChatPromptTemplate.from_messages([
    ("system",
     "Answer using only the context below. If the answer is not in the "
     "context, say you don't know.\\n\\nContext:\\n{context}"),
    ("human", "{question}"),
])
llm = ChatOpenAI(model="gpt-6-luna")


def format_docs(docs):
    return "\\n\\n".join(doc.page_content for doc in docs)


# 4. The RAG chain: retrieve -> fill prompt -> call model -> plain string
rag_chain = (
    {"context": retriever | format_docs, "question": RunnablePassthrough()}
    | prompt
    | llm
    | StrOutputParser()
)

print(rag_chain.invoke("What is the main topic?"))`,
    explanation: `The pipeline has two halves. Indexing splits the text into overlapping chunks, embeds each chunk with text-embedding-3-small and keeps the vectors in an InMemoryVectorStore. Answering embeds the question, retrieves the three closest chunks, puts them into the prompt and asks the model to answer only from them.

The chain is written with LCEL. The dict at the start runs the retriever (followed by format_docs) and passes the question through unchanged; each | then feeds one step's output into the next, and StrOutputParser turns the model's message into a plain string. This replaces RetrievalQA, which is no longer part of the langchain package (it only survives in the separate langchain-classic package).

The file is read with pathlib instead of TextLoader because the document loaders live in langchain-community, whose current release prints a deprecation warning on import saying the package is being sunset.`,
    prerequisites: ['langchain 1.6.0', 'langchain-core 1.9.4', 'langchain-openai 1.8.9 (openai 3.68.0)', 'langchain-text-splitters 1.2.0', 'Python 3.10+ (checked with 3.13)', 'OPENAI_API_KEY set in the environment'],
    gotchas: [
      'The old imports (langchain.llms, langchain.embeddings, langchain.vectorstores, langchain.chains) raise ModuleNotFoundError in langchain 1.x. Models and embeddings now come from langchain_openai, prompts and vector stores from langchain_core.',
      'InMemoryVectorStore lives only as long as the process, and every run re-embeds (and pays for) all chunks. Use a persistent store such as Chroma for real data.',
      'chunk_size and chunk_overlap count characters, not tokens.',
      'Index and query with the same embedding model; vectors from different models cannot be compared.',
      'OpenAIEmbeddings counts tokens with tiktoken before sending and downloads the tokenizer file from openaipublic.blob.core.windows.net on first use. On a locked-down network allow that host, pre-fill TIKTOKEN_CACHE_DIR, or pass check_embedding_ctx_length=False to send raw text.',
    ],
    tags: ['langchain', 'rag', 'retrieval', 'lcel'],
    updatedAt,
  },

  'python-langchain-document-loading-from-multiple-sources': {
    title: 'Loading PDFs, CSV, Markdown and Web Pages as LangChain Documents',
    description: 'Turn PDF pages, CSV rows, Markdown files and web pages into Document objects with source metadata',
    code: `import csv
from pathlib import Path

import requests
from bs4 import BeautifulSoup
from langchain_core.documents import Document
from pypdf import PdfReader


def load_pdf(path):
    """One Document per page."""
    reader = PdfReader(path)
    return [
        Document(page_content=page.extract_text() or "",
                 metadata={"source": str(path), "page": i})
        for i, page in enumerate(reader.pages)
    ]


def load_csv(path):
    """One Document per row, written as "column: value" lines."""
    with open(path, newline="", encoding="utf-8") as f:
        return [
            Document(page_content="\\n".join(f"{k}: {v}" for k, v in row.items()),
                     metadata={"source": str(path), "row": i})
            for i, row in enumerate(csv.DictReader(f))
        ]


def load_text(path):
    """Markdown or plain text: the whole file as one Document."""
    return [Document(page_content=Path(path).read_text(encoding="utf-8"),
                     metadata={"source": str(path)})]


def load_web(url):
    """Visible text of an HTML page, without scripts, styles and navigation."""
    resp = requests.get(url, timeout=30, headers={"User-Agent": "my-rag-loader/1.0"})
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")
    for tag in soup(["script", "style", "nav", "header", "footer"]):
        tag.decompose()
    title = soup.title.get_text(strip=True) if soup.title else ""
    return [Document(page_content=soup.get_text("\\n", strip=True),
                     metadata={"source": url, "title": title})]


docs = []
for pdf_path in sorted(Path("pdfs").glob("**/*.pdf")):  # every PDF in a folder
    docs += load_pdf(pdf_path)
docs += load_csv("data.csv")
docs += load_text("README.md")
docs += load_web("https://example.com/")

print(f"Loaded {len(docs)} documents")
for doc in docs:
    print(doc.metadata, "|", doc.page_content[:50].replace("\\n", " "))`,
    explanation: `Everything downstream in LangChain (text splitters, vector stores, retrievers) works on Document objects: a page_content string plus a metadata dict. Each function returns a list of them: one per PDF page with a 0-based page number, one per CSV row written as "column: value" lines, one per Markdown file, and one per web page with its title and the visible text left after scripts, styles and navigation are removed.

The old loaders (PyPDFLoader, CSVLoader, WebBaseLoader and friends) are in langchain-community, and its current release (0.4.2) raises a DeprecationWarning on import saying the package is being sunset and is no longer actively maintained. The functions here call the same libraries those loaders used (pypdf, the csv module, requests and BeautifulSoup) directly, so there is no integration package to keep up to date.

Keep the source metadata: it is what lets you cite where an answer came from and filter by document later. Split the documents with a text splitter before embedding them.`,
    prerequisites: ['langchain-core 1.9.4', 'pypdf 7.3.1', 'requests 2.34.2', 'beautifulsoup4 4.15.0', 'Python 3.10+ (checked with 3.13)'],
    gotchas: [
      'pypdf only reads a PDF\'s text layer. Scanned PDFs (page images) come back as empty strings and need OCR first.',
      'BeautifulSoup only sees the HTML the server sends. Pages that build their content with JavaScript need a headless browser, and some sites reject requests without a browser-like User-Agent.',
      'CSV files saved by Excel often start with a byte-order mark, which ends up in the first column name. Open them with encoding="utf-8-sig".',
      'Path.glob("**/*.pdf") matches case-sensitively on Linux, so files named .PDF are skipped there.',
    ],
    tags: ['langchain', 'document-loading', 'rag', 'pypdf'],
    updatedAt,
  },

  'python-langchain-conversational-rag-with-memory': {
    title: 'Conversational RAG with Memory (create_agent and a Checkpointer)',
    description: 'A chat over your documents that remembers earlier turns, built from a retrieval tool and a LangGraph checkpointer',
    code: `from langchain.agents import create_agent
from langchain.tools import tool
from langchain_core.documents import Document
from langchain_core.vectorstores import InMemoryVectorStore
from langchain_openai import OpenAIEmbeddings
from langgraph.checkpoint.memory import InMemorySaver

vector_store = InMemoryVectorStore(OpenAIEmbeddings(model="text-embedding-3-small"))
vector_store.add_documents([
    Document(page_content="Machine learning is a field of AI where models learn "
             "patterns from data instead of following hand-written rules.",
             metadata={"source": "ml-intro.md"}),
    Document(page_content="Example: a spam filter is trained on emails labeled spam "
             "or not spam, then predicts the label of new emails.",
             metadata={"source": "ml-examples.md"}),
    Document(page_content="Our office is closed on public holidays.",
             metadata={"source": "office.md"}),
])


@tool(response_format="content_and_artifact")
def search_docs(query: str):
    """Search the knowledge base. Use a standalone query that makes sense without the chat history."""
    docs = vector_store.similarity_search(query, k=2)
    text = "\\n\\n".join(f"[{d.metadata['source']}] {d.page_content}" for d in docs)
    return text, docs  # text goes to the model, docs are kept as the artifact


agent = create_agent(
    "openai:gpt-6-luna",
    tools=[search_docs],
    system_prompt="Answer questions about the knowledge base. Always call search_docs "
                  "first and answer only from what it returns. Cite the [source].",
    checkpointer=InMemorySaver(),  # keeps each thread's messages between calls
)
config = {"configurable": {"thread_id": "user-42"}}  # one thread per conversation


def ask(question):
    result = agent.invoke({"messages": [{"role": "user", "content": question}]}, config)
    messages = result["messages"]  # the whole thread so far
    start = max(i for i, m in enumerate(messages) if m.type == "human")
    sources = {d.metadata["source"] for m in messages[start:]
               if m.type == "tool" for d in m.artifact or []}
    print(f"Q: {question}\\nA: {messages[-1].text}\\nSources: {sorted(sources)}\\n")


ask("What is machine learning?")
ask("Can you give me an example?")  # resolved using the earlier turn`,
    explanation: `ConversationalRetrievalChain and ConversationBufferMemory are gone from langchain 1.x, and in langchain-core 1.9 the chat-history classes (InMemoryChatMessageHistory, RunnableWithMessageHistory) are deprecated as well. The current way to keep a conversation is a checkpointer: create_agent saves each thread's messages in InMemorySaver under the thread_id from the config, so every invoke only sends the new question and the agent sees the whole conversation.

Retrieval is a tool. The model decides what to search for, and because it sees the earlier turns, a follow-up like "Can you give me an example?" can be turned into a standalone query about machine learning examples. This replaces the separate question-rewriting step that ConversationalRetrievalChain used to do.

response_format="content_and_artifact" lets the tool return two things: the text the model reads, and the original Document objects, which are stored on the ToolMessage as artifact. ask() collects them from the current turn to print the sources without parsing the model's answer.`,
    prerequisites: ['langchain 1.6.0 (installs langgraph 1.3.3)', 'langchain-core 1.9.4', 'langchain-openai 1.8.9 (openai 3.68.0)', 'Python 3.10+ (checked with 3.13)', 'OPENAI_API_KEY set in the environment'],
    gotchas: [
      'InMemorySaver is lost when the process exits. For conversations that survive a restart use a persistent checkpointer such as langgraph-checkpoint-sqlite or langgraph-checkpoint-postgres.',
      'Everything with the same thread_id shares one history. Use one id per user conversation, never a constant in a multi-user app.',
      'The history grows with every turn and is sent on every call. For long chats add SummarizationMiddleware (from langchain.agents.middleware) or trim old messages.',
      'The model decides whether to call the tool. If every answer must be grounded, keep the instruction in the system prompt and check for a tool message, or use a fixed retrieve-then-answer chain instead.',
      'For gpt-6 models, langchain-openai sends any request that includes tools to the Responses API (/v1/responses) instead of chat completions. The reply\'s content is then a list of blocks, so read message.text rather than message.content.',
    ],
    tags: ['langchain', 'rag', 'memory', 'create-agent', 'langgraph'],
    updatedAt,
  },

  'python-langchain-custom-prompt-templates': {
    title: 'LangChain Prompt Templates: String, Chat and Few-Shot',
    description: 'Reusable prompts with PromptTemplate, ChatPromptTemplate, MessagesPlaceholder and few-shot examples',
    code: `from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import (
    ChatPromptTemplate,
    FewShotChatMessagePromptTemplate,
    MessagesPlaceholder,
    PromptTemplate,
)
from langchain_openai import ChatOpenAI

# 1. Plain string template
prompt = PromptTemplate.from_template(
    "You are a helpful data engineer assistant.\\n\\n"
    "Question: {question}\\n\\n"
    "Answer based on your knowledge of {topic}."
)
print(prompt.format(question="What is PySpark?", topic="big data processing"))

# 2. Chat template: a fixed value via partial(), plus a slot for earlier messages
chat_prompt = ChatPromptTemplate.from_messages([
    ("system", "You are a {role} assistant specialized in {domain}. "
               "Answer in at most {max_sentences} sentences."),
    MessagesPlaceholder("history", optional=True),
    ("human", "{input}"),
]).partial(max_sentences="3")

# 3. Few-shot: each example is rendered as a human/ai message pair
examples = [
    {"question": "What is SQL?", "answer": "A language for querying relational databases."},
    {"question": "What is Python?", "answer": "A general-purpose programming language."},
]
few_shot_prompt = ChatPromptTemplate.from_messages([
    ("system", "Answer in one short sentence, in the style of the examples."),
    FewShotChatMessagePromptTemplate(
        examples=examples,
        example_prompt=ChatPromptTemplate.from_messages(
            [("human", "{question}"), ("ai", "{answer}")]
        ),
    ),
    ("human", "{question}"),
])

# Inspect what will be sent, without calling a model
for message in few_shot_prompt.invoke({"question": "What is Kafka?"}).to_messages():
    print(f"{message.type}: {message.content}")

# Templates are runnables, so they chain straight into a model
llm = ChatOpenAI(model="gpt-6-luna")
chain = chat_prompt | llm | StrOutputParser()
print(chain.invoke({
    "role": "senior",
    "domain": "data engineering",
    "history": [HumanMessage("We use Delta Lake."), AIMessage("Noted.")],
    "input": "When should I partition a table?",
}))
print((few_shot_prompt | llm | StrOutputParser()).invoke({"question": "What is Kafka?"}))`,
    explanation: `PromptTemplate fills variables into one string. ChatPromptTemplate builds a list of messages instead, which is what chat models take. partial() fixes a variable once (here max_sentences), so callers only pass the rest, and MessagesPlaceholder reserves a slot for earlier messages; with optional=True it can be left out.

FewShotChatMessagePromptTemplate renders each example as a human message followed by an ai message, so the model sees the examples as a previous conversation. Calling invoke on a template and printing to_messages() shows exactly what will be sent, without calling a model.

Templates are runnables, so prompt | llm | StrOutputParser() is the whole chain; it replaces LLMChain. All the prompt classes now import from langchain_core.prompts, because langchain.prompts no longer exists.`,
    prerequisites: ['langchain-core 1.9.4', 'langchain-openai 1.8.9 (openai 3.68.0)', 'Python 3.10+ (checked with 3.13)', 'OPENAI_API_KEY set in the environment'],
    gotchas: [
      'Templates use Python format syntax, so literal braces (for example a JSON example in the prompt) must be doubled: {{ and }}.',
      'A missing variable is only noticed when the template is used: invoke raises KeyError listing the variables it expected and received.',
      'The save() methods on prompt templates are deprecated since langchain-core 1.2.21. Serialize with dumpd/dumps from langchain_core.load instead.',
      'Values passed to partial() are fixed for every later call. Use it for settings, not for per-request data.',
    ],
    tags: ['langchain', 'prompts', 'templates', 'few-shot'],
    updatedAt,
  },

  'python-langchain-agents-with-tools': {
    title: 'LangChain Agent with Tools (create_agent)',
    description: 'An agent that calls Python functions as tools in a loop until it can answer',
    code: `from langchain.agents import create_agent
from langchain.tools import tool

PRICES = {"widget": 12.50, "gadget": 40.00}  # stand-in for a database or API


@tool
def get_price(product: str) -> str:
    """Look up the current unit price in USD of a product by name."""
    price = PRICES.get(product.lower())
    return f"{price:.2f}" if price is not None else f"Unknown product: {product}"


@tool
def add_percent(amount: float, percent: float) -> float:
    """Increase an amount by a percentage, rounded to cents."""
    return round(amount * (1 + percent / 100), 2)


agent = create_agent(
    "openai:gpt-6-luna",
    tools=[get_price, add_percent],
    system_prompt="You are a pricing assistant. Use the tools for prices and "
                  "arithmetic; never guess a number.",
)

result = agent.invoke(
    {"messages": [{"role": "user",
                   "content": "What would a widget cost after a 10% price increase?"}]}
)

# The trace: which tools the model called, and what they returned
for message in result["messages"]:
    if message.type == "ai" and message.tool_calls:
        for call in message.tool_calls:
            print(f"call {call['name']}({call['args']})")
    elif message.type == "tool":
        print(f"  -> {message.content}")

print("Answer:", result["messages"][-1].text)`,
    explanation: `create_agent from langchain.agents replaces initialize_agent and AgentType, which no longer exist. It builds a small LangGraph graph: the model is called with the tool schemas, any tool calls it makes are run, their results are added to the conversation, and the model is called again until it answers without asking for a tool.

The @tool decorator turns a function into a tool. The docstring becomes the description the model reads to decide when to use it, and the type hints become the argument schema. Here the model has to look up a price and then use add_percent for the arithmetic, so the final number comes from code rather than from the model.

result["messages"] holds the whole run: the user message, each AI message with its tool_calls, the matching tool results and the final answer. The old snippet's SerpAPI and Python REPL tools were dropped: the first needs a SerpAPI key, and the second runs whatever code the model writes.`,
    prerequisites: ['langchain 1.6.0 (installs langgraph 1.3.3)', 'langchain-core 1.9.4', 'langchain-openai 1.8.9 (openai 3.68.0)', 'Python 3.10+ (checked with 3.13)', 'OPENAI_API_KEY set in the environment'],
    gotchas: [
      'A tool without a docstring (and no description argument) raises ValueError when it is defined.',
      'The model string "openai:gpt-6-luna" is resolved by init_chat_model and needs langchain-openai installed. Pass a ChatOpenAI instance instead to set options such as timeout or max_retries.',
      'For gpt-6 models, langchain-openai sends any request that includes tools to the Responses API (/v1/responses) instead of chat completions. The reply\'s content is then a list of blocks, so read message.text rather than message.content.',
      'Tool return values are sent to the model as text. Return something it can act on, such as the "Unknown product" message here, rather than None.',
      'Cap runaway loops with ModelCallLimitMiddleware or ToolCallLimitMiddleware from langchain.agents.middleware.',
    ],
    tags: ['langchain', 'agents', 'tools', 'create-agent', 'langgraph'],
    updatedAt,
  },

  'python-langchain-embeddings-comparison': {
    title: 'Comparing OpenAI Embedding Models in LangChain',
    description: 'Rank the same documents for a query with text-embedding-3-small, text-embedding-3-large and a shortened large vector',
    code: `import math
import time

from langchain_openai import OpenAIEmbeddings

docs = [
    "To reset your password, open Settings > Security and choose Reset password.",
    "Invoices can be downloaded as PDF files from the Billing page.",
    "Two-factor authentication adds a second step when you sign in.",
    "The office is closed on public holidays.",
]
query = "I forgot my password and can't sign in"

models = {
    "text-embedding-3-small": OpenAIEmbeddings(model="text-embedding-3-small"),
    "text-embedding-3-large": OpenAIEmbeddings(model="text-embedding-3-large"),
    # The text-embedding-3 models can return shorter vectors on request
    "text-embedding-3-large @ 256": OpenAIEmbeddings(model="text-embedding-3-large",
                                                     dimensions=256),
}


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


for name, embeddings in models.items():
    start = time.perf_counter()
    doc_vectors = embeddings.embed_documents(docs)  # one batched request
    query_vector = embeddings.embed_query(query)
    seconds = time.perf_counter() - start

    ranked = sorted(zip((cosine(query_vector, v) for v in doc_vectors), docs), reverse=True)
    print(f"\\n{name}: {len(query_vector)} dimensions, {seconds:.2f}s for 5 texts")
    for score, doc in ranked:
        print(f"  {score:.3f}  {doc}")`,
    explanation: `The script embeds four short documents and one query with three settings: text-embedding-3-small (1536 dimensions), text-embedding-3-large (3072) and text-embedding-3-large shortened to 256 dimensions with the dimensions parameter. For each it prints the vector size, the time taken and the documents ranked by cosine similarity to the query.

What matters is the ranking: does the document that answers the question come first, and how far ahead of the rest is it? The absolute scores are not comparable between models, so don't pick a threshold from one model and reuse it for another. Run it with your own queries and documents; results on four sentences say little about your data, and the timings include network latency.

The old snippet's HuggingFaceEmbeddings and CohereEmbeddings imports from langchain.embeddings no longer exist. Other providers ship their own packages (for example langchain-huggingface for local sentence-transformers models); they were not part of this check.`,
    prerequisites: ['langchain-openai 1.8.9 (openai 3.68.0)', 'Python 3.10+ (checked with 3.13)', 'OPENAI_API_KEY set in the environment'],
    gotchas: [
      'OpenAIEmbeddings still defaults to text-embedding-ada-002 when no model is given. Always pass model= explicitly.',
      'Changing the embedding model (or its dimensions) means re-embedding every stored document; old and new vectors cannot be mixed in one index.',
      'The dimensions parameter works with the text-embedding-3 models, not with text-embedding-ada-002.',
      'embed_documents sends up to 1000 texts per request by default (the chunk_size setting); embed_query sends one.',
      'OpenAIEmbeddings counts tokens with tiktoken before sending and downloads the tokenizer file from openaipublic.blob.core.windows.net on first use. On a locked-down network allow that host, pre-fill TIKTOKEN_CACHE_DIR, or pass check_embedding_ctx_length=False to send raw text.',
    ],
    tags: ['embeddings', 'langchain', 'openai', 'rag'],
    updatedAt,
  },

  'python-langchain-retrieval-with-metadata-filtering': {
    title: 'Metadata Filtering in a Chroma Vector Store',
    description: 'Restrict similarity search to documents whose metadata or text matches a filter',
    code: `from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_openai import OpenAIEmbeddings

docs = [
    Document(page_content="PySpark tutorial: DataFrames, joins and window functions",
             metadata={"source": "blog", "author": "john", "year": 2024}),
    Document(page_content="SQL best practices for analytics queries",
             metadata={"source": "book", "author": "jane", "year": 2023}),
    Document(page_content="Python tutorial for data engineers",
             metadata={"source": "tutorial", "author": "jane", "year": 2025}),
    Document(page_content="Data engineering interview questions",
             metadata={"source": "blog", "author": "ali", "year": 2022}),
]
vector_store = Chroma.from_documents(
    docs,
    OpenAIEmbeddings(model="text-embedding-3-small"),
    collection_name="articles",  # add persist_directory="./chroma" to keep it on disk
)


def show(label, results):
    print(label)
    for doc in results:
        print(f"  {doc.metadata['year']} {doc.metadata['source']:<8} {doc.page_content}")


# Exact match on one field
show("year == 2024:", vector_store.similarity_search(
    "data engineering", k=3, filter={"year": 2024}))

# More than one condition must be combined with $and / $or
show("year >= 2023 and source in (blog, tutorial):", vector_store.similarity_search(
    "python tutorial", k=5,
    filter={"$and": [{"year": {"$gte": 2023}},
                     {"source": {"$in": ["blog", "tutorial"]}}]}))

# Filter on the text itself, not the metadata
show("text contains 'tutorial':", vector_store.similarity_search(
    "learn data tools", k=5, where_document={"$contains": "tutorial"}))

# The same filters work in a retriever, e.g. as the first step of a RAG chain
retriever = vector_store.as_retriever(search_kwargs={"k": 2, "filter": {"author": "jane"}})
show("retriever, author == jane:", retriever.invoke("best practices"))`,
    explanation: `Each Document's metadata is stored next to its vector in Chroma. The filter argument is a Chroma where clause: only documents that match it are ranked, so with filter={"year": 2024} the search returns the one matching document even though k is 3.

Conditions use operators such as $eq, $ne, $gt, $gte, $lt, $lte, $in and $nin, and several conditions must be combined with $and or $or. where_document filters on the text itself, for example {"$contains": "tutorial"}.

as_retriever passes the same filter through search_kwargs, so a RAG chain can be limited to one author, tenant or date range. The vector store comes from the langchain-chroma package; the old langchain.vectorstores import no longer exists.`,
    prerequisites: ['langchain-chroma 1.2.0 with chromadb 1.5.9', 'langchain-core 1.9.4', 'langchain-openai 1.8.9 (openai 3.68.0)', 'Python 3.10+ (checked with 3.13)', 'OPENAI_API_KEY set in the environment'],
    gotchas: [
      'A filter with two keys at the top level, like {"year": 2024, "source": "blog"}, raises ValueError ("Expected where to have exactly one operator"). Wrap the conditions in {"$and": [...]}.',
      'Types must match: a filter of {"year": "2024"} returns nothing when the stored year is the integer 2024.',
      'Without persist_directory the collection lives in memory, and calling from_documents again with the same collection_name in the same process adds the documents a second time.',
      'Collection names must be 3 to 512 characters from a-z, A-Z, 0-9, dot, underscore and hyphen, or Chroma raises an error.',
    ],
    tags: ['retrieval', 'metadata', 'filtering', 'chroma', 'langchain'],
    updatedAt,
  },

  'python-langchain-streaming-responses': {
    title: 'Streaming LLM Responses in LangChain',
    description: 'Print model output as it is generated, from a model, a chain and async code',
    code: `import asyncio

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model="gpt-6-luna", stream_usage=True)

# 1. Stream straight from the model: each chunk is an AIMessageChunk
full = None
for chunk in llm.stream("Write a four-line poem about data engineering"):
    print(chunk.content, end="", flush=True)
    full = chunk if full is None else full + chunk  # chunks add up to one message
print("\\nTokens used:", full.usage_metadata)

# 2. Stream through a chain: StrOutputParser passes plain strings through as they arrive
prompt = ChatPromptTemplate.from_template("Explain {topic} in three sentences.")
chain = prompt | llm | StrOutputParser()

for text in chain.stream({"topic": "vector databases"}):
    print(text, end="", flush=True)
print()


# 3. Async version, e.g. inside a FastAPI or websocket handler
async def main():
    async for text in chain.astream({"topic": "change data capture"}):
        print(text, end="", flush=True)
    print()

asyncio.run(main())`,
    explanation: `stream() on a chat model yields AIMessageChunk objects as the tokens arrive. Chunks can be added together with +, so the loop also builds the complete message, including usage_metadata with the token counts once the stream ends (stream_usage=True asks the API to send them).

A chain streams too. prompt | llm | StrOutputParser() yields plain strings as they arrive, because the prompt step finishes at once and the parser passes each chunk on. astream() is the same thing for async code such as a FastAPI or websocket handler.

This replaces streaming=True with StreamingStdOutCallbackHandler and LLMChain: you no longer need a callback to see tokens, you iterate over them.`,
    prerequisites: ['langchain-core 1.9.4', 'langchain-openai 1.8.9 (openai 3.68.0)', 'Python 3.10+ (checked with 3.13)', 'OPENAI_API_KEY set in the environment'],
    gotchas: [
      'langchain-openai turns token usage in streams on by default only when no custom base URL is set. Pass stream_usage=True, as here, to always get it.',
      'Use print(..., end="", flush=True); without flush the terminal may show the text in bursts.',
      'asyncio.run() fails inside an already running event loop (Jupyter, FastAPI). There, await main() or iterate chain.astream() directly.',
    ],
    tags: ['langchain', 'streaming', 'async', 'lcel'],
    updatedAt,
  },
};
