# C++ 内存模型复习（原子性、同步、先行与释放序列）

## 简介

前文通过引用计数实现了无锁并发栈。在未显式指定内存序时，`std::atomic` 的 `load()`、`store()`、`compare_exchange_weak()` 等操作默认使用 `std::memory_order_seq_cst`（顺序一致性）。

无锁编程除了需要保证对共享状态的修改具有**原子性**，还必须保证线程之间的数据发布与读取满足正确的顺序。理解这些约束之后，才有可能在不破坏正确性的前提下，将某些原子操作改为较宽松的内存序。

本文先复习内存模型，重点理解 **release-acquire 同步、happens-before 先行关系、release sequence 释放序列**，暂不涉及后续无锁栈的优化代码。

::: tip 阅读主线
原子性解决“共享原子变量怎样安全地修改”；修改顺序描述“同一个原子变量上的修改怎样排列”；同步建立跨线程的顺序联系；先行用于推导普通共享数据能否被安全访问；释放序列则扩展了 release 与 acquire 建立同步的范围。
:::

---

## 原子性（Atomicity）与修改顺序（Modification Order）

### 1. 什么是原子性？

原子操作在 C++ 抽象机的语义中是不可分割的。对同一个原子对象的访问不会观察到某次原子修改的中间状态，也不会仅因这些原子访问而产生数据竞争（Data Race）。

常见的原子操作分为三类：

| 类型 | 常见函数 | 含义 |
| :--- | :--- | :--- |
| 原子读 | `load()` | 读取原子变量 |
| 原子写 | `store()` | 写入指定值 |
| 原子读改写（RMW） | `fetch_add()`、`fetch_sub()`、`exchange()`、成功的 CAS | 将读取旧值和修改变量作为一个不可分割的操作 |

RMW 是 Read-Modify-Write 的缩写。即使使用最宽松的 `memory_order_relaxed`，RMW 依然具有原子性。

### 2. 为什么不能用原子 load + store 代替 RMW？

假设两个线程都要将同一个计数器减 1，初始值为 20。

```cpp
std::atomic<int> count{20};

// 两个线程都执行以下代码
int old = count.load(std::memory_order_relaxed);
count.store(old - 1, std::memory_order_relaxed);
```

尽管 `load` 和 `store` 分别是原子的，但它们组合起来并不是一个原子操作。

```text
线程 B                         线程 C                    count
load() -> 20                                             20
                               load() -> 20              20
store(19)                                                19
                               store(19)                 19

结果：两次减法只产生了一次减 1 的效果，两个线程都取得了 20。
```

正确做法是使用 RMW：

```cpp
int old = count.fetch_sub(1, std::memory_order_relaxed);
```

```text
假设 B 的 RMW 在修改顺序中排在 C 前面：

count = 20
    │
    ├── B: fetch_sub(1) -> 返回 20，写入 19
    │
count = 19
    │
    ├── C: fetch_sub(1) -> 返回 19，写入 18
    │
count = 18
```

两个线程分别取得 20 和 19，不会重复领取同一个计数值（前提是期间没有其他操作重新增加或重置计数器，也没有发生计数回绕）。

### 3. 修改顺序（Modification Order，简称 MO）

C++ 规定：每一个原子对象都有自己的修改顺序，该对象的所有修改形成一个全序。

例如，`count` 的一种可能的修改顺序为：

```text
初始化 0 -> A.store(20) -> B.fetch_sub() 写入 19 -> C.fetch_sub() 写入 18
```

- 普通 `store` 和成功的 RMW 都属于修改。
- 普通 `load`、失败的 CAS 没有修改原子对象，不占据修改顺序中的新位置。
- RMW 必须读取它自身写入之前、在该原子对象修改顺序中紧邻的那次修改的值。

::: warning 注意
这里所说的“最新值”指的是 RMW 在 **Modification Order** 中紧邻的前一次修改的值，不是说任意 `load()` 都必然读取现实时间中最后一次写入的值。

不同原子对象分别拥有各自的修改顺序，不能直接将它们拼接为所有线程中全部指令的全局执行顺序。
:::

---

## 内存序（Memory Order）

原子性与内存序是两个不同的概念。原子性保证原子操作本身的不可分割性；内存序则约束操作之间的顺序及跨线程可见性。

