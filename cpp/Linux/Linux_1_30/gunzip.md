---
title: gunzip 命令详解
description: Linux gunzip 解压 .gz 文件：保留压缩包（-k）、标准输出（-c）、完整性校验（-t）及与 gzip -d 的关系
outline: deep
---

# `gunzip`：解压 `.gz` 压缩文件

> **核心作用**：专门用于解压由 `gzip` 生成的 `.gz`（及 `.tgz`、`.Z` 等）压缩文件。它在底层完全等价于 `gzip -d`，最常用的是 `-k`（保留原 `.gz` 文件）、`-c`（输出到标准输出）、`-t`（测试完整性）和 `-v`（显示解压信息）。

## 1. 基本语法与行为

```text
gunzip [选项]... [压缩文件]...
```

- **默认删除原 `.gz` 文件**：直接执行 `gunzip app.log.gz` 会在还原 `app.log` 后**自动删除 `app.log.gz`**；如需保留压缩包，必须加 `-k`。
- **本质是 `gzip -d`**：在 Ubuntu 上，`/usr/bin/gunzip` 通常就是一个调用 `exec gzip -d "$@"` 的轻量脚本，所有选项与 `gzip -d` 一致。
- **自动去掉后缀**：解压 `data.sql.gz` 自动生成 `data.sql`；解压 `archive.tgz` 自动还原为 `archive.tar`（注意：不会自动拆开 `.tar` 包）。
- **支持多个文件**：可以一次传入多个 `.gz` 文件或通配符 `*.gz`。

> 本文按 Ubuntu 默认的 GNU `gzip` 套件中的 `gunzip` 整理。

## 2. 常用选项速查

| 选项 | 长选项 | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-k` | `--keep` | 解压后**保留原 `.gz` 压缩包**，不删除 | **防误删最常用** |
| `-c` | `--stdout` | 将解压后的内容输出到标准输出，**不修改原文件** | 配合重定向或管道 |
| `-v` | `--verbose` | 显示文件名及解压后的还原比例 | 观察解压过程 |
| `-t` | `--test` | 仅校验 `.gz` 文件完整性，不实际写入磁盘 | 解压前排查损坏 |
| `-l` | `--list` | 查看压缩包内原始大小、压缩后大小与压缩率 | 预估解压后所需空间 |
| `-f` | `--force` | 若同名目标文件已存在，强制覆盖不询问 | 脚本静默解压 |
| `-r` | `--recursive` | 递归遍历目录，解压其中所有 `.gz` 文件 | 批量解压日志目录 |

**常见组合：** `-k`、`-kv`、`-c`、`-t`、`-rf`。

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 解压 `.gz` 文件并替换原压缩包 | `gunzip app.log.gz` | 还原 `app.log`，删除 `.gz` |
| 解压同时保留原 `.gz` 压缩包 | `gunzip -k app.log.gz` | 同时保留 `app.log` 和 `app.log.gz` |
| 解压到指定目录或另存为新文件名 | `gunzip -c app.log.gz > /tmp/app.log` | 原压缩包不动，内容写入指定路径 |
| 校验下载的 `.gz` 文件是否损坏 | `gunzip -t dump.sql.gz` | 无报错且退出码为 0 表示完整 |
| 流式解压并直接导入数据库 | `gunzip -c dump.sql.gz \| mysql -u root mydb` | 无需先在磁盘生成巨大的 `.sql` 文件 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：常规解压与保留原压缩包（-k / -v）

```bash
# 解压并保留原 .gz 文件，同时显示详细信息
gunzip -kv backup.sql.gz
```

**典型输出：**

```text
backup.sql.gz:   84.2% -- created backup.sql
```

**效果说明：** 加上 `-k` 后，即使解压后的文件被误改，你手里依然保留着原始的 `backup.sql.gz`。

:::

::: details 示例 2：流式解压到指定路径或管道（-c）

```bash
# 解压到 /tmp 目录，同时保留原路径下的 .gz 文件
gunzip -c /var/log/nginx/access.log.1.gz > /tmp/access.log

# 边解压边用 grep 过滤，不产生任何临时文件
gunzip -c /var/log/syslog.2.gz | grep -i "oom"
```

**效果说明：** `gunzip -c` 与 `zcat` 功能基本一致，非常适合在磁盘剩余空间不足以存放解压后大文件时直接做流式处理。

:::

::: details 示例 3：批量解压整个目录下的 `.gz` 文件（-r）

```bash
# 先校验所有 .gz 文件是否完好
gunzip -t ./logs/*.gz

# 递归解压 ./logs 目录下的所有 .gz 文件（保留原压缩包）
gunzip -rk ./logs/
```

**注意：** 如果目录中存在非 `.gz` 文件，`gunzip -r` 会自动跳过它们。

:::

## 5. 核心机制：`gunzip` 处理 `.tar.gz` 时会发生什么？

`.tar.gz`（或 `.tgz`）经过了**两层处理**：先用 `tar` 打包，再用 `gzip` 压缩。
- 对 `project.tar.gz` 执行 `gunzip` 时，它**只会剥掉外层的 gzip 压缩**，得到一个未压缩的 `project.tar` 文件，并不会把里面的目录和文件释放出来。
- 如果你想一步到位直接解压 `.tar.gz` 到目录，应该直接用 **`tar -xvf project.tar.gz`**。

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| 解压完发现 `.gz` 压缩包没了 | `gunzip` 默认解压成功后删除原 `.gz` 文件 | 养成加 **`-k`** 的习惯 |
| `gzip: file.gz: not in gzip format` | 文件后缀虽然是 `.gz`，但实际不是 gzip 格式（可能是 HTML 报错页、zip 或 xz） | 用 `file file.gz` 查看真实文件类型 |
| `gzip: file.gz: unexpected end of file` | 压缩包下载不完整或写入中断导致截断 | 重新下载或核对校验和（`sha256sum`） |
| `gzip: file.txt: unknown suffix -- ignored` | 文件没有 `.gz` 等可识别后缀 | 先重命名为 `.gz`，或用 `gunzip -c file.txt > out` |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `gunzip` | 解压 `.gz` 单文件 | 等价于 `gzip -d`，语义直观 |
| `gzip` | 压缩/解压 `.gz` 单文件 | 加 `-d` 即为 `gunzip` |
| `zcat` / `zless` | 不解压直接查看 `.gz` 文本内容 | 排查历史归档日志最方便 |
| `tar -xvf` | 一步解压 `.tar.gz` / `.tgz` 归档包 | 解压打包目录的首选 |
| `unzip` | 解压 `.zip` 压缩包 | 与 `.gz` 是完全不同的格式，不能混用 |

## 8. 记忆重点

- **`gunzip` = `gzip -d`**。
- **`gunzip -k file.gz`**：解压并**保留原压缩包**。
- **`gunzip -c file.gz > out`**：流式输出到指定位置或管道。
- **`gunzip -t file.gz`**：校验是否损坏。
- **遇到 `.tar.gz`**：直接用 `tar -xvf`，不要分两步先 `gunzip` 再 `tar`。

**参考：** [GNU gzip 官方手册](https://www.gnu.org/software/gzip/manual/gzip.html)；终端内可查 `man gunzip`。