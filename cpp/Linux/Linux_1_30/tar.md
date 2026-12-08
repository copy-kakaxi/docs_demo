---
title: tar 命令详解
description: Linux tar 打包与压缩：创建（-c）、解压（-x）、预览（-t）、gzip/xz 压缩、-C 指定解压目录与排除文件
outline: deep
---

# `tar`：归档打包与压缩/解压

> **核心作用**：将多个文件和目录打包成一个归档文件（Tape Archive），并常配合 gzip、bzip2、xz 等工具进行压缩与解压。最常用的组合是 `tar -czvf`（打包并 gzip 压缩）、`tar -xvf`（自动识别格式并解压）和 `tar -tf`（不解压直接查看包内列表）。

## 1. 基本语法与行为

```text
tar [选项]... [归档文件名] [文件或目录]...
```

- **打包 ≠ 压缩**：`tar` 本身只负责把多个文件拼成一个 `.tar` 包（保留权限、目录结构、软链接）；加上 `-z`/`-j`/`-J` 才会调用压缩算法生成 `.tar.gz`、`.tar.bz2`、`.tar.xz`。
- **`-f` 必须在最后**：`-f` 后面**必须紧跟归档文件名**，因此合并短选项时 `-f` 一定要放在最后（如 `-czvf`，不能写成 `-cfzv`）。
- **现代 GNU `tar` 解压无需记压缩选项**：解压 `.tar.gz`、`.tar.bz2`、`.tar.xz` 时，直接用 **`tar -xvf 压缩包`** 即可自动识别压缩格式。

> 本文按 Ubuntu 默认的 GNU `tar` 整理。

## 2. 常用选项速查

### 2.1 核心动作（必选其一）

| 选项 | 长选项 | 含义 | 重点 |
| --- | --- | --- | --- |
| `-c` | `--create` | **创建**新的归档包 | 打包必选 |
| `-x` | `--extract` | **提取/解压**归档包内容 | 解压必选 |
| `-t` | `--list` | **列出**归档包内的文件列表（不解压） | 解压前防“炸弹包”必用 |

### 2.2 压缩与常用辅助选项

| 选项 | 长选项 | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-f FILE` | `--file=FILE` | 指定归档文件名 | **必须紧跟文件名（放最后）** |
| `-v` | `--verbose` | 显示打包或解压的详细文件列表 | 观察进度 |
| `-z` | `--gzip` | 使用 **gzip** 压缩/解压（`.tar.gz` / `.tgz`） | **最常用**，速度与压缩率均衡 |
| `-J` | `--xz` | 使用 **xz** 压缩/解压（`.tar.xz`） | **大写 J**，压缩率最高 |
| `-j` | `--bzip2` | 使用 **bzip2** 压缩/解压（`.tar.bz2`） | 较常见 |
| `-a` | `--auto-compress` | 打包时根据输出文件后缀自动选择压缩算法 | 省去记忆 `-z`/`-j`/`-J` |
| `-C DIR` | `--directory=DIR` | 切换工作目录（解压到指定目录，或打包时去掉多余父路径） | **大写 C，极常用** |
| `--exclude=PATTERN` | — | 打包时排除匹配的文件或目录（如 `node_modules`、`.git`） | 备份项目必用 |

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 打包并 gzip 压缩目录 | `tar -czvf backup.tar.gz ./project` | 生成 `.tar.gz` 压缩包 |
| 打包并高压缩率 xz 压缩 | `tar -cJvf backup.tar.xz ./project` | 生成体积更小的 `.tar.xz` |
| 万能解压（自动识别 gz/bz2/xz） | `tar -xvf archive.tar.gz` | 解压到当前目录 |
| 解压到指定目标目录 | `tar -xvf archive.tar.gz -C /opt/app` | 内容直接释放到 `/opt/app` |
| 解压前先看包里有什么文件 | `tar -tf archive.tar.gz` | 预览目录结构，防散落一地 |
| 打包项目时排除 `.git` 和 `node_modules` | `tar --exclude='.git' --exclude='node_modules' -czf app.tar.gz ./app` | 跳过冗余大目录 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：打包压缩与万能解压

```bash
# 打包并 gzip 压缩
tar -czvf logs_2026.tar.gz /var/log/nginx

# 打包并按后缀自动选择压缩方式（-a）
tar -cavf logs_2026.tar.xz /var/log/nginx

