# =============================================================================
# Brain Tumour Classification API -- Full Automated Setup Script
# =============================================================================
# Usage (from project root):
#   powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
#
# What this script does, in order:
#   1. Checks / installs prerequisites (Python, uv, bun, kaggle)
#   2. Creates the .venv virtual environment (via uv)
#   3. Installs all Python dependencies
#   4. Installs UI dependencies (bun install inside ui/)
#   5. Copies .env.example -> .env (if not already exists)
#   6. Downloads the dataset from Kaggle
#   7. Preprocesses images to 224x224 PNG
#   8. (Optional) Trains the model
#   9. (Optional) Ingests RAG literature
# =============================================================================

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# --------------- helpers ------------------------------------------------------

function Write-Step([string]$msg) {
    Write-Host ""
    Write-Host "===> $msg" -ForegroundColor Cyan
}

function Write-Success([string]$msg) {
    Write-Host "  OK  $msg" -ForegroundColor Green
}

function Write-Warn([string]$msg) {
    Write-Host " WARN $msg" -ForegroundColor Yellow
}

function Write-Fail([string]$msg) {
    Write-Host " FAIL $msg" -ForegroundColor Red
    exit 1
}

function Confirm-Step([string]$question) {
    $answer = Read-Host "$question [y/N]"
    return ($answer -match "^[Yy]$")
}

# Change to project root (one level up from scripts/)
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
Set-Location $ProjectRoot
Write-Host ""
Write-Host "Brain Tumour Classification API -- Setup" -ForegroundColor White
Write-Host "Working directory: $ProjectRoot" -ForegroundColor DarkGray
Write-Host "============================================" -ForegroundColor DarkGray

# =============================================================================
# STEP 1 -- Check prerequisites
# =============================================================================
Write-Step "Checking prerequisites"

# Python
try {
    $pythonVersion = python --version 2>&1
    if ($pythonVersion -match "Python (\d+)\.(\d+)") {
        $major = [int]$Matches[1]; $minor = [int]$Matches[2]
        if ($major -lt 3 -or ($major -eq 3 -and $minor -lt 11)) {
            Write-Fail "Python 3.11+ required. Found: $pythonVersion. Download from https://www.python.org/downloads/"
        }
        Write-Success "Python $major.$minor found"
    }
} catch {
    Write-Fail "Python not found. Download from https://www.python.org/downloads/"
}

# uv
try {
    $uvVersion = uv --version 2>&1
    Write-Success "uv found ($uvVersion)"
} catch {
    Write-Step "Installing uv (Python package manager)"
    try {
        Invoke-RestMethod https://astral.sh/uv/install.ps1 | Invoke-Expression
        # Refresh PATH so uv is visible in this session
        $env:PATH = [System.Environment]::GetEnvironmentVariable('PATH','User') + ';' + $env:PATH
        $uvVersion = uv --version 2>&1
        Write-Success "uv installed ($uvVersion)"
    } catch {
        Write-Warn "Official uv installer failed, falling back to pip..."
        pip install uv --quiet
        Write-Success "uv installed via pip"
    }
}

# bun
try {
    $bunVersion = bun --version 2>&1
    Write-Success "bun found (v$bunVersion)"
} catch {
    Write-Step "Installing bun (JavaScript runtime / package manager)"
    try {
        Invoke-RestMethod https://bun.sh/install.ps1 | Invoke-Expression
        # Refresh PATH so bun is visible in this session
        $env:PATH = "$env:USERPROFILE\.bun\bin;" + [System.Environment]::GetEnvironmentVariable('PATH','User') + ';' + $env:PATH
        $bunVersion = bun --version 2>&1
        Write-Success "bun installed (v$bunVersion)"
    } catch {
        Write-Warn "bun install failed -- UI dependencies will be skipped. Install manually from https://bun.sh"
        $global:BunMissing = $true
    }
}

# kaggle CLI
try {
    kaggle --version 2>&1 | Out-Null
    Write-Success "kaggle CLI found"
} catch {
    Write-Warn "kaggle CLI not found. Installing..."
    uv pip install kaggle --quiet 2>&1 | Out-Null
    Write-Success "kaggle CLI installed"
}

