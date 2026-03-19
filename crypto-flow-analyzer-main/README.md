# 🕸️ Dark Web Crypto Flow Analyzer

A full-stack cryptocurrency transaction tracing and risk-scoring application with a dark cyberpunk UI.

---

## Tech Stack

| Layer     | Technology                     |
|-----------|-------------------------------|
| Backend   | Python FastAPI + SQLite        |
| Frontend  | React 18 + D3.js + Recharts (CDN — no Node.js needed) |
| Database  | SQLite (auto-created on first run) |

---

## Project Structure

```
crypto-flow-analyzer/
├── backend/
│   ├── main.py          # FastAPI app + API endpoints
│   ├── database.py      # SQLite setup + 50+ mock wallets + 220+ transactions
│   ├── risk_engine.py   # Risk scoring logic (0-100)
│   ├── models.py        # Pydantic request/response models
│   └── requirements.txt
└── frontend/
    ├── index.html       # CDN shell (React, D3, Recharts, Babel)
    ├── app.js           # Full React SPA (JSX via Babel Standalone)
    └── styles.css       # Dark cyberpunk theme
```

---

## Setup & Running

### 1 — Backend (Python ≥ 3.10)

```bash
cd crypto-flow-analyzer/backend

# Create a virtual environment (recommended)
python -m venv venv
venv\Scripts\activate       # Windows
# source venv/bin/activate  # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Start the API server
uvicorn main:app --reload --port 8000
```

The backend will:
- Auto-create `crypto_flow.db` with 50+ mock wallets and 220+ transactions on first launch
- Be available at **http://localhost:8000**
- Interactive docs: **http://localhost:8000/docs**

### 2 — Frontend (No Node.js needed!)

Just open the file directly in your browser:

```
frontend/index.html   →   Right-click → Open with Chrome/Firefox/Edge
```

> ⚠️ **Important:** Some browsers block CDN loading for local files.
> If the app doesn't load, serve it with Python's built-in HTTP server:

```bash
cd crypto-flow-analyzer/frontend
python -m http.server 3000
# Then open: http://localhost:3000
```

---

## API Endpoints

| Method | Endpoint                   | Description                              |
|--------|----------------------------|------------------------------------------|
| GET    | `/analyze/{wallet_address}`| Trace full tx chain + risk scores        |
| GET    | `/dashboard/stats`         | Aggregate statistics + chart data        |
| GET    | `/transactions/flagged`    | All transactions with score > 70         |
| POST   | `/report`                  | Submit a manual suspicious wallet report |
| GET    | `/health`                  | Service health check                     |
| GET    | `/docs`                    | Interactive Swagger UI                   |

---

## Features

### 🔍 Wallet Analyzer
- Enter any BTC wallet address or use Quick Load presets
- BFS traces the transaction graph up to 3 hops deep
- **D3.js force-directed graph** with colored nodes:
  - 🟢 Green = LEGAL (score 0–39)
  - 🟡 Yellow = SUSPICIOUS (score 40–79)
  - 🔴 Red = ILLEGAL (score 80–100)
- Drag nodes, scroll to zoom, click for wallet details
- 🚨 Red alert banner triggers if any wallet scores > 70

### 📊 Dashboard
- Stats cards: total transactions, legal/suspicious/illegal counts
- **Recharts PieChart**: risk breakdown
- **Recharts BarChart**: transaction volume over time
- Recent flagged transactions table

### ⚠️ Flagged Transactions
- Full table of all high-risk transactions
- Filter by label: ALL / ILLEGAL / SUSPICIOUS

### 📝 Reports
- Submit manual wallet reports with reason and reporter name

---

## Mock Data

Pre-seeded dark web entities:

| Entity                  | Category         | Risk Score |
|-------------------------|------------------|------------|
| RansomHub Wallet        | Ransomware       | 95         |
| AlphaBay Mirror         | Drug Marketplace | 93         |
| Silk Road 3 Mirror      | Drug Marketplace | 92         |
| LockBit Treasury        | Ransomware       | 97         |
| TorMixer v2             | Mixer            | 78         |
| ChipMixer Node          | Mixer            | 72         |
| RaidForums Wallet       | Stolen Data      | 88         |
| BreachForum Escrow      | Stolen Data      | 85         |

---

## Risk Scoring Rules

| Condition                            | Score   | Label      |
|--------------------------------------|---------|------------|
| Known blacklisted address            | 90–100  | ILLEGAL    |
| Mixer / tumbler service              | 60–80   | SUSPICIOUS |
| High-frequency micro-transactions    | 40–60   | SUSPICIOUS |
| Entity tag = Ransomware/Drug/Stolen  | 85–97   | ILLEGAL    |
| Normal wallet pattern                | 0–30    | LEGAL      |

---

## Requirements

- Python 3.10+ (backend)
- Modern browser: Chrome, Firefox, or Edge (frontend)
- Internet connection (for CDN libraries on first load)
Added new feature