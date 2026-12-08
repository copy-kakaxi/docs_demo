---
title: file 命令详解
description: Linux file 识别文件真实类型：魔数（Magic Number）机制、MIME 类型（-i）、编码检测与易错点
outline: deep
---

# `file`：识别文件的真实类型

> **核心作用**：通过检查文件的底层结构与头部特征字节（魔数），判断文件的**真实类型**，而**不依赖文件扩展名**。最常用的是直接 `file 文件名`、`-i`（输出 MIME 类型和字符编码）、`-L`（查看软链接指向的真实文件类型）。

## 1. 基本语法与行为

```text
file [选项]... 文件...
```

- **不看后缀名**：哪怕把一张 PNG 图片改名为 `data.txt` 或去掉后缀，`file` 依然能准确识别出它是 `PNG image data`。
- **信息丰富**：不仅能区分文本/二进制，还能识别文本编码（UTF-8 / ASCII / GBK）、换行符（CRLF）、可执行文件架构（x86-64 / ARM64）、图片分辨率、压缩格式等。
- **默认不穿透软链接**：对符号链接执行 `file` 时，默认显示 `symbolic link to ...`；加 `-L` 才检测目标文件本身。

> 本文按 Ubuntu 默认的 `file`（libmagic）整理。

## 2. 常用选项速查

| 选项 | 长选项 | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-i` | `--mime` | 输出标准 **MIME 类型**和字符集（如 `text/plain; charset=utf-8`） | **排查文件编码/Web 类型神器** |
| `-b` | `--brief` | 简洁模式：输出结果中**不带文件名** | 脚本解析输出时常用 |
| `-L` | `--dereference` | 跟随符号链接，检测其指向的**真实目标文件**类型 | 排查软链接目标 |
| `-z` | `--uncompress` | 尝试透视压缩包（如 `.gz`、`.bz2`）**内部**的文件类型 | 不解压直接看内部格式 |
| `-f FILE` | `--files-from=FILE` | 从指定文件中按行读取待检测的文件名列表 | 批量检测 |
| `--` | — | 结束选项解析 | 文件名以 `-` 开头时使用 |

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 识别无后缀或疑似改过后缀的文件 | `file mystery_file` | 输出真实格式（如 PDF、ZIP、ELF 等） |
| 检查文本文件是 UTF-8 还是 GBK/Windows 编码 | `file -i notes.txt` | 输出 MIME 类型与 `charset=...` |
| 确认二进制程序是 x86 还是 ARM 架构 | `file /usr/bin/ls` | 显示 `ELF 64-bit LSB ... x86-64` |
| 排查脚本是否包含 Windows `CRLF` 换行符 | `file deploy.sh` | 若含回车符会明确提示 `with CRLF line terminators` |
| 不解压查看 `.gz` 里面是什么 | `file -z backup.tar.gz` | 显示内部是 `POSIX tar archive` |

## 4. 实战示例（全部可折叠）

::: details 示例 1：识别常见文件与可执行程序架构

```bash
file /usr/bin/ls
# 典型输出：/usr/bin/ls: ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked...

file /etc/hosts
# 典型输出：/etc/hosts: ASCII text

file photo.png
# 典型输出：photo.png: PNG image data, 1920 x 1080, 8-bit/color RGBA, non-interlaced
```

**效果说明：** 当你在服务器上下载了一个二进制包却运行报错 `Exec format error` 时，用 `file` 一查就能立刻发现是不是把 ARM64 的程序下到了 x86-64 机器上。

:::

::: details 示例 2：检测 MIME 类型与文本编码（-i）

```bash
file -i report.csv
# 典型输出：report.csv: text/csv; charset=utf-8

file -i legacy.txt
# 典型输出：legacy.txt: text/plain; charset=iso-8859-1
```

**效果说明：** 遇到中文乱码时，先用 `file -i` 确认原文件编码，再用 `iconv` 转换为 UTF-8。

:::

::: details 示例 3：跟随符号链接（-L）与简洁模式（-b）

```bash
# 默认只告诉你它是个软链接
file /bin/sh
# 输出：/bin/sh: symbolic link to dash

# 加 -L 查看软链接指向的真实文件类型
file -L /bin/sh
# 输出：/bin/sh: ELF 64-bit LSB pie executable, x86-64...

# 简洁模式，去掉前面的文件名（适合脚本赋值）
file -b /etc/hosts
# 输出：ASCII text
```

:::

## 5. 核心机制：`file` 是怎么猜出文件类型的？

`file` 按顺序执行三层测试：
1. **文件系统测试（stat）**：判断它是目录、符号链接、空文件、管道还是设备文件。
2. **魔数测试（Magic Number）**：读取文件开头（或特定偏移量）的特征字节，与系统魔数数据库比对（例如 ELF 程序的开头是 `\x7fELF`，PNG 开头是 `\x89PNG`，PDF 开头是 `%PDF`）。
3. **语言/编码测试**：如果前两步确认不是已知二进制格式，则分析前几 KB 字节的字符分布，判断是 ASCII、UTF-8 还是某种编程语言源码。

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| 空文件检测结果是 `empty` | 0 字节文件没有任何内容特征 | 正常现象 |
| 把 UTF-8 的 GBK/中文文件误判为 `iso-8859-1` | 启发式编码检测对短文本存在误差 | 精准检测中文编码可结合 `enca` 或 `uchardet` |
| 输出 `data` | 无法匹配任何已知魔数，且包含不可打印二进制字节 | 通常是加密文件、原始二进制数据或未知专有格式 |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `file` | 判断文件的**真实内容类型**与编码/架构 | 看“里面是什么” |
| `stat` | 查看文件的**文件系统元数据**（大小、inode、时间戳、权限） | 看“外在属性” |
| `ls -l` | 列出目录条目及基础类型（`-`/`d`/`l`） | 只区分文件系统对象类型，不看内容 |
| `ldd` | 查看 ELF 可执行文件依赖的动态链接库 | 配合 `file` 排查二进制运行问题 |

## 8. 记忆重点

- **`file` 不看扩展名**：靠魔数（Magic Number）识破伪装。
- **`file -i`**：查 MIME 类型和文本编码（UTF-8 等）。
- **`file -L`**：穿透软链接看真实文件。
- **`file -z`**：不解压透视压缩包内部。

**参考：** [file(1) — Linux manual page](https://man7.org/linux/man-pages/man1/file.1.html)；终端内可查 `man file`。