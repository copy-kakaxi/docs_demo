import { defineConfig } from 'vitepress'

// https://vitepress.dev/reference/site-config
export default defineConfig({
  base: '/docs_demo/', // <-- 加上这一行！前后都要带斜杠
  title: "过程集",
  description: "A VitePress Site",
  themeConfig: {
    outlineTitle: "快速定位",
    outline: [2,6],
    logo: {
      src: '/logo.png',
      alt: 'Logo'
    },
    // https://vitepress.dev/reference/default-theme-config
nav: [
      { text: '编程', items: [
        { text: 'C++', link: '/cpp/async/threadsafe-lookup-table' },
        { text: 'Linux', link: '/cpp/Linux/Linux_1_30/ls_gpt' },
      ] },
      { text: '英语', link: '/markdown-examples' }
    ],

    sidebar: {
      // 1. Linux 专属侧边栏（匹配 /cpp/Linux/ 开头的路径）
      '/cpp/Linux/': [
        {
          text: 'Linux命令（Linux_1_30）',
          collapsed: true, // 开启折叠按钮，且默认收起
          items: [
            { text: '1.ls_gpt', link: '/cpp/Linux/Linux_1_30/ls_gpt' },
            { text: '2.cd', link: '/cpp/Linux/Linux_1_30/cd' },
            { text: '3.pwd', link: '/cpp/Linux/Linux_1_30/pwd' },
            { text: '4.mkdir_gpt', link: '/cpp/Linux/Linux_1_30/mkdir_gpt' },
            { text: '5.rmdir', link: '/cpp/Linux/Linux_1_30/rmdir' },
            { text: '6.rm', link: '/cpp/Linux/Linux_1_30/rm' },
            { text: '7.cp', link: '/cpp/Linux/Linux_1_30/cp' },
            { text: '8.mv', link: '/cpp/Linux/Linux_1_30/mv' },
            { text: '9.touch', link: '/cpp/Linux/Linux_1_30/touch' },
            { text: '10.cat', link: '/cpp/Linux/Linux_1_30/cat' },
            { text: '11.less', link: '/cpp/Linux/Linux_1_30/less' },
            { text: '12.more', link: '/cpp/Linux/Linux_1_30/more' },
            { text: '13.head', link: '/cpp/Linux/Linux_1_30/head' },
            { text: '14.tail', link: '/cpp/Linux/Linux_1_30/tail' },
            { text: '15.find', link: '/cpp/Linux/Linux_1_30/find' },
            { text: '16.locate', link: '/cpp/Linux/Linux_1_30/locate' },
            { text: '17.which', link: '/cpp/Linux/Linux_1_30/which' },
            { text: '18.whereis', link: '/cpp/Linux/Linux_1_30/whereis' },
            { text: '19.file', link: '/cpp/Linux/Linux_1_30/file' },
            { text: '20.stat', link: '/cpp/Linux/Linux_1_30/stat' },
            { text: '21.ln', link: '/cpp/Linux/Linux_1_30/ln' },
            { text: '22.chmod', link: '/cpp/Linux/Linux_1_30/chmod' },
            { text: '23.chown', link: '/cpp/Linux/Linux_1_30/chown' },
            { text: '24.chgrp', link: '/cpp/Linux/Linux_1_30/chgrp' },
            { text: '25.tar', link: '/cpp/Linux/Linux_1_30/tar' },
            { text: '26.gzip', link: '/cpp/Linux/Linux_1_30/gzip' },
            { text: '27.gunzip', link: '/cpp/Linux/Linux_1_30/gunzip' },
            { text: '28.zip', link: '/cpp/Linux/Linux_1_30/zip' },
            { text: '29.unzip', link: '/cpp/Linux/Linux_1_30/unzip' },
            { text: '30.rsync', link: '/cpp/Linux/Linux_1_30/rsync' },
            { text: '31.grep', link: '/cpp/Linux/Linux_1_30/grep' }
          ]
        }
      ],

      // 2. C++ 专属侧边栏（匹配 /cpp/ 下的其他路径）
      '/cpp/': [
        {
          text: 'STL',
          collapsed: true, // 开启折叠按钮，且默认收起
          items: [
            { text: 'String', link: '/cpp/STL/c_stl_std_string' },
            { text: 'Vector', link: '/cpp/STL/c_stl_std_vector' },
            { text: 'Vector_gpt', link: '/cpp/STL/Vector_STL_gpt' },
            { text: 'List', link: '/cpp/STL/c_stl_std_list' },
            { text: 'Deque', link: '/cpp/STL/c_stl_std_deque' }
          ]
        },
        {
          text: '模板',
          collapsed: true, // 开启折叠按钮，且默认收起
          items: [
            { text: '模板的实例化和具体化', link: '/cpp/Template/cpp-template-instantiation-specialization_gpt' },
            { text: '模板的实例化和具体化2', link: '/cpp/Template/c' }
          ]
        },
        {
          text: '名称空间',
          collapsed: true, // 开启折叠按钮，且默认收起
          items: [
            { text: '名称空间的使用', link: '/cpp/namespace/CPP_namespace' }
          ]
        },
        {
          text: '并发编程',
          collapsed: true, // 开启折叠按钮，且默认收起
          items: [
            { text: '[16]线程安全的查找表', link: '/cpp/async/threadsafe-lookup-table' },
            { text: '[17]线程安全的链表', link: '/cpp/async/code_artifact' },
            { text: '[18]无锁并发栈(延迟链表)', link: '/cpp/async/18_safe_stack' },
            { text: '[19]无锁并发栈(风险指针)', link: '/cpp/async/19_hazard_pointers' },
            { text: '[20]无锁并发栈(引用计数)', link: '/cpp/async/20_reference_counting' },
            { text: '[21]内存模型部分', link: '/cpp/async/21_memory_model' }
            
          ]
        }
      ],

      // 3. 根目录示例/英语页面的默认侧边栏
      '/': [
        {
          text: 'Examples',
          items: [
            { text: 'Markdown 演示2', link: '/markdown-examples' },
            { text: 'Runtime API 演示2', link: '/api-examples' }
          ]
        }
      ]
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/copy-kakaxi' }
    ],
    footer: {
        message: '基于 MIT 协议发布',
        copyright: 'Copyright © 2026 ycx'
    },
    search: {
      provider: "local",
      options: {
        translations: {
          button: {
            buttonText: "搜索文档",
            buttonAriaLabel: "搜索文档",
          },
          modal: {
            noResultsText: "无法找到相关结果",
            resetButtonTitle: "清除查询条件",
            footer: {
              selectText: "选择",
              navigateText: "切换",
            },
          },
        },
      },
    },
  },
})
