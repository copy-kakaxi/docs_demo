---
title: touch 命令详解
description: Linux touch 创建空文件与修改时间戳：atime/mtime/ctime 机制、指定时间与批量创建
outline: deep
---

# `touch`：创建空文件或更新时间戳

> **核心作用**：将文件的访问时间（atime）和修改时间（mtime）更新为当前时间；如果文件**不存在**，则默认创建一个大小为 0 的空普通文件。

## 1. 基本语法与行为

```text
touch [选项]... 文件名...
```

- **文件不存在时**：默认创建一个空普通文件（除非加了 `-c`）。
- **文件已存在时**：**不会清空或破坏文件内容**，仅更新其时间戳。
- **支持多个文件**：可以一次传入多个文件名，常配合 Shell 花括号展开批量建空文件。
- **不创建父目录**：如果路径中的父目录不存在，会报错 `No such file or directory`（需先 `mkdir -p`）。

> 本文按 Ubuntu 默认的 GNU coreutils `touch` 整理。

## 2. 常用选项速查

| 选项 | 长选项 | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-c` | `--no-create` | 如果文件不存在，**不创建**新文件（只更新已存在文件的时间） | 避免误建空文件 |
| `-a` | — | 仅更新**访问时间（atime）** | 不改 mtime |
| `-m` | — | 仅更新**修改时间（mtime）** | 触发 `make` 等构建工具重新编译 |
| `-d STRING` | `--date=STRING` | 使用易读的日期字符串设定时间（如 `"2026-12-01 10:30"`） | **最直观的指定时间方式** |
| `-t STAMP` | — | 使用 `[[CC]YY]MMDDhhmm[.ss]` 格式设定时间 | 兼容 POSIX 脚本 |
| `-r FILE` | `--reference=FILE` | 将目标文件的时间戳设置为与参考文件 `FILE` 完全一致 | 同步时间戳 |
| `-h` | `--no-dereference` | 修改符号链接自身的时间戳，而非其指向的目标文件 | 处理软链接 |
| `--` | — | 结束选项解析 | 文件名以 `-` 开头时使用 |

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 快速新建一个空文件 | `touch README.md` | 生成 0 字节文件 |
| 批量创建多个测试文件 | `touch file_{1..5}.txt` | 创建 `file_1.txt` 到 `file_5.txt` |
| 仅更新已有文件时间，不新建 | `touch -c app.log` | 存在则更新时间，不存在则静默跳过 |
| 将文件修改时间设为指定日期 | `touch -d "2026-01-01 00:00:00" a.txt` | 精确修改 atime/mtime |
| 让文件 A 的时间与文件 B 一致 | `touch -r b.txt a.txt` | 复制时间戳 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：创建单个与批量空文件

```bash
# 创建单个空文件
touch notes.txt

# 一次创建多个空文件
touch index.html style.css app.js

# 利用 Bash 花括号展开批量创建编号文件
touch test_{01..05}.log
ls -l test_*.log
```

**效果说明：** 新建文件大小均为 `0` 字节，权限由默认文件权限 `0666` 与当前 `umask` 共同决定（通常为 `0644`，即 `-rw-r--r--`）。

:::

::: details 示例 2：指定具体时间戳（-d 与 -t）

```bash
# 使用人类可读格式（-d）
touch -d "2026-05-01 08:30:00" demo.txt
touch -d "yesterday" demo.txt
touch -d "2 hours ago" demo.txt

# 使用数字格式（-t YYYYMMDDhhmm.ss）
touch -t 202605010830.00 demo.txt

# 用 stat 查看详细时间戳
stat demo.txt
```

**效果说明：** `-d` 非常灵活，支持自然语言相对时间（如 `yesterday`、`3 days ago`），在测试按时间清理日志的 `find -mtime` 脚本时非常有用。

:::

::: details 示例 3：同步参考文件的时间戳（-r）

```bash
# 让 backup.conf 的时间戳与 origin.conf 保持一致
touch -r origin.conf backup.conf
```

**效果说明：** 常用于修改或替换文件后，希望保留原文件的时间戳记录。

:::

::: details 示例 4：避免误创建空文件（-c）

```bash
# 如果 missing.txt 不存在，不会创建它
touch -c missing.txt
ls missing.txt
# 输出：ls: cannot access 'missing.txt': No such file or directory
```

**效果说明：** 在脚本中只想刷新已有文件的活跃时间时，加上 `-c` 可以防止拼错文件名导致多出一堆空文件。

:::

## 5. 核心机制：Linux 的三个时间戳

Linux 文件系统为每个文件维护三个核心时间戳（可用 `stat 文件名` 查看）：

| 时间戳 | 全称 | 含义 | `touch` 能否直接指定 |
| --- | --- | --- | --- |
| **atime** | Access Time | 文件内容最后一次被读取的时间 | 能（`-a` 或默认） |
| **mtime** | Modify Time | 文件**内容**最后一次被修改的时间 | 能（`-m` 或默认） |
| **ctime** | Change Time | 文件**元数据**（权限、属主、时间等）最后一次变更的时间 | **不能伪造**（每次 `touch` 都会将其更新为当前系统时间） |

::: tip `touch` 不会清空已有文件！
很多初学者误以为对已有文件执行 `touch` 会把它重置为空文件。实际上 `touch` 对已有文件**只改时间，不动内容**。如果要清空一个已有文件，应使用 `: > file.txt` 或 `truncate -s 0 file.txt`。
:::

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| `cannot touch 'a/b.txt': No such file or directory` | 父目录 `a/` 不存在 | 先执行 `mkdir -p a`，再 `touch a/b.txt` |
| `Permission denied` | 所在目录无 `w+x` 权限，或目标文件不属于当前用户且不可写 | 检查目录与文件权限 |
| 以为 `touch` 能清空日志文件 | 混淆了 `touch` 与重定向 `>` | 清空文件用 `: > app.log` 或 `truncate -s 0 app.log` |
| 用 `touch -d` 改了时间，但 `ctime` 还是现在 | `ctime` 由内核强制维护，无法通过 `touch` 改成过去时间 | 正常安全机制 |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `touch` | 创建空文件、修改 atime/mtime | 最简洁的建空文件与改时间工具 |
| `mkdir` | 创建**目录** | `touch` 只能创建普通文件，不能建目录 |
| `stat` | 查看文件的三个时间戳与详细元数据 | 常配合 `touch` 验证结果 |
| `truncate` | 将文件截断或扩展为指定大小 | 清空大文件时比 `rm` 更安全（不改 inode） |

## 8. 记忆重点

- **`touch file`**：不存在就建空文件，存在就只更新时间戳（**绝不清空内容**）。
- **`touch -c`**：只改时间，不建新文件。
- **`touch -d "..."`**：自定义时间戳（测试 `find -mtime` 神器）。
- **`touch -r ref target`**：照抄参考文件的时间戳。

**参考：** [GNU Coreutils — touch](https://www.gnu.org/software/coreutils/manual/html_node/touch-invocation.html)；终端内可查 `man touch`。