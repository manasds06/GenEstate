# GenEstate 🏡

GenEstate is a professional SaaS platform designed to empower realtors with AI-driven tools for staging, listing generation, and market analysis.

## 🚀 Core Features

### 1. 🎨 AI Virtual Staging (Nano Banana)
- **Instant Remodeling:** Upload raw room photos and use segmentation masks to "inpaint" new furniture and styles.
- **Style Toggle:** Switch between Modern, Scandinavian, and Industrial designs instantly.

### 2. 📝 Smart Listings (Gemini Pro)
- **Multi-Channel Content:** Generate MLS descriptions, Instagram captions, and cold email scripts from structured property data.
- **SEO Optimization:** Keywords tailored for high visibility.

### 3. 📊 Market Intelligence
- **CMA (Comparative Market Analysis):** visualizes "Competitiveness Scores" based on neighborhood data (Price/SqFt, Days on Market).
- **Trend Dashboard:** Tracks inventory levels and interest rate impacts.

## 🛠 Tech Stack

- **Frontend:** React (Vite + TypeScript), Tailwind CSS, Shadcn/UI
- **Backend:** Python 3.11+, FastAPI (Async)
- **Database:** PostgreSQL (Supabase), SQLAlchemy ORM
- **AI Engines:** Google Gemini Pro, Nano Banana
- **DevOps:** Docker, GitHub Actions

## 📦 Setup

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
