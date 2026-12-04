# C++ 名称空间（namespace）

## 1. 基本概念

名称空间（Namespace，也叫命名空间）为变量、函数、类、枚举、模板等标识符提供独立的命名作用域，主要用于避免名称冲突和组织代码。

```cpp
namespace Network {
    void connect() {}
}
namespace Database {
    void connect() {}
}
int main() {
    Network::connect();
    Database::connect();
}
```

- `::` 是作用域解析运算符，用于限定名称查找范围。
- 名称空间不需要实例化，本身不是运行时对象。
- 名称空间没有类的 `public`、`private`、`protected` 访问控制机制。

## 2. 定义与使用

```cpp
namespace A {
    int num = 100;
    void print() { std::cout << num; }
    class Student { public: int age; };
    template<typename T>
    T add(T a, T b) { return a + b; }
}
```

| 使用方式 | 示例 | 特点 |
| --- | --- | --- |
| 限定名称 | `A::print()` | 明确指定查找范围，推荐 |
| using 声明 | `using A::print;` | 引入指定名称 |
| using 指令 | `using namespace A;` | 使名称空间中的名称参与非限定名称查找 |

::: details 代码示例

```cpp
// 三种方式分别演示
void test1() {
    A::print();
    A::Student s;
    int result = A::add(10, 20);
}
void test2() {
    using A::print;
    print();
    std::cout << A::num;
}
void test3() {
    using namespace A;
    print();
    std::cout << num;
}
```

:::

`using` 不会复制变量或函数，也不会创建新的对象。`using namespace` 不会把所有成员实际声明到当前作用域中。

## 3. 名称查找与名称冲突

- **限定名称查找**：例如 `A::value`，在指定作用域中查找。
- **非限定名称查找**：例如 `value`，按照作用域和相关查找规则寻找声明。
- **名称遮蔽**：内层作用域的同名声明通常会遮蔽外层声明。

```cpp
namespace A { int value = 10; }
namespace B { int value = 20; }
```

::: details 场景一：两个 using 指令导致歧义

```cpp
using namespace A;
using namespace B;
int main() {
    // std::cout << value; // 编译错误：歧义
    std::cout << A::value; // 10
}
```

:::

::: details 场景二：局部 using 声明

```cpp
using namespace B;
int main() {
    using A::value;
    std::cout << value; // 10
}
```

局部作用域找到 `A::value` 后，不再继续普通的外层非限定名称查找。

**注意**：如果将 `using A::value;` 和 `using namespace B;` 都放在全局作用域，则直接访问 `value` 仍可能产生歧义。using 声明并不具有无条件的优先权。

:::

::: details 场景三：局部变量遮蔽

```cpp
using namespace A;
using namespace B;
int main() {
    int value = 30;
    std::cout << value;    // 30
    std::cout << A::value; // 10
}
```

:::

**名称查找与重载决议是不同阶段**：对于能够组成重载候选集的同名函数，编译器还会进行重载决议；同名变量不能依靠函数重载规则解决歧义。

## 4. 全局名称空间

全局名称空间是最外层的名称空间，`::name` 表示从全局作用域进行限定查找。

```cpp
int num = 100;
namespace A {
    int num = 200;
    void print() {
        std::cout << num;   // 200
        std::cout << ::num; // 100
    }
}
```

## 5. 特殊用法

### 5.1 嵌套名称空间

```cpp
namespace Company {
    namespace Network {
        void connect() {}
    }
}
// 调用：Company::Network::connect();
```

C++17 支持简写：

```cpp
namespace Company::Network {
    void connect() {}
}
```

### 5.2 重新打开名称空间

```cpp
namespace A { int x = 10; }
namespace A { int y = 20; }
```

两部分属于同一个名称空间，可以分别通过 `A::x`、`A::y` 访问（前提是相关声明在使用位置可见）。名称空间可以跨文件组织，但仍须遵守单一定义规则（ODR）。

### 5.3 名称空间别名

```cpp
namespace Company::Network::Protocol {
    void send() {}
}
namespace CNP = Company::Network::Protocol;
// 调用：CNP::send();
```

别名不是新的名称空间。

### 5.4 匿名名称空间

匿名名称空间常用于 `.cpp` 文件内部的实现细节。自 C++11 起，其成员名称具有内部链接（适用于具有链接属性的名称）。

::: details 多文件示例

```cpp
// a.cpp
namespace {
    int count = 100;
    void helper() {}
}
```

```cpp
// b.cpp
namespace {
    int count = 200;
    void helper() {}
}
```

两个翻译单元中的 `count` 和 `helper` 是不同实体，不会产生外部链接冲突。翻译单元可以理解为源文件经过预处理后形成的编译输入。

:::