# kaggle.json credentials
$kaggleJson = "$env:USERPROFILE\.kaggle\kaggle.json"
if (-not (Test-Path $kaggleJson)) {
    Write-Host ""
    Write-Host "  KAGGLE CREDENTIALS MISSING" -ForegroundColor Red
    Write-Host "  You need a kaggle.json file to download the dataset." -ForegroundColor Yellow
    Write-Host "  Steps:" -ForegroundColor Yellow
    Write-Host "    1. Go to https://www.kaggle.com/settings" -ForegroundColor Yellow
    Write-Host "    2. Scroll to API -> click 'Create New Token'" -ForegroundColor Yellow
    Write-Host "    3. Move the downloaded kaggle.json to: $kaggleJson" -ForegroundColor Yellow
    Write-Host ""
    Write-Fail "Re-run this script after placing kaggle.json at $kaggleJson"
}
Write-Success "kaggle.json found"

# =============================================================================
# STEP 2 -- Create virtual environment
# =============================================================================
Write-Step "Setting up virtual environment"

if (Test-Path ".venv\Scripts\python.exe") {
    Write-Success ".venv already exists, skipping creation"
} else {
    # Prefer uv venv (faster); fall back to stdlib venv
    try {
        uv venv .venv
        Write-Success ".venv created via uv"
    } catch {
        python -m venv .venv
        Write-Success ".venv created via python -m venv"
    }
}

# Use the venv python from here on
$Python = "$ProjectRoot\.venv\Scripts\python.exe"
$UvCmd  = "uv"   # uv reads .venv automatically when run from project root

# =============================================================================
# STEP 3 -- Install dependencies
# =============================================================================
Write-Step "Installing Python dependencies (this may take a few minutes)"

& $UvCmd pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) {
    Write-Fail "Dependency installation failed. See output above."
}
Write-Success "All dependencies installed"

# Install dev dependencies
& $UvCmd pip install -r requirements-dev.txt
Write-Success "Dev dependencies installed (pytest, ruff, etc.)"

# =============================================================================
# STEP 4 -- Install UI dependencies (bun)
# =============================================================================
Write-Step "Installing UI dependencies"

if ($global:BunMissing) {
    Write-Warn "Skipping UI install -- bun is not available"
} elseif (-not (Test-Path "ui\package.json")) {
    Write-Warn "ui\package.json not found -- skipping UI install"
} else {
    Push-Location ui
    try {
        bun install
        if ($LASTEXITCODE -ne 0) {
            Write-Warn "bun install exited with code $LASTEXITCODE -- check output above"
        } else {
            Write-Success "UI dependencies installed (ui\node_modules)"
        }
    } finally {
        Pop-Location
    }
}

# =============================================================================
# STEP 5 -- Copy .env file
# =============================================================================
Write-Step "Setting up environment configuration"

if (Test-Path ".env") {
    Write-Success ".env already exists, skipping"
} else {
    Copy-Item ".env.example" ".env"
    Write-Success ".env created from .env.example"
    Write-Warn "Open .env and fill in your API keys if you want RAG explanations"
    Write-Host "  -> API keys are optional. Set RAG_ENABLED=false to skip LLM entirely." -ForegroundColor DarkGray
}

# =============================================================================
# STEP 6 -- Download dataset
# =============================================================================
Write-Step "Downloading brain tumour MRI dataset from Kaggle"

$DatasetPath = "data\raw\kaggle_4class"

