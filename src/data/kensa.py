from collections import OrderedDict

# ファイル名
filename = "src/data/words.txt"

# 読み込み
with open(filename, "r", encoding="utf-8") as f:
    words = [line.strip() for line in f if line.strip()]

# 重複削除（順番維持）
unique_words = list(OrderedDict.fromkeys(words))

# ファイルを書き直す
with open(filename, "w", encoding="utf-8") as f:
    for word in unique_words:
        f.write(word + "\n")

print("重複を削除して保存しました！")