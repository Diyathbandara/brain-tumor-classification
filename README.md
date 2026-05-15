# Brain Tumour Classification API

An AI-powered REST API that classifies brain MRI scans into 4 categories (**glioma**, **meningioma**, **pituitary tumour**, **no tumour**), generates visual Grad-CAM heatmaps showing *where* the model is looking, and optionally provides plain-English clinical explanations via a RAG (Retrieval-Augmented Generation) pipeline.

---

## Table of Contents

1. [What You Need Before Starting](#1-what-you-need-before-starting)
2. [Project Setup](#2-project-setup)
3. [Where to Put the Dataset](#3-where-to-put-the-dataset)
4. [Preprocess the Images](#4-preprocess-the-images)
5. [Train the Model](#5-train-the-model)
6. [Run the API Server](#6-run-the-api-server)
7. [Test the API](#7-test-the-api)
8. [Set Up RAG Explanations](#8-set-up-rag-explanations-optional)
9. [Run the Test Suite](#9-run-the-test-suite)
10. [Environment Variables Cheat Sheet](#10-environment-variables-cheat-sheet)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. What You Need Before Starting

Install these on your machine **before** doing anything else:

| Tool                                 | Why you need it                          | Download                                   |
| ------------------------------------ | ---------------------------------------- | ------------------------------------------ |
| **Python 3.11+**               | Runs all the code                        | https://www.python.org/downloads/          |
| **uv** (package manager)       | Installs Python packages faster than pip | `pip install uv`                         |
| **Git**                        | Clone the repo                           | https://git-scm.com                        |
| **Kaggle account**             | Download the dataset                     | https://www.kaggle.com                     |
| **CUDA GPU** *(recommended)* | Training is ~20x faster with a GPU       | N/A — use Google Colab if you have no GPU |

> **No GPU?** Skip to [Google Colab training](#training-on-google-colab-no-gpu-needed) below.

---

## 2. Project Setup

Run these commands **one by one** in your terminal:

```powershell
# 1. Clone the repository
git clone git@github.com:psnwd/cancer-detection-ai.git
cd brain-tumour-api

# 2. Create a virtual environment
uv venv .venv

# 3. Activate it
# Windows:
.venv\Scripts\activate
# Mac / Linux:
source .venv/bin/activate

# 4. Install all dependencies
uv pip install -r requirements.txt

# 5. Copy the example environment file and open it in a text editor
copy .env.example .env
notepad .env     # Windows
# nano .env      # Mac / Linux
```

In `.env`, fill in your API keys (only needed for the RAG explanation feature — see [Section 8](#8-set-up-rag-explanations-optional)):

```env
ANTHROPIC_API_KEY=sk-ant-...    # leave blank if not using Anthropic
OPENAI_API_KEY=sk-...           # leave blank if not using OpenAI
```

---

## 3. Where to Put the Dataset

### Step 1 — Get your Kaggle API key

1. Go to https://www.kaggle.com/settings
2. Scroll to **API** → click **Create New Token**
3. This downloads a file called `kaggle.json`
4. Move `kaggle.json` to:
   - **Windows:** `C:\Users\YourName\.kaggle\kaggle.json`
   - **Mac/Linux:** `~/.kaggle/kaggle.json`

### Step 2 — Download the dataset

```powershell
kaggle datasets download -d sartajbhuvaji/brain-tumor-classification-mri `
  --path data/raw/kaggle_4class `
  --unzip
```

This downloads ~150 MB and extracts it. When it's done, your folder structure should look like:

```
data/
└── raw/
    └── kaggle_4class/
        ├── Training/
        │   ├── glioma_tumor/        ← 826 MRI images
        │   ├── meningioma_tumor/    ← 822 MRI images
        │   ├── no_tumor/            ← 395 MRI images
        │   └── pituitary_tumor/     ← 827 MRI images
        └── Testing/
            ├── glioma_tumor/        ← 100 MRI images
            ├── meningioma_tumor/    ← 115 MRI images
            ├── no_tumor/            ← 105 MRI images
            └── pituitary_tumor/     ←  74 MRI images
```

> **You do NOT need to move or rename any files.** The preprocessing script normalises class names automatically (`glioma_tumor` → `glioma`, `no_tumor` → `no_tumour`, etc.).

---

## 4. Preprocess the Images

This step resizes all images to 224×224 pixels and saves them as PNG files. Run it once:

```powershell
python ml/data/preprocess.py `
  --source data/raw/kaggle_4class `
  --output data/processed
```

Takes about 2–5 minutes. When done, `data/processed/` will look like:

```
data/processed/
├── train/
│   ├── glioma/
│   ├── meningioma/
│   ├── no_tumour/
│   └── pituitary/
├── val/
│   └── (same 4 folders)
└── test/
    └── (same 4 folders)
```

---

## 5. Train the Model

### If you have a local GPU:

```powershell
python ml/training/train.py `
  --config ml/experiments/configs/efficientnet_b4_aug.yaml
```

Training runs for up to 30 epochs. The best model is automatically saved to `ml/checkpoints/best_model.pth`. You'll see a progress bar and accuracy/F1 scores after each epoch.

Expected results (EfficientNet-B4):

- Training time: ~1–2 hours on a mid-range GPU (3,264 training images)
- Target accuracy: ≥ 95%

### Training on Google Colab (no GPU needed):

1. Go to https://colab.research.google.com
2. Create a new notebook
3. Set runtime to GPU: **Runtime → Change runtime type → T4 GPU**
4. Paste and run this in a cell:

```python
# Mount your Google Drive (to save the checkpoint permanently)
from google.colab import drive
drive.mount('/content/drive')

# Clone the repo
!git clone git@github.com:psnwd/cancer-detection-ai.git
%cd brain-tumour-api

# Install dependencies
!pip install -r requirements.txt -q

# Set up Kaggle
!mkdir -p ~/.kaggle
!cp /content/drive/MyDrive/kaggle.json ~/.kaggle/
!chmod 600 ~/.kaggle/kaggle.json

# Download and preprocess dataset
!kaggle datasets download -d sartajbhuvaji/brain-tumor-classification-mri --path data/raw/kaggle_4class --unzip -q
!python ml/data/preprocess.py --source data/raw/kaggle_4class --output data/processed

# Train
!python ml/training/train.py --config ml/experiments/configs/efficientnet_b4_aug.yaml

# Save checkpoint to Drive so it survives after the session ends
!mkdir -p /content/drive/MyDrive/brain_tumour_checkpoints
!cp ml/checkpoints/best_model.pth /content/drive/MyDrive/brain_tumour_checkpoints/
```

After training, download `best_model.pth` and place it at `ml/checkpoints/best_model.pth` in your local project.

### Monitor training with TensorBoard:

```powershell
tensorboard --logdir runs/
# Then open: http://localhost:6006
```

---

## 6. Run the API Server

Make sure you have a trained model at `ml/checkpoints/best_model.pth`, then:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Open your browser and go to:

| URL                          | What it shows                                                               |
| ---------------------------- | --------------------------------------------------------------------------- |
| http://localhost:8000/docs   | **Interactive API** — upload images and test directly in the browser |
| http://localhost:8000/redoc  | Clean documentation view                                                    |
| http://localhost:8000/health | Quick check that the server is running                                      |

> The `--reload` flag automatically restarts the server when you edit code. Remove it in production.

---

## 7. Test the API

### Using the browser (easiest):

1. Go to http://localhost:8000/docs
2. Click **POST /classify → Try it out**
3. Upload any brain MRI image (JPEG, PNG, or DICOM)
4. Click **Execute**
5. See the prediction, confidence score, and a base64-encoded heatmap image

### Using curl (command line):

```powershell
# Classify an image
curl -X POST http://localhost:8000/classify `
  -F "file=@data/samples/sample_glioma.jpg"

# Health check
curl http://localhost:8000/health

# Get a clinical explanation (requires RAG to be set up)
curl -X POST http://localhost:8000/explain `
  -H "Content-Type: application/json" `
  -d '{"prediction": "glioma", "confidence": 0.94}'
```

### Example response from `/classify`:

```json
{
  "prediction": "glioma",
  "confidence": 0.9431,
  "all_scores": {
    "glioma": 0.9431,
    "meningioma": 0.0312,
    "pituitary": 0.0198,
    "no_tumour": 0.0059
  },
  "heatmap_base64": "<base64 string — paste into https://base64.guru/converter/decode/image to view>",
  "is_tumour": true,
  "processing_time_ms": 1342
}
```

---

## 8. Set Up RAG Explanations (Optional)

The `/explain` endpoint generates plain-English explanations of predictions using medical literature. You can use any of three LLM providers:

### Option A — Ollama (free, runs locally, no internet needed)

1. Download and install Ollama: https://ollama.com
2. Pull a model:
   ```powershell
   ollama pull llama3.2
   ```
3. In your `.env` file, set:
   ```env
   LLM_PROVIDER=ollama
   OLLAMA_MODEL=llama3.2
   OLLAMA_BASE_URL=http://localhost:11434
   ```

### Option B — Anthropic Claude (paid, best quality)

1. Get an API key from https://console.anthropic.com
2. In your `.env` file, set:
   ```env
   LLM_PROVIDER=anthropic
   ANTHROPIC_API_KEY=sk-ant-...
   ANTHROPIC_MODEL=claude-sonnet-4-6
   ```

### Option C — OpenAI GPT-4o (paid)

1. Get an API key from https://platform.openai.com
2. In your `.env` file, set:
   ```env
   LLM_PROVIDER=openai
   OPENAI_API_KEY=sk-...
   OPENAI_MODEL=gpt-4o
   ```

### Ingest medical literature

Place PDF papers in `rag_data/literature/`, then run:

```powershell
python -m app.rag.ingest
```

This only needs to be run once (or again if you add new papers). It reads the PDFs, splits them into chunks, and stores them in a local vector database.

> **No PDFs yet?** Set `RAG_ENABLED=false` in `.env` and the `/explain` endpoint will return hardcoded static descriptions instead of calling an LLM.

---

## 9. Run the Test Suite

```powershell
# Run all tests
uv run pytest tests/ -v

# Run with coverage report
uv run pytest tests/ --cov=app --cov-report=html
# Then open: htmlcov/index.html in your browser
```

All tests use mocked models — you **do not** need a trained checkpoint to run the tests.

---

## 10. Environment Variables Cheat Sheet

All settings live in your `.env` file. Here's what each one does:

| Variable                  | Default                           | Description                                                     |
| ------------------------- | --------------------------------- | --------------------------------------------------------------- |
| `MODEL_ARCH`            | `efficientnet_b4`               | Model architecture (`efficientnet_b4` or `resnet50`)        |
| `MODEL_CHECKPOINT_PATH` | `ml/checkpoints/best_model.pth` | Path to your trained model weights                              |
| `DEVICE`                | `cpu`                           | `cpu`, `cuda` (NVIDIA GPU), or `mps` (Apple Silicon)      |
| `RAG_ENABLED`           | `true`                          | Set to `false` to disable LLM explanations entirely           |
| `LLM_PROVIDER`          | `ollama`                        | Which LLM to use:`ollama`, `anthropic`, or `openai`       |
| `OLLAMA_MODEL`          | `llama3.2`                      | Ollama model name                                               |
| `OLLAMA_BASE_URL`       | `http://localhost:11434`        | Where Ollama is running                                         |
| `ANTHROPIC_API_KEY`     | *(empty)*                       | Your Anthropic API key                                          |
| `OPENAI_API_KEY`        | *(empty)*                       | Your OpenAI API key                                             |
| `MAX_UPLOAD_SIZE_MB`    | `10`                            | Maximum image upload size                                       |
| `LOG_LEVEL`             | `info`                          | Logging verbosity (`debug`, `info`, `warning`, `error`) |

---

## 11. Troubleshooting

**`ModuleNotFoundError: No module named 'torch'`**
→ Your virtual environment is not activated. Run `.venv\Scripts\activate` (Windows) or `source .venv/bin/activate` (Mac/Linux), then try again.

**`FileNotFoundError: ml/checkpoints/best_model.pth`**
→ You haven't trained the model yet. Follow [Section 5](#5-train-the-model) first. If you have a pre-trained checkpoint, copy it to `ml/checkpoints/best_model.pth`.

**`kaggle: command not found`**
→ Run `uv pip install kaggle` and make sure your `kaggle.json` is in the right place (see [Section 3](#3-where-to-put-the-dataset)).

**`Connection refused` when calling `/explain` with Ollama**
→ Ollama is not running. Start it with `ollama serve` in a separate terminal, or set `RAG_ENABLED=false` in `.env`.

**Pylint shows `import-error` for installed packages**
→ Pylint is not using the `.venv` interpreter. In VS Code: `Ctrl+Shift+P` → **Python: Select Interpreter** → choose the `.venv` option. Then reload the window.

**Training is very slow**
→ You're training on CPU. Either use Google Colab (free GPU) or set `DEVICE=cuda` in `.env` if you have an NVIDIA GPU.

**CUDA out of memory**
→ Reduce `batch_size` in `ml/experiments/configs/efficientnet_b4_aug.yaml` from `32` to `16` or `8`.

---

## Quick Reference — Full Pipeline in One Block

### Automated (recommended)

Run one script that does everything — download, preprocess, optional train:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
```

The script will walk you through each step interactively and skip anything already done.

### Manual (step by step)

```powershell
# 1. Setup
python -m venv .venv; .venv\Scripts\activate
uv pip install -r requirements.txt
copy .env.example .env

# 2. Download dataset
kaggle datasets download -d sartajbhuvaji/brain-tumor-classification-mri --path data/raw/kaggle_4class --unzip

# 3. Preprocess
python ml/data/preprocess.py --source data/raw/kaggle_4class --output data/processed

# 4. Train (skip if using pre-trained weights)
python ml/training/train.py --config ml/experiments/configs/efficientnet_b4_aug.yaml

# 5. (Optional) Ingest RAG literature
python -m app.rag.ingest

# 6. Start API
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# 7. Open docs
start http://localhost:8000/docs
```
