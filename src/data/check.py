import time
import requests
from pathlib import Path

INPUT_FILE_NAME = "words.txt"
WAIT_SECONDS = 0.2
BAR_LENGTH = 30

BASE_DIR = Path(__file__).resolve().parent
INPUT_FILE = BASE_DIR / INPUT_FILE_NAME


def exists_in_wikipedia(word):
    url = "https://ja.wikipedia.org/w/api.php"
    params = {
        "action": "query",
        "titles": word,
        "format": "json",
        "redirects": 1,
    }

    try:
        r = requests.get(url, params=params, timeout=5)
        r.raise_for_status()
        data = r.json()
        pages = data.get("query", {}).get("pages", {})
        return not any("missing" in page for page in pages.values())
    except Exception:
        return False


def exists_in_wiktionary(word):
    url = "https://ja.wiktionary.org/w/api.php"
    params = {
        "action": "query",
        "titles": word,
        "format": "json",
        "redirects": 1,
    }

    try:
        r = requests.get(url, params=params, timeout=5)
        r.raise_for_status()
        data = r.json()
        pages = data.get("query", {}).get("pages", {})
        return not any("missing" in page for page in pages.values())
    except Exception:
        return False


def exists_in_jisho(word):
    url = "https://jisho.org/api/v1/search/words"
    params = {"keyword": word}

    try:
        r = requests.get(url, params=params, timeout=5)
        r.raise_for_status()
        data = r.json()

        for item in data.get("data", []):
            for japanese in item.get("japanese", []):
                if japanese.get("word") == word or japanese.get("reading") == word:
                    return True

        return False
    except Exception:
        return False


def exists_somewhere(word):
    if exists_in_wikipedia(word):
        return True

    time.sleep(WAIT_SECONDS)

    if exists_in_wiktionary(word):
        return True

    time.sleep(WAIT_SECONDS)

    if exists_in_jisho(word):
        return True

    return False


def print_progress(current, total, word):
    rate = current / total
    filled = int(BAR_LENGTH * rate)
    bar = "#" * filled + "-" * (BAR_LENGTH - filled)
    percent = int(rate * 100)

    print(f"[{bar}] {percent:3d}%  {current}/{total}  確認中: {word}", flush=True)


def main():
    print("開始しました", flush=True)

    print(f"読み込み予定: {INPUT_FILE}", flush=True)
    print("チェック開始", flush=True)
    print(f"読み込みファイル: {INPUT_FILE}", flush=True)

    if not INPUT_FILE.exists():
        print(f"ファイルが見つかりません: {INPUT_FILE}", flush=True)
        return

    words = INPUT_FILE.read_text(encoding="utf-8").splitlines()
    words = [word.strip() for word in words if word.strip()]

    total = len(words)
    print(f"単語数: {total}", flush=True)

    if total == 0:
        print("単語がありません。", flush=True)
        return

    not_found = []

    for index, word in enumerate(words, 1):
        print_progress(index, total, word)

        if not exists_somewhere(word):
            not_found.append(word)

    print("\n===== 存在しない可能性のある単語 =====\n", flush=True)

    if not_found:
        print(", ".join(not_found), flush=True)
        print(f"\n合計 {len(not_found)} 件", flush=True)
    else:
        print("存在しない可能性のある単語はありませんでした。", flush=True)


if __name__ == "__main__":
    main()