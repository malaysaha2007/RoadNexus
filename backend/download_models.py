"""Install the exact ONNX weights tested with this backend."""
import hashlib
from pathlib import Path
from urllib.request import urlopen
from tempfile import NamedTemporaryFile

MODELS = {
    "hazards.onnx": ("AbhiChecked/road-hazards-detector/resolve/8d12a57aa7f96f0969880f965531d00e9f8cd224/best.onnx",
                     "70a6459290f94ac1ff839a881df2e52e22c3a593fbe5c4bccc28218b565a3afc"),
    "crash.onnx": ("Bumbimsudarat/cctv-accident-detection/resolve/a66ab565a2c6faf50a039c4e693a6d23ab00f85e/best(m).onnx",
                   "e61a2406b42de3ac21562a5f34186044a919b8a55e349f5bdbcb88420e56686c"),
}


def install():
    folder = Path(__file__).parent/"models"
    folder.mkdir(exist_ok=True)
    for name, (url, checksum) in MODELS.items():
        dest = folder/name
        if dest.exists() and hashlib.sha256(dest.read_bytes()).hexdigest() == checksum:
            print(name, "verified")
            continue
        digest = hashlib.sha256()
        with NamedTemporaryFile(dir=folder, delete=False) as temp:
            path = Path(temp.name)
            with urlopen("https://huggingface.co/"+url, timeout=90) as response:
                while chunk := response.read(1024*1024):
                    digest.update(chunk)
                    temp.write(chunk)
        if digest.hexdigest() != checksum:
            path.unlink()
            raise ValueError(f"Unexpected checksum for {name}")
        path.replace(dest)
        print(name, "installed")


if __name__ == "__main__":
    install()
