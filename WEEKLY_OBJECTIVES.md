# 🎯 PHASE 2 OBJECTIVES: ACTUAL PROJECT IMPLEMENTATION (WEEKS 7 - 12)

**Program:** AI Legal Chatbot Internship (WATA Software)
**Role:** AI Engineer / Full-Stack Developer

---

## 🗓️ WEEK 7: PROJECT ARCHITECTURE & OFFICIAL SETUP

**Objective:** Finalize the system architecture, prepare database schemas, and initialize the official repository.

- [ ] **Source Control:** Set up the Git repository (Monorepo or Multi-repo) for `nextjs-frontend`, `nestjs-backend`, and `fastapi-ai` with standard `.gitignore` rules. Establish Git Flow (main, develop, feature branches).
- [ ] **Storage Setup:** Initialize MinIO, create the `legal-documents` bucket, and configure access policies.
- [ ] **API Specification:** Set up Swagger UI in NestJS to document RESTful APIs. Define internal microservice endpoints (e.g., NestJS <-> FastAPI communication).
- [ ] **AI Microservice:** Initialize the FastAPI project, set up the Python virtual environment, and configure core dependencies (`fastapi`, `langgraph`, `pdf2image`, `pytesseract`).

---

## 🗓️ WEEK 8: BACKEND CORE & DOCUMENT INGESTION PIPELINE

**Objective:** Build core CRUD operations and the automated AI document ingestion pipeline.

- [ ] **Backend (NestJS):** Complete authentication (JWT/Guards), Chat Sessions management, and Document CRUD.
- [ ] **Storage Integration:** Implement file upload logic in NestJS to store raw PDF/Word files in MinIO and save metadata in PostgreSQL.
- [ ] **Database Integration:** Connect NestJS to MongoDB and complete CRUD operations for the `chat_messages` module.
- [ ] **AI Ingestion (FastAPI):** Build the ingestion pipeline to parse legal documents.
  - Integrate hybrid parsing (PyPDF for text, OCR via Tesseract for scanned pages/stamps).
  - Apply Semantic Chunking based on legal structures (Article, Clause, Point).
  - Generate Embeddings and store them in Elasticsearch (for indexing) and PostgreSQL (for backup).
- [ ] **Frontend (Next.js):** Build the base layouts for the Chat UI and the Admin Dashboard.

---

## 🗓️ WEEK 9: AI ENGINE INTEGRATION & END-TO-END FLOW

**Objective:** Connect the NestJS backend with the FastAPI microservice to establish the complete chat loop.

- [ ] **AI Workflow (FastAPI):** Implement the RAG pipeline using LangGraph (Nodes: Intent Guard, Retrieve, Generate, Fallback).
- [ ] **Microservice Communication:** Write Axios/HttpService logic in NestJS to send user queries and chat history to the FastAPI endpoint (`POST /ask`).
- [ ] **Data Flow:** Process the response from FastAPI (AI answer + citations), save it to MongoDB via NestJS, and return the final payload to the Next.js Frontend.
- [ ] **Deliverable:** A fully functioning end-to-end chat flow (Next.js -> NestJS -> FastAPI -> NestJS -> Next.js).

---

## 🗓️ WEEK 10: ENHANCED RAG CAPABILITIES

**Objective:** Maximize the accuracy and reliability of the AI's legal answers.

- [ ] **Hybrid Search:** Implement Hybrid Search in Elasticsearch combining keyword matching (BM25) and semantic search (KNN/Vector Similarity).
- [ ] **Reranking:** Integrate a Cross-Encoder model (e.g., BGE-Reranker) to re-order the top 5 retrieved chunks before passing them to the LLM.
- [ ] **Prompt Engineering:** Refine the System Prompt to enforce strict adherence to Vietnamese laws and prevent hallucination.
- [ ] **Guardrails:** Implement strict input/output filters to block prompt injections and non-legal queries.
- [ ] **Citation Mapping:** Ensure the AI accurately returns the specific Article, Clause, and Law Name for every generated response.

---

## 🗓️ WEEK 11: TESTING, OPTIMIZATION & MLOPS

**Objective:** Containerize the ecosystem and ensure production-ready performance.

- [ ] **Containerization (Docker):** Write `Dockerfile`s and a comprehensive `docker-compose.yml` to spin up the entire system (Next.js, NestJS, FastAPI, Postgres, Mongo, ES, MinIO).
- [ ] **Performance Tuning:** Optimize query speeds and API calls to ensure the overall latency is under 5 seconds per response.
- [ ] **QA & Edge Cases:** Conduct rigorous anti-hallucination testing (asking non-existent laws) and verify the fallback mechanisms.
- [ ] **UI/UX Polish:** Ensure the Next.js frontend is fully responsive (mobile-friendly) and handles loading/error states gracefully.

---

## 🗓️ WEEK 12: DOCUMENTATION, GO-LIVE & FINAL REPORT

**Objective:** Wrap up the internship project, finalize documentation, and prepare for the final presentation.

- [ ] **Go-live Checklist:** Verify all database indices are optimized (HNSW for vectors, indexes for Mongo).
- [ ] **API Documentation:** Finalize the Swagger UI documentation and complete the project's `README.md` (setup instructions, env variables).
- [ ] **Internship Report:** Write the final report detailing the learned technologies, challenges faced (e.g., transitioning to Microservices, OCR integration), and proposed future improvements.
- [ ] **Final Demo:** Prepare a 10-15 slide presentation and a live demonstration of the Legal RAG Chatbot.
