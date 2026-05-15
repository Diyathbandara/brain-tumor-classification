"""
Dataset download scripts.

Usage:
    python ml/data/download.py --dataset figshare
    python ml/data/download.py --dataset brats2020
"""

import argparse
import urllib.request
import zipfile
from pathlib import Path


def download_figshare(output_dir: str = "data/raw/figshare") -> None:
    url = "https://ndownloader.figshare.com/articles/1512427/versions/5"
    output_path = Path(output_dir)
    output_path.mkdir(parents=True, exist_ok=True)
    zip_path = output_path / "figshare.zip"
    print(f"Downloading Figshare dataset to {output_path} ...")
    urllib.request.urlretrieve(url, zip_path)
    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(output_path)
    zip_path.unlink()
    print(f"Extracted to {output_path}")


def download_brats2020(output_dir: str = "data/raw/brats2020") -> None:
    try:
        import synapseclient
    except ImportError:
        print("Install synapseclient first: pip install synapseclient")
        return
    output_path = Path(output_dir)
    output_path.mkdir(parents=True, exist_ok=True)
    syn = synapseclient.Synapse()
    syn.login()
    syn.get("syn51156910", downloadLocation=str(output_path))
    print(f"BraTS 2020 downloaded to {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Download brain tumour datasets.")
    parser.add_argument("--dataset", choices=["figshare", "brats2020"], required=True)
    args = parser.parse_args()
    if args.dataset == "figshare":
        download_figshare()
    elif args.dataset == "brats2020":
        download_brats2020()
