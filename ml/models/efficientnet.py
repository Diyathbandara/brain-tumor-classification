import torch.nn as nn
from torchvision.models import EfficientNet_B4_Weights, efficientnet_b4


def build_efficientnet_b4(num_classes: int = 4, pretrained: bool = True) -> nn.Module:
    model = efficientnet_b4(
        weights=EfficientNet_B4_Weights.IMAGENET1K_V1 if pretrained else None
    )
    in_features = model.classifier[1].in_features  # 1792
    model.classifier = nn.Sequential(
        nn.Dropout(p=0.4),
        nn.Linear(in_features, num_classes),
    )
    return model
