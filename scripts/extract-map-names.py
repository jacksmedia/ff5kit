"""Copy MAP_NAMES from ffv-decomp/analysis-tools/build_map_atlas.py (the same table all the
naming scripts use) into src/lib/crawl/map-names.json.

Usage: python scripts/extract-map-names.py [<analysis-tools dir>]
"""
import ast
import json
import sys

tools = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\xj4x\Documents\5work\quests\ffv-decomp\analysis-tools"
src = open(f"{tools}/build_map_atlas.py", encoding="utf-8").read()
start = src.index("MAP_NAMES = {")
end = src.index("\n}", start) + 2
names = ast.literal_eval(src[start + len("MAP_NAMES = "):end])
out = {"source": "ffv-decomp/analysis-tools/build_map_atlas.py MAP_NAMES", "maps": {str(k): v for k, v in sorted(names.items())}}
with open("src/lib/crawl/map-names.json", "w", encoding="utf-8", newline="\n") as f:
    json.dump(out, f, indent="\t", ensure_ascii=False)
    f.write("\n")
print(len(names), "map names")