匿名名称空间不是访问权限机制，也不建议随意在公共头文件中使用，否则可能导致每个翻译单元拥有独立实体。

### 5.5 内联名称空间（C++11）

内联名称空间的成员可以通过外围名称空间直接访问，常用于库版本管理和 ABI 组织。

```cpp
namespace Library {
    namespace V1 { void run() {} }
    inline namespace V2 { void run() {} }
}
int main() {
    Library::run();     // V2
    Library::V2::run(); // V2
    Library::V1::run(); // V1
}
```

## 6. 标准库名称空间 std

`std` 用于组织 C++ 标准库中的大量名称，避免与用户代码冲突。

| 名称 | 含义 | 头文件 |
| --- | --- | --- |
| `std::cout` | 标准输出流对象 | `<iostream>` |
| `std::vector` | 容器模板 | `<vector>` |
| `std::string` | 字符串类型别名 | `<string>` |
| `std::sort` | 排序算法 | `<algorithm>` |

```cpp
namespace MyLib { class vector {}; }
std::vector<int> v1;
MyLib::vector v2;
```

通常不要自行向 `std` 添加声明或定义，除非标准明确允许。

## 7. 实际工程中的使用

名称空间负责逻辑组织，头文件与源文件负责物理组织。

```text
MyProject/
├── include/
│   ├── ThreadSafeQueue.h
│   └── ThreadSafeStack.h
├── src/
│   ├── ThreadSafeQueue.cpp
│   └── ThreadSafeStack.cpp
└── main.cpp
```

::: details 多文件工程示例

```cpp
// ThreadSafeQueue.h
#pragma once
namespace SafeContainer {
    class ThreadSafeQueue {
    public:
        void push(int value);
    };
}
```

```cpp
// ThreadSafeQueue.cpp
#include "ThreadSafeQueue.h"
namespace SafeContainer {
    void ThreadSafeQueue::push(int value) {
        // 此处省略具体的线程安全实现
    }
}
```

```cpp
// ThreadSafeStack.h
#pragma once
namespace SafeContainer {
    class ThreadSafeStack {
    public:
        void push(int value);
    };
}
```

```cpp
// main.cpp
#include "ThreadSafeQueue.h"
#include "ThreadSafeStack.h"
int main() {
    SafeContainer::ThreadSafeQueue queue;
    SafeContainer::ThreadSafeStack stack;
}
```

:::

**工程建议**：不要在公共头文件的全局作用域使用 `using namespace std;`，因为它会影响包含该头文件的源文件。优先使用限定名称或局部 using 声明。

## 8. 其他知识点

### 8.1 定义位置

名称空间只能定义在名称空间作用域中，不能定义在函数或类内部。但函数内部可以使用 using 声明和 using 指令。

```cpp
void func() {
    // namespace A {} // 错误
    using std::cout;
    cout << "Hello";
}
```

### 8.2 ADL（参数依赖查找）

ADL（Argument-Dependent Lookup）允许编译器在处理某些非限定函数调用时，根据参数类型查找相关名称空间中的函数。

```cpp
namespace MyLib {
    struct Data {};
    void print(const Data&) {
        std::cout << "MyLib print\n";
    }
}
int main() {
    MyLib::Data d;
    print(d); // ADL 找到 MyLib::print
}
```

查找过程：普通非限定名称查找 → 在满足 ADL 条件时补充相关作用域中的候选函数 → 重载决议。

ADL 不是任意变量或类型名称的自动查找机制。泛型编程中常见的 `using std::swap; swap(a, b);` 就利用了普通查找和 ADL 的配合。

## 9. 总结

| 语法或概念 | 作用 |
| --- | --- |
| `namespace A {}` | 定义或重新打开名称空间 |
| `A::func()` | 限定名称查找 |
| `::func()` | 全局限定名称查找 |
| `using A::func;` | 引入指定名称 |
| `using namespace A;` | 使 A 的名称参与非限定名称查找 |
| `namespace B = A;` | 名称空间别名 |
| `namespace A::B {}` | C++17 嵌套名称空间简写 |
| `namespace {}` | 匿名名称空间，常用于翻译单元内部实现 |
| `inline namespace` | 内联名称空间，常用于版本管理 |
| ADL | 根据参数类型辅助查找函数 |

### 个人复习重点

- 名称空间解决名字归属与冲突；类解决数据与行为的封装；文件解决代码的物理组织。
- 区分 using 声明与 using 指令，理解名称查找与遮蔽。
- 区分作用域与链接属性，理解匿名名称空间。
- 掌握跨文件组织名称空间的方法。

> 示例主要用于说明名称空间语法，部分省略了标准库头文件或具体业务实现；各独立示例不应直接拼接为同一个源文件。
