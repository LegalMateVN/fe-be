````mermaid
graph TD
    %% Định nghĩa màu sắc các khối (Nodes)
    classDef frontend fill:#E3F2FD,stroke:#1565C0,stroke-width:2px,color:#000000,rx:8px,ry:8px;
    classDef backend fill:#E8F5E9,stroke:#2E7D32,stroke-width:2px,color:#000000,rx:8px,ry:8px;
    classDef ai fill:#F3E5F5,stroke:#6A1B9A,stroke-width:2px,color:#000000,rx:8px,ry:8px;
    classDef database fill:#FFF3E0,stroke:#EF6C00,stroke-width:2px,color:#000000;
    classDef external fill:#FFEBEE,stroke:#C62828,stroke-width:2px,color:#000000;

    %% Client Layer
    subgraph Client_Layer ["1. Client Layer (Frontend)"]
        UI["Next.js Web App\n(Chat UI & Admin Dashboard)"]:::frontend
    end

    %% Backend Layer
    subgraph Backend_Layer ["2. Core Backend Layer"]
        API["NestJS API Server\n(Auth, Routing, Business Logic)"]:::backend
    end

    %% AI Layer
    subgraph AI_Layer ["3. AI Engine Layer (Microservice)"]
        AI["FastAPI Server\n(RAG Pipeline via LangGraph)"]:::ai
    end

    %% Data Layer
    subgraph Data_Layer ["4. Database Layer"]
        PG[("PostgreSQL\n(users, sessions, raw_docs)")]:::database
        MONGO[("MongoDB\n(chat_messages)")]:::database
        ES[("Elasticsearch\n(Hybrid Search: BM25 + Vector)")]:::database
    end

    %% External APIs
    subgraph External_APIs ["5. External Services"]
        LLM(("OpenAI API\n(GPT-4o-mini)")):::external
    end

    %% User Interactions
    UI <-->|RESTful API| API
    API <-->|HTTP POST: Query, History| AI
    API <-->|Read / Write| PG
    API <-->|Read / Write| MONGO

    %% AI RAG Operations
    AI -.->|1. Nạp dữ liệu: Lưu Backup Chunks| PG
    AI -.->|2. Nạp dữ liệu: Index Text & Vector| ES
    AI <-->|3. Truy xuất: Hybrid Search| ES
    AI <-->|4. Sinh phản hồi: Prompt / Completion| LLM

    %% Định nghĩa màu sắc các khung bao ngoài (Subgraphs)
    style Client_Layer fill:#F8FDFF,stroke:#90CAF9,stroke-width:2px,stroke-dasharray: 5 5,color:#1565C0
    style Backend_Layer fill:#FAFFF9,stroke:#A5D6A7,stroke-width:2px,stroke-dasharray: 5 5,color:#2E7D32
    style AI_Layer fill:#FCF8FF,stroke:#CE93D8,stroke-width:2px,stroke-dasharray: 5 5,color:#6A1B9A
    style Data_Layer fill:#FFFDF8,stroke:#FFCC80,stroke-width:2px,stroke-dasharray: 5 5,color:#EF6C00
    style External_APIs fill:#FFF9FA,stroke:#EF9A9A,stroke-width:2px,stroke-dasharray: 5 5,color:#C62828
    ```
````