| 内存序 | 核心作用 | 常见用途 |
| :--- | :--- | :--- |
| `memory_order_relaxed` | 保证原子访问与相应的一致性规则，不单独建立 release-acquire 同步 | 独立统计计数器 |
| `memory_order_consume` | 传统语义下的依赖顺序 | 依赖于原子读取结果的数据访问；新代码通常用 acquire |
| `memory_order_acquire` | 获取发布的数据，约束后续访问 | 消费者读取就绪标志 |
| `memory_order_release` | 发布此前的操作 | 生产者写入就绪标志 |
| `memory_order_acq_rel` | 同时具备 acquire 与 release 语义 | RMW 同时获取和发布数据 |
| `memory_order_seq_cst` | 提供相应的 acquire/release 语义，并对 SC 操作建立额外的全序约束 | 默认内存序 |

普通 `load()` 可使用 relaxed、consume、acquire、seq_cst；普通 `store()` 可使用 relaxed、release、seq_cst。RMW 支持上述六种内存序（CAS 的失败内存序另有约束，因为失败时只是读取）。

::: warning 勘误说明
`seq_cst` 并不意味着所有线程中的所有普通指令都按照同一个现实时间顺序执行，也不表示原子写入立刻对所有线程可见。它对 SC 操作提供标准规定的全序及一致性约束。实际硬件指令、屏障与性能差异取决于编译器和架构。
:::

---

## release-acquire 同步（Synchronizes-with）

### 1. 什么是同步？

在本节讨论的原子发布/获取场景中，假设线程 A 对原子变量 `flag` 执行 release 写入，线程 B 对同一个 `flag` 执行 acquire 读取。

**当 B 的读取确实取值于 A 的 release 写入（或其释放序列中的修改）时，A 的 release 操作 synchronizes-with B 的 acquire 操作。**

同步是操作之间的关系，而不是两个线程的所有操作都自动同步。仅仅出现 release 和 acquire 这两个关键字，还不足以证明同步成立；必须检查读取的值来自哪一次修改（Reads-from）。

### 2. 基础测试：`TestReleaseSeq()`

```cpp
#include <atomic>
#include <cassert>
#include <thread>

void TestReleaseSeq() {
    int data = 0;
    std::atomic<int> flag{0};

    std::thread t1([&]() {
        data = 42;                                      // 1
        flag.store(1, std::memory_order_release);      // 2
    });

    std::thread t2([&]() {
        while (!flag.load(std::memory_order_acquire)) { // 3
            // 等待发布完成
        }
        assert(data == 42);                             // 4
    });

    t1.join();
    t2.join();
}
```

`data` 是普通变量，`flag` 是原子变量。生产者先准备数据，再发布完成标志；消费者直到读到标志 1 才访问数据。

```text
线程 t1                            线程 t2

1. data = 42
       │
       ▼
2. flag.store(1, release) ───────► 3. flag.load(acquire) 读到 1
                                         │
                                         ▼
                                   4. assert(data == 42)
```

- release 负责发布 `data = 42` 等此前的操作。
- acquire 读取到 release 发布的标志之后，后续对 `data` 的访问获得相应的顺序保证。
- 如果 acquire 暂时读到初始值 0，就没有通过这次读取与步骤 2 建立同步，需要继续等待。

### 3. 如果 release 和 acquire 都换成 relaxed 会怎样？

::: details 展开详细解答：原子标志安全不等于普通数据安全

```cpp
// 线程 t1
 data = 42;
 flag.store(1, std::memory_order_relaxed);

// 线程 t2
 while (!flag.load(std::memory_order_relaxed)) {}
 assert(data == 42);
```

对 `flag` 的访问依然是原子的，但这两次 relaxed 操作本身不建立 synchronizes-with。即使 t2 读到了 1，也不能仅凭这一事实推导出 t1 对普通 `data` 的写入 happens-before t2 对它的读取。

如果没有其他同步机制，`data` 的读写构成数据竞争，程序具有未定义行为（UB），而不仅仅是“可能读到旧值 0”。

这就是为什么无锁编程不能只考虑变量是否为 `atomic`，还必须分析发布数据与访问数据之间的顺序。

:::

---

## happens-before 先行关系

### 1. sequenced-before（单线程内的顺序关系）

例如：

```cpp
int a = 1008; // 1
int b = 1024; // 2
```

在 C++ 抽象机中，第一条完整表达式 sequenced-before 第二条完整表达式。由此可推导出步骤 1 happens-before 步骤 2。

