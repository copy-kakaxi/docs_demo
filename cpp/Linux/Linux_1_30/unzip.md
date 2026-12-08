---
title: unzip 命令详解
description: Linux unzip 解压 .zip 文件：指定解压目录（-d）、预览列表（-l）、覆盖控制（-o/-n）与中文乱码解决
outline: deep
---

# `unzip`：查看与解压 `.zip` 压缩包

> **核心作用**：查看、校验并解压 `.zip` 格式压缩包。最常用的是 `-d 目标目录`（解压到指定目录）、`-l`（不解压直接预览包内文件）、`-q`（静默解压）、`-o`（静默覆盖）和 `-O GBK`（解决 Windows 压缩包中文文件名乱码）。

## 1. 基本语法与行为

```text
unzip [选项]... 压缩包.zip [要提取的包内文件]... [-d 目标目录]
```

- **默认解压到当前目录**：不加 `-d` 时，直接把内容释放到当前工作目录。
- **默认不删除原 `.zip` 包**：解压后原压缩包保持不变。
- **遇到同名文件会询问**：默认交互式提示 `[y]es, [n]o, [A]ll, [N]one, [r]ename`，在自动化脚本中需用 `-o` 或 `-n` 避免卡住。
- **Ubuntu 提示**：若提示命令未找到，可执行 `sudo apt install unzip` 安装。

> 本文按 Ubuntu 默认的 Info-ZIP `unzip` 整理。

## 2. 常用选项速查

| 选项 | 作用与适用场景 | 重点 |
| --- | --- | --- |
| `-d DIR` | 将文件解压到**指定的目标目录**（目录不存在时会自动创建） | **最常用，防散落当前目录** |
| `-l` | 仅**列出**压缩包内的文件列表与大小，不实际解压 | 解压前预览结构必用 |
| `-q` | 静默模式（quiet），不打印逐个解压的文件名 | 文件多时提速 |
| `-o` | 遇到同名文件时**直接覆盖**，不询问（overwrite） | 脚本自动化常用 |
| `-n` | 遇到同名文件时**绝不覆盖**，直接跳过（never overwrite） | 安全增量解压 |
| `-t` | 测试压缩包完整性（CRC 校验），不解压 | 排查损坏 |
| `-j` | 忽略包内目录层级，把所有文件直接解压到同一层目录 | 扁平化提取 |
| `-O 编码` | 指定压缩包内文件名的字符编码（如 `-O GBK` 或 `-O CP936`） | **解决 Windows 中文乱码神器** |
| `-P 密码` | 在命令行直接传入密码（注意安全风险，会被 `ps`/历史记录看到） | 仅限受控脚本 |

**常见组合：** `-d dir/`、`-l`、`-oq -d dir/`、`-O GBK`。

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 解压前先看包里有什么 | `unzip -l archive.zip` | 列出所有文件及总大小 |
| 解压到指定目录（自动建目录） | `unzip archive.zip -d ./output` | 所有内容安全释放到 `./output` |
| 静默解压并覆盖已有文件 | `unzip -oq archive.zip -d ./output` | 适合脚本，不交互、不刷屏 |
| 解决 Windows 打包的中文文件名乱码 | `unzip -O CP936 windows_files.zip -d ./out` | 中文文件名正常显示 |
| 只提取压缩包里的某一个文件 | `unzip archive.zip "docs/README.md"` | 仅解压匹配的文件 |
| 批量解压当前目录所有 `.zip` 包 | `unzip '*.zip'` | 注意单引号包裹通配符！ |

## 4. 实战示例（全部可折叠）

::: details 示例 1：先预览再安全解压到指定目录（-l / -d）

```bash
# 1. 先查看包内目录结构
unzip -l release.zip

# 2. 解压到 ./release_dir（即使该目录不存在，unzip 也会自动创建）
unzip release.zip -d ./release_dir
```

**效果说明：** 和 `tar -C` 不同（`tar -C` 要求目标目录必须先存在），`unzip -d` 会**自动帮你创建缺失的目标目录**，非常方便。

:::

::: details 示例 2：解决 Windows 发来的 `.zip` 中文文件名乱码（-O）

```bash
# Windows 默认使用 GBK/CP936 编码压缩文件名，在 Ubuntu UTF-8 环境下直接解压会乱码
# 使用 -O CP936（或 -O GBK）即可正确解码
unzip -O CP936 资料.zip -d ./资料
```

**效果说明：** 如果系统自带的 `unzip` 版本不支持 `-O` 选项，也可以使用 `7z x 资料.zip` 或 `unar 资料.zip`（`sudo apt install unar`）自动识别中文编码。

:::

::: details 示例 3：一次批量解压多个 `.zip` 文件（易错点！）

```bash
# 错误写法：直接 unzip *.zip 会报错（unzip 会把第 2 个 zip 当成要在第 1 个包里提取的文件名！）
# unzip *.zip

# 正确写法 1：用单引号把通配符交给 unzip 自己解析
unzip '*.zip'

# 正确写法 2：用 for 循环分别解压到各自同名目录
for f in *.zip; do
  unzip -q "$f" -d "${f%.zip}"
done
```

**效果说明：** 这是 `unzip` 最经典的坑之一，因为 `unzip` 语法中第一个参数是压缩包，后面的参数默认是“要从这个包里提取的内部文件名”。

:::

::: details 示例 4：仅校验完整性与只提取特定文件（-t）

```bash
# 校验压缩包是否完好无损
unzip -t backup.zip

# 只提取包内所有 .pdf 文件到 ./pdfs 目录
unzip backup.zip "*.pdf" -d ./pdfs
```

:::

## 5. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| `unzip *.zip` 报错 `caution: filename not matched` | Shell 把 `*.zip` 展开成多个参数，后面的被当成了包内筛选词 | 给通配符加单引号：`unzip '*.zip'`，或用 `for` 循环 |
| 解压出来的中文文件名全是乱码（如 `┼┼▓╣.txt`） | 压缩包在 Windows 下创建，文件名编码为 GBK/CP936 | 使用 `unzip -O CP936 包名.zip` |
| 脚本中运行 `unzip` 卡死不动 | 目标目录已有同名文件，`unzip` 正在等待交互输入 `y/n` | 脚本中务必显式加上 **`-o`**（覆盖）或 **`-n`**（跳过） |
| 报错 `End-of-central-directory signature not found` | `.zip` 文件下载不完整或根本不是 zip 格式 | 用 `file 包名.zip` 检查真实类型并重新下载 |

## 6. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `unzip` | 解压与查看 `.zip` 压缩包 | 轻量、支持 `-d` 自动建目录 |
| `zip` | 创建 `.zip` 压缩包 | 配对工具 |
| `tar -xvf` | 解压 `.tar.gz` / `.tar.xz` 等 Linux 归档包 | 不能直接替代 `unzip` 解压普通 `.zip` |
| `7z` / `unar` | 全能解压工具（支持 zip/rar/7z 及自动编码识别） | 遇到疑难加密或乱码压缩包时的终极备选 |

## 7. 记忆重点

- **`unzip -l 包.zip`**：先预览，防散装文件铺满目录。
- **`unzip 包.zip -d 目标目录`**：解压到指定目录（自动建目录）。
- **`-o` 覆盖 / `-n` 跳过**：写脚本必加，防交互卡死。
- **`unzip -O CP936 包.zip`**：专治 Windows 中文乱码。
- **批量解压**：`unzip '*.zip'`（引号不能少）。

**参考：** [Info-ZIP — unzip(1)](https://linux.die.net/man/1/unzip)；终端内可查 `man unzip`。