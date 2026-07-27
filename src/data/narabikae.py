# ファイル名
filename = "src/data/words.txt"

# 対象文字
target = "せいら"

# 読み込み
with open(filename, "r", encoding="utf-8") as f:
    words = [line.strip() for line in f if line.strip()]

# 1. 「target」を含む単語を上に
# 2. その中で文字数が少ない順
sorted_words = sorted(
    words,
    key=lambda word: (
        target not in word,  # False が先 → 「の」を含む単語
        len(word)            # 文字数が少ない順
    )
)

# ファイルを書き直す
with open(filename, "w", encoding="utf-8") as f:
    for word in sorted_words:
        f.write(word + "\n")

print(f"「{target}」を含む単語を文字数順で整理しました！")