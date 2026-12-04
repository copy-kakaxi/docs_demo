---
title: rmdir 命令详解
description: Linux rmdir 删除空目录：递归删除空父目录（-p）、忽略非空报错、安全机制与易错点
outline: deep
---

# `rmdir`：删除空目录

> **核心作用**：删除一个或多个**空目录**。最重要的特点是**安全**——只要目录里还有任何文件或子目录（包括隐藏文件），`rmdir` 就会拒绝删除。常用选项是 `-p`（连同变空的父目录一起删）和 `-v`（显示删除过程）。

## 1. 基本语法与行为

```text
rmdir [选项]... 目录名...
```

- **仅限空目录**：目标目录必须完全为空（除了文件系统自带的 `.` 和 `..`），否则报错 `Directory not empty` 并拒绝删除。
- **支持多个目标**：可以一次传入多个空目录名。
- **不删除普通文件**：对普通文件使用 `rmdir` 会报错 `Not a directory`。
- **安全定位**：与 `rm -r` 不同，`rmdir` 不会造成“误删非空目录内重要数据”的灾难，非常适合做清理校验。

> 本文按常见 GNU coreutils `rmdir` 整理。

## 2. 常用选项速查

| 选项 | 长选项 | 作用与适用场景 | 重要特点 |
| --- | --- | --- | --- |
| `-p` | `--parents` | 删除指定目录后，若其父目录也变空，则**逐级向上继续删除** | **最常用**，与 `mkdir -p` 互为逆操作 |
| `-v` | `--verbose` | 每删除一个目录就输出提示信息 | 配合 `-p` 观察清理了哪些层级 |
| — | `--ignore-fail-on-non-empty` | 仅因“目录非空”导致失败时，不报错且不返回非零状态 | 脚本批量清理空目录时非常实用 |
| `--help` | — | 查看帮助 | GNU coreutils 提供 |
| `--version` | — | 查看版本 | GNU coreutils 提供 |
| `--` | — | 结束选项解析 | 目录名以 `-` 开头时使用 |

**常见组合：** `-p`、`-pv`、`-p --ignore-fail-on-non-empty`。

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 删除单个或多个空目录 | `rmdir dir1 dir2` | 仅删除空目录，非空则报错保护 |
| 清理多级空目录树 | `rmdir -p a/b/c` | 依次删除 `a/b/c`、`a/b`、`a`（若均为空） |
| 观察逐级删除了哪些目录 | `rmdir -pv a/b/c` | 打印每一步被删除的目录名 |
| 清理当前目录下所有空子目录 | `rmdir --ignore-fail-on-non-empty */` | 删掉空的，保留非空的，且不刷报错 |
| 递归查找并安全清理所有空目录 | `find . -type d -empty -delete` | 配合 `find` 清理深层散落的空目录 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：删除单个和多个空目录

```bash
# 先创建测试目录
mkdir empty1 empty2 non_empty
touch non_empty/file.txt

# 尝试删除三个目录
rmdir empty1 empty2 non_empty
```

**典型输出：**

```text
rmdir: failed to remove 'non_empty': Directory not empty
```

**效果说明：** `empty1` 和 `empty2` 会被成功删除，`non_empty` 因包含文件被安全保留，命令最终返回非零退出码。

:::

::: details 示例 2：逐级向上删除空父目录（-p 与 -v）

```bash
# 创建多级空目录
mkdir -p project/build/tmp

# 从最深层开始，逐级向上删除变空的父目录
rmdir -pv project/build/tmp
```

**典型输出：**

```text
rmdir: removing directory, 'project/build/tmp'
rmdir: removing directory, 'project/build'
rmdir: removing directory, 'project'
```

**效果说明：** `rmdir -p a/b/c` 等价于依次执行 `rmdir a/b/c`、`rmdir a/b`、`rmdir a`。

**特点：** 如果 `project/` 下还有其他文件（例如 `project/README.md`），则会在删完 `project/build` 后停下，并对 `project` 报 `Directory not empty`，不会误删 `project/` 里的其他内容。

:::

::: details 示例 3：批量清理空目录并忽略非空报错

```bash
# 仅删除当前目录下的空子目录，不因非空目录报错
rmdir --ignore-fail-on-non-empty -- */
```

