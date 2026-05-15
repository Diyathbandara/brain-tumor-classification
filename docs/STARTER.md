# Getting Started

https://docs.astral.sh/uv/getting-started/installation/

https://bun.com/docs/installation

## 1. Install packages

**Backend (Python)**
```powershell
uv -m venv .venv
.venv\Scripts\activate
uv pip install -r requirements.txt
uv pip install -r requirements-dev.txt
```

**Frontend (Node)**
```powershell
cd ui
bun install
cd ..
```

---

## 2. Start the backend

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

API docs available at: http://localhost:8000/docs

---

## 3. Start the frontend

```powershell
cd ui
bun run dev
```

UI available at: http://localhost:3000
