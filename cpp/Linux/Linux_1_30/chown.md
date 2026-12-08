---
title: chown 命令详解
description: Linux chown 修改所有者与所属组：user:group 语法、递归修改（-R）、软链接处理（-h）及易错点
outline: deep
---

# `chown`：修改文件或目录的所有者与所属组

> **核心作用**：更改文件或目录的所有者（Owner）和/或所属组（Group）（Change Owner）。最常用的是 `sudo chown user:group file` 和 `sudo chown -R user:group dir/`。

## 1. 基本语法与行为

```text
chown [选项]... [所有者][:[所属组]] 文件或目录...
chown [选项]... --reference=参考文件 文件或目录...
```

- **通常需要 `sudo`**：普通用户一般**不能**把自己的文件“送给”其他用户（防止绕过磁盘配额或安全限制），因此几乎总是配合 `sudo` 使用。
- **灵活的冒号语法**：
  - `chown alice file`：只改所有者为 `alice`，所属组不变。
  - `chown alice:dev file`：同时改所有者为 `alice`，所属组为 `dev`。
  - `chown alice: file`：改所有者为 `alice`，且所属组自动改为 `alice` 的**主登录组**。
  - `chown :dev file`：只改所属组为 `dev`，所有者不变（等价于 `chgrp dev file`）。
- **默认跟随软链接**：默认修改的是软链接指向的**目标文件**，加 `-h` 才修改软链接自身。

> 本文按 Ubuntu 默认的 GNU coreutils `chown` 整理。

## 2. 常用选项速查

| 选项 | 长选项 | 作用与适用场景 | 重点 |
| --- | --- | --- | --- |
| `-R` | `--recursive` | 递归修改目录及其内部所有子目录和文件的归属 | **部署 Web/项目目录最常用** |
| `-h` | `--no-dereference` | 修改**符号链接自身**的所有者，而非其指向的目标文件 | 处理软链接必用 |
| `-v` | `--verbose` | 显示每个处理过的文件的归属信息 | 核对批量修改 |
| `-c` | `--changes` | 仅当归属**实际发生变化**时才输出 | 更简洁的变更记录 |
| `--from=当前属主:属组` | — | 仅当文件当前属于指定用户/组时才修改 | 精准条件替换 |
| `--reference=RFILE` | — | 照抄参考文件 `RFILE` 的所有者和所属组 | 保持归属一致 |

## 3. 使用场景速览

| 实际需求 | 推荐写法 | 预期效果 |
| --- | --- | --- |
| 将网站目录归属权交给 Nginx/Apache | `sudo chown -R www-data:www-data /var/www/html` | Web 服务获得目录读写权 |
| 把 `sudo` 创建的文件归还给当前用户 | `sudo chown -R "$USER:$USER" ~/project` | 解决普通用户无法编辑自己家目录文件的问题 |
| 只修改文件的所属组 | `sudo chown :docker /var/run/docker.sock` | 所有者不变，所属组改为 `docker` |
| 修改软链接本身的归属（不动目标） | `sudo chown -h alice:alice my_link` | 仅更改软链接自身属性 |

## 4. 实战示例（全部可折叠）

::: details 示例 1：把目录递归交给指定用户和组（最常见场景）

```bash
# 将 /var/www/site 及其内部所有文件交给 www-data 用户和组
sudo chown -R www-data:www-data /var/www/site

# 检查修改结果
ls -ld /var/www/site
```

**效果说明：** 在 Ubuntu 上，Nginx 和 Apache 默认以 `www-data` 用户运行。当你在根目录部署代码后发现网页报 `403` 或无法写入缓存时，通常就是目录归属权不对。

:::

::: details 示例 2：只改所有者、只改所属组、或自动匹配主组

```bash
# 仅修改所有者
sudo chown alice report.txt

# 仅修改所属组（冒号前留空）
sudo chown :developers report.txt

# 修改所有者，同时将所属组设为该用户的默认主组（冒号后留空）
sudo chown alice: report.txt
```

:::

::: details 示例 3：按数字 UID/GID 修改归属（容器/挂载盘场景）

```bash
# Docker 容器内外用户映射排查时，可直接指定数字 UID:GID
sudo chown -R 1000:1000 ./container_data
```

**效果说明：** 当某个 UID 在宿主机 `/etc/passwd` 中不存在对应用户名（例如容器内创建的进程用户）时，可以直接使用数字 `UID:GID`。

:::

## 5. 核心机制：归属与权限的配合

Linux 判断你对一个文件有什么权限时，按**从左到右、命中即停**的顺序检查：
1. 你是不是文件的**所有者（UID 匹配）**？如果是，套用 `u` 权限。
2. 你是不是在文件的**所属组（GID 匹配）**中？如果是，套用 `g` 权限。
3. 都不是，套用 `o`（其他人）权限。

因此，很多时候不需要把文件权限改成危险的 `777`，只需要用 `chown` 把文件交给运行服务的用户（如 `www-data`、`postgres`、`redis`），保持 `755`/`644` 即可安全运行。

## 6. 报错与易错点

| 报错或现象 | 常见原因 | 正确处理思路 |
| --- | --- | --- |
| `chown: changing ownership of '...': Operation not permitted` | 普通用户无权更改文件所有者 | 加上 `sudo` 执行 |
| `chown: invalid user: 'foo'` | 指定的用户名或组名在系统中不存在 | 用 `id 用户名` 或 `getent group 组名` 确认拼写 |
| 误执行 `sudo chown -R user:user .*` 把上级目录 `..` 全改了！ | `.*` 会匹配到 `..`（父目录）！ | **绝对不要对 `.*` 使用 `-R`**；应针对具体目录名执行 |
| 用点号 `chown user.group` 报错 | 点号是过时的旧语法，且用户名本身可能含点号 | 始终使用标准冒号 **`user:group`** |

## 7. 与相近工具的区别

| 工具 | 主要职责 | 说明 |
| --- | --- | --- |
| `chown` | 修改**所有者**和/或**所属组** | 功能覆盖 `chgrp`，日常最常用 |
| `chgrp` | 仅修改**所属组** | 普通用户在满足条件时可免 `sudo` 使用 |
| `chmod` | 修改文件的**权限位（rwx）** | 不改变归属关系 |

## 8. 记忆重点

- **`sudo chown 用户:组 文件`**：标准写法，用冒号 `:` 分隔。
- **`sudo chown -R "$USER:$USER" dir/`**：把目录归属权快速收归己有。
- **`chown :组 文件`**：只改所属组。
- **`chown -h`**：改软链接本身，不碰目标文件。

**参考：** [GNU Coreutils — chown](https://www.gnu.org/software/coreutils/manual/html_node/chown-invocation.html)；终端内可查 `man chown`。