# RepoPilot AI Service (Future Phase)

This service will host the Python-based AI intelligence engine for RepoPilot.

## Planned Technology Stack
- **Python 3.11+**
- **LangChain** (Retrieval-Augmented Generation, chains, and agents)
- **Vector Storage** (FAISS, Chroma, or Pinecone)
- **Code Parsing** (tree-sitter, AST analysis for multi-language codebase indexing)
- **FastAPI** (High-throughput inference and embedding API)

## Architecture
The Express backend orchestrates requests from the React frontend and dispatches deep semantic code search and synthesis jobs to this AI service.

