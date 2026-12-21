"""Index public course titles and destinations. Do not copy restricted course content."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
LABS = [
    ('binary',1,'Binary register','二进制 进制转换 补码 十六进制 shift'),
    ('media',1,'File size','文件大小 图像 音频 image sound storage'),
    ('transmission',2,'Packet delivery','分组交换 校验 重传 parity ARQ packet switching'),
    ('cpu',3,'CPU simulator','处理器 寄存器 fetch decode execute FDE'),
    ('software',4,'Interrupts & translators','中断 编译器 compiler interpreter assembler'),
    ('internet',5,'Draw & guess','互联网 你画我猜 pictionary cyber security'),
    ('control',6,'Automated control','温度 温控 传感器 sensor greenhouse actuator'),
    ('algorithm',7,'Algorithm visualiser','算法 冒泡排序 线性查找 bubble sort linear search'),
    ('pseudocode',8,'Pseudocode trace','伪代码 编程 Python loops iteration'),
    ('sql',9,'SQL playground','数据库 查询 SELECT WHERE'),
    ('logic',10,'Logic gates','逻辑门 电路 真值表 truth table XOR NAND'),
]
MAIN_LABS = [next(k for k,t,_,_ in LABS if t==n) for n in range(1,11)]
CHINESE = ('数据表示','数据传输','硬件','软件','互联网及应用 网络安全','自动化和新兴技术',
           '算法设计与问题求解','编程','数据库','布尔逻辑')
# Short title aliases only. Translations and definitions for individual cards
# stay in the classroom data and are never added to this public asset.
LESSON_TERMS = {
    '1.1': '二进制 十进制 十六进制 数制 binary denary hexadecimal',
    '1.2': '进制转换 二进制 十六进制 binary denary hexadecimal',
    '1.3': '二进制运算 加法 移位 补码 溢出 shift addition overflow complement',
    '1.4': '十六进制 地址 颜色 hex MAC IP HTML',
    '1.5': '文本 声音 图像 音频 采样 位图 像素 字符集 编码 ASCII Unicode bitmap pixel sampling',
    '1.6': '存储容量 存储单位 文件大小 file size bits bytes KiB MiB GiB',
    '1.7': '文件类型 文件格式',
    '1.8': '压缩 有损 无损 行程长度编码 游程编码 lossy lossless RLE',
    '2.1': '数据传输 数据包 分组交换 串行 并行 packet switching serial parallel duplex',
    '2.2': '通用串行总线 USB',
    '2.3': '检错 校验 重传 奇偶校验 校验和 parity checksum ARQ echo check digit',
    '2.4': '加密 解密 密钥 encryption decryption key',
    '3.1': '计算机体系结构 处理器 寄存器 总线 冯诺依曼 取指 译码 执行 CPU ALU FDE MAR MDR CIR PC Von Neumann',
    '3.2': '输入输出设备 传感器 sensor input output I/O',
    '3.3': '存储设备 二级存储 主存 内存 云存储 secondary storage RAM ROM HDD SSD',
    '3.4': '网络硬件 路由器 地址 router MAC IP NIC',
    '4.1': '软件类型 中断 操作系统 系统软件 应用软件 OS operating system',
    '4.2': '编程语言 翻译器 编译器 解释器 汇编 集成开发环境 compiler interpreter assembler IDE',
    '5.1': '互联网 万维网 浏览器 域名 DNS HTML URL HTTP HTTPS cookie',
    '5.2': '数字货币 区块链 加密货币 blockchain cryptocurrency',
    '5.3': '网络安全 威胁 恶意软件 病毒 钓鱼 malware virus phishing DDoS',
    '6.1': '自动化 自动控制 传感器 执行器 sensor actuator control',
    '6.2': '机器人 robot',
    '6.3': '人工智能 机器学习 专家系统 AI machine learning expert systems',
    '7.1': '算法设计 流程图 结构图 分解 抽象 伪代码 flowchart structure diagram decomposition pseudocode',
    '7.2': '算法 冒泡排序 线性查找 追踪表 跟踪表 手动模拟 bubble sort linear search trace table dry run',
    '7.3': '验证 核对 测试 检查 测试数据 verification test data',
    '8.1': '编程 变量 循环 条件 函数 过程 伪代码 数据类型 Python variables iteration loops functions procedures',
    '8.2': '数组 一维 二维 array 1D 2D',
    '8.3': '文件处理 文件操作 读写 EOF',
    '9.1': '数据库设计 主键 字段 记录 primary key field record',
    '9.2': '数据库 查询 排序 筛选 SELECT FROM WHERE ORDER BY',
    '9.3': '数据库 计算 聚合 计数 求和 SUM COUNT',
    '10.1': '逻辑门 AND OR NOT XOR NAND NOR',
    '10.2': '真值表 输入组合 truth table',
    '10.3': '逻辑电路 逻辑表达式 expression',
}
QUESTION_TERMS = '题库 真题题库 找题 逐题 检索 question bank'
NOTE_TERMS = '复习笔记 阅读 revision notes review'
PAPER2_TOPICS = [7, 8, 9, 10]
STATIC = [
    ['Course topics','Home','index.html','首页'],
    ['Study room','Flashcards','study.html','单词 词卡 双语 闪卡'],
    ['My mistakes','Study','study.html?mode=mistakes','错题 重练'],
    ['Past papers','Exams','past-papers.html','真题 整卷'],
    ['2026 · Papers & examiner reports','Exams','past-papers.html#latest','真题 考官报告 评分标准 试卷 mark scheme March June'],
    ['Question finder','Exams','question-index.html',QUESTION_TERMS],
    ['Revision notes · All topics','Resources','editions.html?category=notes',NOTE_TERMS],
    ['Resource library','Resources','resource-library.html','资料 教材 资源'],
    ['Editions & sources','Resources','editions.html','versions edition source 版本 资料来源 来源 版次'],
    ['15-mark scenarios','Paper 2','past-papers.html#scenario',{'topics':[7,8], 'terms':'15分 编程题'}],
    ['Mixed practice','Paper 2','paper2-mixed-practice.html',
     {'topics':PAPER2_TOPICS, 'terms':'综合练习 Topics 7–10'}],
    ['Observatory shift','Paper 2','paper2-observatory.html',
     {'topics':PAPER2_TOPICS, 'terms':'天文台 值班 测评 综合测评 assessment practical Topics 7–10'}],
    ['Command words','Exams','command-words.html','命令词'],
    ['Worksheet answers','Teaching','worksheet-guides.html','工作纸 答案'],
    ['Syllabus 2026–2028','0478','resources/syllabus/0478-2026-2028-v6.pdf','考试大纲 考纲'],
    ['Acknowledgements','About','index.html#thanks','鸣谢'],
]


def entries(chapters):
    rows = STATIC.copy()
    pdf_notes = []
    for n, chapter in enumerate(chapters,1):
        hub = chapter['overview']
        name = chapter['title']
        rows.append([name, f'Topic {n}', hub, CHINESE[n-1]])
        for lesson in chapter['lessons']:
            label = lesson['id']
            suffix = '#lesson-' + label.replace('.', '-')
            title = lesson['title'].removeprefix(label + ' ')
            rows.append([title, label, hub + suffix, f'Lesson 课时 课次 {name} {LESSON_TERMS[label]}'])
            for objective in lesson.get('syllabus', []):
                rows.append([f'Lesson {label} · {title}', f'Syllabus {objective}', hub + suffix,
                             f'考纲 目标 objective {LESSON_TERMS[label]}'])
            if lesson.get('questions'):
                rows.append([title, f'Practice {label}', f'question-index.html?lesson={label}',
                             f'Lesson {label} 课时题组 练习 找题 {LESSON_TERMS[label]}'])
            for item in lesson['links']:
                path = str(Path(hub).parent / item['href'])
                if item['label'] == 'View Presentation':
                    rows.append([title, f'Slides {label}', path,
                                 f'Lesson {label} 课件 幻灯片 PPT presentation {LESSON_TERMS[label]}'])
                if item['label'].startswith('Worksheet'):
                    source, _, subject = item['label'].partition(' · ')
                    # A printed number and the lesson that uses it can differ.
                    terms = f'工作纸 作业 homework {LESSON_TERMS[label]}'
                    if source == 'Worksheet':
                        rows.append([subject + ' · Interactive worksheet', f'Lesson {label}', path, '交互 '+terms])
                    else:
                        rows.append([f'Lesson {label} · {subject} (PDF)', source, path, '教材 '+terms])
        rows += [[name, f'Quiz {n}', chapter['routes']['practise'], '测验 自测 chapter test'],
                 [name, f'Questions {n}', f'question-index.html?topic={n}', QUESTION_TERMS],
                 [name, f'Flashcards {n}', f'study.html?topic={n}', '闪卡 词汇'],
                 [name, f'Glossary {n}', str(Path(hub).parent / 'keywords.html'), '词表 术语 词汇 key terms keywords'],
                 [name, f'Teach {n}', hub+'#teaching', '备课 课件 可编辑 幻灯片 PPT PPTX editable slides']]
        if n >= 7:
            rows.append([name + ' · Revision notes', f'Notes {n}', chapter['routes']['revise'], NOTE_TERMS])
            rows.append([name + ' · Extended', f'Glossary {n}', str(Path(hub).parent / 'keywords-extended.html'),
                         '扩展词表 补充术语 additional terms'])
        else:
            pdf_notes.append([name + ' · PDF', f'Notes {n}', f'editions.html?topic={n}&category=notes', NOTE_TERMS])
    rows.extend(pdf_notes)
    for key,n,title,words in LABS:
        rows.append([title,f'Lab {n}',f'labs.html#{key}','实验 '+words])
    return rows


def build(chapters):
    data = json.dumps(entries(chapters),ensure_ascii=False,indent=1)
    (ROOT/'assets/course-directory.js').write_text('// Generated by scripts/build_directory.py\nwindow.CourseDirectory = '+data+';\n')
    path = ROOT/'labs.html'
    if path.exists():
        links = []
        for key,n,title,_ in LABS:
            ch = chapters[n-1]
            links.append(f'<a href="#{key}" data-hub="{ch["overview"]}" data-chapter="{n}">{title.replace("&", "&amp;")}</a>')
        code = '\n'.join(links)
        path.write_text(re.sub(r'<!-- labs:start -->.*?<!-- labs:end -->','<!-- labs:start -->\n'+code+'\n<!-- labs:end -->',path.read_text(), flags=re.S))


if __name__ == '__main__':
    build(json.loads((ROOT/'resources/teaching-coverage.json').read_text())['chapters'])


def menu(prefix):
    return (f'<link rel="stylesheet" href="{prefix}assets/site.css">\n'
            f'<script src="{prefix}assets/course-directory.js" defer></script>'
            f'<script src="{prefix}assets/site.js" defer></script>\n')


def sync_menu():
    # Keep fallback links in the HTML for browsers without JavaScript.
    candidates = list(ROOT.glob('*.html')) + list(ROOT.glob('topic-*/*.html')) + list(ROOT.glob('topic-*/quiz/*.html'))
    for file in candidates:
        if file.name.startswith(('ppt', 'PPT')):
            continue
        source = file.read_text()
        if 'assets/site.js' in source or 'assets/analytics.js' not in source:
            continue
        prefix = '../' * (len(file.relative_to(ROOT).parts)-1)
        file.write_text(source.replace('</head>',menu(prefix)+'</head>',1))