注意：sequenced-before 是语言语义上的顺序关系，并不是说所有表达式都按源码从左到右求值，也不是要求 CPU 必须严格按照源码顺序执行机器指令。编译器和处理器可以优化，只要不破坏 C++ 内存模型规定的可观察行为。

### 2. synchronizes-with（跨线程同步关系）

在前面的 `TestReleaseSeq()` 中，步骤 3 读取了步骤 2 写入的 1，因此：

```text
步骤 2 synchronizes-with 步骤 3
                     ↓
步骤 2 happens-before 步骤 3
```

### 3. happens-before 的传递性

在通常的 release-acquire 模型中（这里不涉及旧版 consume 的特殊依赖规则），可以通过单线程 sequenced-before、跨线程 synchronizes-with 以及先行关系的传递性，推导完整的 happens-before 链。

```text
线程 t1： 1. data = 42
                  │ sequenced-before
                  ▼
          2. flag.store(1, release)
                  │ synchronizes-with
                  ▼
线程 t2： 3. flag.load(acquire) -> 1
                  │ sequenced-before
                  ▼
          4. assert(data == 42)

结论：1 happens-before 4
```

因此步骤 4 能够安全地读取 `data`，在没有其他修改的前提下必然得到 42。

::: tip 如何理解“先行”？
它是判断跨线程访问合法性和可见性的语义工具，而不是物理时钟上的“谁先开始运行”。例如消费者可以比生产者更早开始执行 while 循环，但真正读到 1 的那次 acquire 与对应 release 仍然构成同步。
:::

### 4. 何时构成数据竞争？

若两个不同线程的操作访问同一内存位置（或发生相应的对象生命周期冲突），至少一个操作进行修改，至少一个操作不是原子的，并且它们之间没有 happens-before 顺序，就可能构成 C++ 数据竞争，导致未定义行为。

两个线程仅仅读取已经安全发布且不再修改的同一个普通对象，不会因此发生数据竞争。

---

## 释放序列（Release Sequence）

### 1. 为什么需要释放序列？

直接的 release-acquire 同步很好理解：生产者写入一个原子变量，消费者读取生产者写入的值。

但在多个消费者的情况下，第二个消费者可能读到的是第一个消费者通过 RMW 写入的值，而不是最初生产者写入的值。

```text
线程 A：store(20, release)
线程 B：fetch_sub(1, relaxed) -> 20，写入 19
线程 C：load(acquire) -> 19
```

C 没有直接读到 A 写入的 20，还能否获得 A 发布的普通数据？

**可以。** 只要 B 的修改仍属于以 A 为首的释放序列，C 的 acquire 读取就可以直接与 A 的 release 建立同步。

### 2. 释放序列的定义（C++20 及以后）

针对同一个原子对象 `M`，一个 release 操作 A 以及在 `M` 的修改顺序中紧随其后的连续 RMW 修改，组成以 A 为首的释放序列，直到遇到不符合条件的修改为止。

释放序列是该原子对象修改顺序中的一个最大连续子序列，而不是任意线程操作组成的调用链。

- **头部：**具有 release 语义的原子修改，例如 `store(release)`、`store(seq_cst)`、`fetch_add(release/acq_rel/seq_cst)`。
- **延续部分：**任意线程对同一个原子对象执行的连续成功 RMW；可以采用任意合法内存序，包括 relaxed。
- **获取操作：**若 acquire 读取了该序列中某个修改写入的值（包括头部），头部的 release 与该 acquire 建立 synchronizes-with。这个获取操作不一定是序列的最后一个修改，甚至不必属于修改顺序（例如纯 load）。

```text
同一个原子变量 M 的 modification order：

┌──────────── 以 A 为首的释放序列 ────────────┐
│ A: store(1, release)                        │
│            │                                │
│ B: fetch_add(1, relaxed) -> 写入 2           │
│            │                                │
│ C: fetch_add(1, relaxed) -> 写入 3           │
└────────────┬───────────────────────────────┘
             │ reads-from
             ▼
D: load(acquire) -> 3

同步关系： A ─────── synchronizes-with ───────► D
```

注意：D 的 acquire 也可以读取 A 写入的 1 或 B 写入的 2，只要实际取值来源符合要求，同样可以与 A 同步。

### 3. 中间的 RMW 为什么可以使用 relaxed？

