---
title: pwd 命令详解
description: Linux pwd 显示当前目录：逻辑路径与物理路径（-L/-P）、内建与外部命令区别及易错点
outline: deep
---

# `pwd`：打印当前工作目录

> **核心作用**：输出当前所在工作目录的绝对路径（Print Working Directory）。最常用的是直接运行 `pwd`（默认逻辑路径）和 `pwd -P`（解析符号链接后的真实物理路径）。

## 1. 基本语法与行为

```text
pwd [选项]
```

- **不带选项**：打印当前工作目录的绝对路径。在绝大多数交互式 Shell 中，默认等同于 `pwd -L`（逻辑路径）。
- **内建与外部并存**：`pwd` 既是 Bash/Zsh 等 Shell 的**内建命令**，通常也存在独立的外部程序（如 `/bin/pwd`）。
- **无路径参数**：`pwd` 只反映当前进程的工作目录，不接受目录名作为参数。

> 本文结合常见的 Bash 内建 `pwd` 与 GNU coreutils `/bin/pwd` 整理。

## 2. 常用选项速查

| 选项 | 长选项（外部命令） | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-L` | `--logical` | 输出逻辑路径，**保留**路径中的符号链接（读取 `$PWD`） | **Shell 内建默认行为** |
| `-P` | `--physical` | 输出物理路径，**解析**所有符号链接为真实路径 | **排查软链接时必用** |
| `--help` | — | 查看帮助（仅外部 `/bin/pwd` 支持） | 内建 `pwd` 用 `help pwd` |
| `--version` | — | 查看版本（仅外部 `/bin/pwd` 支持） | GNU coreutils 提供 |

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 确认自己当前在哪个目录 | `pwd` | 输出当前绝对路径 |
| 查看软链接目录背后的真实路径 | `pwd -P` | 解析所有软链接后的物理路径 |
| 在脚本中获取当前目录存入变量 | `cur_dir=$(pwd -P)` | 获取可靠、无软链接歧义的路径 |
| 确认调用的是内建还是外部 `pwd` | `type -a pwd` | 列出内建与外部可执行文件路径 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：日常查看当前路径

```bash
cd /usr/local/bin
pwd
```

**典型输出：**

```text
/usr/local/bin
```

**效果说明：** 返回从根目录 `/` 开始的完整绝对路径。

:::

::: details 示例 2：对比逻辑路径（-L）与物理路径（-P）

```bash
# 在临时目录构造一个指向目录的软链接
workdir=$(mktemp -d)
mkdir -p "$workdir/actual_dir"
ln -s "$workdir/actual_dir" "$workdir/link_dir"

cd "$workdir/link_dir"

# 逻辑路径：保留软链接名称
pwd -L
# 输出类似：/tmp/tmp.xxxx/link_dir

# 物理路径：解析为真实目录
pwd -P
# 输出类似：/tmp/tmp.xxxx/actual_dir
```

**效果说明：** 在 `/var/run`（通常软链接到 `/run`）或项目部署软链接（如 `current -> releases/20261204`）中，`pwd -P` 能一眼看出当前到底指向哪个真实版本目录。

:::

::: details 示例 3：在脚本中获取脚本所在目录的真实路径

```bash
#!/usr/bin/env bash
# 获取当前脚本文件所在的真实物理目录（即使从其他目录调用）
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)

printf '脚本所在真实目录：%s\n' "$script_dir"
```

**效果说明：** 这是 Shell 脚本中最经典的用法之一。先在子 Shell 中 `cd` 到脚本所在目录，再用 `pwd -P` 输出其绝对物理路径，避免因执行路径不同导致相对路径失效。

:::

::: details 示例 4：对比内建 `pwd` 与外部 `/bin/pwd`

```bash
# 查看所有可用的 pwd
type -a pwd

# 显式调用外部 GNU pwd
/bin/pwd --version
```

**典型输出：**

```text
pwd is a shell builtin
pwd is /usr/bin/pwd
pwd is /bin/pwd
```

**注意：** 某些环境下，外部 `/bin/pwd` 在不加参数时的默认行为可能是 `-P`（物理路径），而 Shell 内建 `pwd` 默认是 `-L`（逻辑路径）。如果脚本对路径类型有严格要求，**请显式加上 `-L` 或 `-P`**。

:::

## 5. 核心机制：`pwd` 与 `$PWD` 的关系

- **`$PWD`**：是 Shell 维护的环境变量，记录了当前逻辑工作目录。直接执行 `pwd`（即 `pwd -L`）时，Shell 通常直接校验并输出 `$PWD` 的值，速度极快。
- **`pwd -P`**：不轻信环境变量，而是向操作系统内核查询当前目录的真实物理路径（类似 C 语言中的 `getcwd()`）。

::: tip 当前目录被删除了怎么办？
如果你正停留在 `/tmp/test` 目录中，而另一个终端把 `/tmp/test` 删除了：
- 执行 `pwd`（`-L`）可能依然输出 `/tmp/test`（因为读取的是 `$PWD` 缓存）。
- 执行 `pwd -P` 或 `/bin/pwd` 则可能报错 `No such file or directory`，提示该目录已不存在。
:::

## 6. 常见误区与注意事项

| 误区 | 正确认识 |
| --- | --- |
| `pwd` 永远显示真实的物理路径 | 默认 `pwd`（`-L`）会保留路径中的软链接；需要真实路径必须用 `pwd -P` |
| `pwd` 和 `echo $PWD` 完全等价 | 大多数时候结果相同，但如果 `$PWD` 被手动篡改或目录被删除，两者可能不一致 |
| `pwd` 可以传参查看其他目录的路径 | `pwd` 不接受路径参数；要查指定文件的绝对路径，应使用 `realpath` 或 `readlink -f` |
| `pwd --version` 怎么报错了？ | 默认调用的是 Shell 内建 `pwd`，不支持 GNU 长选项；需用 `/bin/pwd --version` |

## 7. 与相近命令的分工

| 命令 | 擅长什么 | 不擅长什么 |
| --- | --- | --- |
| `pwd` | 输出**当前工作目录**的绝对路径 | 解析任意指定文件或目录的路径 |
| `realpath` | 将任意相对路径或软链接解析为规范绝对路径 | — |
| `readlink -f` | 解析符号链接指向的最终绝对路径 | 仅看当前目录时不如 `pwd -P` 简洁 |
| `dirname` / `basename` | 对路径字符串进行目录部分 / 文件名部分的切分 | 不会校验文件是否真实存在 |

## 8. 记忆重点

- **`pwd`**：查看当前所在位置（Print Working Directory）。
- **`pwd -L`**：逻辑路径，保留软链接（默认）。
- **`pwd -P`**：物理路径，穿透软链接，脚本和排查问题时强烈推荐。
- **查任意文件路径**：用 `realpath`，不要用 `pwd`。

**参考：** [GNU Coreutils — pwd](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html)；终端内可查 `help pwd` 或 `man pwd`。