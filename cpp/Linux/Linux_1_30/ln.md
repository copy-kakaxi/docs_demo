---
title: ln 命令详解
description: Linux ln 创建链接：软链接（-s）与硬链接核心区别、安全替换目录软链接（-sfn）及易错点
outline: deep
---

# `ln`：创建文件或目录的链接

> **核心作用**：为文件或目录创建**软链接（符号链接）**或**硬链接**（Link）。日常 95% 以上使用的是 `ln -s 源文件 链接名`（创建软链接），以及 `ln -sfn`（安全更新已存在的目录软链接）。

## 1. 基本语法与行为

```text
ln [选项]... 目标源文件 链接名
ln [选项]... 目标源文件... 目标目录
```

- **默认创建硬链接**：不加 `-s` 时创建的是硬链接（仅限同一文件系统内的普通文件，不能给目录建硬链接）。
- **加 `-s` 创建软链接**：最常用，类似 Windows 的快捷方式，可以跨文件系统、可以指向目录。
- **参数顺序极易搞反**：永远是 **“先写已存在的目标（源），再写要新建的链接名”**（和 `cp`、`mv` 一致）。
- **目标链接已存在时**：默认报错 `File exists`，需加 `-f` 强制覆盖（若指向目录还需配合 `-n`）。

> 本文按 Ubuntu 默认的 GNU coreutils `ln` 整理。

## 2. 常用选项速查

| 选项 | 长选项 | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-s` | `--symbolic` | 创建**软链接（符号链接）**，而非硬链接 | **最常用** |
| `-f` | `--force` | 如果链接名已存在，先删除旧链接再创建 | 更新链接时使用 |
| `-n` | `--no-dereference` | 若已存在的链接名指向一个目录，将其视为普通文件替换，而不是在目录内部建新链接 | **更新目录软链接必加（`-sfn`）** |
| `-v` | `--verbose` | 显示创建的链接详情（`链接名 -> 目标`） | 方便核对指向 |
| `-r` | `--relative` | 配合 `-s` 使用，自动计算并创建相对路径的软链接 | 防止目录整体移动后断链 |
| `-i` | `--interactive` | 覆盖已有链接前询问确认 | 防误覆盖 |
| `-b` | `--backup` | 覆盖已有链接前先备份旧文件 | 谨慎替换场景 |

**常见组合：** `-s`、`-sv`、`-sf`、`-sfn`、`-sr`。

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 为配置文件或程序创建软链接 | `ln -s /opt/app/bin/tool /usr/local/bin/tool` | 全局可直接运行 `tool` |
| 切换部署版本（原子更新目录软链接） | `ln -sfn /var/www/v2 /var/www/current` | `current` 直接改指 `v2`，不会在 `v1` 里套娃 |
| 创建硬链接（防误删副本） | `ln data.db data.db.hardlink` | 共享同一份磁盘数据，不占双倍空间 |
| 创建相对路径软链接 | `ln -sr ./a/b/file.txt ./link.txt` | 自动生成相对路径指向 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：创建软链接（强烈推荐使用绝对路径）

```bash
# 为可执行文件创建软链接到 PATH 目录
sudo ln -sv /opt/node-v22/bin/node /usr/local/bin/node

# 查看软链接指向
ls -l /usr/local/bin/node
# 输出：lrwxrwxrwx 1 root root ... /usr/local/bin/node -> /opt/node-v22/bin/node
```

**易错点：** 创建软链接时如果写相对路径（如 `ln -s app.conf /etc/app/app.conf`），这个相对路径是**相对于链接文件所在目录**（`/etc/app/`）解析的，而不是你当前所在的目录！因此跨目录建软链接时，**强烈建议使用绝对路径**，或加上 `-r` 让 `ln` 自动换算。

:::

::: details 示例 2：安全更新已存在的目录软链接（-sfn）

```bash
# 初始状态：current 指向 v1
mkdir -p /tmp/deploy/{v1,v2}
ln -s /tmp/deploy/v1 /tmp/deploy/current

# 错误做法：只用 -sf，会在 v1 里面创建一个叫 v2 的软链接！
# ln -sf /tmp/deploy/v2 /tmp/deploy/current

# 正确做法：使用 -sfn，直接将 current 改指 v2
ln -sfn /tmp/deploy/v2 /tmp/deploy/current
ls -l /tmp/deploy/current
# 输出：/tmp/deploy/current -> /tmp/deploy/v2
```

**效果说明：** `-n`（`--no-dereference`）是运维发布脚本中更新 `current` 软链接的必选项。

:::

::: details 示例 3：对比硬链接与软链接的删除行为

```bash
workdir=$(mktemp -d)
cd "$workdir" || exit 1
echo "hello" > origin.txt

# 创建硬链接和软链接
ln origin.txt hard.txt
ln -s "$workdir/origin.txt" soft.txt

# 查看 inode（origin.txt 和 hard.txt 的 inode 完全相同）
ls -li

# 删除原文件
rm origin.txt

# 硬链接依然可以正常读取，软链接已失效（断链）
cat hard.txt    # 输出：hello
cat soft.txt    # 报错：No such file or directory
```

:::

## 5. 核心机制：软链接 vs 硬链接

| 对比维度 | 软链接（符号链接 `ln -s`） | 硬链接（`ln`） |
| --- | --- | --- |
| **本质** | 一个独立的特殊文件，内容存储的是**目标路径字符串** | 目标文件的**另一个名字**，指向同一个 **inode** |
| **inode 编号** | 不同（有自己独立的 inode） | **完全相同** |
| **能否指向目录** | **可以** | **不可以**（防止目录树出现死循环） |
| **能否跨分区/文件系统** | **可以** | **不可以**（inode 仅在单分区内唯一） |
| **删除原文件后** | 变成悬空链接（断链），无法访问 | **完全不受影响**（直到所有硬链接都被删光，数据才释放） |

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| 软链接建好后在 `ls` 中闪红字，提示 `No such file or directory` | 用了相对路径建软链接，导致相对位置解析错误 | 改用**绝对路径**，或加 `-r` 选项 |
| `ln -sf new_dir old_link` 没有替换 `old_link`，反而在里面多了一个链接 | `old_link` 指向目录，未加 `-n` | 改用 **`ln -sfn`** |
| `ln: failed to create hard link: Invalid cross-device link` | 试图跨分区创建硬链接 | 改用软链接 `ln -s` |
| `ln: ...: hard link not allowed for directory` | 试图给目录创建硬链接 | 给目录建链接必须加 `-s` |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `ln` | 创建软链接与硬链接 | 核心链接工具 |
| `readlink -f` | 解析软链接指向的最终真实路径 | 排查多层嵌套软链接 |
| `unlink` / `rm` | 删除软链接或解除硬链接 | 删除目录软链接时切忌在末尾加 `/` |
| `cp -s` / `cp -l` | 批量复制目录结构并生成软/硬链接 | 批量建链时比 `ln` 方便 |

## 8. 记忆重点

- **`ln -s 源路径 链接名`**：创建软链接，**源路径尽量写绝对路径**。
- **`ln -sfn 新目录 旧链接`**：更新目录软链接的标准安全姿势。
- **硬链接共享 inode**（不能跨盘、不能指目录）；**软链接存路径**（跨盘、指目录都行）。

**参考：** [GNU Coreutils — ln](https://www.gnu.org/software/coreutils/manual/html_node/ln-invocation.html)；终端内可查 `man ln`。