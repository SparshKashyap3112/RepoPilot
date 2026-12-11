from langchain_core.messages import (
    SystemMessage,
    HumanMessage,
    AIMessage
)

from retrieval.hybrid_search import HybridSearch
from chatbot.context_builder import ContextBuilder
from chatbot.llm import LLM
from chatbot.query_rewriter import QueryRewriter


class CodebaseChatbot:

    def __init__(
        self,
        repository_id: str = "default",
        repository_path: str = "../",
        persist_directory: str = "data/chroma_db"
    ):

        print(f"Initializing RepoPilot Codebase Chatbot for repository: {repository_id}")
        self.repository_id = repository_id
        self.repository_path = repository_path
        self.persist_directory = persist_directory

        self.retriever = HybridSearch(
            repository_path=repository_path,
            persist_directory=persist_directory,
            collection_name=f"repo_{repository_id}"
        )
        self.context_builder = ContextBuilder()
        self.llm = LLM()

        # Initialize follow-up query rewriter
        self.query_rewriter = QueryRewriter(self.llm)

        # Stores previous conversation messages specifically for this repository
        self.chat_history = []

        print(f"RepoPilot Chatbot for [{repository_id}] initialized successfully!")

    # Detect whether the question is about backend or frontend
    def detect_repository_scope(self, question: str):

        question = question.lower()

        backend_keywords = [
            "backend",
            "back-end",
            "server-side",
            "api",
            "express",
            "controller",
            "middleware"
        ]

        frontend_keywords = [
            "frontend",
            "front-end",
            "client-side",
            "react",
            "component",
            "ui",
            "routing",
            "route",
            "page"
        ]

        is_backend = any(
            word in question for word in backend_keywords
        )

        is_frontend = any(
            word in question for word in frontend_keywords
        )

        # If both are mentioned, search the entire repository
        if is_backend and is_frontend:
            return None

        if is_backend:
            scope = "backend"

        elif is_frontend:
            scope = "frontend"

        else:
            return None

        # Collect all files belonging to the detected scope
        paths = [
            file_info["relative_path"]
            for file_info in self.retriever.keyword_search.files
            if file_info["relative_path"]
            .replace("\\", "/")
            .startswith(scope + "/")
        ]

        if not paths:
            return None

        return {
            "relative_path": {"$in": paths}
        }

    def ask(self, question: str) -> dict:

        print(f"\n[Chatbot-{self.repository_id}] Processing question: {question}")

        # Step 1: Rewrite follow-up question using conversation history
        search_query = self.query_rewriter.rewrite(
            question,
            self.chat_history
        )

        print(f"Search query: {search_query}")

        # Step 2: Detect repository scope using rewritten query
        where = self.detect_repository_scope(search_query)

        if where:
            print("Repository scope: Filtered")
        else:
            print("Repository scope: Entire repository")

        # Step 3: Retrieve relevant code
        search_results = self.retriever.search(
            query=search_query,
            top_k=5,
            where=where
        )

        # Step 4: Extract structured source citations
        sources = []
        if search_results:
            for item in search_results[:5]:
                meta = item.get("metadata", {})
                rel_path = meta.get("relative_path") or meta.get("file_path", "unknown")
                start_line = int(meta.get("start_line", 1))
                end_line = int(meta.get("end_line", 1))
                raw_sources = item.get("sources", ["retrieval"])
                source_types = ", ".join(raw_sources)
                raw_content = item.get("content", "") or ""
                snippet_lines = raw_content.splitlines()[:35]
                snippet = "\n".join(snippet_lines)[:1400].strip()
                sources.append({
                    "filePath": rel_path.replace("\\", "/"),
                    "startLine": start_line,
                    "endLine": end_line,
                    "relevance": f"Retrieved via {source_types} search",
                    "retrievalTypes": [str(s) for s in raw_sources],
                    "snippet": snippet,
                })

        # Step 5: Build context from retrieved code
        context = self.context_builder.build_context(
            search_results
        )

        # Step 6: Define system instructions
        system_prompt = """
You are RepoPilot, an expert software engineering assistant.

Answer questions using the retrieved repository code
and relevant previous conversation.

Rules:
1. Use retrieved code as your primary evidence.
2. Never invent file names, paths, or implementations.
3. Mention file paths and line numbers when available.
4. Use conversation history to understand follow-up questions.
5. Clearly state when the available code is insufficient or when no code was found.
6. Distinguish between confirmed code and assumptions.
7. Do not claim a feature exists unless retrieved code supports it.
8. Explain technical concepts in a clear and structured way.
9. Distinguish frontend, backend, and AI service components.
10. If the user asks about an ambiguous file such as
    "the main file", ask which entry point they mean.
11. Do not assume that README descriptions are more accurate
    than the actual retrieved source code.
12. Do not describe missing implementation details as facts.
"""

        # Step 7: Prepare messages
        messages = [
            SystemMessage(content=system_prompt)
        ]

        # Include previous conversation
        messages.extend(self.chat_history[-6:])

        # Add current question and retrieved code
        current_message = f"""
RETRIEVED CODE:

{context}

ORIGINAL USER QUESTION:

{question}

SEARCH QUERY USED:

{search_query}

Answer the original user question using the retrieved code.
If the retrieved code is insufficient, clearly say so.
"""

        messages.append(
            HumanMessage(content=current_message)
        )

        # Step 8: Generate answer
        print(f"[Chatbot-{self.repository_id}] Generating answer using Groq...")

        answer = self.llm.generate_chat_response(messages)

        # Step 9: Save conversation to repository-specific history
        self.chat_history.append(
            HumanMessage(content=question)
        )

        self.chat_history.append(
            AIMessage(content=answer)
        )

        return {
            "answer": answer,
            "sources": sources
        }

    # Clear conversation history for this repository
    def clear_history(self):

        self.chat_history = []

        print(f"[Chatbot-{self.repository_id}] Conversation history cleared!")


# ==========================================
# MAIN APPLICATION (CLI Testing)
# ==========================================

if __name__ == "__main__":

    chatbot = CodebaseChatbot()

    print("\n======================================")
    print("       Welcome to RepoPilot!")
    print("======================================")
    print("Commands:")
    print("  exit   - Quit RepoPilot")
    print("  /clear - Clear conversation history")
    print("======================================")

    while True:

        try:

            question = input(
                "\nAsk RepoPilot: "
            ).strip()

        except (EOFError, KeyboardInterrupt):

            print("\nClosing RepoPilot...")
            break

        # Ignore empty input
        if not question:
            continue

        command = question.lower()

        # Exit application
        if command == "exit":

            print("Closing RepoPilot...")
            break

        # Clear conversation history
        if command == "/clear":

            chatbot.clear_history()
            continue

        # Process question
        try:

            result = chatbot.ask(question)

            print("\n========== REPOPILOT ANSWER ==========")
            print(result["answer"])
            print("\nSources:")
            for s in result["sources"]:
                print(f" - {s['filePath']} ({s['startLine']}-{s['endLine']})")
            print("====================================")

        except Exception as error:

            print("\nAn error occurred while processing your question:")
            print(error)
            print("\nPlease try asking again.")
