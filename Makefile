.PHONY: setup download preprocess train evaluate ingest serve test clean

ARCH ?= efficientnet_b4

setup:
	python -m venv venv
	venv/Scripts/pip install -r requirements.txt
	venv/Scripts/pip install -r requirements-dev.txt

download:
	kaggle datasets download -d masoudnickparvar/brain-tumor-mri-dataset \
		--path data/raw/kaggle_large --unzip

preprocess:
	python ml/data/preprocess.py \
		--source data/raw/kaggle_large \
		--output data/processed

train:
	python ml/training/train.py \
		--config ml/experiments/configs/$(ARCH)_aug.yaml

evaluate:
	python ml/evaluation/evaluate.py \
		--checkpoint ml/checkpoints/best_model.pth \
		--arch $(ARCH) \
		--test-dir data/processed/test \
		--output ml/experiments/results/$(ARCH)_final.json

ingest:
	python -m app.rag.ingest

serve:
	uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

test:
	pytest tests/ -v --tb=short --cov=app --cov-report=html

clean:
	rm -rf data/processed
	rm -f ml/checkpoints/*.pth ml/checkpoints/*.pt