# 解压任意常见格式（.tar / .tar.gz / .tar.bz2 / .tar.xz 均可直接 -xvf）
tar -xvf logs_2026.tar.gz
```

**效果说明：** 如果文件数量非常多（如几万个小文件），可以去掉 `-v`（写成 `tar -czf` / `tar -xf`），减少终端刷屏，速度会明显更快。

:::

::: details 示例 2：解压前预览（-t）与指定解压目录（-C）

```bash
# 先看一眼包内结构，确认有没有顶层目录
tar -tf release.tar.gz | head -n 20

# 如果包里没有顶层目录，先建一个目录再用 -C 解压进去
mkdir -p ./release_dir
tar -xvf release.tar.gz -C ./release_dir
```

**效果说明：** 养成解压陌生压缩包前先 `tar -tf` 看一眼的习惯，可以避免压缩包里几百个散装文件瞬间铺满当前目录（俗称“tar bomb”）。

:::

::: details 示例 3：备份项目时排除指定目录（--exclude）

```bash
# 排除 .git、node_modules 和所有 .log 文件
tar --exclude='.git' \
    --exclude='node_modules' \
    --exclude='*.log' \
    -czvf my_project.tar.gz my_project/
```

**注意：** `--exclude` 选项建议放在 `-czvf` 之前，且模式用单引号包裹，防止被 Shell 提前展开。

:::

::: details 示例 4：仅从大压缩包中提取单个文件

```bash
# 先用 -tf 找到目标文件在包内的精确路径
tar -tf backup.tar.gz | grep nginx.conf
# 假设输出：etc/nginx/nginx.conf

# 只提取这一个文件，无需解压整个压缩包
tar -xvf backup.tar.gz etc/nginx/nginx.conf
```

:::

## 5. 核心机制：常见压缩格式对比

| 后缀名 | 选项 | 压缩速度 | 压缩率（体积） | 适用场景 |
| --- | --- | --- | --- | --- |
| `.tar` | 无 | 极快 | 不压缩 | 仅归档、内网高速传输 |
| `.tar.gz` / `.tgz` | `-z` | **快** | 适中 | **日常默认首选**，兼容性最好 |
| `.tar.bz2` | `-j` | 较慢 | 较高 | 传统源码包 |
| `.tar.xz` | `-J` | 慢（耗 CPU） | **极高（最小）** | 发行版软件打包、长期冷归档 |

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| `tar: Removing leading '/' from member names` | 打包时写了绝对路径（如 `/etc/nginx`），`tar` 出于安全自动去掉开头的 `/` | 正常保护提示（防止解压时覆盖系统根目录）；可用 `-C /etc nginx` 消除提示 |
| `tar: cfzv: Cannot open: No such file or directory` | 把 `-f` 放错了位置（`-f` 后面紧跟了 `zv` 而非文件名） | **`-f` 必须放在短选项最后面**，紧跟文件名 |
| `tar: ...: Cannot open: No such file or directory`（配合 `-C` 时） | `-C` 指定的目标目录还不存在 | 先 `mkdir -p 目标目录`，再 `tar -xf ... -C 目标目录` |
| 解压时报错 `gzip: stdin: not in gzip format` | 文件后缀虽然是 `.tar.gz`，但实际格式不对（或下载成了 HTML 错误页） | 用 `file 文件名` 检查其真实类型 |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `tar` | Linux 标准归档 + 压缩工具 | 完整保留 Linux 权限、属主、软链接 |
| `zip` / `unzip` | 跨平台压缩包（Windows 通用） | 与 Windows 互传文件时首选 |
| `gzip` / `xz` | 仅压缩**单个文件**（不打包目录） | 通常由 `tar` 在底层自动调用 |
| `rsync` | 增量目录同步 | 跨服务器同步比打包传输更高效 |

## 8. 记忆重点

- **打包压缩**：`tar -czvf 包名.tar.gz 目录/`（`c` 建包、`z` gzip、`v` 过程、`f` 文件名放最后）。
- **万能解压**：`tar -xvf 包名.tar.gz`（现代 GNU `tar` 自动识别压缩格式）。
- **解压到指定目录**：加 `-C 目标目录`（目录需先存在）。
- **先看再拆**：`tar -tf 包名` 预览内容，防散装文件铺满目录。

**参考：** [GNU tar 官方手册](https://www.gnu.org/software/tar/manual/)；终端内可查 `man tar`。