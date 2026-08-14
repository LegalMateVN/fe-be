# Backend Architecture

This document describes the internal architecture of the NestJS Backend, including feature modules, authentication guards, data storage, object storage, and communication with the AI Service.

```mermaid
graph TD

    %% ==========================================
    %% Định nghĩa màu sắc các khối
    %% ==========================================
    classDef module fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px,color:#000000,rx:8px,ry:8px;
    classDef cross fill:#F3E5F5,stroke:#6A1B9A,stroke-width:2px,color:#000000,rx:8px,ry:8px;
    classDef external fill:#ECEFF1,stroke:#455A64,stroke-width:2px,color:#000000,rx:8px,ry:8px;

    %% ==========================================
    %% NestJS Backend
    %% ==========================================
    subgraph NestJS_App ["NestJS Backend Architecture"]

        %% ==========================================
        %% Cross-Cutting Security Layer
        %% ==========================================
        Guards["Guards<br/>(JWT Authentication / Role Authorization)"]:::cross

        %% ==========================================
        %% Feature Modules
        %% ==========================================
        subgraph Modules ["Feature Modules (src/modules/)"]

            AuthMod["auth<br/>(Login / Token Management)"]:::module

            UserMod["user<br/>(Account Management)"]:::module

            SessionMod["chat-session<br/>(Chat Session Management)"]:::module

            MessageMod["chat-messages<br/>(Message Management)"]:::module

            DocMod["document<br/>(Document Management)"]:::module

            MinioMod["minio<br/>(S3 Storage Integration)"]:::module

        end

    end

    %% ==========================================
    %% External Components
    %% ==========================================
    CLIENT[["Next.js Frontend"]]:::external

    PG[("PostgreSQL<br/>(Metadata)")]:::external

    MONGO[("MongoDB<br/>(Chat Messages)")]:::external

    MINIO[("MinIO Server<br/>(Object Storage)")]:::external

    AI_SVC[["FastAPI AI Service<br/>(AI Engine)"]]:::external

    %% ==========================================
    %% Request Flow
    %% ==========================================
    CLIENT -->|HTTP Request| Guards

    Guards -->|Authenticated Request| Modules

    %% ==========================================
    %% Module Interactions
    %% ==========================================

    %% Authentication & User Management
    AuthMod --> UserMod

    UserMod -->|CRUD| PG

    %% Chat Session
    SessionMod -->|CRUD| PG

    %% Chat Messages
    MessageMod -->|CRUD| MONGO

    MessageMod -->|Send Query| AI_SVC

    %% Document Management
    DocMod -->|Upload File| MinioMod

    DocMod -->|Store File Metadata| PG

    DocMod -->|Send File URL| AI_SVC

    %% Object Storage
    MinioMod -->|Put / Get Object| MINIO

    %% ==========================================
    %% NestJS Container Style
    %% ==========================================
    style NestJS_App fill:#FAFFF9,stroke:#A5D6A7,stroke-width:2px,stroke-dasharray:5 5,color:#2E7D32
```

## Architecture Overview

The backend is implemented using **NestJS** and follows a modular architecture. Each feature is organized into an independent module under `src/modules/`.

### 1. Security Layer

The **Guards** layer acts as a cross-cutting security mechanism for incoming requests.

It is responsible for:

- JWT authentication.
- Role-based authorization.
- Protecting backend resources from unauthorized access.

Requests from the Next.js Frontend are validated by the Guards before reaching the feature modules.

### 2. Feature Modules

The backend contains several feature modules:

- **auth**: Handles user authentication and token management.
- **user**: Manages user accounts and related information.
- **chat-session**: Manages chat sessions.
- **chat-messages**: Stores and manages chat messages.
- **document**: Handles document management and document metadata.
- **minio**: Provides integration with MinIO/S3-compatible object storage.

### 3. Data Storage

The backend communicates with multiple data storage systems:

- **PostgreSQL**: Stores structured data and metadata such as users, sessions, and document information.
- **MongoDB**: Stores chat messages.
- **MinIO**: Stores uploaded document files and other objects.

### 4. AI Service Integration

The `chat-messages` module communicates with the **FastAPI AI Service** to process user queries.

The `document` module also communicates with the AI Service when a document needs to be processed for the AI/RAG pipeline.

The communication between NestJS and the AI Service is performed through HTTP requests.

### 5. Document Flow

The document processing flow is:

```text
Next.js
   │
   ▼
NestJS Document Module
   │
   ├──► MinIO ──► Store File
   │
   ├──► PostgreSQL ──► Store Metadata
   │
   └──► FastAPI AI Service
             │
             ▼
        AI/RAG Pipeline
```

### 6. Chat Flow

The chat request flow is:

```text
Next.js
   │
   ▼
NestJS Guards
   │
   ▼
Chat Messages Module
   │
   ├──► MongoDB ──► Store Messages
   │
   └──► FastAPI AI Service
              │
              ▼
         Generate Response
```