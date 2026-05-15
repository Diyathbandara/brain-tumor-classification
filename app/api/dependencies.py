from fastapi import Request

from app.core.classifier import Classifier


def get_classifier(request: Request) -> Classifier:
    return request.app.state.classifier
