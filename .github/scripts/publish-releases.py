#!/usr/bin/env python3
"""从 CHANGELOG.md 抽版本正文，发布或更新 GitHub Release。

为什么单独成脚本：版本说明只有 CHANGELOG 一处来源，网页上不再手写。这个脚本
既能给单个 tag 重发正文，也能一次把仓库里所有还没有 Release 的 v* tag 补齐 ——
项目前期是手动发版、漏打 tag 的，靠它把 Releases 页补齐。

用法：
  python3 .github/scripts/publish-releases.py               # 补齐所有缺 Release 的 v* tag
  python3 .github/scripts/publish-releases.py v0.18.0        # 只发这一个
  python3 .github/scripts/publish-releases.py --dry-run     # 只打印，不调 gh

环境变量（由工作流传入，也可以本地给）：
  PUSH_TAG       push tag 触发的 tag 名，有值就只处理它
  DISPATCH_TAG   手动运行时填的 tag，留空表示批量
"""
import os
import re
import subprocess
import sys
import tempfile

DRY = '--dry-run' in sys.argv
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]


def run(cmd, check=True):
    return subprocess.run(cmd, check=check, text=True, capture_output=True)


def changelog():
    with open('CHANGELOG.md', encoding='utf-8') as fh:
        return fh.read()


def section(ver, text):
    """取 `## [x.y.z] - 日期` 到下一个 `## ` 之间的内容"""
    m = re.search(
        r'^## \[' + re.escape(ver) + r'\] - (\d{4}-\d{2}-\d{2})\n(.*?)(?=^## |\Z)',
        text,
        re.S | re.M,
    )
    if not m:
        return None
    date, body = m.group(1), m.group(2).strip()
    return f'{body}\n\n---\n\n发布日期 {date} · 版本号规则见 [README](README.md#版本号规则)。'


def all_tags():
    out = run(['git', 'tag', '--list', 'v[0-9]*', '--sort=version:refname']).stdout
    return [t for t in out.split() if t]


def published_tags():
    out = run(['gh', 'release', 'list', '--limit', '500', '--json', 'tagName', '--jq', '.[].tagName'])
    return set(out.stdout.split())


def publish(tag, text):
    body = section(tag.lstrip('v'), text)
    if body is None:
        print(f'  ! {tag}: CHANGELOG 里没有这一版，跳过')
        return False
    exists = False if DRY else run(['gh', 'release', 'view', tag], check=False).returncode == 0
    if DRY:
        print(f'  {"更新" if exists else "新建"} {tag}（正文 {len(body)} 字）')
        return True
    with tempfile.NamedTemporaryFile('w', suffix='.md', delete=False, encoding='utf-8') as fh:
        fh.write(body)
        path = fh.name
    try:
        if exists:
            run(['gh', 'release', 'edit', tag, '--title', tag, '--notes-file', path])
            print(f'  ~ 更新 {tag}')
        else:
            run(['gh', 'release', 'create', tag, '--title', tag, '--notes-file', path, '--verify-tag'])
            print(f'  + 新建 {tag}')
    finally:
        os.unlink(path)
    return True


def main():
    text = changelog()
    single = ARGS[0] if ARGS else (os.environ.get('PUSH_TAG') or os.environ.get('DISPATCH_TAG') or '').strip()

    if single:
        targets = [single]
        print(f'发布单个版本 {single}')
    else:
        if DRY:
            done = set()
        else:
            done = published_tags()
        targets = [t for t in all_tags() if t not in done]
        print(f'待补齐 {len(targets)} 个 tag')

    made = sum(1 for tag in targets if publish(tag, text))
    print(f'完成，处理 {made} 个')


if __name__ == '__main__':
    main()