```cpp
// 假设这些操作按下列顺序进入 M 的修改顺序
// 线程 A
M.store(1, std::memory_order_release);

// 线程 B
M.fetch_add(1, std::memory_order_relaxed); // 1 -> 2

// 线程 C
M.fetch_add(1, std::memory_order_relaxed); // 2 -> 3

// 线程 D
int value = M.load(std::memory_order_acquire); // 假设读取 C 写入的 3
```

RMW 具有原子性，并必须读取修改顺序中紧邻的前一次修改。释放序列的规则允许连续 RMW 延续最初 release 的发布关系，不要求每一环都具有 release 或 acquire 语义。

但 B、C 自己并没有因此获得 acquire 语义，也不会自动发布它们各自在 RMW 之前执行的普通写操作。D 与 A 建立同步，不代表 D 与 B、C 分别建立同步。

::: warning 释放序列不是同步链
属于同一条释放序列，不等于序列中相邻操作之间都存在 synchronizes-with 或 happens-before。

连续 RMW 负责延续释放序列；头部的 release 和实际读到序列中某次修改的 acquire 负责建立同步。
:::

### 4. 如果中途被其他线程原子写入，会不会截断释放序列？

需要区分普通原子写入（store）和原子读改写（RMW）。

| 中途操作（同一个原子对象） | 对原释放序列的影响（C++20+） |
| :--- | :--- |
| `fetch_add()` / `fetch_sub()` | 延续 |
| `exchange()` | 延续，即使它写入一个与旧值无关的新值 |
| CAS 成功 | 延续，即使成功写入的数值没有改变 |
| CAS 失败 | 不产生修改，不会截断 |
| 普通 `load()` | 不产生修改，不会截断 |
| 普通 `store()` | 截断，即使是 release 或写入相同数值 |

#### 情况一：其他线程执行 RMW

```text
A: store(1, release)
        │
B: fetch_add(1, relaxed) -> 2
        │
C: fetch_add(1, relaxed) -> 3
        │
D: load(acquire) -> 3

A 与 D 同步：是
```

#### 情况二：其他线程执行普通 store

```text
A: store(1, release)
        │
        ×  原释放序列被截断
X: store(2, relaxed)
        │
C: fetch_add(1, relaxed) -> 3
        │
D: load(acquire) -> 3

仅凭这条链能推导 A 与 D 同步：否
```

后面的 RMW 无法重新接回 A 的释放序列。如果 X 使用 `store(release)`，它可以成为一条新的释放序列的头部；D 可以通过新序列与 X 同步，但不能仅凭此推导与 A 同步。若 A 与 X 另有同步关系，则仍可能通过其他路径建立先行关系。

这里的“中途”必须按照 **M 的修改顺序** 判断，而不是根据线程启动时间或日志打印顺序判断。如果 D 实际读取的是截断之前的某个序列成员，仍可以与 A 同步（是否允许读到旧修改还受其他内存模型约束）。对其他原子变量的写入也不会直接截断 M 的释放序列。

### 5. C++11/14/17 与 C++20 的区别

博主引用的释放序列定义采用了旧标准规则，需要明确区分版本。

| 操作（紧接在有效释放序列之后） | C++11/14/17 | C++20 及以后 |
| :--- | :--- | :--- |
| 任意线程的成功 RMW | 延续 | 延续 |
| 与头部 release 属于同一线程的普通 store | 延续 | 截断 |
| 其他线程的普通 store | 截断 | 截断 |
| load / 失败的 CAS | 不影响 | 不影响 |

本文其余推导默认采用 C++20 及以后的规则。博主使用的 `fetch_sub()` 示例在这两种规则下都可以延续释放序列。

### 6. consume 与 acquire 的区别

::: details 展开：为什么不能把 consume 直接视为同步？

在 C++11 至 C++23 的传统语义中：

- acquire（包括具有 acquire 语义的 seq_cst 读操作）读取 release sequence 中的值，可与头部 release 形成 synchronizes-with。
- consume 读取对应值时建立 dependency-ordered-before（依赖顺序先于）关系，其保证范围主要沿数据依赖传递，不等同于完整的 acquire 同步。

例如通过 consume 读出的指针，再解引用该指针，是典型的数据依赖；与该指针无关的普通数据访问则不能仅凭 consume 获得同样的保证。

C++26 将 consume 弃用并使其具有 acquire 的效果。为了方便理解和避免依赖顺序的特殊规则，本文示例统一使用 acquire。

:::

---

