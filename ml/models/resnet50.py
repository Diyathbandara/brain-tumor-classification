import torch.nn as nn
from torchvision.models import ResNet50_Weights, resnet50


def build_resnet50(num_classes: int = 4, pretrained: bool = True) -> nn.Module:
    model = resnet50(weights=ResNet50_Weights.IMAGENET1K_V2 if pretrained else None)
    in_features = model.fc.in_features  # 2048
    model.fc = nn.Sequential(
        nn.Dropout(p=0.5),
        nn.Linear(in_features, 512),
        nn.ReLU(),
        nn.Dropout(p=0.3),
        nn.Linear(512, num_classes),
    )
    return model
