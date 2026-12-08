---
title: cat 命令详解
description: Linux cat 查看与拼接文件：显示行号、排查隐藏字符、多文件合并、Here-Doc 写入与易错点
outline: deep
---

# `cat`：查看、拼接并输出文件内容

> **核心作用**：按顺序读取一个或多个文件的内容，并将其输出到标准输出（Concatenate）。最常用的是直接查看中小型文本文件、`-n`（显示行号）、`-A`（显示不可见字符），以及配合重定向合并文件。

## 1. 基本语法与行为

```text
cat [选项]... [文件]...
```

- **单文件**：直接将整个文件内容打印到终端。
- **多文件**：按参数顺序依次拼接输出所有文件内容。
- **不写文件或写 `-`**：从**标准输入（stdin）**读取内容（按 `Ctrl+D` 结束输入）。
- **一次性全部输出**：`cat` 不会分页，因此适合中小型文件；查看几万行的大日志应改用 `less`。

> 本文按 Ubuntu 默认的 GNU coreutils `cat` 整理。

## 2. 常用选项速查

| 选项 | 长选项 | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-n` | `--number` | 为**所有输出行**（包括空行）加上行号 | 定位代码/配置行号 |
| `-b` | `--number-nonblank` | 仅对**非空行**编号（空行不编号） | 比 `-n` 更适合统计有效行 |
| `-s` | `--squeeze-blank` | 将连续的多行空行压缩为**单行空行** | 清理冗余空行 |
| `-A` | `--show-all` | 显示所有不可见字符（等价于 `-vET`）：行尾显示 `$`，Tab 显示 `^I`，Windows 回车显示 `^M` | **排查脚本换行符/空格神器** |
| `-E` | `--show-ends` | 在每行末尾显示 `$`（方便发现行尾多余空格） | 排查行尾空白 |
| `-T` | `--show-tabs` | 将制表符（Tab）显示为 `^I` | 区分 Tab 与空格（如 Makefile/YAML） |
| `--` | — | 结束选项解析 | 文件名以 `-` 开头时使用 |

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 快速查看配置文件或脚本 | `cat /etc/hosts` | 直接在终端打印全文 |
| 带行号查看文件 | `cat -n app.conf` | 每行开头附带行号 |
| 排查 Windows `\r\n` 或多余 Tab | `cat -A script.sh` | 显示 `^M$`、`^I` 等隐藏字符 |
| 合并多个文件为一个新文件 | `cat part1.txt part2.txt > full.txt` | 按顺序拼接写入 `full.txt` |
| 在终端快速写入多行配置文件 | `cat <<'EOF' > config.ini` | 使用 Here-Document 生成文件 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：查看文件与显示行号（-n / -b / -s）

```bash
# 查看文件并给所有行编号
cat -n /etc/hosts

# 仅给非空行编号，同时压缩连续空行
cat -bs notes.txt
```

**效果说明：** `-n` 会给空行也编上号；如果文件里空行很多，`-b` 会让编号更清晰。

:::

::: details 示例 2：排查不可见字符（-A）——排查脚本报错利器

```bash
cat -A deploy.sh
```

**典型输出：**

```text
#!/usr/bin/env bash^M$
echo "hello"^I# comment   $
```

**效果说明：**
- **`^M$`** 表示该行结尾是 Windows 的 CRLF（`\r\n`），在 Linux 下直接运行往往会报错 `bad interpreter`（可用 `dos2unix` 修复）。
- **`^I`** 表示这里是 Tab 制表符，而非空格。
- 行尾 `$` 前面的空白就是**行尾多余空格**。

:::

::: details 示例 3：合并多个文件（配合重定向）

```bash
# 按顺序将多个分片合并为一个完整文件
cat header.txt body.txt footer.txt > complete.txt

# 将新内容追加到已有文件末尾（注意是两个大于号 >>）
cat extra.log >> all.log
```

**高危易错点：** **绝对不要**把输入文件本身作为 `>` 的输出目标（例如 `cat a.txt b.txt > a.txt`）！因为 Shell 会先清空 `a.txt` 再启动 `cat`，导致 `a.txt` 原内容瞬间丢失。

:::

::: details 示例 4：使用 Here-Document 快速创建多行文件

```bash
# 单引号 'EOF' 表示原样写入，不展开其中的 $变量
cat <<'EOF' > demo.env
APP_ENV=production
LOG_LEVEL=info
DATA_DIR=$HOME/data
EOF

# 查看刚生成的文件
cat demo.env
```

**效果说明：** `cat <<'EOF' > file` 是运维和脚本编写中最常用的多行文本生成方式。如果不加单引号（`<<EOF`），其中的 `$HOME` 会被自动替换为当前用户的家目录路径。

:::

## 5. 核心机制：`cat` 与 Shell 重定向

`cat` 的本意是 **concatenate（拼接）**，本身并不负责“写文件”。我们之所以常用 `cat` 合并或创建文件，实际上是利用了 Shell 的重定向机制：

- **`>`（覆盖重定向）**：将 `cat` 的标准输出写入文件；若文件已存在，会**先清空原内容**。
- **`>>`（追加重定向）**：将 `cat` 的标准输出追加到文件末尾。

::: tip 避免“无用的 cat（Useless Use of Cat）”
很多命令本身就能直接读取文件，不需要先用 `cat` 管道传过去：
- 推荐：`grep "ERROR" app.log`（而非 `cat app.log | grep "ERROR"`）
- 推荐：`wc -l data.txt`（而非 `cat data.txt | wc -l`）
少起一个进程，命令更简洁高效。
:::

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| `cat` 一个几百 MB 的大日志，终端疯狂刷屏卡死 | `cat` 不分页，会一次性输出全部内容 | 按 `Ctrl+C` 中断；大文件改用 `less`、`head`、`tail` |
| `cat` 了二进制文件，终端满屏乱码甚至提示符错乱 | 二进制控制字符扰乱了终端状态 | 输入 `reset` 命令恢复终端正常显示 |
| `cat a.txt b.txt > a.txt` 后 `a.txt` 变空或报错 | Shell 先截断清空了输出目标 `a.txt` | 先输出到临时文件 `> tmp.txt`，再 `mv tmp.txt a.txt` |
| `cat: dir/: Is a directory` | 试图用 `cat` 查看目录 | 查看目录内容应使用 `ls` |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `cat` | 一次性输出/拼接中小型文件 | 适合几十行以内的小文件或文件合并 |
| `tac` | **倒序**输出文件内容（从最后一行到第一行） | `cat` 的反写，适合倒看小日志 |
| `less` | 分页浏览大文件，支持搜索与上下翻页 | **查看大文件的首选** |
| `head` / `tail` | 仅查看文件开头或末尾的若干行 | `tail -f` 常用于实时追踪日志 |
| `nl` | 专门给文件添加行号 | 编号格式比 `cat -n` 更丰富 |

## 8. 记忆重点

- **`cat file`**：快速看小文件；**大文件用 `less`**。
- **`cat -n`**：显示行号。
- **`cat -A`**：照妖镜，专查 Windows 回车（`^M`）、Tab（`^I`）和行尾空格。
- **`cat a b > c`**：合并文件，**切忌目标文件与源文件同名**。
- **`cat <<'EOF' > file`**：快速写入多行配置。

**参考：** [GNU Coreutils — cat](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html)；终端内可查 `man cat`。