## 测试用例：`TestReleaseSeq2()`（一个生产者、两个消费者）

### 1. 测试目的与数据结构

博主的示例来自《C++ 并发编程实战》中的释放序列案例。生产者一次性准备 20 个数据，两个消费者通过同一个原子计数器领取各自的数据下标。

| 变量 | 职责 |
| :--- | :--- |
| `queue_data` | 普通 `std::vector<int>`，保存 0 ~ 19；生产结束后只读 |
| `count` | 原子计数器，用于领取数据下标 |
| `store_finish` | 原子完成标志，保证消费者等待生产完成 |

这不是一个通用的并发队列：它只有一次批量生产过程，按递减下标取值，不进行真正的 `pop_back()`，也不支持消费期间继续修改 vector。

### 2. 完整测试代码（按博客截图整理）

下面保留博客中的 `store_finish` release-acquire 配对及 `count` 的 release-acquire RMW 设计，显式初始化 `count`，补齐头文件，并将测试限制为一次生产、一次消费。

```cpp
#include <atomic>
#include <iostream>
#include <thread>
#include <vector>

std::vector<int> queue_data;
std::atomic<int> count{0};
std::atomic<bool> store_finish{false};

void populate_queue() {
    constexpr int number_of_items = 20;
    queue_data.clear();
    for (int i = 0; i < number_of_items; ++i) {
        queue_data.push_back(i);
    }

    // 1. 发布数量，同时作为 count 释放序列的头部
    count.store(number_of_items, std::memory_order_release);
    store_finish.store(true, std::memory_order_release);
}

void consume_queue_items() {
    // 2. 等待生产完成
    while (!store_finish.load(std::memory_order_acquire)) {
        std::this_thread::yield();
    }

    while (true) {
        // 3. 原子地领取一个下标：返回减 1 之前的 count
        int item_index = count.fetch_sub(1, std::memory_order_acquire);
        if (item_index <= 0) {
            return;
        }

        // 4. 读取已经准备好的数据（vector 不再修改）
        std::cout << "queue_data is " << queue_data[item_index - 1]
                  << std::endl;
    }
}

void TestReleaseSeq2() {
    std::thread a(populate_queue);
    std::thread b(consume_queue_items);
    std::thread c(consume_queue_items);

    a.join();
    b.join();
    c.join();
}
```

与截图相比，将等待完成标志的循环移到了消费循环外面。因为本例只生产一次，读到 `true` 后不需要反复检查。

### 3. 两个消费者的执行过程

假设生产者已经发布数据，消费者 B 先领取一次，C 随后领取一次：

| 操作 | 原子操作的返回值 | 写入 count 的值 | 读取 vector 的下标 | 取得的数据 |
| :--- | :---: | :---: | :---: | :---: |
| A：`store(20, release)` | — | 20 | — | — |
| B：`fetch_sub(1, acquire)` | 20 | 19 | 19 | 19 |
| C：`fetch_sub(1, acquire)` | 19 | 18 | 18 | 18 |
| B：再次 `fetch_sub(1, acquire)` | 18 | 17 | 17 | 17 |
| … | … | … | … | … |
| 任一消费者 | 1 | 0 | 0 | 0 |
| 任一消费者 | 0 | -1 | 不访问 | 退出 |
| 另一个消费者 | -1 | -2 | 不访问 | 退出 |

这里 B、C 只是举例，实际由线程调度决定哪个消费者领取哪个下标。成功领取的下标各不相同，但输出顺序不一定是 19、18、17……，因为领取下标后可能发生线程切换，而且多个 `cout <<` 操作可以交错。

注意：`fetch_sub()` 即使返回 0 或负数也已经完成减法，因此在这个有两个消费者、每个消费者遇到非正值就退出的单批次示例中，两个线程都退出后 `count` 将为 -2。这不影响本例的有效下标领取，但实际业务中若要求计数器不能为负，应采用 CAS 条件递减等方案。

### 4. 从释放序列角度分析

先只观察 `count` 上的操作，不考虑 `store_finish` 提供的另一条同步路径。

