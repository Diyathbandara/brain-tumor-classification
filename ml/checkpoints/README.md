# ml/checkpoints/

This directory holds trained model weight files (`.pth`). It is **git-ignored** — weights are not committed to the repository.

## Downloading pre-trained weights

If a pre-trained checkpoint is available, download it and place it at:

```
ml/checkpoints/best_model.pth
```

## Training from scratch

Run the full training pipeline to produce a checkpoint:

```bash
# 1. Preprocess the dataset
python ml/data/preprocess.py --source data/raw/kaggle_large --output data/processed

# 2. Train EfficientNet-B4 (recommended)
python ml/training/train.py --config ml/experiments/configs/efficientnet_b4_aug.yaml

# The best checkpoint is automatically saved to:
#   ml/checkpoints/best_model.pth
```

## Checkpoint format

Checkpoints saved by the trainer are raw `state_dict` files (PyTorch default).
The `Classifier` class also accepts wrapped checkpoints with a `model_state_dict` key.
