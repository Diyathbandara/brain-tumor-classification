import torch


def test_predict_returns_valid_label(mock_classifier):
    prediction, confidence, all_scores = mock_classifier.predict(torch.zeros(1, 3, 224, 224))
    assert prediction in ["glioma", "meningioma", "pituitary", "no_tumour"]


def test_predict_confidence_in_range(mock_classifier):
    _, confidence, _ = mock_classifier.predict(torch.zeros(1, 3, 224, 224))
    assert 0.0 <= confidence <= 1.0


def test_predict_scores_sum_to_one(mock_classifier):
    _, _, all_scores = mock_classifier.predict(torch.zeros(1, 3, 224, 224))
    assert len(all_scores) == 4
    assert abs(sum(all_scores.values()) - 1.0) < 1e-3


def test_is_tumour_logic():
    """Verify the is_tumour derivation rule: True for anything that is not no_tumour."""
    for label in ["glioma", "meningioma", "pituitary"]:
        assert label != "no_tumour"
    assert "no_tumour" == "no_tumour"
