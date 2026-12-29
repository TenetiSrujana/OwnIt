# OwnIt — AI-Powered Warranty Vault

A full-stack web app that solves the real-world problem of managing product warranties, receipts, and service documents. Upload your purchase papers, and the AI extracts warranty details, tracks expiry, analyzes coverage, drafts complaints, and tells you exactly what to do when things break.

## The Problem

When you buy a product, it comes with a pile of papers — invoices, warranty cards, manuals. Most people lose them, forget expiry dates, and don't know what's actually covered when something breaks. OwnIt fixes this.

## Features

- **Bulk Document Upload** — Drop receipts, warranty cards, manuals, photos. The AI reads through everything and extracts warranty details automatically.
- **Smart Warranty Tracking** — Tracks active, expiring, and expired warranties with real-time alerts before you lose coverage.
- **AI Coverage Analysis** — Ask "Is screen damage covered?" and a multi-agent LangGraph pipeline scans your documents, checks coverage, and gives a verdict with confidence score.
- **Complaint Drafting** — AI generates formal service request letters with all the right details from your warranty documents.
- **Warranty Transfer** — Generate QR-based transfer codes to pass warranty ownership when selling products.
- **Health Score** — Each product gets a warranty health score based on document completeness, coverage gaps, and expiry proximity.
- **Maintenance Schedules** — Auto-suggested maintenance tasks based on product category with due date tracking.
- **Analytics Dashboard** — Overview of total protected value, category breakdown, warranty status distribution.
- **Demo Mode** — One-click demo login pre-loaded with 6 realistic products across categories to showcase all features.

## Tech Stack

### Frontend
- **React 18** with Vite
- **Tailwind CSS** — custom warm dark theme (orange/amber/pink)
- **Framer Motion** — smooth page transitions and micro-animations
- **Zustand** — lightweight state management
- **Lucide React** — icon system

### Backend
- **FastAPI** — async Python API
- **SQLAlchemy** — ORM with SQLite
- **LangGraph** — multi-agent AI pipeline (warranty scanner → coverage analyzer → document auditor → risk advisor → action planner)
- **ChromaDB** — vector store for RAG-based document search
- **Claude / GPT-4** — LLM for coverage analysis and complaint drafting (falls back to rule-based if no API key)

## Project Structure

```
OwnIt/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app entry
│   │   ├── models.py            # SQLAlchemy models
│   │   ├── schemas.py           # Pydantic schemas
│   │   ├── routes/
│   │   │   ├── auth.py          # JWT authentication
│   │   │   ├── products.py      # CRUD + dashboard stats
│   │   │   ├── documents.py     # Upload + AI extraction
│   │   │   ├── agent.py         # LangGraph AI chat
│   │   │   ├── complaint.py     # AI complaint drafting
│   │   │   ├── maintenance.py   # Scheduled maintenance
│   │   │   ├── health_score.py  # Product health scoring
│   │   │   ├── transfer.py      # Warranty transfer via QR
│   │   │   ├── reminders.py     # Smart alerts
│   │   │   └── demo.py          # Demo account seeding
│   │   └── services/
│   │       ├── langgraph_agent.py  # Multi-agent pipeline
│   │       ├── rag_service.py      # ChromaDB RAG
│   │       ├── extraction.py       # Document field extraction
│   │       └── llm_service.py      # LLM abstraction
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/               # 9 pages (Landing → AI Chat)
│   │   ├── components/          # Navbar, ProductCard, etc.
│   │   ├── services/api.js      # Axios instance
│   │   └── store/authStore.js   # Zustand auth store
│   ├── tailwind.config.js       # Custom theme
│   └── vite.config.js           # Proxy config
└── .gitignore
```

## Setup

### Prerequisites
- Python 3.10+
- Node.js 18+

### Backend
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env  # Add your API keys (optional — works without them)
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

The app runs at **http://localhost:5173**. Click **Try Demo** on the login page to explore with pre-loaded data.

### Environment Variables (optional)
```
OPENAI_API_KEY=sk-...        # For GPT-4 coverage analysis
ANTHROPIC_API_KEY=sk-ant-... # For Claude coverage analysis
SECRET_KEY=your-jwt-secret
```
Without API keys, the AI features fall back to rule-based analysis.

### Docker
```bash
docker-compose up --build
```
Backend at `localhost:8000`, frontend at `localhost:5173`.

### Running Tests
```bash
cd backend
pip install pytest
python -m pytest tests/ -v
```
19 tests covering auth, products CRUD, dashboard, search, and demo seeding.

## Screenshots

### Landing Page
![Landing Page](screenshots/landing.jpg)

### Login with Demo Mode
![Login](screenshots/login.jpg)

### Dashboard
![Dashboard](screenshots/dashboard.jpg)

### Add Product — Snap & Go
![Add Product](screenshots/add-product.jpg)

## Architecture Highlights

- **Multi-Agent AI Pipeline**: LangGraph orchestrates 5 specialized agents — warranty scanner, coverage analyzer, document auditor, risk advisor, and action planner — each contributing to a final coverage verdict.
- **RAG with ChromaDB**: Uploaded documents are chunked, embedded, and stored in a vector database for semantic search during AI queries.
- **Smart Extraction**: Regex + keyword rules extract dates, prices, serial numbers, and warranty terms from uploaded documents without needing an LLM.
- **Category Auto-Detection**: Keyword-based rules across 9 product categories for automatic classification.

## License

MIT