```text
生产者 A                  消费者 B                 消费者 C

填充 queue_data
        │ SB
        ▼
count.store(20, release)
        │\
        │ \────────────────────────── SW ───────────┐
        │                                           │
        └──── SW ───────► count.fetch_sub(acquire)    │
                          返回 20，写入 19            │
                                 │ SB                ▼
                                 │          count.fetch_sub(acquire)
                                 ▼          返回 19，写入 18
                          读取 queue_data[19]         │ SB
                                                     ▼
                                              读取 queue_data[18]

count 的修改顺序（MO）：
A.store(20) ───► B.fetch_sub() 写 19 ───► C.fetch_sub() 写 18
└────────────────── 同一个释放序列 ──────────────────┘

SB = sequenced-before
SW = synchronizes-with
```

B 的 acquire 直接读取 A 写入的 20，所以 A 同步于 B。

C 的 acquire 读取 B 写入的 19。由于 B 的 RMW 属于 A 为首的释放序列，所以 A 也同步于 C。

由先行关系可得：生产者对 `queue_data` 的初始化 happens-before B 和 C 后续对对应元素的读取。

**但 B 与 C 的这两次 `fetch_sub(acquire)` 并不因此构成 synchronizes-with。** B 的 RMW 没有 release 语义。B、C 的修改具有 MO 顺序，不等于二者具有 HB 顺序。

如果 B 改用 `fetch_sub(1, std::memory_order_acq_rel)`，且 C 读取 B 的修改，则 B 的操作自身也可以与 C 建立同步。此时 B 在该 release RMW 之前执行的普通操作也可通过该同步传递；B 在 RMW 之后执行的操作不因此获得保证。

### 5. 原博客的 `store_finish` 有什么影响？

博文截图采用：

```cpp
// 生产者
count.store(20, std::memory_order_release);
store_finish.store(true, std::memory_order_release);

// 消费者
while (!store_finish.load(std::memory_order_acquire)) {}
```

这意味着除了 `count` 的释放序列外，`store_finish` 本身也建立了生产者到每个消费者的同步关系：

```text
填充 queue_data -> count.store(20) -> store_finish.store(true, release)
                                                  │ SW
                                                  ▼
                          store_finish.load(acquire) 读到 true
                                                  │ SB
                                                  ▼
                                    count.fetch_sub() -> 读取数据
```

因此，**在博客的这份代码里，即使将 count 的 store 和 fetch_sub 都改为 relaxed，数据仍然能够安全发布，两个消费者也不会领取重复的有效下标**（前提仍然是一次性生产且消费期间不修改 vector）。

这也说明原例同时拥有两条同步路径，不是只能依靠 count 的释放序列才能保证正确。

::: warning 博客与视频字幕的差异
视频字幕将 `store_finish` 的读写讲为 relaxed，而博客截图明确写的是 release/acquire。二者不能混为一谈。

如果仅将 `store_finish` 两端改为 relaxed，消费者即使读到 true，也没有通过标志获得生产者初始化 count 的先行保证。它有可能在 count 的修改顺序中排在发布 20 的 store 之前，先把初始 0 减成 -1 并提前退出。

如果某个消费者的 acquire RMW 确实读取了生产者 release 序列中的值，那么该次数据访问依然能通过 count 获得同步；但这个 relaxed 标志并不能保证所有消费者都正确等到生产完成。不要以某次测试输出正确作为证明。
:::

### 6. 改进测试：让释放序列单独承担数据发布职责

为了单独演示释放序列，可以去掉 `store_finish`，将 `count` 的初始值 0 作为等待信号，并采用 CAS 条件递减。此版本严格限定一次生产、初始值为 0，消费阶段不重新填充 vector。

这里先用一个独立的 relaxed load 循环等待 `count > 0` 并不可取：当其他消费者已经取完数据时，后来者可能永远等待。为区分“尚未生产”与“已消费完”，将初始值改成 -1，0 表示已经消费完毕。

::: details 展开完整可运行测试：仅通过 count 发布数据（C++11+）

