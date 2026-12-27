"""给矢、弩、发包生成将池、对局共享的配音清单。只读本地角色定义和语音文件名。"""
from pathlib import Path
import json
import re

CORE = Path(__file__).resolve().parents[1] / "apps/core"
SRC = CORE / "mode/guozhan/src"
AUDIO = CORE / "audio/skill"

# 同名技能按中文比对，防止铁脊被关联到马超的铁骑。旧角色库不存在时采用右侧人工选定的语境兜底。
FALLBACK = {
    "fengyin": "olshandao",
    "jingchu": "zhiyan",
    "suoling": "mingce",
    "qufeng": "mingjian",
    "danli": "benyu",
    "tuoxian": "shefu",
    "pindi": "pindi",
    "faen": "faen",
    "duduan": "duoduan",
    "gufen": "gongsun",
    "bingzheng": "bingzheng",
    "sheyan": "sheyan",
    "tieji": "lihuo",
    "chunyi": "chunlao",
    "mizhong": "shenxing",
    "bingyi": "bingyi",
    "xizhen": "xiying",
    "shandi": "spdengli",
    "qieting": "qieting",
    "xianzhou": "xianzhou",
    "weihui": "xingshuai",
    "lianzhan": "mblianzhan",
    "zhuanzheng": "qiaomeng",
    "yangdao": "oltousui",
    "chuming": "olchuming",
    # 弩包
    "lizhi": "yongsi",
    "zhouyou": "zhijian",
    "bajia": "zhongyong",
    "durui": "tieji",
    "sizhen": "jushou",
    "yuexian": "tianyi",
    "dianjun": "qiaobian",
    "kangrui": "quhu",
    "shanji": "qingguo",
    "huajia": "yizhong",
    "gongqi": "gongqi",
    "chiyuan": "jiefan",
    "xunji": "xianzhen",
    "huanjia": "jinjiu",
    "xiewei": "xiangle",
    "youque": "tianming",
    "jinu": "luoshen",
    "tianshu": "guanxing",
    "tijun": "qiaobian",
    "shizhong": "zhenlie",
    # 发包
    "jinchong": "qiaobian",
    "shanglian": "jieming",
    "xinggong": "mingjian",
    "huikuo": "huituo",
    "xiansi": "xiansi",
    "canshi": "canshi",
    "chouhai": "chouhai",
    "neifa": "neifa",
    "chunzhi": "yiji",
    "lingduo": "fangzhu",
}


def lines(key):
    return ["skill/" + p.name for p in sorted(AUDIO.glob(key + "[0-9].mp3")) if p.stat().st_size]


def resolve():
    packs = ("bingqing.js", "bingqingNu.js", "bingqingFa.js")
    roster = "".join((SRC / "character" / filename).read_text(encoding="utf8") for filename in packs)
    translations = "".join((SRC / "translate/character" / filename).read_text(encoding="utf8") for filename in packs)
    titles = dict(re.findall(r'gz_bq_(\w+): "([^"]+)"', translations))
    ids = re.findall(r'gz_bq_(\w+): \[.*?, (\[.*?\])\],', roster)
    sources = {}
    labels = {}
    for filename in sorted((CORE / "character").glob("*/character.js")):
        text = filename.read_text(encoding="utf8")
        for name, block in re.findall(r"\n\s*(\w+): \{([^}]+)", text):
            if any(name == hero or name.endswith("_" + hero) for hero, _ in ids):
                match = re.search(r"skills: \[([^\]]+)\]", block)
                if match:
                    sources[name] = re.findall(r'"(\w+)"', match[1])
        labels.update(re.findall(r'\n\s*(\w+): "([^"\n]+)"', filename.with_name("translate.js").read_text(encoding="utf8")))

    pairs = []
    for hero, raw in ids:
        aliases = sorted((name for name in sources if name == hero or name.endswith("_" + hero)), key=lambda x: (len(x), x))
        available = [key for name in aliases for key in sources[name] if lines(key)]
        used = set()
        for skill in json.loads(raw):
            fallback = FALLBACK.get(skill)
            exact = [key for key in available if labels.get(key) == titles[skill]]
            # 人工指定的同将技能优先于随机选取同将未使用技能。
            ordered = ["gz_bq_" + skill, *exact, *([fallback] if fallback in available else []), *available, fallback]
            key = next((key for key in ordered if key and key not in used and len(lines(key)) >= 2), None)
            if not key:
                raise ValueError(f"缺少配音 {hero} {skill}")
            used.add(key)
            pairs.append(f"\t{skill}: {json.dumps(lines(key)[:2])}, // {titles[skill]}")
    if len(pairs) != len(FALLBACK):
        raise ValueError("矢、弩、发包技能与配音清单不一致")
    return pairs


if __name__ == "__main__":
    result = ["// 由 scripts/guozhan-bingqing-voices.py 生成。将池和对局共用已核对的本地路径。", "export const voices = {", *resolve(), "};", ""]
    (SRC / "skill/character/bingqingVoices.js").write_text("\n".join(result), encoding="utf8", newline="\n")
