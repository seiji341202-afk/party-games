import re
from pathlib import Path

TARGET_FILE_NAME = "smartWerewolfQuestions.js"

CATEGORY_ORDER = [
    "common",
    "scienceMath",
    "geographyHistoryPolitics",
    "animeGame",
    "entertainmentSNS",
    "sports",
    "others",
]

def find_matching(text, start, open_char, close_char):
    depth = 0
    in_string = None
    escape = False

    for i in range(start, len(text)):
        ch = text[i]

        if in_string:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == in_string:
                in_string = None
            continue

        if ch in ("'", '"', "`"):
            in_string = ch
        elif ch == open_char:
            depth += 1
        elif ch == close_char:
            depth -= 1
            if depth == 0:
                return i

    raise ValueError("対応する閉じ記号が見つかりません。")

def extract_export_block(code, name, open_char, close_char):
    m = re.search(rf"export\s+const\s+{name}\s*=\s*{re.escape(open_char)}", code)
    if not m:
        raise ValueError(f"{name} が見つかりません。")

    start = code.find(open_char, m.start())
    end = find_matching(code, start, open_char, close_char)
    return start, end, code[start + 1:end]

def split_top_level_objects(array_body):
    objects = []
    i = 0

    while i < len(array_body):
        if array_body[i] == "{":
            end = find_matching(array_body, i, "{", "}")
            objects.append(array_body[i:end + 1])
            i = end + 1
        else:
            i += 1

    return objects

def get_id(obj_text):
    m = re.search(r"\bid\s*:\s*(\d+)", obj_text)
    if not m:
        raise ValueError("id がない問題があります。")
    return int(m.group(1))

def replace_id(obj_text, new_id):
    return re.sub(r"\bid\s*:\s*\d+", f"id: {new_id}", obj_text, count=1)

def extract_question_sets(block):
    result = {}

    for key in CATEGORY_ORDER:
        key_pos = block.find(f"{key}:")
        if key_pos == -1:
            raise ValueError(f"{key} が見つかりません。")

        brace_start = block.find("{", key_pos)
        brace_end = find_matching(block, brace_start, "{", "}")
        body = block[brace_start + 1:brace_end]

        label_m = re.search(r'label\s*:\s*"([^"]+)"', body)
        ids_m = re.search(r"ids\s*:\s*\[([\s\S]*?)\]", body)

        if not label_m or not ids_m:
            raise ValueError(f"{key} の label または ids が見つかりません。")

        ids = [int(n) for n in re.findall(r"\d+", ids_m.group(1))]
        result[key] = {
            "label": label_m.group(1),
            "ids": ids,
        }

    return result

def format_ids(ids):
    lines = []
    for i in range(0, len(ids), 12):
        chunk = ids[i:i + 12]
        lines.append("      " + ", ".join(map(str, chunk)))

    return "[\n" + ",\n".join(lines) + "\n    ]"

def rebuild(code):
    q_start, q_end, questions_body = extract_export_block(
        code,
        "smartWerewolfQuestions",
        "[",
        "]",
    )

    s_start, s_end, sets_body = extract_export_block(
        code,
        "smartWerewolfQuestionSets",
        "{",
        "}",
    )

    question_objects = split_top_level_objects(questions_body)
    questions_by_id = {}

    for obj in question_objects:
        old_id = get_id(obj)
        questions_by_id[old_id] = obj

    old_sets = extract_question_sets(sets_body)

    new_questions = []
    new_sets = {}
    used_old_ids = set()
    next_id = 1

    for key in CATEGORY_ORDER:
        new_sets[key] = {
            "label": old_sets[key]["label"],
            "ids": [],
        }

        for old_id in old_sets[key]["ids"]:
            if old_id in used_old_ids:
                continue

            question = questions_by_id.get(old_id)
            if question is None:
                print(f"警告: id {old_id} の問題が見つからないためスキップしました。")
                continue

            new_question = replace_id(question, next_id)
            new_questions.append(new_question)
            new_sets[key]["ids"].append(next_id)

            used_old_ids.add(old_id)
            next_id += 1

    missing_old_ids = sorted(set(questions_by_id.keys()) - used_old_ids)

    if missing_old_ids:
        print("警告: ジャンル未登録の問題を others の最後に追加します。")
        print(missing_old_ids)

    for old_id in missing_old_ids:
        question = questions_by_id[old_id]
        new_question = replace_id(question, next_id)

        new_questions.append(new_question)
        new_sets["others"]["ids"].append(next_id)

        next_id += 1

    new_questions_body = "\n  " + ",\n  ".join(new_questions) + "\n"

    new_sets_parts = []

    for key in CATEGORY_ORDER:
        label = new_sets[key]["label"]
        ids_text = format_ids(new_sets[key]["ids"])

        new_sets_parts.append(
            f'''  {key}: {{
    label: "{label}",
    ids: {ids_text},
  }}'''
        )

    new_sets_body = "\n" + ",\n".join(new_sets_parts) + ",\n"

    code = code[:q_start + 1] + new_questions_body + code[q_end:]

    diff = len(new_questions_body) - len(questions_body)
    s_start += diff
    s_end += diff

    code = code[:s_start + 1] + new_sets_body + code[s_end:]

    return code

def main():
    script_dir = Path(__file__).resolve().parent
    target_path = script_dir / TARGET_FILE_NAME

    if not target_path.exists():
        print(f"対象ファイルが見つかりません: {target_path}")
        return

    code = target_path.read_text(encoding="utf-8")
    updated = rebuild(code)

    target_path.write_text(updated, encoding="utf-8")

    print("上書き完了")
    print(f"対象ファイル: {target_path}")
    print("問題本体をジャンル順に並べ替え、idも1から振り直しました。")

if __name__ == "__main__":
    main()