```cpp
#include <atomic>
#include <array>
#include <cassert>
#include <thread>
#include <vector>

void TestReleaseSeq2_OnlyCount() {
    constexpr int N = 20;
    std::vector<int> queue_data;
    std::atomic<int> count{-1};  // -1：未发布；0：已取完
    std::array<std::atomic<int>, N> seen{};
    for (auto& n : seen) {
        n.store(0, std::memory_order_relaxed);
    }

    auto producer = [&]() {
        for (int i = 0; i < N; ++i) {
            queue_data.push_back(i);
        }
        count.store(N, std::memory_order_release);
    };

    auto consumer = [&]() {
        for (;;) {
            int old = count.load(std::memory_order_relaxed);
            if (old < 0) {
                std::this_thread::yield();
                continue;
            }
            if (old == 0) {
                return;
            }

            // 成功时读取当前值、条件减 1，并获取生产者发布的数据。
            // 失败时没有领取数据，也不会访问 vector，故 relaxed 即可。
            if (count.compare_exchange_weak(
                    old, old - 1,
                    std::memory_order_acquire,
                    std::memory_order_relaxed)) {
                int value = queue_data[old - 1];
                assert(value == old - 1);
                seen[value].fetch_add(1, std::memory_order_relaxed);
            }
        }
    };

    std::thread a(producer);
    std::thread b(consumer);
    std::thread c(consumer);
    a.join();
    b.join();
    c.join();

    assert(count.load(std::memory_order_relaxed) == 0);
    for (auto& n : seen) {
        assert(n.load(std::memory_order_relaxed) == 1);
    }
}
```

- 生产者只有一次 release store，之后所有对 count 的修改都是成功的 CAS（RMW）。
- 消费者只有 CAS 成功后才读取 vector，因此其 acquire RMW 通过释放序列与生产者建立同步。
- CAS 失败不会修改 count，也不会截断释放序列。
- `seen` 记录每个元素的消费次数；最终每个元素都必须恰好出现一次，且 count 不会变成负数。
- 主线程通过 `join()` 等待线程结束，再检查测试结果。

这份代码的目的不是替代博主后面的无锁栈，而是隔离并验证本节的内存模型。通过测试不能代替对所有并发执行路径的语义证明。

:::

---

## 个人困惑

### 1. 博主的 `TestReleaseSeq2` 测试中，不同的两个消费线程不冲突是因为原子性？

::: details 展开详细解答：原子性、修改顺序、同步和先行分别负责什么？

**简答：**如果“不冲突”指两个消费者不会领取相同的有效下标，那么是的，关键是 `fetch_sub()` 的原子读改写及同一个原子变量的修改顺序。但如果“不冲突”还包含安全读取 `queue_data`，仅有原子性是不够的，还需要生产者与消费者之间的同步以及相应的先行关系。

#### ① 两个消费者争抢 count：原子性 + 修改顺序

```cpp
int item_index = count.fetch_sub(1, std::memory_order_acquire);
```

假设 `count = 20`。B 和 C 可以同时发起 RMW，但两次修改必定在 count 的 MO 中有明确的先后。B 如果返回 20 并写入 19，紧随其后的 C 就必须返回 19 并写入 18。

即使改成：

```cpp
int item_index = count.fetch_sub(1, std::memory_order_relaxed);
```

只要生产已经正确完成且没有额外修改干扰，同样能够领取不同的下标。`acquire` 不是防止重复领取的原因。

#### ② 消费者读取 queue_data：同步 + 先行

`queue_data` 是一个普通 vector。原子计数器本身不能保护它的初始化过程。生产者对 vector 的写入必须 happens-before 消费者读取它。

在博客代码中，可以通过 `store_finish` 的 release/acquire 配对建立先行关系；也可以通过 count 的 release sequence 与消费者的 acquire RMW 建立先行关系（该 RMW 须读取序列中的修改）。

如果没有这些路径，也没有 mutex、线程启动/结束等其他适当同步，就不能保证普通 vector 的并发读写安全。

#### ③ 两个消费者之间为什么不需要建立同步？

因为消费者只读取已发布的 vector，不修改它的结构或元素。两个消费者不必知道对方已经读取了哪个数据，只需要各自安全地获得下标。

```text
                  生产者 A
                  填充 vector
                       │
                 release store
                   /       \
           SW / HB           SW / HB
               /               \
          消费者 B            消费者 C
          acquire RMW        acquire RMW
          读取元素 19         读取元素 18

B、C 的 count 修改通过 MO 排序；
B、C 的 vector 读取不需要彼此建立 SW 或 HB。
```

B、C 在同一释放序列中，不等于 B 的普通数据操作也同步给了 C。如果 B 需要向 C 发布它自己修改的另一份普通数据，就需要额外的同步机制，例如适当的 release-acquire 配对。

#### ④ 对照四个概念