if (Test-Path "$DatasetPath\Training") {
    Write-Success "Dataset already downloaded at $DatasetPath"
} else {
    New-Item -ItemType Directory -Force -Path $DatasetPath | Out-Null
    Write-Host "  Downloading (~150 MB) ..." -ForegroundColor DarkGray

    kaggle datasets download `
        -d sartajbhuvaji/brain-tumor-classification-mri `
        --path $DatasetPath `
        --unzip

    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Dataset download failed. Check your kaggle.json credentials."
    }
    Write-Success "Dataset downloaded to $DatasetPath"
}

# Quick sanity check
$classes = @("glioma_tumor", "meningioma_tumor", "no_tumor", "pituitary_tumor")
$allPresent = $true
foreach ($cls in $classes) {
    if (-not (Test-Path "$DatasetPath\Training\$cls")) {
        $allPresent = $false
    }
}
if ($allPresent) {
    Write-Success "All 4 class folders found in Training/"
} else {
    Write-Warn "Expected class folders not found. The zip layout may differ -- check $DatasetPath\Training\"
}

# =============================================================================
# STEP 7 -- Preprocess images
# =============================================================================
Write-Step "Preprocessing images to 224x224 PNG"

$ProcessedPath = "data\processed"

if ((Test-Path "$ProcessedPath\train") -and (Test-Path "$ProcessedPath\test")) {
    Write-Success "Processed data already exists at $ProcessedPath"
} else {
    Write-Host "  Resizing all images (takes 2-5 minutes) ..." -ForegroundColor DarkGray

    & $Python ml\data\preprocess.py `
        --source $DatasetPath `
        --output $ProcessedPath

    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Preprocessing failed. See output above."
    }
    Write-Success "Images preprocessed to $ProcessedPath"
}

# =============================================================================
# STEP 8 -- (Optional) Train the model
# =============================================================================
Write-Host ""
Write-Host "-----------------------------------------------" -ForegroundColor DarkGray

$checkpointExists = Test-Path "ml\checkpoints\best_model.pth"

if ($checkpointExists) {
    Write-Success "Trained model already found at ml\checkpoints\best_model.pth"
    $trainModel = $false
} else {
    Write-Host ""
    Write-Host "  No trained model found." -ForegroundColor Yellow
    Write-Host "  Training on CPU is very slow (many hours)." -ForegroundColor Yellow
    Write-Host "  Recommended: train on Google Colab (free GPU) -- see README Section 5." -ForegroundColor Yellow
    Write-Host ""
    $trainModel = Confirm-Step "Train now on this machine anyway?"
}

if ($trainModel) {
    Write-Step "Training EfficientNet-B4 model"
    New-Item -ItemType Directory -Force -Path "ml\checkpoints" | Out-Null

    & $Python ml\training\train.py `
        --config ml\experiments\configs\efficientnet_b4_aug.yaml

    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Training failed. See output above."
    }
    Write-Success "Training complete. Checkpoint saved to ml\checkpoints\best_model.pth"
}

# =============================================================================
# STEP 9 -- (Optional) Ingest RAG literature
# =============================================================================
Write-Host ""
$ragDir = "rag_data\literature"
$pdfCount = 0
if (Test-Path $ragDir) {
    $pdfCount = (Get-ChildItem $ragDir -Filter "*.pdf" -ErrorAction SilentlyContinue).Count
}

if ($pdfCount -gt 0) {
    $ingestRag = Confirm-Step "Found $pdfCount PDF(s) in rag_data\literature\. Ingest them into the vector store?"
    if ($ingestRag) {
        Write-Step "Ingesting RAG literature"
        & $Python -m app.rag.ingest
        if ($LASTEXITCODE -ne 0) {
            Write-Warn "RAG ingestion failed. You can run it manually later: python -m app.rag.ingest"
        } else {
            Write-Success "RAG literature ingested"
        }
    }
} else {
    Write-Warn "No PDFs found in rag_data\literature\ -- skipping RAG ingestion"
    Write-Host "  -> Add medical PDF papers there and run: python -m app.rag.ingest" -ForegroundColor DarkGray
    Write-Host "  -> Or set RAG_ENABLED=false in .env to disable RAG entirely" -ForegroundColor DarkGray
}

# =============================================================================
# DONE
# =============================================================================
Write-Host ""
Write-Host "============================================" -ForegroundColor DarkGray
Write-Host " Setup complete!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor DarkGray
Write-Host ""

if ($checkpointExists -or $trainModel) {
    Write-Host " Start the API server:" -ForegroundColor White
    Write-Host "   .venv\Scripts\activate" -ForegroundColor Cyan
    Write-Host "   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload" -ForegroundColor Cyan
    Write-Host ""
    Write-Host " Then open: http://localhost:8000/docs" -ForegroundColor White
} else {
    Write-Host " Next steps:" -ForegroundColor White
    Write-Host "   1. Train a model (see README Section 5 for Google Colab instructions)" -ForegroundColor Yellow
    Write-Host "   2. Copy best_model.pth to ml\checkpoints\" -ForegroundColor Yellow
    Write-Host "   3. Run: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload" -ForegroundColor Yellow
}

Write-Host ""
Write-Host " Run tests anytime with:" -ForegroundColor White
Write-Host "   uv run pytest tests/ -v" -ForegroundColor Cyan
Write-Host ""

