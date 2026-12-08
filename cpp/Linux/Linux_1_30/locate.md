---
title: locate 命令详解
description: Linux locate 极速查找文件：预建数据库机制、updatedb 更新、常用选项与易错点
outline: deep
---

# `locate`：基于数据库极速查找文件

> **核心作用**：通过查询系统预先建立的文件名索引数据库，瞬间找出路径中包含指定关键词的文件。相比 `find` 的实时遍历磁盘，`locate` 的最大优势是**极快**（通常毫秒级返回），但结果可能存在时间滞后。

## 1. 基本语法与行为

```text
locate [选项]... 模式...
```

- **默认匹配完整路径**：`locate nginx` 会匹配所有**路径中任意位置**包含 `nginx` 的文件（不仅是文件名本身）。
- **依赖索引数据库**：默认查询系统定时任务（cron/systemd timer）生成的数据库，因此**刚刚新建或刚删除的文件可能查不到或仍显示**。
- **Ubuntu 现状**：现代 Ubuntu（22.04+）默认使用更快的 `plocate` 替代了早期的 `mlocate`，命令名依然是 `locate`（若系统未预装，可执行 `sudo apt install plocate`）。

> 本文按 Ubuntu 常见的 `plocate` / `mlocate` 整理。

## 2. 常用选项速查

| 选项 | 长选项 | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-i` | `--ignore-case` | 忽略大小写匹配 | **极常用** |
| `-c` | `--count` | 只输出匹配到的文件**总数**，不打印具体路径 | 统计数量 |
| `-n N` / `-l N` | `--limit=N` | 最多只输出前 `N` 条结果 | 防止刷屏 |
| `-b` | `--basename` | 仅匹配**文件名本身**，不匹配父目录路径 | 避免父目录名干扰 |
| `-e` | `--existing` | 仅输出当前磁盘上**确实仍然存在**的文件 | 过滤已被删除的残留记录 |
| `-r REGEX` | `--regexp=REGEX` | 使用基本正则表达式匹配（`-r` 或 `--regex` 支持扩展正则） | 复杂模式匹配 |
| `-S` | `--statistics` | 显示索引数据库的统计信息（文件数、数据库大小等） | 排查数据库状态 |

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 全盘瞬间查找某个配置文件 | `locate nginx.conf` | 毫秒级列出所有含 `nginx.conf` 的路径 |
| 忽略大小写且只看前 20 条 | `locate -i -n 20 readme` | 快速预览，不刷屏 |
| 只匹配文件名本身，排除目录名 | `locate -b '\nginx.conf'` | 精确匹配名为 `nginx.conf` 的文件 |
| 刚装完软件/新建文件后刷新索引 | `sudo updatedb` | 手动更新数据库，使新文件可被查到 |
| 过滤掉已删除但还在库里的旧记录 | `locate -e old_file` | 只显示当前真实存在的文件 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：基础查找与限制输出条数

```bash
# 全盘查找路径中包含 sshd_config 的文件
locate sshd_config

# 忽略大小写，最多显示 10 条结果
locate -i -n 10 docker

# 仅统计系统中包含 .conf 的文件数量
locate -c ".conf"
```

**效果说明：** 不需要像 `find /` 那样等待数秒甚至数分钟，也不会刷出一堆 `Permission denied` 报错。

:::

::: details 示例 2：只匹配文件名本身（-b）与精确匹配

```bash
# 仅匹配文件名中包含 hosts 的项（不会因为父目录叫 hosts 而把里面的文件全列出来）
locate -b hosts

# 使用反斜杠进行精确文件名匹配（仅匹配名字完全等于 hosts 的文件）
locate -b '\hosts'
```

**效果说明：** 当某个目录名恰好和你要找的关键词一样时，直接 `locate 关键词` 会把该目录下成百上千个文件全列出来，加上 `-b` 可以大幅降噪。

:::

::: details 示例 3：手动更新索引数据库（updatedb）

```bash
# 新建一个测试文件
touch ~/brand_new_test_file.txt

# 此时立刻 locate 通常查不到
locate brand_new_test_file.txt

# 手动更新数据库（需要 root 权限）
sudo updatedb

# 再次查找即可瞬间命中
locate brand_new_test_file.txt
```

**效果说明：** 系统通常每天自动运行一次 `updatedb`；如果你刚刚新建或安装了文件想立刻用 `locate` 查，手动跑一次 `sudo updatedb` 即可。

:::

## 5. 核心机制：`locate` 为什么这么快？有哪些盲区？

`locate` 之所以快，是因为它**不扫描磁盘**，而是直接检索预建好的索引文件（如 `/var/lib/plocate/plocate.db`）。

但也因此有两个天然盲区（由 `/etc/updatedb.conf` 控制）：
1. **时间滞后**：上次 `updatedb` 之后的增删改不会实时反映。
2. **被排除的目录**：默认配置通常会跳过 `/tmp`、`/var/tmp`、`/proc`、`/sys`、挂载的网络文件系统（NFS/SSHFS）等目录，因此放在 `/tmp` 里的文件即使运行了 `updatedb` 也查不到。

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| `Command 'locate' not found` | 精简版 Ubuntu 默认未安装 `plocate` | 执行 `sudo apt update && sudo apt install plocate` |
| 刚创建的文件 `locate` 查不到 | 数据库尚未更新，或文件建在 `/tmp` 等被排除目录中 | 运行 `sudo updatedb`；若在 `/tmp` 中请改用 `find` |
| 查出来的文件一打开提示不存在 | 文件已被删除，但数据库还没更新 | 加上 `-e` 选项过滤，或运行 `sudo updatedb` |
| 想按文件大小或修改时间查找 | `locate` 数据库只存文件名，不存大小/时间等元数据 | 改用 `find` |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `locate` | 基于数据库全盘极速按文件名查找 | **速度最快**，但有滞后且只能按名字找 |
| `find` | 实时遍历目录，按名称/大小/时间/权限查找 | **最准确、最全能**，支持 `-exec` 批量操作 |
| `which` | 在 `$PATH` 中查找可执行命令的位置 | 只找命令，不找普通文件 |
| `whereis` | 查找命令的二进制文件、源码和手册页 | 专用于定位程序相关文件 |

## 8. 记忆重点

- **`locate 关键词`**：全盘秒搜文件名。
- **`sudo updatedb`**：查不到新文件时手动刷新索引。
- **`-i`**（忽略大小写）、**`-b`**（只匹配文件名）、**`-n 20`**（限制条数）、**`-e`**（只显示仍存在的文件）。
- **要实时或按大小/时间搜**：用 `find`。

**参考：** [plocate 官方主页](https://plocate.sesse.net/)；终端内可查 `man locate`。