# System Architecture

## General Architecture

```mermaid
graph LR

%% =========================
%% Node Styles
%% =========================
classDef frontend fill:#E3F2FD,stroke:#1565C0,stroke-width:2px,color:#000000,rx:8px,ry:8px;
classDef backend fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px,color:#000000,rx:8px,ry:8px;
classDef ai fill:#F3E5F5,stroke:#6A1B9A,stroke-width:2px,color:#000000,rx:8px,ry:8px;
classDef database fill:#FFF3E0,stroke:#EF6C00,stroke-width:2px,color:#000000;
classDef external fill:#FFEBEE,stroke:#C62828,stroke-width:2px,color:#000000;

%% =========================
%% Client Layer
%% =========================
subgraph Client_Layer["1. Client Layer"]
    UI["Next.js Web App<br/>Chat UI & Admin Dashboard"]:::frontend
end

%% =========================
%% Backend Layer
%% =========================
subgraph Backend_Layer["2. Core Backend Layer"]
    API["NestJS API Server<br/>Auth, Routing, Business Logic"]:::backend
end

%% =========================
%% AI Layer
%% =========================
subgraph AI_Layer["3. AI Engine Layer"]
    AI["FastAPI Server<br/>RAG Pipeline via LangGraph"]:::ai
end

%% =========================
%% Data Layer
%% =========================
subgraph Data_Layer["4. Data Layer"]
    PG[("PostgreSQL<br/>Users, Sessions, Raw Documents")]:::database
    MONGO[("MongoDB<br/>Chat Messages")]:::database
    ES[("Elasticsearch<br/>BM25 + Vector Search")]:::database
end

%% =========================
%% External Services
%% =========================
subgraph External_APIs["5. External Services"]
    LLM(("Gemini API<br/>(AI Studio / Vertex AI)")):::external
end

%% =========================
%% Main Communication Flow
%% =========================
UI -->|REST API| API
API -->|HTTP POST| AI

%% Backend Data Access
API -->|Read / Write| PG
API -->|Read / Write| MONGO

%% AI Data Processing
AI -->|Store Chunks| PG
AI -->|Index Text & Vector| ES
AI -->|Search Query| ES
ES -->|Search Results| AI

AI -->|Prompt| LLM
LLM -->|Completion| AI

%% =========================
%% Subgraph Styling
%% =========================
style Client_Layer fill:#F8FDFF,stroke:#90CAF9,stroke-width:2px,stroke-dasharray:5 5,color:#1565C0
style Backend_Layer fill:#FAFFF9,stroke:#A5D6A7,stroke-width:2px,stroke-dasharray:5 5,color:#2E7D32
style AI_Layer fill:#FCF8FF,stroke:#CE93D8,stroke-width:2px,stroke-dasharray:5 5,color:#6A1B9A
style Data_Layer fill:#FFFDF8,stroke:#FFCC80,stroke-width:2px,stroke-dasharray:5 5,color:#EF6C00
style External_APIs fill:#FFF9FA,stroke:#EF9A9A,stroke-width:2px,stroke-dasharray:5 5,color:#C62828