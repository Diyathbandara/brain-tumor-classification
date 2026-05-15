"""
Generate a comparison table from all result JSON files.

Usage:
    python ml/evaluation/report.py --results-dir ml/experiments/results/
"""

import argparse
import json
from pathlib import Path


def generate_report(results_dir: str) -> None:
    results_path = Path(results_dir)
    result_files = sorted(results_path.glob("*.json"))

    if not result_files:
        print(f"No JSON result files found in {results_path}")
        return

    print(f"\n{'Experiment':<35} {'Accuracy':>10} {'Macro F1':>10} {'Cohen κ':>10} {'ROC-AUC':>10}")
    print("-" * 80)

    for rf in result_files:
        data = json.loads(rf.read_text())
        roc = data.get("roc_auc_macro") or 0.0
        print(
            f"{rf.stem:<35} "
            f"{data.get('accuracy', 0):.4f}     "
            f"{data.get('f1_macro', 0):.4f}     "
            f"{data.get('cohen_kappa', 0):.4f}     "
            f"{roc:.4f}"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Print evaluation comparison table.")
    parser.add_argument("--results-dir", required=True, dest="results_dir")
    args = parser.parse_args()
    generate_report(args.results_dir)
