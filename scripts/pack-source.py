#!/usr/bin/env python3
"""
安全打包项目源码为 zip。

安全原则（默认即安全，无需额外参数）：
  1. 采用白名单：只打包明确列出的根目录文件与源码目录，其余一律不打包。
  2. 永不包含 .env（真实密钥）、server/data/（真实数据库、Session、上传、备份、
     WAL/SHM）、.git、node_modules、临时目录、其他备份 zip。
  3. 保留 .env.example（配置模板，无真实密钥）。
  4. 全程不读取、不打印 .env 内容，不修改任何本地真实数据库或配置。

用法：
  python scripts/pack-source.py
  python scripts/pack-source.py --output 自定义名称.zip
"""
import argparse
import datetime
import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 白名单：允许打包的根目录文件（.env.example 是模板，安全；.env 不在其中）
ROOT_FILES = {
    '.env.example',
    '.gitignore',
    '.oxlintrc.json',
    'README.md',
    'index.html',
    'package.json',
    'package-lock.json',
    'vite.config.js',
    '启动后台管理系统.bat',
    '个人网站-最终版-实时版.bat',
    '个人网站-最终版.html',
}

# 白名单：允许打包的源码目录（server 内的 data/ 会在下方显式跳过）
SOURCE_DIRS = ('public', 'scripts', 'src', 'tests', 'dist', 'server')

# 双保险：即便路径落在白名单目录内，命中这些规则也一律跳过
def is_sensitive(rel_path):
    parts = rel_path.replace('\\', '/').split('/')
    name = parts[-1]
    lowered = rel_path.replace('\\', '/').lower()
    # 真实环境变量文件（.env.example 例外，但已由白名单控制，这里仍兜底拦截其他 .env.*）
    if name == '.env' or (name.startswith('.env.') and name != '.env.example'):
        return True
    # 运行时数据目录与其下的所有文件
    if parts and parts[0] == 'server' and len(parts) > 1 and parts[1] == 'data':
        return True
    if any(p in ('uploads', 'backups') for p in parts):
        return True
    # 数据库、Session、WAL/SHM、备份文件（按后缀兜底）
    if lowered.endswith(('.db', '.db-shm', '.db-wal', '.sqlite', '.sqlite3', '.bak')):
        return True
    if 'session' in lowered and lowered.endswith('.db'):
        return True
    # 版本控制、依赖、临时目录、备份 zip
    if any(p in ('.git', 'node_modules', '.workbuddy') for p in parts):
        return True
    if any(p.startswith('.pack-') or p.startswith('.save-') or p.startswith('tmp') for p in parts):
        return True
    if name.startswith('个人网站-源码备份-') and name.endswith('.zip'):
        return True
    return False


def collect():
    items = []
    for name in sorted(ROOT_FILES):
        full = os.path.join(ROOT, name)
        if os.path.isfile(full) and not is_sensitive(name):
            items.append((full, name))
    for top in SOURCE_DIRS:
        base = os.path.join(ROOT, top)
        if not os.path.isdir(base):
            continue
        for dirpath, dirnames, filenames in os.walk(base):
            # 就地剪枝，避免遍历敏感目录
            dirnames[:] = [d for d in dirnames if not is_sensitive(
                os.path.relpath(os.path.join(dirpath, d), ROOT))]
            for fn in filenames:
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, ROOT)
                if is_sensitive(rel):
                    continue
                items.append((full, rel.replace('\\', '/')))
    return items


def main():
    parser = argparse.ArgumentParser(description='安全打包项目源码（排除密钥与真实数据）')
    default_name = '个人网站-源码备份-%s.zip' % datetime.datetime.now().strftime('%Y%m%d')
    parser.add_argument('--output', default=default_name, help='输出 zip 文件名')
    args = parser.parse_args()

    output = args.output if os.path.isabs(args.output) else os.path.join(ROOT, args.output)
    items = collect()

    # 先完整收集再写入，避免输出文件被自身包含导致体积膨胀
    with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for full, rel in items:
            zf.write(full, rel)

    print('已生成：%s' % os.path.basename(output))
    print('文件数：%d，大小：%.2f MB' % (len(items), os.path.getsize(output) / 1024 / 1024))
    print('安全策略：白名单打包，已排除 .env / server/data / 数据库 / Session / 上传 / 备份')


if __name__ == '__main__':
    main()
