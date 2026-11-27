"""Static checks for the delivered source; does not replace TeX compilation."""
import re
from pathlib import Path
from pypdf import PdfReader

root = Path(__file__).resolve().parents[2]
folder = root / 'report with cover page' / 'endpoint-auditor-report'
source = (folder / 'main.tex').read_text(encoding='utf-8')
assert source.isascii(), 'Unexpected non-ASCII character in pdfLaTeX source'
# Ignore listing bodies and ordinary comments before checking TeX groups.
text = re.sub(r'\\begin\{lstlisting\}.*?\\end\{lstlisting\}', '', source, flags=re.S)
text = re.sub(r'(?<!\\)%[^\n]*', '', text)
stack = []
for match in re.finditer(r'\\[{}%]|[{}]', text):
    token = match.group()
    if token == '{':
        stack.append(match.start())
    elif token == '}':
        assert stack, f'Unexpected closing group at offset {match.start()}'
        stack.pop()
assert not stack, f'Unclosed groups: {stack}'
environments = []
for match in re.finditer(r'\\(begin|end)\{([^}]+)\}', text):
    kind, name = match.groups()
    if kind == 'begin':
        environments.append(name)
    else:
        assert environments and environments.pop() == name, f'Mismatched environment: {name}'
assert not environments
labels = re.findall(r'\\label\{([^}]+)\}', text)
assert len(labels) == len(set(labels)), 'Duplicate label'
# Screenshot labels are macro arguments rather than literal label commands.
images = re.findall(r'\\screenshot\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}', text)
assert len(images) == 12, f'Expected 12 screenshot slots, found {len(images)}'
all_labels = set(labels) | {row[2] for row in images}
refs = re.findall(r'\\(?:ref|pageref)\{([^}]+)\}', text)
assert set(refs) <= all_labels, f'Undefined references: {set(refs) - all_labels}'
bibkeys = set(re.findall(r'\\bibitem\{([^}]+)\}', text))
citations = {key.strip() for group in re.findall(r'\\cite\{([^}]+)\}', text) for key in group.split(',')}
assert citations <= bibkeys, f'Undefined citations: {citations - bibkeys}'
assert len(re.findall(r'\\chapter\{', text)) == 12  # ten chapters, two appendices
assert re.search(r'\\includepdf\[pages=\{1\}', text), 'Must include only supplied cover page'
assert len(PdfReader(folder / 'cover.pdf').pages) == 4
assert (folder / 'cover.pdf').read_bytes() == (root / 'report with cover page/front_page_Report.pdf').read_bytes()
assert len({name for name, _, _ in images}) == 12
print('PASS: ASCII pdfLaTeX source; balanced groups/environments; 10 chapters + 2 appendices;')
print('12 screenshot placeholders; unique labels; all references/citations resolve; exact cover copy.')
print('TeX compilation and rendered pagination were not checked: no TeX engine is installed.')