**效果说明：** 配合 `--ignore-fail-on-non-empty`，脚本在批量清理空目录时不会因为遇到非空目录而中断（尤其在 `set -e` 脚本中非常有用）。

**注意：** 该选项**只忽略“目录非空”**这一种错误；如果是权限不足（`Permission denied`）或路径不存在，依然会正常报错。

:::

::: details 示例 4：为什么看着是空的却删不掉？（隐藏文件排查）

```bash
# 表面看 dir 里没有东西
ls dir
# (无输出)

# 但 rmdir 报错
rmdir dir
# rmdir: failed to remove 'dir': Directory not empty

# 用 ls -A 检查隐藏文件
ls -A dir
# 输出示例：.DS_Store  或  .gitkeep
```

**效果说明：** `ls` 默认不显示以 `.` 开头的隐藏文件（如 `.gitkeep`、`.DS_Store`、`.env`）。只要存在隐藏文件，目录就不是空的，`rmdir` 就会拒绝删除。

:::

::: details 示例 5：处理以减号开头的目录名

```bash
# 删除名为 -temp 的空目录
rmdir -- -temp
rmdir ./-temp
```

**效果说明：** 使用 `--` 结束选项解析，或用 `./` 明确其为相对路径。

:::

## 5. 核心机制：删除目录需要什么权限？

删除一个目录（无论是 `rmdir` 还是 `rm`），本质上是**修改其父目录的目录项列表**（移除指向该子目录的条目）。

- **关键权限**：取决于**父目录**的 `w`（写）和 `x`（执行/穿越）权限，而不是被删除目录本身的写权限。
- **Sticky Bit（粘滞位 `t`）**：如果父目录设置了粘滞位（如 `/tmp`，权限显示为 `drwxrwxrwt`），则普通用户只能删除**自己拥有**的空目录，不能删除其他用户的目录。

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| `Directory not empty` | 目录内仍有文件、子目录或**隐藏文件** | 用 `ls -la` 检查内容；确认无用后再清理或改用 `rm -r` |
| `Not a directory` | 目标是普通文件，或指向目录的符号链接（加了 `/` 或未加 `/` 行为需留意） | 普通文件或软链接本身应使用 `rm` 删除 |
| `Permission denied` | 缺少**父目录**的 `w+x` 权限，或受粘滞位/SELinux限制 | 用 `ls -ld ..` 检查父目录权限 |
| `Device or resource busy` | 目标目录是挂载点，或被某些进程占用 | 检查 `mount` 挂载状态，勿强行删除挂载点 |
| `rmdir -p a/b/c` 报错但部分目录已删 | `c` 和 `b` 是空的被删了，但 `a` 非空 | 正常现象；若不想看到非空报错，加 `--ignore-fail-on-non-empty` |
| 试图用 `rmdir` 删除整个项目文件夹 | 误以为 `rmdir` 可以递归删除文件 | `rmdir` 永远不删文件；删非空目录需谨慎使用 `rm -r` |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `rmdir` | 删除**空目录** | **最安全**，绝不会误删文件 |
| `rm -d` | 删除空目录（GNU/BSD `rm` 支持） | 行为类似 `rmdir`，但不支持 `rmdir -p` 这种逐级删空父目录 |
| `rm -r` / `rm -rf` | 递归删除目录及其内部所有文件 | **高危操作**，不可逆，不能当作 `rmdir` 的日常替代 |
| `mkdir` | 创建目录 | `mkdir -p` 与 `rmdir -p` 互为对称操作 |
| `find ... -empty -delete` | 递归查找并删除深层所有空目录 | 清理大目录树中散落的空目录时比手动 `rmdir` 高效 |

## 8. 记忆重点

- **`rmdir` 只删空目录**：自带防误删保护，非空直接拒绝。
- **`rmdir -p`**：删完子目录后，顺手把变空的父目录也一路删掉。
- **`rmdir -pv`**：一边逐级删，一边看删了啥。
- **删不掉先查 `ls -A`**：大概率是 `.gitkeep`、`.DS_Store` 等隐藏文件在作祟。
- **删目录看父目录权限**：需要父目录的 `w` 和 `x`。

**参考：** [GNU Coreutils — rmdir](https://www.gnu.org/software/coreutils/manual/html_node/rmdir-invocation.html)；终端内可查 `man rmdir`。