| 问题 | 对应机制 |
| :--- | :--- |
| `count` 的读改写是否会被拆开、丢失更新？ | 原子性（Atomicity） |
| 两次 RMW 分别读到哪个旧值？ | 修改顺序（MO）及 RMW 读取规则 |
| C 没有直接读到 A 写入的 20，能否获得 A 发布的数据？ | 释放序列（Release Sequence） |
| A 与 B、C 之间的跨线程顺序如何建立？ | 同步（Synchronizes-with） |
| 为什么 A 对 vector 的初始化先于 B、C 对 vector 的读取？ | 先行（Happens-before）及其传递关系 |

补充：原子性不等于互斥锁，不保证整个消费函数只能有一个线程执行，也不保证 `cout` 的一整行输出不可交错；它只保护相应原子操作本身。多个原子操作组合起来也不自动具有原子性。

:::

### 2. 补充疑问：释放序列中途被其他线程原子写入，是否就被截断？

::: details 展开详细解答：区分 store 和 RMW

**简答：**其他线程如果执行普通 `store()`，原来的释放序列会被截断；如果执行成功的原子 RMW，原来的释放序列可以继续延伸。C++20 起，同一线程的普通 store 也会截断此前的释放序列。

不要只判断是否发生“原子写入”，而要判断这次修改是否属于 RMW、是否作用于同一个原子对象、是否位于原释放序列连续的修改顺序之中。

此外，读取端必须实际读取释放序列成员的写入结果才能建立对应的同步。仅仅读到相同的数值，并不意味着一定来自同一次写入。

:::

---

## 个人总结

### 1. 分清五个概念

| 概念 | 我的理解 |
| :--- | :--- |
| 原子性 | 一个原子操作不可分割，不代表整个代码块不可分割 |
| 修改顺序 | 同一个原子对象的修改存在全序，RMW 读取紧邻的前一次修改 |
| 同步 | 在满足条件时，release 操作与 acquire 操作建立跨线程的顺序联系 |
| 先行 | 利用线程内顺序、同步及传递关系，证明普通数据的读写满足要求 |
| 释放序列 | 扩展 release 与 acquire 的同步范围，使 acquire 可以通过后续连续 RMW 获取最初发布的数据 |

### 2. 以后如何分析一段无锁并发代码？

1. 确定共享变量，区分原子变量与普通变量，并明确对象生命周期。
2. 找出必须不可分割的状态更新，确认是否应该使用 RMW 或 CAS。
3. 针对每个原子对象分别分析可能的 modification order 和读取来源。
4. 找出普通数据的生产与消费位置，明确 release 发布端和 acquire 获取端。
5. 检查 acquire 是直接读取 release，还是通过连续 RMW 构成的释放序列获取数据；检查普通 store 是否截断了序列。
6. 绘制 sequenced-before、synchronizes-with 与 happens-before 关系，验证普通数据的冲突访问和回收时机；最后才考虑是否能将内存序放宽为 relaxed。

## 本节主线脉络

```text
                  普通共享数据需要跨线程访问
                              │
                              ▼
                  区分原子状态与普通数据
                     ┌────────┴────────┐
                     ▼                 ▼
                原子状态更新        普通数据发布
                     │                 │
              原子性 + MO         release 写入
                     │                 │
                     │            连续 RMW（可 relaxed）
                     │                 │
                     │            acquire 读取
                     │                 │
                     │            synchronizes-with
                     │                 │
                     │            happens-before
                     ▼                 ▼
              不丢失原子更新      普通数据安全访问
```

::: tip 一句话总结
**原子性保证原子操作本身的正确性，内存序及同步关系保证普通数据跨线程访问的正确性；释放序列让最初的 release 可以跨越连续的 RMW，与后续 acquire 建立同步。**
:::

---

## 参考资料与勘误依据

- 恋恋风辰 Zack：《C++ 并发编程 (21) 内存模型（同步、先行、释放序列）复习》（2024-01-01），用户提供的博客截图与视频字幕；本文仅整理其内存模型部分。
- Anthony Williams：《C++ 并发编程实战（第 2 版）》，原视频引用的释放序列案例。
- [C++ 工作草案：Data races（intro.races）](https://eel.is/c++draft/intro.races)
- [C++ 工作草案：Order and consistency（atomics.order）](https://eel.is/c++draft/atomics.order)
- [cppreference：std::memory_order（包含标准版本变化）](https://en.cppreference.com/cpp/atomic/memory_order)

本文在原博文基础上补充了 MO、数据竞争、C++20 释放序列定义变化以及 C++26 consume 的变化，并明确区分博客和字幕中的完成标志内存序。后续“优化无锁栈”部分留待单独整理。
