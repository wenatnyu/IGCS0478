"""Make the review index from the existing question banks, without copying answers."""
import json
from pathlib import Path
from urllib.parse import urljoin

from lxml import html

ROOT = Path(__file__).resolve().parents[1]


def plain(node):
    return ' '.join(node.text_content().split())


def review_index(chapters):
    result = {}
    for chapter in chapters:
        n = chapter['number']
        path = chapter['routes']['practise'].split('#')[0]
        overview = chapter['overview']
        doc = html.fromstring((ROOT / path).read_text(encoding='utf-8'))
        questions = {}
        if n <= 6:
            bank = json.loads(doc.get_element_by_id('quiz-data').text)
            for i, question in enumerate(bank, 1):
                lesson = question['lesson']
                questions[f'q{i}'] = {
                    'label': f'Q{i}', 'max': question['marks'], 'prompt': question['prompt'],
                    'hint': question.get('tip') or question['why'],
                    'lesson': overview + '#lesson-' + lesson.replace('.', '-'),
                    'labelLink': f'Lesson {lesson}'
                }
        else:
            quick = doc.get_element_by_id('quiz').xpath('.//fieldset')
            written = doc.find_class('written-question')
            for group in [quick, written]:
                for i, node in enumerate(group, 1):
                    link = node.find_class('lesson-hint')[0]
                    is_open = group is written
                    questions[node.get('id')] = {
                        'label': f'Written {i}' if is_open else f'Q{i}',
                        'max': len(node.xpath('.//input[@type="checkbox"]')) if is_open else 1,
                        'prompt': plain(node.find('p')) if is_open else plain(node.find('legend')).removeprefix(f'{i}. '),
                        'hint': plain(node.find_class('review-tip')[0]) if is_open else
                                node.find_class('feedback')[0].get('data-explanation'),
                        'lesson': urljoin(path, link.get('href')),
                        'labelLink': plain(link).split(' · ')[0]
                    }
        result[str(n)] = {
            'title': chapter['title'], 'overview': overview, 'quiz': chapter['routes']['practise'],
            'glossary': urljoin(overview, 'keywords.html'),
            'questions': questions
        }
    return result


def rebuild(chapters):
    output = ROOT / 'resources/study-index.json'
    output.write_text(json.dumps(review_index(chapters), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    rebuild(json.loads((ROOT / 'resources/teaching-coverage.json').read_text())['chapters'])
