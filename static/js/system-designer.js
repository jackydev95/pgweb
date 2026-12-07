(function (global, $) {
  "use strict";

  var STORAGE_KEY = "dbai_system_design_canvas_v1";

  var CATEGORY_META = {
    client:  { label: "Clients",     color: "#0284c7", bg: "#e0f2fe", border: "#7dd3fc" },
    edge:    { label: "Edge & Net",  color: "#008ddd", bg: "#e6f4fd", border: "#93cdf4" },
    service: { label: "Services",    color: "#2563eb", bg: "#eff6ff", border: "#93c5fd" },
    data:    { label: "Data Store",  color: "#059669", bg: "#ecfdf5", border: "#6ee7b7" },
    queue:   { label: "Messaging",   color: "#d97706", bg: "#fffbeb", border: "#fcd34d" },
    ai:      { label: "AI & Obs",    color: "#7c3aed", bg: "#f5f3ff", border: "#c4b5fd" }
  };

  var ICONS = {
    web:      '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    mobile:   '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
    game:     '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4"/><circle cx="15.5" cy="11" r="1"/><circle cx="17.5" cy="13" r="1"/></svg>',
    cdn:      '<svg class="ui-ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M2 12h20M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    lb:       '<svg class="ui-ico" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="19" cy="12" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M7.5 12h9M7.5 11l9-4.5M7.5 13l9 4.5"/></svg>',
    gateway:  '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
    service:  '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><line x1="7" y1="7.5" x2="7.01" y2="7.5"/><line x1="7" y1="16.5" x2="7.01" y2="16.5"/></svg>',
    auth:     '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    worker:   '<svg class="ui-ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9l-.06-.06a2 2 0 1 1 2.83-2.83L7.43 6.17A1.65 1.65 0 0 0 9 5.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    postgres: '<svg class="ui-ico" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>',
    redis:    '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
    storage:  '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    search:   '<svg class="ui-ico" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    queue:    '<svg class="ui-ico" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="4" rx="1"/><rect x="3" y="11" width="18" height="4" rx="1"/><rect x="3" y="17" width="18" height="4" rx="1"/></svg>',
    ws:       '<svg class="ui-ico" viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    ai:       '<svg class="ui-ico" viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z"/></svg>',
    obs:      '<svg class="ui-ico" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>'
  };

  var PALETTE_ITEMS = [
    { type: "web",      category: "client",  icon: "web",      title: "Web App",        subtitle: "Next.js / React SPA" },
    { type: "mobile",   category: "client",  icon: "mobile",   title: "Mobile App",     subtitle: "iOS / Android" },
    { type: "game",     category: "client",  icon: "game",     title: "Game Client",    subtitle: "Unity / Unreal" },
    { type: "cdn",      category: "edge",    icon: "cdn",      title: "CDN / Edge",     subtitle: "Cloudflare / CloudFront" },
    { type: "lb",       category: "edge",    icon: "lb",       title: "Load Balancer",  subtitle: "Nginx / ALB L7" },
    { type: "gateway",  category: "edge",    icon: "gateway",  title: "API Gateway",    subtitle: "Rate Limit · Auth" },
    { type: "service",  category: "service", icon: "service",  title: "Microservice",   subtitle: "Go / Spring / Node" },
    { type: "auth",     category: "service", icon: "auth",     title: "Auth / IAM",     subtitle: "OAuth2 · JWT · RBAC" },
    { type: "worker",   category: "service", icon: "worker",   title: "Async Worker",   subtitle: "Cron / Job Consumer" },
    { type: "postgres", category: "data",    icon: "postgres", title: "PostgreSQL",     subtitle: "Primary / Read Replica" },
    { type: "redis",    category: "data",    icon: "redis",    title: "Redis Cache",    subtitle: "In-Memory · Pub/Sub" },
    { type: "storage",  category: "data",    icon: "storage",  title: "Object Storage", subtitle: "S3 / R2 / MinIO" },
    { type: "search",   category: "data",    icon: "search",   title: "Search / Vector",subtitle: "OpenSearch / pgvector" },
    { type: "queue",    category: "queue",   icon: "queue",    title: "Kafka / Queue",  subtitle: "Event Streaming" },
    { type: "ws",       category: "queue",   icon: "ws",       title: "WebSocket Hub",  subtitle: "Realtime Socket" },
    { type: "ai",       category: "ai",      icon: "ai",       title: "AI / LLM Engine",subtitle: "Gemini / OpenAI / RAG" },
    { type: "obs",      category: "ai",      icon: "obs",      title: "Observability",  subtitle: "OTel · Grafana · Logs" }
  ];

  var SYSTEM_TEMPLATES = {
    game_arch: {
      id: "game_arch",
      category: "Game",
      scale: "100k+ CCU · <25ms",
      summary: "Kiến trúc Game Online / Mobile chịu tải cao: Anycast LB, WebSocket phòng chơi realtime, Core API tách ví/kho đồ, Redis Leaderboard & Kafka analytics.",
      name: "Game Server High-Concurrency",
      nodes: [
        { id: "n1", category: "client",  icon: "game",     title: "Game Clients",      subtitle: "Unity / Mobile · TCP/UDP", x: 32,  y: 160, notes: "100k CCU" },
        { id: "n2", category: "edge",    icon: "lb",       title: "Global Edge LB",    subtitle: "Anycast + DDoS Shield",    x: 268, y: 160, notes: "<25ms latency" },
        { id: "n3", category: "queue",   icon: "ws",       title: "Realtime Gateway",  subtitle: "WebSocket / gRPC Stream",  x: 504, y: 64,  notes: "Stateful rooms" },
        { id: "n4", category: "service", icon: "service",  title: "Core Game API",     subtitle: "Go · Inventory / Wallet",  x: 504, y: 248, notes: "ACID tx" },
        { id: "n5", category: "data",    icon: "redis",    title: "Redis Cluster",     subtitle: "Leaderboard · Session",    x: 752, y: 64,  notes: "Sorted Sets" },
        { id: "n6", category: "data",    icon: "postgres", title: "PostgreSQL 18",     subtitle: "Players · Wallets · Items",x: 752, y: 204, notes: "Primary + Replica" },
        { id: "n7", category: "queue",   icon: "queue",    title: "Kafka Events",      subtitle: "Match Logs · Analytics",   x: 752, y: 344, notes: "Async pipeline" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "TLS / QUIC",  style: "solid" },
        { id: "e2", from: "n2", to: "n3", label: "WSS",         style: "solid" },
        { id: "e3", from: "n2", to: "n4", label: "HTTPS/gRPC",  style: "solid" },
        { id: "e4", from: "n3", to: "n5", label: "ZADD / PubSub", style: "solid" },
        { id: "e5", from: "n4", to: "n6", label: "SQL Tx",      style: "solid" },
        { id: "e6", from: "n4", to: "n5", label: "Cache",       style: "dashed" },
        { id: "e7", from: "n4", to: "n7", label: "Match Event", style: "dashed" }
      ]
    },
    ecommerce_arch: {
      id: "ecommerce_arch",
      category: "Web",
      scale: "50k RPS · 99.95% SLA",
      summary: "Sàn thương mại điện tử chuẩn Production: CDN cache tài nguyên tĩnh, API Gateway, tách riêng Catalog đọc nhiều và Order/Payment ACID + Queue hậu xử lý.",
      name: "Web E-Commerce Production",
      nodes: [
        { id: "n1", category: "client",  icon: "web",      title: "Web & Mobile Shop", subtitle: "Next.js SSR + App",        x: 32,  y: 168, notes: "SEO + PWA" },
        { id: "n2", category: "edge",    icon: "cdn",      title: "CDN & WAF",         subtitle: "Static Assets + Cache",    x: 256, y: 76,  notes: "95% cache hit" },
        { id: "n3", category: "edge",    icon: "gateway",  title: "API Gateway",       subtitle: "Auth · Rate Limit",        x: 256, y: 236, notes: "JWT verify" },
        { id: "n4", category: "service", icon: "service",  title: "Catalog Service",   subtitle: "Products & Search",        x: 492, y: 76,  notes: "Read-heavy" },
        { id: "n5", category: "service", icon: "service",  title: "Order & Payment",   subtitle: "Checkout · Idempotent",    x: 492, y: 236, notes: "Saga pattern" },
        { id: "n6", category: "data",    icon: "redis",    title: "Redis Cache",       subtitle: "Cart · Hot Products",      x: 744, y: 48,  notes: "TTL 5m" },
        { id: "n7", category: "data",    icon: "postgres", title: "PostgreSQL",        subtitle: "Orders · Users · Items",   x: 744, y: 196, notes: "ACID Primary" },
        { id: "n8", category: "queue",   icon: "queue",    title: "Order Queue",       subtitle: "Email · Shipping Worker",  x: 744, y: 340, notes: "At-least-once" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "HTTPS",        style: "solid" },
        { id: "e2", from: "n1", to: "n3", label: "REST / JSON",  style: "solid" },
        { id: "e3", from: "n3", to: "n4", label: "gRPC",         style: "solid" },
        { id: "e4", from: "n3", to: "n5", label: "gRPC",         style: "solid" },
        { id: "e5", from: "n4", to: "n6", label: "Cache Lookup", style: "dashed" },
        { id: "e6", from: "n4", to: "n7", label: "Read Replica", style: "solid" },
        { id: "e7", from: "n5", to: "n7", label: "Write Tx",     style: "solid" },
        { id: "e8", from: "n5", to: "n8", label: "OrderPaid",    style: "dashed" }
      ]
    },
    saas_arch: {
      id: "saas_arch",
      category: "SaaS",
      scale: "Multi-Tenant · RBAC",
      summary: "Nền tảng Web SaaS B2B: định tuyến theo tổ chức, SSO/OIDC, PostgreSQL Row-Level Security (RLS) cô lập dữ liệu tenant, Billing Worker và OTel Tracing.",
      name: "Web SaaS Multi-Tenant B2B",
      nodes: [
        { id: "n1", category: "client",  icon: "web",      title: "SaaS Dashboard",    subtitle: "React / TypeScript",       x: 32,  y: 164, notes: "Multi-org UI" },
        { id: "n2", category: "edge",    icon: "gateway",  title: "API Gateway",       subtitle: "Tenant Routing · TLS",     x: 264, y: 164, notes: "Per-org quota" },
        { id: "n3", category: "service", icon: "auth",     title: "Auth & SSO",        subtitle: "OIDC · SAML · RBAC",       x: 500, y: 56,  notes: "Keycloak / Clerk" },
        { id: "n4", category: "service", icon: "service",  title: "Core Tenant API",   subtitle: "Spring Boot / Go",         x: 500, y: 196, notes: "Stateless" },
        { id: "n5", category: "service", icon: "worker",   title: "Billing & Webhooks",subtitle: "Stripe Sync · Retries",    x: 500, y: 336, notes: "Background" },
        { id: "n6", category: "data",    icon: "postgres", title: "PostgreSQL (RLS)",  subtitle: "Tenant Isolation + Audit", x: 752, y: 140, notes: "Row-Level Sec" },
        { id: "n7", category: "ai",      icon: "obs",      title: "OTel & Grafana",    subtitle: "Traces · Metrics · Alerts",x: 752, y: 296, notes: "SLO 99.95%" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "HTTPS",        style: "solid" },
        { id: "e2", from: "n2", to: "n3", label: "Verify JWT",   style: "solid" },
        { id: "e3", from: "n2", to: "n4", label: "API Call",     style: "solid" },
        { id: "e4", from: "n4", to: "n6", label: "SQL + org_id", style: "solid" },
        { id: "e5", from: "n5", to: "n6", label: "Update Plan",  style: "solid" },
        { id: "e6", from: "n4", to: "n7", label: "OTLP Spans",   style: "dashed" }
      ]
    },
    fintech_arch: {
      id: "fintech_arch",
      category: "Fintech",
      scale: "Zero Data Loss · RPO=0",
      summary: "Hệ thống ví điện tử / thanh toán ngân hàng: Zero-Trust mTLS, chống lặp giao dịch Idempotency, Double-Entry Ledger SERIALIZABLE và Kafka chấm điểm gian lận.",
      name: "Fintech Wallet & Ledger",
      nodes: [
        { id: "n1", category: "client",  icon: "mobile",   title: "Banking App",       subtitle: "iOS / Android · Biometric",x: 32,  y: 164, notes: "TLS Pinning" },
        { id: "n2", category: "edge",    icon: "gateway",  title: "WAF + API Gateway", subtitle: "mTLS · Idempotency Key",   x: 264, y: 164, notes: "Zero Trust" },
        { id: "n3", category: "service", icon: "service",  title: "Payment Orchestrator", subtitle: "Transfers · KYC Check", x: 500, y: 92,  notes: "Idempotent" },
        { id: "n4", category: "service", icon: "service",  title: "Ledger Engine",     subtitle: "Double-Entry Accounting",  x: 500, y: 248, notes: "Serializable" },
        { id: "n5", category: "data",    icon: "postgres", title: "PostgreSQL Primary",subtitle: "ACID Ledger + Sync Standby",x: 752, y: 168, notes: "RPO = 0" },
        { id: "n6", category: "queue",   icon: "queue",    title: "Kafka Fraud Stream",subtitle: "Realtime Risk Scoring",    x: 752, y: 320, notes: "Outbox pattern" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "mTLS HTTPS",   style: "solid" },
        { id: "e2", from: "n2", to: "n3", label: "Idemp-Key",    style: "solid" },
        { id: "e3", from: "n3", to: "n4", label: "Post Entries", style: "solid" },
        { id: "e4", from: "n4", to: "n5", label: "SERIALIZABLE", style: "solid" },
        { id: "e5", from: "n4", to: "n6", label: "Tx Event",     style: "dashed" }
      ]
    },
    ai_rag_arch: {
      id: "ai_rag_arch",
      category: "AI",
      scale: "Hybrid Vector + LLM",
      summary: "Hệ thống AI Copilot & RAG hiện đại: Streaming SSE, AI Gateway quản lý budget & fallback nhiều LLM, Agent Orchestrator truy xuất pgvector + S3 pipeline.",
      name: "AI Copilot & RAG Platform",
      nodes: [
        { id: "n1", category: "client",  icon: "web",      title: "AI Studio Client",  subtitle: "Streaming SSE Chat UI",    x: 32,  y: 164, notes: "Desktop / Web" },
        { id: "n2", category: "edge",    icon: "gateway",  title: "AI Gateway",        subtitle: "Token Budget · Fallback",  x: 264, y: 164, notes: "Multi-provider" },
        { id: "n3", category: "ai",      icon: "ai",       title: "Agent Orchestrator",subtitle: "Tools · Memory · Guard",   x: 500, y: 100, notes: "Prompt Engine" },
        { id: "n4", category: "service", icon: "worker",   title: "Ingestion Worker",  subtitle: "Chunking & Embeddings",    x: 500, y: 264, notes: "Async Batch" },
        { id: "n5", category: "ai",      icon: "ai",       title: "LLM Providers",     subtitle: "Gemini · Claude · Ollama", x: 752, y: 48,  notes: "Streaming" },
        { id: "n6", category: "data",    icon: "search",   title: "PostgreSQL + pgvector", subtitle: "HNSW Vector + Metadata",x: 752, y: 196, notes: "Hybrid Search" },
        { id: "n7", category: "data",    icon: "storage",  title: "Object Storage",    subtitle: "PDFs · Docs · Datasets",   x: 752, y: 340, notes: "S3 / R2" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "SSE Stream",   style: "solid" },
        { id: "e2", from: "n2", to: "n3", label: "Route",        style: "solid" },
        { id: "e3", from: "n3", to: "n5", label: "Inference",    style: "solid" },
        { id: "e4", from: "n3", to: "n6", label: "Top-K Vector", style: "solid" },
        { id: "e5", from: "n4", to: "n6", label: "Upsert Vec",   style: "dashed" },
        { id: "e6", from: "n4", to: "n7", label: "Read Docs",    style: "dashed" }
      ]
    },
    chat_realtime: {
      id: "chat_realtime",
      category: "Realtime",
      scale: "1M+ Connections",
      summary: "Ứng dụng Chat & Thông báo thời gian thực (kiểu Slack / WhatsApp): Cụm WebSocket Gateway, quản lý Online Presence qua Redis Pub/Sub, lưu tin nhắn bền vững & Push Worker.",
      name: "Realtime Chat & Notification",
      nodes: [
        { id: "n1", category: "client",  icon: "mobile",   title: "Chat Apps",         subtitle: "Web · iOS · Android",      x: 32,  y: 164, notes: "Persistent WSS" },
        { id: "n2", category: "edge",    icon: "lb",       title: "L4/L7 Load Balancer",subtitle: "Sticky WSS Connections",  x: 264, y: 164, notes: "TLS Termination" },
        { id: "n3", category: "queue",   icon: "ws",       title: "WebSocket Cluster", subtitle: "Go / Elixir Nodes",        x: 500, y: 76,  notes: "100k conn/node" },
        { id: "n4", category: "service", icon: "service",  title: "Presence & Chat API",subtitle: "Channels · Unread Count", x: 500, y: 248, notes: "REST + gRPC" },
        { id: "n5", category: "data",    icon: "redis",    title: "Redis Pub/Sub",     subtitle: "Cross-Node Fanout · TTL",  x: 752, y: 48,  notes: "Sub-ms relay" },
        { id: "n6", category: "data",    icon: "postgres", title: "PostgreSQL",        subtitle: "Partitioned Messages",     x: 752, y: 196, notes: "By month/room" },
        { id: "n7", category: "service", icon: "worker",   title: "Push Notif Worker", subtitle: "APNs · FCM · Email",       x: 752, y: 340, notes: "Offline users" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "WSS / HTTPS",  style: "solid" },
        { id: "e2", from: "n2", to: "n3", label: "Socket",       style: "solid" },
        { id: "e3", from: "n2", to: "n4", label: "History API",  style: "solid" },
        { id: "e4", from: "n3", to: "n5", label: "Publish Msg",  style: "solid" },
        { id: "e5", from: "n3", to: "n6", label: "Persist Msg",  style: "solid" },
        { id: "e6", from: "n4", to: "n6", label: "Read Thread",  style: "solid" },
        { id: "e7", from: "n3", to: "n7", label: "Offline Push", style: "dashed" }
      ]
    },
    video_streaming: {
      id: "video_streaming",
      category: "Media",
      scale: "Global VOD · HLS/DASH",
      summary: "Nền tảng Video Streaming / VOD (kiểu YouTube / Netflix): Upload trực tiếp S3, Worker transcode đa độ phân giải HLS/DASH, phân phối qua Multi-CDN và AI Recommendation.",
      name: "Video Streaming & VOD Platform",
      nodes: [
        { id: "n1", category: "client",  icon: "web",      title: "Player Clients",    subtitle: "Web · SmartTV · Mobile",   x: 32,  y: 164, notes: "Adaptive HLS" },
        { id: "n2", category: "edge",    icon: "cdn",      title: "Multi-CDN Edge",    subtitle: "HLS Chunks · Edge Cache",  x: 264, y: 64,  notes: "98% offload" },
        { id: "n3", category: "edge",    icon: "gateway",  title: "API Gateway",       subtitle: "Signed Upload URLs",       x: 264, y: 248, notes: "Auth + Quota" },
        { id: "n4", category: "data",    icon: "storage",  title: "Object Storage",    subtitle: "Raw + 4K/1080p/720p HLS",  x: 500, y: 64,  notes: "S3 / R2" },
        { id: "n5", category: "service", icon: "worker",   title: "Transcoder Fleet",  subtitle: "FFmpeg GPU Workers",       x: 500, y: 204, notes: "DAG Pipeline" },
        { id: "n6", category: "ai",      icon: "ai",       title: "RecSys Engine",     subtitle: "Feed & Watch-Next ML",     x: 500, y: 344, notes: "Personalization" },
        { id: "n7", category: "data",    icon: "postgres", title: "PostgreSQL",        subtitle: "Videos · Channels · Views",x: 752, y: 204, notes: "Metadata" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "HLS Stream",   style: "solid" },
        { id: "e2", from: "n2", to: "n4", label: "Origin Pull",  style: "solid" },
        { id: "e3", from: "n1", to: "n3", label: "Upload / API", style: "solid" },
        { id: "e4", from: "n3", to: "n5", label: "Encode Job",   style: "dashed" },
        { id: "e5", from: "n5", to: "n4", label: "Write Chunks", style: "solid" },
        { id: "e6", from: "n5", to: "n7", label: "Mark Ready",   style: "solid" },
        { id: "e7", from: "n3", to: "n6", label: "Get Feed",     style: "solid" },
        { id: "e8", from: "n6", to: "n7", label: "Metadata",     style: "dashed" }
      ]
    },
    social_newsfeed: {
      id: "social_newsfeed",
      category: "Social",
      scale: "Read-Heavy 100:1",
      summary: "Mạng xã hội & Newsfeed (kiểu X / Threads): Kết hợp Fanout-on-Write vào Redis Timeline cho user thường và Fanout-on-Read cho người nổi tiếng (celebrity hybrid).",
      name: "Social Newsfeed & Timeline",
      nodes: [
        { id: "n1", category: "client",  icon: "mobile",   title: "Social App",        subtitle: "Feed · Stories · Search",  x: 32,  y: 164, notes: "Infinite scroll" },
        { id: "n2", category: "edge",    icon: "gateway",  title: "Edge API Gateway",  subtitle: "Rate Limit · Auth",        x: 264, y: 164, notes: "GraphQL / REST" },
        { id: "n3", category: "service", icon: "service",  title: "Post & Graph API",  subtitle: "Create Post · Follow",     x: 500, y: 64,  notes: "Write path" },
        { id: "n4", category: "service", icon: "service",  title: "Feed Ranker",       subtitle: "Merge Redis + Celebs",     x: 500, y: 204, notes: "<50ms p99" },
        { id: "n5", category: "queue",   icon: "queue",    title: "Fanout Queue",      subtitle: "Kafka Async Fanout",       x: 500, y: 344, notes: "Decoupled" },
        { id: "n6", category: "data",    icon: "redis",    title: "Redis Timelines",   subtitle: "Pre-computed Feed Lists",  x: 752, y: 100, notes: "Top 500 IDs" },
        { id: "n7", category: "data",    icon: "postgres", title: "PostgreSQL Shards", subtitle: "Posts · Follows · Likes",  x: 752, y: 260, notes: "Sharded by user" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "HTTPS",        style: "solid" },
        { id: "e2", from: "n2", to: "n3", label: "POST /posts",  style: "solid" },
        { id: "e3", from: "n2", to: "n4", label: "GET /feed",    style: "solid" },
        { id: "e4", from: "n3", to: "n7", label: "Insert Post",  style: "solid" },
        { id: "e5", from: "n3", to: "n5", label: "PostCreated",  style: "dashed" },
        { id: "e6", from: "n5", to: "n6", label: "Fanout IDs",   style: "dashed" },
        { id: "e7", from: "n4", to: "n6", label: "LRANGE Feed",  style: "solid" },
        { id: "e8", from: "n4", to: "n7", label: "Hydrate",      style: "solid" }
      ]
    },
    ride_hailing: {
      id: "ride_hailing",
      category: "Geo",
      scale: "Realtime Geo-Matching",
      summary: "Hệ thống gọi xe & giao hàng (kiểu Grab / Uber): Cập nhật tọa độ tài xế 3 giây/lần vào Redis GEO, Matching Engine tìm xe gần nhất, quản lý chuyến đi ACID trên PostgreSQL.",
      name: "Ride-Hailing & Delivery Dispatch",
      nodes: [
        { id: "n1", category: "client",  icon: "mobile",   title: "Rider & Driver Apps",subtitle: "GPS Ping 3s · Live Map",  x: 32,  y: 164, notes: "Dual apps" },
        { id: "n2", category: "edge",    icon: "lb",       title: "Geo Load Balancer", subtitle: "Region Routing + WSS",     x: 264, y: 164, notes: "Multi-city" },
        { id: "n3", category: "queue",   icon: "ws",       title: "Location Ingestion",subtitle: "High-freq GPS Stream",     x: 500, y: 64,  notes: "500k pings/s" },
        { id: "n4", category: "service", icon: "service",  title: "Dispatch & Pricing",subtitle: "Driver Match · Surge",     x: 500, y: 204, notes: "Geo radius" },
        { id: "n5", category: "service", icon: "service",  title: "Trip & Payment",    subtitle: "Booking State Machine",    x: 500, y: 344, notes: "ACID Trips" },
        { id: "n6", category: "data",    icon: "redis",    title: "Redis GEO Index",   subtitle: "Active Drivers · Geohash", x: 752, y: 100, notes: "GEOSEARCH" },
        { id: "n7", category: "data",    icon: "postgres", title: "PostgreSQL + PostGIS",subtitle: "Trips · Drivers · Receipts",x: 752, y: 268, notes: "Spatial SQL" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "WSS / HTTPS",  style: "solid" },
        { id: "e2", from: "n2", to: "n3", label: "GPS Stream",   style: "solid" },
        { id: "e3", from: "n2", to: "n4", label: "Request Ride", style: "solid" },
        { id: "e4", from: "n3", to: "n6", label: "GEOADD",       style: "solid" },
        { id: "e5", from: "n4", to: "n6", label: "Find Nearby",  style: "solid" },
        { id: "e6", from: "n4", to: "n5", label: "Create Trip",  style: "solid" },
        { id: "e7", from: "n5", to: "n7", label: "Persist Trip", style: "solid" }
      ]
    },
    iot_telemetry: {
      id: "iot_telemetry",
      category: "IoT",
      scale: "High-Write Time-Series",
      summary: "Pipeline thu thập dữ liệu cảm biến IoT thời gian thực: MQTT Broker, Kafka đệm đỉnh tải, Stream Aggregator tổng hợp theo cửa sổ thời gian vào PostgreSQL/Timescale & Alerting.",
      name: "IoT Telemetry & Time-Series",
      nodes: [
        { id: "n1", category: "client",  icon: "worker",   title: "IoT Edge Devices",  subtitle: "Sensors · MQTT / CoAP",    x: 32,  y: 164, notes: "50k devices" },
        { id: "n2", category: "edge",    icon: "gateway",  title: "MQTT Edge Broker",  subtitle: "EMQX · Device mTLS",       x: 264, y: 164, notes: "QoS 1" },
        { id: "n3", category: "queue",   icon: "queue",    title: "Kafka Telemetry",   subtitle: "Partitioned by device_id", x: 500, y: 164, notes: "Buffer spikes" },
        { id: "n4", category: "service", icon: "worker",   title: "Stream Aggregator", subtitle: "1m / 1h Rollup Workers",   x: 752, y: 64,  notes: "Batch COPY" },
        { id: "n5", category: "data",    icon: "postgres", title: "PostgreSQL Timescale",subtitle: "Hypertables · Compressed",x: 752, y: 204, notes: "90% compress" },
        { id: "n6", category: "ai",      icon: "obs",      title: "Alerts & Grafana",  subtitle: "Anomaly Detection · Dash", x: 752, y: 344, notes: "Realtime SLA" }
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2", label: "MQTT TLS",     style: "solid" },
        { id: "e2", from: "n2", to: "n3", label: "Produce",      style: "solid" },
        { id: "e3", from: "n3", to: "n4", label: "Consume Batch",style: "dashed" },
        { id: "e4", from: "n4", to: "n5", label: "Bulk INSERT",  style: "solid" },
        { id: "e5", from: "n3", to: "n6", label: "Alert Rules",  style: "dashed" },
        { id: "e6", from: "n6", to: "n5", label: "Query Series", style: "solid" }
      ]
    },
    blank: {
      id: "blank",
      category: "Custom",
      scale: "Tự do thiết kế",
      summary: "Canvas trống để tự kéo-thả 17 khối thành phần và vẽ kiến trúc hệ thống của riêng bạn từ đầu.",
      name: "Blank Canvas (Tự vẽ từ đầu)",
      nodes: [],
      edges: []
    }
  };

  var state = {
    templateId: "game_arch",
    nodes: [],
    edges: [],
    selectedNodeId: null,
    selectedEdgeId: null,
    connectMode: false,
    connectFromId: null,
    zoom: 1,
    history: [],
    templateGalleryCat: "All",
    initialized: false
  };

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function nextId(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" + Math.floor(Math.random() * 999);
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pushUndo() {
    state.history.push(cloneData({ nodes: state.nodes, edges: state.edges }));
    if (state.history.length > 30) state.history.shift();
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        templateId: state.templateId,
        nodes: state.nodes,
        edges: state.edges
      }));
    } catch (e) { /* ignore */ }
  }

  function loadInitialState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          state.templateId = parsed.templateId || "custom";
          state.nodes = parsed.nodes;
          state.edges = parsed.edges;
          return;
        }
      }
    } catch (e) { /* ignore */ }
    loadTemplate("game_arch", true);
  }

  function loadTemplate(templateId, skipHistory) {
    var tpl = SYSTEM_TEMPLATES[templateId] || SYSTEM_TEMPLATES.game_arch;
    if (!skipHistory) pushUndo();
    state.templateId = tpl.id;
    state.nodes = cloneData(tpl.nodes);
    state.edges = cloneData(tpl.edges);
    state.selectedNodeId = null;
    state.selectedEdgeId = null;
    state.connectFromId = null;
    persistState();
    $("#sys_template_select").val(tpl.id);
    render();
  }

  function getNode(id) {
    for (var i = 0; i < state.nodes.length; i++) {
      if (state.nodes[i].id === id) return state.nodes[i];
    }
    return null;
  }

  function getEdge(id) {
    for (var i = 0; i < state.edges.length; i++) {
      if (state.edges[i].id === id) return state.edges[i];
    }
    return null;
  }

  function addNodeFromPalette(item) {
    pushUndo();
    var offset = (state.nodes.length % 6) * 28;
    var node = {
      id: nextId("n"),
      category: item.category,
      icon: item.icon,
      title: item.title,
      subtitle: item.subtitle,
      notes: "",
      x: 80 + offset,
      y: 70 + offset
    };
    state.nodes.push(node);
    state.selectedNodeId = node.id;
    state.selectedEdgeId = null;
    persistState();
    render();
  }

  function addEdge(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    // Prevent exact duplicate edge
    for (var i = 0; i < state.edges.length; i++) {
      if (state.edges[i].from === fromId && state.edges[i].to === toId) {
        state.selectedEdgeId = state.edges[i].id;
        state.selectedNodeId = null;
        render();
        return;
      }
    }
    pushUndo();
    var toNode = getNode(toId);
    var defaultLabel = "HTTPS";
    if (toNode) {
      if (toNode.icon === "postgres") defaultLabel = "SQL";
      else if (toNode.icon === "redis") defaultLabel = "Cache";
      else if (toNode.icon === "queue") defaultLabel = "Async Event";
      else if (toNode.icon === "ws") defaultLabel = "WSS";
      else if (toNode.icon === "ai") defaultLabel = "Inference";
      else if (toNode.icon === "service") defaultLabel = "gRPC / REST";
    }
    var edge = {
      id: nextId("e"),
      from: fromId,
      to: toId,
      label: defaultLabel,
      style: (toNode && (toNode.category === "queue" || toNode.icon === "obs")) ? "dashed" : "solid"
    };
    state.edges.push(edge);
    state.selectedEdgeId = edge.id;
    state.selectedNodeId = null;
    persistState();
    render();
  }

  function deleteSelected() {
    if (state.selectedNodeId) {
      pushUndo();
      var nid = state.selectedNodeId;
      state.nodes = state.nodes.filter(function (n) { return n.id !== nid; });
      state.edges = state.edges.filter(function (e) { return e.from !== nid && e.to !== nid; });
      state.selectedNodeId = null;
      if (state.connectFromId === nid) state.connectFromId = null;
      persistState();
      render();
    } else if (state.selectedEdgeId) {
      pushUndo();
      var eid = state.selectedEdgeId;
      state.edges = state.edges.filter(function (e) { return e.id !== eid; });
      state.selectedEdgeId = null;
      persistState();
      render();
    }
  }

  function autoLayoutNodes() {
    if (!state.nodes.length) return;
    pushUndo();
    var tierOrder = { client: 0, edge: 1, service: 2, queue: 2, data: 3, ai: 3 };
    var tiers = [[], [], [], []];
    for (var i = 0; i < state.nodes.length; i++) {
      var n = state.nodes[i];
      var t = tierOrder[n.category] != null ? tierOrder[n.category] : 2;
      tiers[t].push(n);
    }
    var colX = [36, 276, 516, 768];
    for (var c = 0; c < tiers.length; c++) {
      var list = tiers[c];
      for (var r = 0; r < list.length; r++) {
        list[r].x = colX[c];
        list[r].y = 56 + r * 124;
      }
    }
    persistState();
    render();
  }

  function generateMermaidFlowchart() {
    if (!state.nodes.length) {
      return "flowchart LR\n  %% Thêm các khối vào canvas để sinh sơ đồ Mermaid";
    }
    var lines = ["flowchart LR"];
    for (var i = 0; i < state.nodes.length; i++) {
      var n = state.nodes[i];
      var safeId = n.id.replace(/[^a-zA-Z0-9_]/g, "_");
      var label = (n.title + (n.subtitle ? "\\n" + n.subtitle : "")).replace(/"/g, "'");
      if (n.category === "data") {
        lines.push("  " + safeId + '[("' + label + '")]');
      } else {
        lines.push("  " + safeId + '["' + label + '"]');
      }
    }
    for (var j = 0; j < state.edges.length; j++) {
      var e = state.edges[j];
      var fromId = e.from.replace(/[^a-zA-Z0-9_]/g, "_");
      var toId = e.to.replace(/[^a-zA-Z0-9_]/g, "_");
      var arrow = e.style === "dashed" ? "-.->" : "-->";
      var lbl = e.label ? "|" + e.label.replace(/\|/g, "/") + "|" : "";
      lines.push("  " + fromId + " " + arrow + lbl + " " + toId);
    }
    return lines.join("\n");
  }

  function buildExportSvgString() {
    var maxX = 1040;
    var maxY = 540;
    var nodeW = 192;
    var nodeH = 82;

    for (var i = 0; i < state.nodes.length; i++) {
      maxX = Math.max(maxX, state.nodes[i].x + nodeW + 70);
      maxY = Math.max(maxY, state.nodes[i].y + nodeH + 70);
    }

    var edgeParts = [];
    for (var eIdx = 0; eIdx < state.edges.length; eIdx++) {
      var e = state.edges[eIdx];
      var s = getNode(e.from);
      var t = getNode(e.to);
      if (!s || !t) continue;
      var geom = computeEdgeGeometry(s.x, s.y, nodeW, nodeH, t.x, t.y, nodeW, nodeH);
      var dash = e.style === "dashed" ? ' stroke-dasharray="6 4"' : "";
      edgeParts.push(
        '<path d="M ' + geom.x1 + ' ' + geom.y1 + ' C ' + geom.c1x + ' ' + geom.y1 + ', ' + geom.c2x + ' ' + geom.y2 + ', ' + geom.x2 + ' ' + geom.y2 +
        '" fill="none" stroke="#008ddd" stroke-width="2.2"' + dash + ' marker-end="url(#sys-exp-arrow)"/>'
      );
      if (e.label) {
        edgeParts.push(
          '<rect x="' + (geom.midX - 42) + '" y="' + (geom.midY - 11) + '" width="84" height="20" rx="10" fill="#ffffff" stroke="#b8ddf6" stroke-width="1"/>' +
          '<text x="' + geom.midX + '" y="' + (geom.midY + 3) + '" text-anchor="middle" font-family="monospace" font-size="10.5" font-weight="600" fill="#005b96">' + escapeXml(e.label) + "</text>"
        );
      }
    }

    var nodeParts = [];
    for (var nIdx = 0; nIdx < state.nodes.length; nIdx++) {
      var n = state.nodes[nIdx];
      var meta = CATEGORY_META[n.category] || CATEGORY_META.service;
      nodeParts.push(
        '<rect x="' + n.x + '" y="' + n.y + '" width="' + nodeW + '" height="' + nodeH + '" rx="10" fill="#ffffff" stroke="' + meta.border + '" stroke-width="2"/>' +
        '<rect x="' + n.x + '" y="' + n.y + '" width="' + nodeW + '" height="22" rx="10" fill="' + meta.bg + '"/>' +
        '<text x="' + (n.x + 10) + '" y="' + (n.y + 15) + '" font-family="sans-serif" font-size="10" font-weight="700" fill="' + meta.color + '">' + escapeXml(meta.label.toUpperCase()) + "</text>" +
        '<text x="' + (n.x + 10) + '" y="' + (n.y + 43) + '" font-family="sans-serif" font-size="13" font-weight="700" fill="#0e2439">' + escapeXml(n.title) + "</text>" +
        '<text x="' + (n.x + 10) + '" y="' + (n.y + 62) + '" font-family="monospace" font-size="10.5" fill="#536c84">' + escapeXml(n.subtitle || "") + "</text>"
      );
    }

    return (
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + maxX + '" height="' + maxY + '" viewBox="0 0 ' + maxX + ' ' + maxY + '">\n' +
      '<defs><marker id="sys-exp-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto"><polygon points="0 0, 9 3.5, 0 7" fill="#008ddd"/></marker></defs>\n' +
      '<rect width="100%" height="100%" fill="#f7fbfe"/>\n' +
      edgeParts.join("\n") + "\n" +
      nodeParts.join("\n") + "\n</svg>"
    );
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportPNG() {
    var svgStr = buildExportSvgString();
    var img = new Image();
    var svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    var url = URL.createObjectURL(svgBlob);
    img.onload = function () {
      var scale = 2;
      var canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      var ctx = canvas.getContext("2d");
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob(function (pngBlob) {
        if (!pngBlob) return;
        var pngUrl = URL.createObjectURL(pngBlob);
        var a = document.createElement("a");
        a.href = pngUrl;
        a.download = "system-design.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(pngUrl); }, 1000);
      }, "image/png");
    };
    img.src = url;
  }

  function computeEdgeGeometry(sx, sy, sw, sh, tx, ty, tw, th) {
    var y1 = sy + sh / 2;
    var y2 = ty + th / 2;
    var x1, x2, c1x, c2x;
    if (sx + sw <= tx + 10) {
      x1 = sx + sw;
      x2 = tx;
      var dx = Math.max(46, (x2 - x1) * 0.45);
      c1x = x1 + dx;
      c2x = x2 - dx;
    } else if (tx + tw <= sx + 10) {
      x1 = sx;
      x2 = tx + tw;
      var dx2 = Math.max(46, (x1 - x2) * 0.45);
      c1x = x1 - dx2;
      c2x = x2 + dx2;
    } else {
      x1 = sx + sw / 2;
      x2 = tx + tw / 2;
      if (sy <= ty) {
        y1 = sy + sh;
        y2 = ty;
      } else {
        y1 = sy;
        y2 = ty + th;
      }
      c1x = x1;
      c2x = x2;
    }
    return {
      x1: Math.round(x1),
      y1: Math.round(y1),
      x2: Math.round(x2),
      y2: Math.round(y2),
      c1x: Math.round(c1x),
      c2x: Math.round(c2x),
      midX: Math.round((x1 + x2) / 2),
      midY: Math.round((y1 + y2) / 2)
    };
  }

  function drawEdges() {
    var svg = document.getElementById("sys_edges_svg");
    if (!svg) return;
    var ns = "http://www.w3.org/2000/svg";
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var defs = document.createElementNS(ns, "defs");
    var mk = document.createElementNS(ns, "marker");
    mk.setAttribute("id", "sys-arrow");
    mk.setAttribute("markerWidth", "10");
    mk.setAttribute("markerHeight", "10");
    mk.setAttribute("refX", "8");
    mk.setAttribute("refY", "3.5");
    mk.setAttribute("orient", "auto");
    var poly = document.createElementNS(ns, "polygon");
    poly.setAttribute("points", "0 0, 9 3.5, 0 7");
    poly.setAttribute("fill", "var(--brand)");
    mk.appendChild(poly);
    defs.appendChild(mk);
    svg.appendChild(defs);

    var maxX = 1120;
    var maxY = 580;
    $(".sys-node").each(function () {
      var $n = $(this);
      maxX = Math.max(maxX, (parseFloat($n.css("left")) || 0) + $n.outerWidth() + 120);
      maxY = Math.max(maxY, (parseFloat($n.css("top")) || 0) + $n.outerHeight() + 120);
    });
    $("#sys_canvas_stage").css({ width: maxX + "px", height: maxY + "px" });
    svg.setAttribute("width", maxX);
    svg.setAttribute("height", maxY);
    svg.setAttribute("viewBox", "0 0 " + maxX + " " + maxY);

    for (var i = 0; i < state.edges.length; i++) {
      (function (edge) {
        var $src = $('.sys-node[data-id="' + edge.from + '"]');
        var $tgt = $('.sys-node[data-id="' + edge.to + '"]');
        if (!$src.length || !$tgt.length) return;

        var geom = computeEdgeGeometry(
          parseFloat($src.css("left")) || 0,
          parseFloat($src.css("top")) || 0,
          $src.outerWidth(),
          $src.outerHeight(),
          parseFloat($tgt.css("left")) || 0,
          parseFloat($tgt.css("top")) || 0,
          $tgt.outerWidth(),
          $tgt.outerHeight()
        );

        var isSel = state.selectedEdgeId === edge.id;
        var g = document.createElementNS(ns, "g");
        g.setAttribute("class", "sys-edge-group" + (isSel ? " selected" : ""));

        var d = "M " + geom.x1 + " " + geom.y1 + " C " + geom.c1x + " " + geom.y1 + ", " + geom.c2x + " " + geom.y2 + ", " + geom.x2 + " " + geom.y2;

        // Wide invisible hit target for easy clicking
        var hit = document.createElementNS(ns, "path");
        hit.setAttribute("d", d);
        hit.setAttribute("fill", "none");
        hit.setAttribute("stroke", "transparent");
        hit.setAttribute("stroke-width", "16");
        hit.style.cursor = "pointer";
        hit.style.pointerEvents = "stroke";
        hit.addEventListener("click", function (ev) {
          ev.stopPropagation();
          state.selectedEdgeId = edge.id;
          state.selectedNodeId = null;
          render();
        });
        g.appendChild(hit);

        var path = document.createElementNS(ns, "path");
        path.setAttribute("d", d);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", isSel ? "#005b96" : "var(--brand)");
        path.setAttribute("stroke-width", isSel ? "3" : "2.1");
        if (edge.style === "dashed") path.setAttribute("stroke-dasharray", "6 4");
        path.setAttribute("marker-end", "url(#sys-arrow)");
        g.appendChild(path);

        if (edge.label) {
          var w = Math.max(54, edge.label.length * 6.8 + 16);
          var rect = document.createElementNS(ns, "rect");
          rect.setAttribute("x", geom.midX - w / 2);
          rect.setAttribute("y", geom.midY - 10);
          rect.setAttribute("width", w);
          rect.setAttribute("height", "20");
          rect.setAttribute("rx", "10");
          rect.setAttribute("fill", isSel ? "var(--brand)" : "#ffffff");
          rect.setAttribute("stroke", isSel ? "var(--brand)" : "#b8ddf6");
          rect.setAttribute("stroke-width", "1.2");
          rect.style.cursor = "pointer";
          rect.style.pointerEvents = "all";
          rect.addEventListener("click", function (ev) {
            ev.stopPropagation();
            state.selectedEdgeId = edge.id;
            state.selectedNodeId = null;
            render();
          });
          g.appendChild(rect);

          var txt = document.createElementNS(ns, "text");
          txt.setAttribute("x", geom.midX);
          txt.setAttribute("y", geom.midY + 3.5);
          txt.setAttribute("text-anchor", "middle");
          txt.setAttribute("font-size", "10.5");
          txt.setAttribute("font-family", "monospace");
          txt.setAttribute("font-weight", "600");
          txt.setAttribute("fill", isSel ? "#ffffff" : "#005b96");
          txt.style.pointerEvents = "none";
          txt.textContent = edge.label;
          g.appendChild(txt);
        }

        svg.appendChild(g);
      })(state.edges[i]);
    }
  }

  function makeNodeDraggable($el, node) {
    $el.on("mousedown", function (e) {
      if ($(e.target).closest(".sys-node-port, .sys-node-del").length) return;
      if (state.connectMode) return;
      e.preventDefault();
      var startX = e.clientX;
      var startY = e.clientY;
      var origX = node.x;
      var origY = node.y;
      var moved = false;

      function onMove(ev) {
        var dx = (ev.clientX - startX) / state.zoom;
        var dy = (ev.clientY - startY) / state.zoom;
        if (!moved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
          moved = true;
          pushUndo();
          $el.addClass("dragging");
        }
        if (!moved) return;
        node.x = Math.max(12, Math.round((origX + dx) / 8) * 8);
        node.y = Math.max(12, Math.round((origY + dy) / 8) * 8);
        $el.css({ left: node.x + "px", top: node.y + "px" });
        drawEdges();
      }

      function onUp() {
        $el.removeClass("dragging");
        $(document).off("mousemove", onMove);
        $(document).off("mouseup", onUp);
        if (moved) persistState();
      }

      $(document).on("mousemove", onMove);
      $(document).on("mouseup", onUp);
    });
  }

  function renderPalette() {
    var box = $("#sys_palette_list").empty();
    var groups = ["client", "edge", "service", "data", "queue", "ai"];
    for (var g = 0; g < groups.length; g++) {
      var cat = groups[g];
      var meta = CATEGORY_META[cat];
      var section = $("<div class='sys-pal-group'/>");
      section.append($("<div class='sys-pal-title'/>").text(meta.label));
      var itemsWrap = $("<div class='sys-pal-items'/>");
      for (var i = 0; i < PALETTE_ITEMS.length; i++) {
        if (PALETTE_ITEMS[i].category !== cat) continue;
        (function (item) {
          var btn = $("<button type='button' class='sys-pal-btn' title='Bấm để thêm vào canvas'/>")
            .append(
              $("<span class='sys-pal-ico'/>").css({ color: meta.color, background: meta.bg }).html(ICONS[item.icon] || ICONS.service),
              $("<span class='sys-pal-name'/>").text(item.title)
            )
            .on("click", function () { addNodeFromPalette(item); });
          itemsWrap.append(btn);
        })(PALETTE_ITEMS[i]);
      }
      section.append(itemsWrap);
      box.append(section);
    }
  }

  function renderInspector() {
    var box = $("#sys_inspector_bar").empty();

    if (state.connectMode) {
      var hint = state.connectFromId
        ? "Đang nối từ <strong>" + escapeXml((getNode(state.connectFromId) || {}).title) + "</strong> — bấm vào khối đích để tạo mũi tên."
        : "Chế độ nối dây đang bật: bấm vào khối nguồn, sau đó bấm vào khối đích.";
      box.html("<div class='sys-insp-hint'><i class='fa fa-link'></i> " + hint + "</div>");
      return;
    }

    if (state.selectedNodeId) {
      var node = getNode(state.selectedNodeId);
      if (!node) return;
      var catSel = $("<select class='form-control input-sm sys-insp-select'/>");
      Object.keys(CATEGORY_META).forEach(function (k) {
        catSel.append($("<option/>").val(k).text(CATEGORY_META[k].label).prop("selected", node.category === k));
      });
      catSel.on("change", function () {
        pushUndo();
        node.category = $(this).val();
        persistState();
        render();
      });

      var titleIn = $("<input type='text' class='form-control input-sm sys-insp-input' placeholder='Tên component'/>")
        .val(node.title)
        .on("input", function () {
          node.title = $(this).val();
          $('.sys-node[data-id="' + node.id + '"] .sys-node-title').text(node.title);
          persistState();
        });

      var subIn = $("<input type='text' class='form-control input-sm sys-insp-input' placeholder='Tech stack / mô tả'/>")
        .val(node.subtitle || "")
        .on("input", function () {
          node.subtitle = $(this).val();
          $('.sys-node[data-id="' + node.id + '"] .sys-node-sub').text(node.subtitle);
          persistState();
        });

      var noteIn = $("<input type='text' class='form-control input-sm sys-insp-input short' placeholder='Badge / SLA (vd: 10k RPS)'/>")
        .val(node.notes || "")
        .on("input", function () {
          node.notes = $(this).val();
          persistState();
          renderNodes();
        });

      var wireBtn = $("<button type='button' class='btn btn-xs btn-default'/>")
        .html("<i class='fa fa-arrow-right'></i> Nối từ khối này")
        .on("click", function () {
          state.connectMode = true;
          state.connectFromId = node.id;
          $("#sys_connect_mode_btn").addClass("active");
          render();
        });

      var dupBtn = $("<button type='button' class='btn btn-xs btn-default' title='Nhân bản'/>")
        .html("<i class='fa fa-clone'></i>")
        .on("click", function () {
          pushUndo();
          var copy = cloneData(node);
          copy.id = nextId("n");
          copy.x += 28;
          copy.y += 28;
          state.nodes.push(copy);
          state.selectedNodeId = copy.id;
          persistState();
          render();
        });

      var delBtn = $("<button type='button' class='btn btn-xs btn-default text-danger' title='Xóa khối (Delete)'/>")
        .html("<i class='fa fa-trash'></i>")
        .on("click", deleteSelected);

      box.append(
        $("<span class='sys-insp-label'/>").text("Khối đang chọn:"),
        catSel,
        titleIn,
        subIn,
        noteIn,
        wireBtn,
        dupBtn,
        delBtn
      );
      return;
    }

    if (state.selectedEdgeId) {
      var edge = getEdge(state.selectedEdgeId);
      if (!edge) return;
      var lblIn = $("<input type='text' class='form-control input-sm sys-insp-input' placeholder='Protocol (vd: HTTPS, gRPC, SQL)'/>")
        .val(edge.label || "")
        .on("input", function () {
          edge.label = $(this).val();
          persistState();
          drawEdges();
        });

      var styleSel = $("<select class='form-control input-sm sys-insp-select'/>")
        .append($("<option value='solid'>Sync (Nét liền)</option>").prop("selected", edge.style !== "dashed"))
        .append($("<option value='dashed'>Async (Nét đứt)</option>").prop("selected", edge.style === "dashed"))
        .on("change", function () {
          pushUndo();
          edge.style = $(this).val();
          persistState();
          drawEdges();
        });

      var revBtn = $("<button type='button' class='btn btn-xs btn-default'/>")
        .html("<i class='fa fa-exchange'></i> Đảo chiều")
        .on("click", function () {
          pushUndo();
          var tmp = edge.from;
          edge.from = edge.to;
          edge.to = tmp;
          persistState();
          drawEdges();
        });

      var delEdgeBtn = $("<button type='button' class='btn btn-xs btn-default text-danger'/>")
        .html("<i class='fa fa-trash'></i> Xóa kết nối")
        .on("click", deleteSelected);

      box.append(
        $("<span class='sys-insp-label'/>").text("Kết nối đang chọn:"),
        lblIn,
        styleSel,
        revBtn,
        delEdgeBtn
      );
      return;
    }

    box.html(
      "<div class='sys-insp-hint'><i class='fa fa-hand-pointer-o'></i> Kéo thả các khối để sắp xếp · Bấm vào khối hoặc mũi tên để chỉnh sửa tên/protocol · Bấm <strong>Nối dây</strong> (hoặc icon <code>→</code> trên khối) để vẽ luồng hệ thống.</div>"
    );
  }

  function renderNodes() {
    var layer = $("#sys_nodes_layer").empty();
    if (!state.nodes.length) {
      layer.append(
        "<div class='studio-empty-hero' style='max-width:480px;margin:48px auto'>" +
          "<h4>Canvas thiết kế hệ thống đang trống</h4>" +
          "<p>Bấm vào bất kỳ thành phần nào ở thanh bên trái (Web App, API Gateway, Microservice, PostgreSQL, Redis, Kafka, AI...) để thêm vào sơ đồ, hoặc chọn nhanh một mẫu kiến trúc chuẩn ở phía trên.</p>" +
        "</div>"
      );
      return;
    }

    for (var i = 0; i < state.nodes.length; i++) {
      (function (node) {
        var meta = CATEGORY_META[node.category] || CATEGORY_META.service;
        var isSel = state.selectedNodeId === node.id;
        var isConnectSrc = state.connectFromId === node.id;

        var $el = $("<div class='sys-node'/>")
          .attr("data-id", node.id)
          .css({
            left: node.x + "px",
            top: node.y + "px",
            borderColor: (isSel || isConnectSrc) ? "var(--brand)" : meta.border
          })
          .toggleClass("selected", isSel)
          .toggleClass("connect-src", isConnectSrc);

        var $head = $("<div class='sys-node-head'/>")
          .css({ background: meta.bg, color: meta.color })
          .append(
            $("<span class='sys-node-cat'/>").html((ICONS[node.icon] || ICONS.service) + " " + escapeXml(meta.label)),
            $("<button type='button' class='sys-node-port' title='Nối mũi tên từ khối này'/>")
              .html("<i class='fa fa-arrow-right'></i>")
              .on("click", function (ev) {
                ev.stopPropagation();
                state.connectMode = true;
                state.connectFromId = node.id;
                $("#sys_connect_mode_btn").addClass("active");
                render();
              })
          );

        var $body = $("<div class='sys-node-body'/>").append(
          $("<div class='sys-node-title'/>").text(node.title),
          $("<div class='sys-node-sub'/>").text(node.subtitle || "")
        );
        if (node.notes) {
          $body.append($("<span class='sys-node-note'/>").text(node.notes));
        }

        $el.append($head, $body);
        $el.on("click", function (ev) {
          ev.stopPropagation();
          if (state.connectMode) {
            if (!state.connectFromId) {
              state.connectFromId = node.id;
              render();
            } else if (state.connectFromId === node.id) {
              state.connectFromId = null;
              render();
            } else {
              addEdge(state.connectFromId, node.id);
              state.connectFromId = null;
              state.connectMode = false;
              $("#sys_connect_mode_btn").removeClass("active");
              render();
            }
            return;
          }
          state.selectedNodeId = node.id;
          state.selectedEdgeId = null;
          render();
        });

        makeNodeDraggable($el, node);
        layer.append($el);
      })(state.nodes[i]);
    }
  }

  function render() {
    $("#sys_connect_mode_btn").toggleClass("active", state.connectMode);
    $("#sys_canvas_stage").css("transform", "scale(" + state.zoom + ")");
    $("#sys_zoom_label").text(Math.round(state.zoom * 100) + "%");
    renderNodes();
    renderInspector();
    setTimeout(drawEdges, 15);
  }

  function renderTemplatesModal() {
    var keys = Object.keys(SYSTEM_TEMPLATES);
    var cats = ["All"];
    for (var i = 0; i < keys.length; i++) {
      var c = SYSTEM_TEMPLATES[keys[i]].category || "Other";
      if (cats.indexOf(c) === -1) cats.push(c);
    }

    var tabs = $("#sys_tpl_cat_tabs").empty();
    for (var ci = 0; ci < cats.length; ci++) {
      (function (cat) {
        tabs.append(
          $("<button type='button' class='apis-cat-tab'/>")
            .text(cat === "All" ? "Tất cả (" + keys.length + ")" : cat)
            .toggleClass("active", state.templateGalleryCat === cat)
            .on("click", function () {
              state.templateGalleryCat = cat;
              renderTemplatesModal();
            })
        );
      })(cats[ci]);
    }

    var q = $.trim($("#sys_tpl_search").val() || "").toLowerCase();
    var grid = $("#sys_tpl_cards_grid").empty();

    var matched = keys.filter(function (k) {
      var t = SYSTEM_TEMPLATES[k];
      if (state.templateGalleryCat !== "All" && t.category !== state.templateGalleryCat) return false;
      if (!q) return true;
      var hay = (t.name + " " + t.category + " " + (t.summary || "") + " " + (t.scale || "") + " " + t.nodes.map(function (n) { return n.title + " " + n.subtitle; }).join(" ")).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (!matched.length) {
      grid.append($("<div class='api-card'/>").text("Không tìm thấy mẫu kiến trúc nào phù hợp."));
      return;
    }

    for (var m = 0; m < matched.length; m++) {
      (function (tpl) {
        var isCurrent = state.templateId === tpl.id;
        var card = $("<div class='sys-tpl-card'/>").toggleClass("active", isCurrent);
        var top = $("<div class='sys-tpl-meta'/>").append(
          $("<span class='schema-badge'/>").text(tpl.category || "System"),
          $("<span class='schema-rows-pill'/>").text(tpl.nodes.length + " nodes · " + tpl.edges.length + " links"),
          tpl.scale ? $("<span class='sys-tpl-scale'/>").text(tpl.scale) : null
        );
        var chips = $("<div class='blueprint-tables-strip'/>");
        for (var ni = 0; ni < Math.min(tpl.nodes.length, 6); ni++) {
          chips.append($("<code class='idx-chip'/>").text(tpl.nodes[ni].title));
        }
        var foot = $("<div class='sys-tpl-foot'/>").append(
          $("<button type='button' class='btn btn-xs btn-primary'/>")
            .html(isCurrent ? "<i class='fa fa-refresh'></i> Tải lại mẫu này" : "<i class='fa fa-object-group'></i> Dùng mẫu này")
            .on("click", function () {
              loadTemplate(tpl.id);
              closeTemplatesModal();
            })
        );
        card.append(top, $("<h4/>").text(tpl.name), $("<p/>").text(tpl.summary || ""), chips, foot);
        grid.append(card);
      })(SYSTEM_TEMPLATES[matched[m]]);
    }
  }

  function openTemplatesModal() {
    renderTemplatesModal();
    $("#sys_templates_modal").addClass("open");
    setTimeout(function () { $("#sys_tpl_search").focus(); }, 40);
  }

  function closeTemplatesModal() {
    $("#sys_templates_modal").removeClass("open");
  }

  function bindEvents() {
    $("#sys_template_select").on("change", function () {
      loadTemplate($(this).val());
    });
    $("#sys_open_templates_btn").on("click", openTemplatesModal);
    $("#sys_tpl_close, #sys_tpl_cancel").on("click", closeTemplatesModal);
    $("#sys_templates_modal").on("click", function (e) {
      if (e.target === this) closeTemplatesModal();
    });
    $("#sys_tpl_search").on("input", renderTemplatesModal);

    $("#sys_connect_mode_btn").on("click", function () {
      state.connectMode = !state.connectMode;
      state.connectFromId = null;
      render();
    });

    $("#sys_auto_layout_btn").on("click", autoLayoutNodes);

    $("#sys_undo_btn").on("click", function () {
      if (!state.history.length) return;
      var prev = state.history.pop();
      state.nodes = prev.nodes;
      state.edges = prev.edges;
      state.selectedNodeId = null;
      state.selectedEdgeId = null;
      persistState();
      render();
    });

    $("#sys_clear_btn").on("click", function () {
      if (state.nodes.length && !confirm("Xóa toàn bộ các khối trên canvas để vẽ mới?")) return;
      loadTemplate("blank");
    });

    $("#sys_zoom_in").on("click", function () {
      state.zoom = Math.min(1.4, Number((state.zoom + 0.1).toFixed(2)));
      render();
    });

    $("#sys_zoom_out").on("click", function () {
      state.zoom = Math.max(0.6, Number((state.zoom - 0.1).toFixed(2)));
      render();
    });

    $("#sys_copy_mermaid_btn").on("click", function () {
      var code = generateMermaidFlowchart();
      if (typeof copyToClipboard === "function") copyToClipboard(code);
      else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).catch(function () {});
      var $btn = $(this);
      var orig = $btn.html();
      $btn.html("<i class='fa fa-check'></i> Copied");
      setTimeout(function () { $btn.html(orig); }, 1200);
    });

    $("#sys_export_svg_btn").on("click", function () {
      downloadFile("system-design.svg", buildExportSvgString(), "image/svg+xml;charset=utf-8");
    });

    $("#sys_export_png_btn").on("click", exportPNG);

    $("#sys_export_json_btn").on("click", function () {
      var payload = JSON.stringify({ templateId: state.templateId, nodes: state.nodes, edges: state.edges }, null, 2);
      downloadFile("system-design.json", payload, "application/json;charset=utf-8");
    });

    $("#sys_import_json_btn").on("click", function () {
      $("#sys_import_file_input").val("").trigger("click");
    });

    $("#sys_import_file_input").on("change", function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result || "{}"));
          if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
            throw new Error("Invalid system design JSON");
          }
          pushUndo();
          state.nodes = parsed.nodes;
          state.edges = parsed.edges;
          state.selectedNodeId = null;
          state.selectedEdgeId = null;
          persistState();
          render();
        } catch (err) {
          alert("File JSON không hợp lệ: " + err.message);
        }
      };
      reader.readAsText(file);
    });

    $("#sys_canvas_viewport").on("click", function () {
      if (state.connectMode) {
        state.connectMode = false;
        state.connectFromId = null;
      }
      state.selectedNodeId = null;
      state.selectedEdgeId = null;
      render();
    });

    $(document).on("keydown", function (e) {
      if (!$("#system_designer_view").is(":visible")) return;
      if ($(e.target).is("input, textarea, select")) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (state.selectedNodeId || state.selectedEdgeId) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (e.key === "Escape") {
        closeTemplatesModal();
        if (state.connectMode) {
          state.connectMode = false;
          state.connectFromId = null;
          render();
        }
      }
    });
  }

  function mount() {
    if (!state.initialized) {
      state.initialized = true;
      var $sel = $("#sys_template_select").empty();
      Object.keys(SYSTEM_TEMPLATES).forEach(function (k) {
        $sel.append($("<option/>").val(k).text("Mẫu: " + SYSTEM_TEMPLATES[k].name));
      });
      renderPalette();
      loadInitialState();
      bindEvents();
    }
    render();
  }

  global.SystemDesigner = {
    mount: mount,
    render: render,
    loadTemplate: loadTemplate,
    openTemplatesModal: openTemplatesModal,
    generateMermaidFlowchart: generateMermaidFlowchart,
    buildExportSvgString: buildExportSvgString,
    templates: SYSTEM_TEMPLATES
  };
})(window, jQuery);
